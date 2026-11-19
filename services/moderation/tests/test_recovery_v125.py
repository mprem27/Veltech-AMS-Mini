import asyncio,os,threading,unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from app import main
from app.engine import Engine
from app.evaluate_scores import evaluate
from test_moderation import FakeModels
class RecoveryTests(unittest.TestCase):
 def test_authenticated_readiness_distinguishes_key_and_missing_runtime(self):
  with patch.dict(os.environ,{'MODERATION_SERVICE_KEY':'isolated-test-key-'*3}),patch.object(main,'engine',None),patch.object(main,'load_error','missing_ocr_languages'):
   client=TestClient(main.app)
   self.assertEqual(client.get('/ready').status_code,401)
   result=client.get('/ready',headers={'X-Moderation-Key':'isolated-test-key-'*3});self.assertEqual(result.status_code,200);self.assertEqual(result.json()['reasonCode'],'missing_ocr_languages');self.assertNotIn('reasonCode',client.get('/health').json());client.close()
 def test_unicode_obfuscation_is_normalized_before_scoring(self):
  models=FakeModels();result=Engine(models,'.').analyze(['ＴＥＳＴ＿ＴＨＲＥＡＴ','TEST_\u200bTHREAT'],[]);self.assertEqual(result['scores']['threat'],.95);self.assertEqual(models.texts,['TEST_THREAT','TEST_THREAT'])
 def test_short_english_with_latin_accents_is_not_mislabeled_as_unsupported_script(self):
  self.assertNotIn('unsupported_language',Engine(FakeModels(),'.').analyze(['Campus caf\u00e9 event'],[])['flags'])
 def test_evaluation_counts_only_explicit_labels_without_claiming_missing_recall(self):
  result=evaluate([{'scores':{'sexual':.9},'labels':{'sexual':True}},{'scores':{'sexual':.7},'labels':{'sexual':False}},{'scores':{'sexual':.1},'labels':{'sexual':False}}],{'sexual':.5,'hate':.6});self.assertEqual(result['categories']['sexual']['precision'],.5);self.assertEqual(result['categories']['sexual']['recall'],1);self.assertEqual(result['categories']['hate']['labelled'],0);self.assertIsNone(result['categories']['hate']['recall'])
 def test_evaluation_rejects_missing_labels_and_nonfinite_scores(self):
  for row in [{'scores':{'sexual':.1},'labels':{}},{'scores':{'sexual':float('nan')},'labels':{'sexual':True}}]:
   with self.assertRaises(ValueError):evaluate([row],{'sexual':.5})
class LoaderTests(unittest.IsolatedAsyncioTestCase):
 async def test_model_initialization_does_not_block_the_health_event_loop(self):
  stop=asyncio.Event();built=object();started=threading.Event();release=threading.Event()
  def build():started.set();release.wait(3);return built
  with patch.object(main,'engine',None),patch.object(main,'build_engine',side_effect=build):
   task=asyncio.create_task(main.load_until_ready(stop))
   try:
    self.assertTrue(await asyncio.to_thread(started.wait,2));self.assertFalse(task.done());self.assertEqual(main.health()['status'],'not_ready')
   finally:release.set();await task
   self.assertIs(main.engine,built)
 async def test_loader_stops_after_a_failed_dependency_without_exposing_paths(self):
  stop=asyncio.Event()
  def fail():stop.set();raise main.DependencyError('missing_tesseract')
  with patch.object(main,'engine',None),patch.object(main,'build_engine',side_effect=fail):
   await main.load_until_ready(stop);self.assertEqual(main.load_error,'missing_tesseract')
