import hashlib,json,os,tempfile,threading,unittest,sys,wave
from pathlib import Path
from unittest.mock import patch
from PIL import Image
from fastapi.testclient import TestClient
from app import main
from app.engine import Engine
from app.media import checked_media,MediaError,sample_times,image_frames,bounded_process

class FakeModels:
    def __init__(self):self.texts=[];self.images=0
    def text_scores(self,text):
        self.texts.append(text)
        return {key:(.95 if 'TEST_THREAT' in text and key=='threat' else .01) for key in ['toxicity','severe_toxicity','profanity','threat','insult','hate']}
    def image_scores(self,image):
        self.images+=1
        return {'sexual':.95 if image.getpixel((0,0))==(255,0,0) else .01,'graphic_violence':.01}
    def transcribe(self,path):return [{'text':'TEST_THREAT','start':4.0,'end':5.0,'uncertain':False}],'en'

class PipelineTests(unittest.TestCase):
    def setUp(self):self.temp=tempfile.TemporaryDirectory();self.root=Path(self.temp.name);self.models=FakeModels();self.engine=Engine(self.models,self.root)
    def tearDown(self):self.temp.cleanup()
    def asset(self,color='blue',name='a',kind='image'):
        path=self.root/(name*48);Image.new('RGB',(32,32),color).save(path,format='PNG');data=path.read_bytes()
        return {'key':path.name,'size':len(data),'sha256':hashlib.sha256(data).hexdigest(),'kind':kind,'mime':'image/png' if kind=='image' else 'video/mp4'}
    def test_clean_english_and_every_carousel_image(self):
        with patch('app.engine.ocr',return_value=('',False)):
            result=self.engine.analyze(['Campus sports'],[self.asset(name='a'),self.asset(name='b'),self.asset(name='c')])
        self.assertEqual(self.models.images,3);self.assertEqual(result['sampledFrames'],3);self.assertEqual(result['flags'],[]);self.assertTrue(all(result['coverage'].values()))
    def test_unsafe_synthetic_image_in_later_carousel_is_not_skipped(self):
        with patch('app.engine.ocr',return_value=('',False)):result=self.engine.analyze([], [self.asset(name='a'),self.asset('red','b')])
        self.assertEqual(result['scores']['sexual'],.95)
    def test_caption_comment_and_overlay_are_all_classified(self):
        result=self.engine.analyze(['Caption','TEST_THREAT','Overlay'],[])
        self.assertEqual(len(self.models.texts),3);self.assertEqual(result['scores']['threat'],.95)
    def test_tamil_and_hindi_are_held_for_review(self):
        for text in ['வணக்கம் நண்பர்களே','नमस्ते दोस्तों']:
            self.assertIn('unsupported_language',self.engine.analyze([text],[])['flags'])
    def test_spam_and_contextual_material_get_explicit_triage(self):
        result=self.engine.analyze(['Send your password for guaranteed profit','TEST_THREAT medical awareness'],[])
        self.assertEqual(result['scores']['spam'],.9);self.assertIn('contextual_review',result['flags'])
    def test_child_safety_is_specialist_triage_and_does_not_inspect_assets(self):
        result=self.engine.analyze(['Report child sexual exploitation'],[self.asset()]);self.assertIn('child_safety_concern',result['flags']);self.assertEqual(self.models.images,0);self.assertFalse(result['coverage']['images'])
    def test_ocr_text_and_coverage_limits_cannot_silently_pass(self):
        with patch('app.engine.ocr',return_value=('TEST_THREAT',True)):result=self.engine.analyze([], [self.asset()])
        self.assertEqual(result['scores']['threat'],.95);self.assertFalse(result['coverage']['ocr']);self.assertIn('ocr_coverage_limit',result['flags'])
    def test_video_frame_and_audio_findings_keep_timestamps(self):
        item=self.asset(kind='video')
        def extract(path,work,**kwargs):
            frame=Path(work)/'sample.png';Image.new('RGB',(16,16),'red').save(frame);audio=Path(work)/'speech.wav';audio.write_bytes(b'fixture');return [(frame,3.0)],audio,8.0,False
        with patch('app.engine.extract_video',side_effect=extract),patch('app.engine.ocr',return_value=('',False)):
            result=self.engine.analyze(['Campus clip'],[item])
        self.assertTrue(any(x['source']=='frame' and x['start']==3 for x in result['segments']));self.assertTrue(any(x['source']=='audio' and x['start']==4 for x in result['segments']))
    def test_failed_media_and_failed_ocr_never_return_clean_result(self):
        item=self.asset();(self.root/item['key']).write_bytes(b'changed')
        with self.assertRaises(MediaError):self.engine.analyze([],[item])
        item=self.asset()
        with patch('app.engine.ocr',side_effect=FileNotFoundError('missing OCR')):
            with self.assertRaises(FileNotFoundError):self.engine.analyze([],[item])
    def test_caption_flags_are_not_reused_between_different_submissions(self):
        item=self.asset()
        with patch('app.engine.ocr',return_value=('',False)):
            first=self.engine.analyze(['வணக்கம்'],[item]);second=self.engine.analyze(['Campus'],[item])
        self.assertIn('unsupported_language',first['flags']);self.assertNotIn('unsupported_language',second['flags'])
    def test_path_traversal_and_checksum_mismatch_are_rejected(self):
        item=self.asset();self.assertEqual(checked_media(self.root,item).name,item['key'])
        for patch_value in [{'key':'../secret'},{'sha256':'0'*64},{'size':0}]:
            with self.assertRaises(MediaError):checked_media(self.root,{**item,**patch_value})
    def test_decoder_output_is_bounded_before_it_can_exhaust_memory(self):
        with self.assertRaises(MediaError):bounded_process([sys.executable,'-c',"print('x'*100000)"],stdout_limit=1000)
    def test_decoder_timeout_is_bounded(self):
        with self.assertRaises(MediaError):bounded_process([sys.executable,'-c','import time;time.sleep(2)'],timeout=.05)
    def test_real_audio_decoder_reads_pcm_with_the_pinned_library(self):
        from faster_whisper.audio import decode_audio
        path=self.root/'silence.wav'
        with wave.open(str(path),'wb') as stream:
            stream.setnchannels(1);stream.setsampwidth(2);stream.setframerate(16000);stream.writeframes(b'\x00\x00'*1600)
        self.assertEqual(len(decode_audio(str(path))),1600)
    def test_sample_times_include_start_end_and_regular_intervals(self):self.assertEqual(sample_times(8),[0,3,6,7.85])
    def test_long_animated_images_are_marked_incomplete(self):
        path=self.root/'long.gif';images=[Image.new('RGB',(4,4),(i,0,0)) for i in range(81)];images[0].save(path,save_all=True,append_images=images[1:],duration=50)
        frames=list(image_frames(path));self.assertEqual(len(frames),80);self.assertTrue(frames[0][1])

class ApiTests(unittest.TestCase):
    def setUp(self):
        self.old_engine=main.engine;main.engine=Engine(FakeModels(),'.');self.client=TestClient(main.app);self.secret='isolated-test-key-'*3;self.env=patch.dict(os.environ,{'MODERATION_SERVICE_KEY':self.secret});self.env.start()
    def tearDown(self):self.client.close();main.engine=self.old_engine;self.env.stop()
    def send(self,body,**kw):return self.client.post('/analyze',json=body,headers={'X-Moderation-Key':self.secret},**kw)
    def test_auth_is_mandatory(self):self.assertEqual(self.client.post('/analyze',json={}).status_code,401)
    def test_health_and_text_inference(self):self.assertEqual(self.client.get('/health').json()['status'],'ready');self.assertEqual(self.send({'texts':['Campus event']}).status_code,200)
    def test_unknown_fields_and_mime_mismatch(self):
        self.assertEqual(self.send({'url':'https://example.test'}).status_code,422)
        self.assertEqual(self.send({'assets':[{'key':'a'*48,'sha256':'b'*64,'size':10,'kind':'image','mime':'video/mp4'}]}).status_code,422)
    def test_text_body_and_chunked_body_limits(self):
        self.assertEqual(self.send({'texts':['x'*8001]}).status_code,413)
        result=self.client.post('/analyze',content=iter([b'{"texts":["',b'x'*100001,b'"]}']),headers={'Content-Type':'application/json','X-Moderation-Key':self.secret});self.assertEqual(result.status_code,413)
    def test_busy_and_failed_engines_fail_closed(self):
        main.capacity.acquire()
        try:self.assertEqual(self.send({'texts':['Campus']}).status_code,429)
        finally:main.capacity.release()
        with patch.object(main.engine,'analyze',side_effect=RuntimeError('private traceback content')):
            result=self.send({'texts':['Campus']});self.assertEqual(result.status_code,422);self.assertNotIn('traceback',result.text)
        self.assertEqual(self.send({'texts':['Campus']}).status_code,200)
    def test_not_ready_never_accepts_an_upload(self):main.engine=None;self.assertEqual(self.send({'texts':['Campus']}).status_code,503)


class ReelDurationTests(unittest.TestCase):
    def test_valid_format_duration_survives_missing_per_track_duration(self):
        from unittest.mock import patch
        from app.media import probe
        with patch('app.media.run', return_value='{"format":{"duration":"25.5"},"streams":[{"codec_type":"video","duration":"N/A"},{"codec_type":"audio"}]}'):
            self.assertEqual(probe(Path('fixture.mp4')), (25.5, True))

if __name__=='__main__':unittest.main()
