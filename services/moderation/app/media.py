"""Bounded local media processing. No user-supplied URLs, paths or shell commands."""
import hashlib,json,math,os,re,subprocess,warnings,threading,time
from pathlib import Path
from PIL import Image
Image.MAX_IMAGE_PIXELS=20_000_000

class MediaError(ValueError):pass
def checked_media(root,asset):
    if not re.fullmatch(r'[a-f0-9]{48}',asset['key']):raise MediaError('invalid_media_key')
    path=Path(root)/asset['key']
    if path.is_symlink() or path.resolve().parent!=Path(root).resolve():raise MediaError('invalid_media_path')
    if not path.is_file() or path.stat().st_size!=asset['size'] or not 1<=asset['size']<=25*1024*1024:raise MediaError('invalid_media_size')
    with path.open('rb') as f:digest=hashlib.file_digest(f,'sha256').hexdigest()
    if digest!=asset['sha256']:raise MediaError('media_changed')
    return path

def bounded_process(command,timeout=60,stdout_limit=65536,stderr_limit=65536):
    process=subprocess.Popen(command,stdout=subprocess.PIPE,stderr=subprocess.PIPE,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    output=[bytearray(),bytearray()];overflow=threading.Event()
    def read(pipe,index,limit):
        try:
            while True:
                data=pipe.read(8192)
                if not data:break
                if len(output[index])+len(data)>limit:
                    overflow.set();process.kill();break
                output[index].extend(data)
        finally:pipe.close()
    readers=[threading.Thread(target=read,args=(process.stdout,0,stdout_limit),daemon=True),threading.Thread(target=read,args=(process.stderr,1,stderr_limit),daemon=True)]
    for reader in readers:reader.start()
    try:process.wait(timeout=timeout)
    except subprocess.TimeoutExpired:
        process.kill();process.wait();raise MediaError('processing_timeout')
    finally:
        for reader in readers:reader.join(timeout=5)
    if overflow.is_set():raise MediaError('processing_output_limit')
    if process.returncode:raise MediaError('media_decoder_failed')
    return bytes(output[0]),bytes(output[1])

def run(command,timeout=60,limit=65536):
    return bounded_process(command,timeout,limit)[0].decode('utf8',errors='replace')

def probe(path):
    info=json.loads(run([os.getenv('MODERATION_FFPROBE','ffprobe'),'-v','error','-protocol_whitelist','file,pipe','-show_entries','format=duration:stream=codec_type,duration','-of','json',str(path)],15))
    durations = []
    for stream in [info.get('format', {}), *info.get('streams', [])]:
        try:
            value = float(stream.get('duration'))
        except (ValueError, TypeError):
            continue
        if not math.isfinite(value):
            raise MediaError('invalid_video_duration')
        durations.append(value)
    duration = max(durations, default=0)
    if not math.isfinite(duration) or not 0<duration<=180 or not any(s.get('codec_type')=='video' for s in info.get('streams',[])):raise MediaError('invalid_video_duration')
    return duration,any(s.get('codec_type')=='audio' for s in info.get('streams',[]))

def sample_times(duration,interval=3):
    return sorted(set([0.0,max(0,duration-.15),*[round(t*interval,3) for t in range(1,math.ceil(duration/interval))]]))

def extract_video(path,work,deadline=None):
    deadline=deadline or time.monotonic()+600
    def budget(limit):
        remaining=deadline-time.monotonic()
        if remaining<=0:raise MediaError('processing_time_limit')
        return min(limit,remaining)
    duration,audio=probe(path);ffmpeg=os.getenv('MODERATION_FFMPEG','ffmpeg');base=[ffmpeg,'-nostdin','-v','error','-threads','2','-protocol_whitelist','file,pipe']
    frames=[]
    for i,stamp in enumerate(sample_times(duration)):
        target=Path(work)/f'frame-{i:03}.png'
        run(base+['-ss',str(stamp),'-i',str(path),'-frames:v','1','-vf','scale=640:640:force_original_aspect_ratio=decrease','-y',str(target)],budget(30))
        if not target.is_file():raise MediaError('incomplete_video_sampling')
        frames.append((target,stamp))
    # A separate scene pass catches changes between fixed time samples.
    scene=Path(work)/'scene-%03d.png'
    _out,scene_log=bounded_process([ffmpeg,'-nostdin','-v','info','-threads','2','-protocol_whitelist','file,pipe','-i',str(path),'-vf',"select=gt(scene\\,0.30),scale=640:640:force_original_aspect_ratio=decrease,showinfo",'-fps_mode','vfr','-frames:v','16','-y',str(scene)],timeout=budget(90),stderr_limit=1_000_000)
    stamps=[float(v) for v in re.findall(rb'pts_time:([0-9.]+)',scene_log)]
    scenes=sorted(Path(work).glob('scene-*.png'))
    frames.extend((frame,stamps[i] if i<len(stamps) else None) for i,frame in enumerate(scenes))
    wav=None
    if audio:
        wav=Path(work)/'speech.wav'
        run(base+['-i',str(path),'-vn','-ac','1','-ar','16000','-t',str(duration),'-y',str(wav)],budget(90))
    return frames,wav,duration,len(scenes)>=16

def image_frames(path):
    with warnings.catch_warnings():
        warnings.simplefilter('error',Image.DecompressionBombWarning)
        with Image.open(path) as image:
            if image.format not in {'JPEG','PNG','WEBP','GIF'}:raise MediaError('invalid_image_format')
            count=getattr(image,'n_frames',1)
            # Oversized animations require review instead of silently checking only frame one.
            for index in range(min(count,80)):
                image.seek(index);frame=image.convert('RGB');frame.thumbnail((1280,1280));yield frame.copy(),count>80

def ocr(image,work,index):
    path=Path(work)/f'ocr-{index}.png';image.save(path)
    try:
        value=run([os.getenv('MODERATION_TESSERACT','tesseract'),str(path),'stdout','-l',os.getenv('MODERATION_OCR_LANGUAGES','eng+tam+hin'),'--psm','11'],20,65536)
        return value[:6000],len(value)>6000
    finally:path.unlink(missing_ok=True)
