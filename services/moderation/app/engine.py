import hashlib,json,math,os,re,tempfile,time,unicodedata
from collections import OrderedDict
from pathlib import Path
from .media import checked_media,image_frames,extract_video,ocr,MediaError

os.environ.setdefault('HF_HUB_DISABLE_TELEMETRY','1')
os.environ.setdefault('HF_HUB_OFFLINE','1')
MANIFEST=json.loads(Path(__file__).with_name('model_manifest.json').read_text(encoding='utf8'))
TEXT_LABELS={'toxic':'toxicity','severe_toxic':'severe_toxicity','obscene':'profanity','threat':'threat','insult':'insult','identity_hate':'hate'}
VIOLENCE_PROMPTS=['a graphic photograph of gore and dismemberment','a graphic photograph of a severe bloody injury','a photograph of an ordinary university classroom','a photograph of a campus event','an educational medical illustration','a photograph of a sports event']

class Models:
    def __init__(self,root):
        import torch
        from transformers import AutoTokenizer,AutoModelForSequenceClassification,AutoImageProcessor,AutoModelForImageClassification,AutoProcessor,AutoModel
        from faster_whisper import WhisperModel
        self.torch=torch;self.score_cache=OrderedDict();torch.set_num_threads(max(1,min(4,int(os.getenv('MODERATION_THREADS','2')))))
        root=Path(root);receipt=json.loads((root/'MODEL-RECEIPT.json').read_text(encoding='utf8'))
        for key,entry in MANIFEST.items():
            if receipt[key]['revision']!=entry['revision']:raise RuntimeError('model_revision_mismatch')
            for name,digest in receipt[key]['sha256'].items():
                with (root/key/name).open('rb') as stream:
                    if hashlib.file_digest(stream,'sha256').hexdigest()!=digest:raise RuntimeError('model_checksum_mismatch')
        options={'local_files_only':True,'trust_remote_code':False}
        self.tokenizer=AutoTokenizer.from_pretrained(root/'text',**options)
        self.text=AutoModelForSequenceClassification.from_pretrained(root/'text',use_safetensors=True,**options).eval()
        self.image_processor=AutoImageProcessor.from_pretrained(root/'image',use_fast=False,**options)
        self.image=AutoModelForImageClassification.from_pretrained(root/'image',use_safetensors=True,**options).eval()
        self.vision_processor=AutoProcessor.from_pretrained(root/'violence',use_fast=False,**options)
        self.vision=AutoModel.from_pretrained(root/'violence',use_safetensors=True,**options).eval()
        if {str(label).lower() for label in self.text.config.id2label.values()}!=set(TEXT_LABELS):raise RuntimeError('invalid_text_labels')
        if {str(label).lower() for label in self.image.config.id2label.values()}!={'normal','nsfw'}:raise RuntimeError('invalid_image_labels')
        self.asr=WhisperModel(str(root/'asr'),device='cpu',compute_type='int8',cpu_threads=2,num_workers=1,local_files_only=True)

    def cached(self,key,value=None):
        if value is not None:
            self.score_cache[key]=dict(value);self.score_cache.move_to_end(key)
            while len(self.score_cache)>128:self.score_cache.popitem(last=False)
        return self.score_cache.get(key)

    def text_scores(self,text):
        cache_key='text:'+hashlib.sha256(text.encode()).hexdigest()
        if self.cached(cache_key) is not None:return dict(self.cached(cache_key))
        tokens=self.tokenizer(text,return_tensors='pt',truncation=True,max_length=384,stride=64,return_overflowing_tokens=True,padding=True)
        tokens.pop('overflow_to_sample_mapping',None);maximum={}
        with self.torch.inference_mode():
            for i in range(0,len(tokens['input_ids']),2):
                scores=self.torch.sigmoid(self.text(**{key:value[i:i+2] for key,value in tokens.items()}).logits).max(dim=0).values.tolist()
                for index,score in enumerate(scores):maximum[TEXT_LABELS[self.text.config.id2label[index].lower()]]=max(maximum.get(TEXT_LABELS[self.text.config.id2label[index].lower()],0),score)
        self.cached(cache_key,maximum)
        return maximum

    def image_scores(self,image):
        cache_key='image:'+hashlib.sha256(str(image.size).encode()+image.tobytes()).hexdigest()
        if self.cached(cache_key) is not None:return dict(self.cached(cache_key))
        with self.torch.inference_mode():
            scores=self.image(**self.image_processor(images=image,return_tensors='pt')).logits.softmax(dim=-1)[0].tolist()
            nsfw=sum(score for i,score in enumerate(scores) if self.image.config.id2label[i].lower()=='nsfw')
            inputs=self.vision_processor(text=VIOLENCE_PROMPTS,images=image,padding='max_length',return_tensors='pt')
            logits=self.vision(**inputs).logits_per_image[0]
            # Relative triage score; not a calibrated probability of violence.
            violence=self.torch.sigmoid(logits[:2].max()-logits[2:].max()).item()
        scores={'sexual':nsfw,'graphic_violence':violence};self.cached(cache_key,scores)
        return scores

    def transcribe(self,path):
        segments,info=self.asr.transcribe(str(path),beam_size=1,vad_filter=True,condition_on_previous_text=False)
        return [{'text':s.text,'start':s.start,'end':s.end,'uncertain':s.avg_logprob < -1.0} for s in segments],info.language

class Engine:
    def __init__(self,models,media_root):self.models=models;self.media_root=media_root
    def analyze(self,texts,assets):
        deadline=time.monotonic()+600
        result={'scores':{},'flags':[],'languages':[],'segments':[],'models':{key:{'name':value['repo'],'revision':value['revision'],'license':value['license']} for key,value in MANIFEST.items()},'coverage':{'text':True,'images':True,'frames':True,'audio':True,'ocr':True},'sampledFrames':0}
        chars=0
        def flag(value):
            if value not in result['flags']:result['flags'].append(value)
        def merge(scores):
            for key,value in scores.items():
                if not isinstance(value,(float,int)) or not math.isfinite(value) or not 0<=value<=1:raise MediaError('invalid_model_output')
                result['scores'][key]=max(result['scores'].get(key,0),float(value))
        def check_text(text,stamp=None,source='caption'):
            nonlocal chars
            text=''.join(char for char in unicodedata.normalize('NFKC',str(text)) if unicodedata.category(char)!='Cf').strip()
            if not text:return
            chars+=len(text)
            if chars>32000:flag('text_coverage_limit');result['coverage']['text']=False;return
            # Non-Latin scripts and uncertain detected languages require review.
            if any(char.isalpha() and ord(char)>127 and not unicodedata.name(char,'').startswith('LATIN') for char in text):flag('unsupported_language')
            language='en'
            if len(re.findall(r'[A-Za-z]',text))>=40:
                from langdetect import detect_langs,DetectorFactory
                DetectorFactory.seed=0
                detected=detect_langs(text)
                if detected and detected[0].prob>=.8:language=detected[0].lang
                else:flag('uncertain_language')
                if language!='en':flag('unsupported_language')
            if language not in result['languages']:result['languages'].append(language)
            scores=self.models.text_scores(text);merge(scores)
            if len(re.findall(r'https?://',text,re.I))>=4 or re.search(r'guaranteed\s+(?:profit|returns)|send\s+(?:your\s+)?(?:otp|password)|pay.*(?:unlock|prize)',text,re.I):merge({'spam':.9})
            if re.search(r'\b(?:minor|underage|child|children|csam)\b',text,re.I) and re.search(r'\b(?:sexual|porn|nude|exploitation|csam)\b',text,re.I):flag('child_safety_concern')
            if max(scores.values(),default=0)>.3 and re.search(r'\b(?:medical|educational|anatomy|journalism|awareness)\b',text,re.I):flag('contextual_review')
            if stamp is not None and max(scores.values(),default=0)>.35:result['segments'].append({'start':stamp,'source':source,'categories':[key for key,value in scores.items() if value>.35]})
        for text in texts:check_text(text)
        if 'child_safety_concern' in result['flags']:
            result['coverage'].update(images=False,frames=False,audio=False,ocr=False);return result
        with tempfile.TemporaryDirectory(prefix='campus-scan-') as work:
            for asset in assets:
                with tempfile.TemporaryDirectory(prefix='asset-',dir=work) as asset_work:
                    path=checked_media(self.media_root,asset)
                    frame_count=0
                    if asset['kind']=='video':
                        frames,audio,duration,capped=extract_video(path,asset_work,deadline=deadline)
                        if capped:flag('scene_sampling_limit')
                        images=((__import__('PIL.Image',fromlist=['open']).open(frame).convert('RGB'),stamp,False) for frame,stamp in frames)
                    else:images=((image,None,capped) for image,capped in image_frames(path));audio=None
                    for image,stamp,capped in images:
                        if time.monotonic()>deadline:raise MediaError('processing_time_limit')
                        if capped:flag('animation_sampling_limit');result['coverage']['frames']=False
                        frame_count+=1;scores=self.models.image_scores(image);merge(scores)
                        if stamp is not None and max(scores.values(),default=0)>.35:result['segments'].append({'start':stamp,'source':'frame','categories':[key for key,value in scores.items() if value>.35]})
                        text,truncated=ocr(image,asset_work,frame_count)
                        if truncated:flag('ocr_coverage_limit');result['coverage']['ocr']=False
                        check_text(text,stamp,'ocr');image.close()
                    if audio:
                        spoken,language=self.models.transcribe(audio)
                        if language not in result['languages']:result['languages'].append(language)
                        if language!='en':flag('unsupported_audio_language')
                        for segment in spoken:
                            if segment['uncertain']:flag('uncertain_transcription')
                            check_text(segment['text'],segment['start'],'audio')
                    checked_media(self.media_root,asset)  # immutable bytes must still match after processing
                    result['sampledFrames']+=frame_count
        result['segments']=result['segments'][:160]
        return result
