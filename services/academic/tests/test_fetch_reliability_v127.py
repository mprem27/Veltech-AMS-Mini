"""Fictional student data only: bounded multi-owner fetching and refresh recovery."""
import asyncio,base64,os,time,unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock,patch
import httpx
from bson import ObjectId
from pymongo import MongoClient
from app.services.ams.active_sessions import ActiveSessionStore
from app.services.ams.safe_photo import fetch_source_photo
from app.services.ams.report_history import restore_report_history,save_report_history
from app.services.ams.profile_refresh import enrich_owned_profile
from app.services.ams.storage import store_academic_rows
from app.services.ams.report_views import iter_read_only_reports

BASE='https://ams.veltech.edu.in'
PNG=b'\x89PNG\r\n\x1a\n'+b'fictional-pixel'

class PhotoTests(unittest.IsolatedAsyncioTestCase):
 async def test_authenticated_same_origin_redirect_is_bounded_and_cached_per_owned_session(self):
  calls=[]
  def handler(req):
   calls.append(str(req.url))
   return httpx.Response(302,headers={'location':'/images/own.png'}) if req.url.path=='/photo' else httpx.Response(200,content=PNG)
  async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
   first_cache={};second_cache={}
   value=await fetch_source_photo(client,'/photo',cache=first_cache)
   self.assertEqual(base64.b64decode(value.split(',')[1]),PNG)
   self.assertEqual(await fetch_source_photo(client,'/photo',cache=first_cache),value)
   self.assertEqual(len(calls),2)
   await fetch_source_photo(client,'/photo',cache=second_cache)
   self.assertEqual(len(calls),4)
 async def test_photo_rejects_foreign_redirect_login_html_svg_and_excessive_content(self):
  for response in [httpx.Response(302,headers={'location':'https://foreign.test/photo'}),httpx.Response(302,headers={'location':'/Login.aspx'}),httpx.Response(200,content=b'<html>Sign in</html>'),httpx.Response(200,content=b'<svg></svg>'),httpx.Response(200,headers={'content-length':'3000000'})]:
   calls=[]
   def handler(req):calls.append(str(req.url));return response
   async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
    self.assertIsNone(await fetch_source_photo(client,BASE+'/photo'))
   self.assertEqual(len(calls),1)
 async def test_photo_allows_matching_raster_data_uri_and_rejects_scheme_or_mime_mismatch(self):
  value='data:image/png;base64,'+base64.b64encode(PNG).decode()
  self.assertEqual(await fetch_source_photo(None,value),value)
  for bad in [value.replace('image/png','image/jpeg'),'javascript:alert(1)','https://foreign.test/photo','http://ams.veltech.edu.in/photo','https://user@ams.veltech.edu.in/photo']:
   self.assertIsNone(await fetch_source_photo(None,bad))

class OwnedRefreshTests(unittest.IsolatedAsyncioTestCase):
 async def asyncSetUp(self):
  self.client=MongoClient('mongodb://127.0.0.1:27017',serverSelectionTimeoutMS=3000)
  self.db=self.client['academic_v127_refresh_'+str(os.getpid())]
  self.sid=str(self.db.users.insert_one({'role':'student','active':True,'name':'Fictional student'}).inserted_id)
 async def asyncTearDown(self):
  self.client.drop_database(self.db.name);self.client.close()
 async def test_photo_and_personal_details_are_saved_before_slow_reports_finish(self):
  adapter=SimpleNamespace(get_student_profile=AsyncMock(return_value={'name':'Fictional student','mentorPhone':'0000000000','photoDataUri':'data:image/png;base64,'+base64.b64encode(PNG).decode()}))
  await enrich_owned_profile(self.db,self.sid,{},adapter)
  saved=self.db.users.find_one({'_id':ObjectId(self.sid)})
  self.assertEqual(saved['mentorPhone'],'0000000000')
  self.assertTrue(saved['photoDataUri'].startswith('data:image/png;base64,'))
 async def test_completed_history_survives_relogin_only_for_its_owner_and_short_cooldown(self):
  key=BASE+'/Marks.aspx#SS2627#';clock=asyncio.get_running_loop().time()
  save_report_history(self.db,self.sid,{'_ams_report_checked':{key:clock}})
  restored={};restore_report_history(self.db,self.sid,restored)
  self.assertIn(key,restored['_ams_report_checked'])
  other=str(self.db.users.insert_one({'active':True}).inserted_id);foreign={};restore_report_history(self.db,other,foreign)
  self.assertEqual(foreign['_ams_report_checked'],{})
  self.db.timetable_metadata.update_one({'studentId':self.sid},{'$set':{'amsReportChecks':[{'key':key,'checkedAt':time.time()-301},{'key':BASE+'/Delete.aspx#student#','checkedAt':time.time()}]}})
  fresh={};restore_report_history(self.db,self.sid,fresh);self.assertEqual(fresh['_ams_report_checked'],{})
 async def test_verified_relogin_reduces_history_posts_but_always_checks_latest(self):
  from urllib.parse import parse_qs
  calls=[]
  def handler(req):
   value=parse_qs(req.content.decode())['ctl00$MainContent$Semlist'][0];calls.append(value)
   return httpx.Response(200,text=assessment_form(value),headers={'content-type':'text/html'})
  async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
   first_session={'client':client}
   for session in [first_session,{'client':client}]:
    if session is not first_session:restore_report_history(self.db,self.sid,session)
    first=httpx.Response(200,text=assessment_form(),request=httpx.Request('GET',BASE+'/Marks.aspx'))
    async for view in iter_read_only_reports(session,first,object(),[0],asyncio.get_running_loop().time()+10):
     view.extensions['ams_report_validated']=True
    if session is first_session:
     self.assertEqual(len(calls),3);save_report_history(self.db,self.sid,session);calls.clear()
    else:self.assertEqual(calls,['SS2627'])
 async def test_receipt_database_outage_never_masks_source_fetch_and_inactive_owner_writes_nothing(self):
  broken=SimpleNamespace(users=SimpleNamespace(find_one=lambda *_:(_ for _ in ()).throw(RuntimeError('fictional outage'))))
  restore_report_history(broken,self.sid,{})
  save_report_history(broken,self.sid,{'_ams_report_checked':{BASE+'/Marks.aspx#SS2627#':asyncio.get_running_loop().time()}})
  self.db.users.update_one({'_id':ObjectId(self.sid)},{'$set':{'active':False}})
  save_report_history(self.db,self.sid,{'_ams_report_checked':{BASE+'/Marks.aspx#SS2627#':asyncio.get_running_loop().time()}})
  self.assertEqual(self.db.timetable_metadata.count_documents({}),0)
 async def test_different_students_fill_different_missing_modules_and_refresh_changed_marks_without_losing_history(self):
  ids=[self.sid]+[str(self.db.users.insert_one({'role':'student','active':True}).inserted_id) for _ in range(63)]
  for index,sid in enumerate(ids):
   record={'subjectCode':'CS101','date':'2026-10-15','period':'1','status':'present' if index%2 else 'absent'}
   grade={'courseCode':'CS101','semester':'SS2627','resultType':'Regular','grade':'A','testMark1':str(index%30),'sourceSelection':'SS2627'}
   initial={'records':[record]} if index%2 else {'results':[grade]}
   store_academic_rows(self.db,sid,initial)
   store_academic_rows(self.db,sid,{'records':[record],'results':[grade]})
   changed={**grade,'testMark1':'29'}
   store_academic_rows(self.db,sid,{'results':[changed]})
   saved=self.db.users.find_one({'_id':ObjectId(sid)})
   self.assertEqual(len(saved['amsClassRecords']),1)
   self.assertEqual(len(saved['results']),1)
   self.assertEqual(saved['amsClassRecords'][0]['status'],record['status'])
   self.assertEqual(saved['results'][0]['testMark1'],'29')
   self.assertEqual(saved['results'][0]['grade'],'A')

class CollegeQueueTests(unittest.IsolatedAsyncioTestCase):
 async def test_128_independent_owners_coalesce_duplicate_jobs_and_bound_source_concurrency(self):
  store=ActiveSessionStore(capacity=128,sync_concurrency=4);active=0;peak=0;done=[]
  async def logout(_):pass
  async def read(portal,adapter):
   nonlocal active,peak
   active+=1;peak=max(peak,active)
   try:
    await asyncio.sleep(.001)
    self.assertEqual(portal['username'],portal['studentId'])
    done.append(portal['username'])
   finally:active-=1
  adapter=SimpleNamespace(logout=logout)
  try:
   for n in range(128):self.assertTrue(await store.retain(str(n),{'client':object(),'username':str(n),'studentId':str(n)},adapter))
   self.assertFalse(await store.retain('over-capacity',{'client':object()},adapter))
   self.assertTrue(all(await asyncio.gather(*(store.start_job(str(n),read) for n in range(128)))))
   self.assertFalse(await store.start_job('127',read))
   for _ in range(1000):
    if len(done)==128:break
    await asyncio.sleep(.001)
   self.assertEqual(len(set(done)),128);self.assertLessEqual(peak,4)
  finally:await store.close_all()


def assessment_form(selected='0'):
 choices=['0','SS2526','WS2526','SS2627']
 options=''.join('<option value="'+v+'" '+('selected' if v==selected else '')+'>'+v+'</option>' for v in choices)
 return '<form method="post" action="Marks.aspx"><input type="hidden" name="__VIEWSTATE" value="fictional"><input type="hidden" name="__EVENTVALIDATION" value="fictional"><select name="ctl00$MainContent$Semlist">'+options+'</select><input type="submit" name="ctl00$MainContent$Button1" value="Get Marks"></form>'

class PartialReportsTests(unittest.IsolatedAsyncioTestCase):
 async def test_empty_historical_reports_rotate_instead_of_starving_later_semesters(self):
  from urllib.parse import parse_qs
  calls=[]
  def handle(req):
   selected=parse_qs(req.content.decode())['ctl00$MainContent$Semlist'][0];calls.append(selected)
   return httpx.Response(200,text=assessment_form(selected),headers={'content-type':'text/html'})
  async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
   session={'client':client}
   for n in range(2):
    first=httpx.Response(200,text=assessment_form(),request=httpx.Request('GET',BASE+'/Marks.aspx'))
    async for _ in iter_read_only_reports(session,first,object(),[70],asyncio.get_running_loop().time()+5):pass
    if n==0:self.assertEqual(calls,['SS2627','SS2526']);calls.clear()
   self.assertEqual(calls,['SS2627','WS2526'])
 async def test_slow_initial_get_does_not_consume_all_the_report_selection_budget(self):
  from app.services.ams.academic_pages import collect_academic_pages
  calls=[]
  async def handle(req):
   calls.append(req.method)
   if req.method=='GET':await asyncio.sleep(.3)
   return httpx.Response(200,text=assessment_form('SS2627')+'<table><tr><th>Course Code</th><th>Test 1</th></tr><tr><td>CS101</td><td>25</td></tr></table>',headers={'content-type':'text/html'})
  async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
   session={'client':client,'url':BASE+'/Default.aspx','dashboard_html':'<a href="Marks.aspx">Test/Assignment/Lab Marks</a>'}
   with patch('app.services.ams.report_views.REPORT_SECONDS',.2):
    value=await collect_academic_pages(session,SimpleNamespace())
  self.assertIn('POST',calls);self.assertTrue(value['results'])


class ChallengeFailureTests(unittest.TestCase):
 def test_source_refusal_timeout_and_network_errors_are_safe_and_actionable(self):
  from app.routes.portal_login import challenge_failure
  req=httpx.Request('GET',BASE+'/Login.aspx')
  denied=httpx.HTTPStatusError('Never expose headers or HTML',request=req,response=httpx.Response(403,request=req))
  error=challenge_failure(denied);self.assertEqual(error.status_code,503);self.assertIn('refusing',error.detail)
  self.assertEqual(error.headers,{'Retry-After':'60'})
  self.assertNotIn('HTTPStatusError',error.detail)
  self.assertEqual(challenge_failure(httpx.ConnectTimeout('private network details')).status_code,504)
  self.assertEqual(challenge_failure(httpx.ConnectError('private certificate details')).status_code,503)
