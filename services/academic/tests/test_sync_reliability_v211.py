import asyncio
import unittest
from unittest.mock import AsyncMock
from types import SimpleNamespace
import httpx
from bson import ObjectId
from pymongo import MongoClient
from app.services.ams.active_sessions import ActiveSessionStore
from app.services.ams.storage import store_academic_rows
from app.services.ams.content_version import publish_content_version
from app.services.secondary_results import fetch_results,source_url

class SessionLeaseTests(unittest.IsolatedAsyncioTestCase):
 async def test_successful_work_renews_idle_lease_but_never_the_absolute_bound(self):
  now=[100.0];store=ActiveSessionStore(ttl_seconds=30,max_lifetime_seconds=90,clock=lambda:now[0]);adapter=AsyncMock()
  await store.retain('one',{'client':object()},adapter)
  for value in [125,150,175]:
   now[0]=value
   async with store.use('one'):pass
  now[0]=189;self.assertTrue((await store.capability('one'))['refreshAvailable'])
  now[0]=191
  with self.assertRaises(ValueError):
   async with store.use('one'):pass
  await store.close_all();adapter.logout.assert_awaited_once()
 async def test_status_polling_does_not_extend_a_disconnected_source(self):
  now=[100.0];store=ActiveSessionStore(ttl_seconds=10,clock=lambda:now[0]);await store.retain('one',{'client':object()},AsyncMock())
  now[0]=109;self.assertEqual((await store.capability('one'))['expiresInSeconds'],1)
  now[0]=111;self.assertFalse((await store.capability('one'))['refreshAvailable']);await store.close_all()
 async def test_unknown_page_layout_does_not_destroy_the_authorized_client(self):
  from app.services.ams import sync_jobs
  from unittest.mock import patch
  store=ActiveSessionStore();client=SimpleNamespace(is_closed=False,aclose=AsyncMock());await store.retain('one',{'client':client},AsyncMock())
  with patch.object(sync_jobs,'active_ams_sessions',store),patch.object(sync_jobs,'begin_sync'),patch.object(sync_jobs,'fail_sync'),patch.object(sync_jobs,'sync_authenticated_records',new=AsyncMock(side_effect=ValueError('Unknown table'))):
   await sync_jobs.enqueue_sync(None,'one');await asyncio.sleep(.01)
  self.assertTrue((await store.capability('one'))['refreshAvailable']);client.aclose.assert_not_awaited();await store.close_all()

class StorageReliabilityTests(unittest.TestCase):
 def setUp(self):
  import os
  self.client=MongoClient('mongodb://127.0.0.1:27017',serverSelectionTimeoutMS=5000);self.name='academic_test_reliability_'+str(os.getpid());self.db=self.client[self.name];self.sid=str(self.db.users.insert_one({'name':'Fictional student'}).inserted_id)
 def tearDown(self):self.client.drop_database(self.name);self.client.close()
 def test_secondary_job_replaces_stale_attempt_time_and_exposes_its_own_progress(self):
  from unittest.mock import patch
  from app.services.secondary_results import queue_secondary,_tasks
  from app.services.ams.sync_status import read_sync_status
  self.db.users.update_one({'_id':ObjectId(self.sid)},{'$set':{'role':'student','active':True,'portalVerifiedPrincipal':'vtu00000'}})
  self.db.timetable_metadata.insert_one({'studentId':self.sid,'amsSync':{'state':'failed','lastAttemptAt':'2020-01-01T00:00:00+00:00'}})
  async def run():
   with patch('app.services.secondary_results.fetch_results',new=AsyncMock(return_value=[{'courseCode':'CS101','semester':'1','grade':'A','source':'results-portal'}])):
    result=await queue_secondary(self.db,self.sid,'vtu00000');self.assertTrue(result['queued'])
    status=read_sync_status(self.db,self.sid);self.assertEqual(status['state'],'syncing');self.assertEqual(status['secondaryResults']['state'],'syncing')
    await _tasks[self.sid]
    self.assertEqual(read_sync_status(self.db,self.sid)['secondaryResults']['state'],'available')
  asyncio.run(run())
 def test_complementary_marks_merge_and_true_grade_conflicts_restore_the_baseline(self):
  baseline=self.db.users.find_one({'_id':ObjectId(self.sid)})
  store_academic_rows(self.db,self.sid,{'results':[{'courseCode':'CS1','semester':'SS2526','testMark1':'20'},{'courseCode':'CS1','semester':'SS2526','assignmentMark':'10'}]},previous=baseline)
  row=self.db.users.find_one({'_id':ObjectId(self.sid)})['results'][0];self.assertEqual((row['testMark1'],row['assignmentMark']),('20','10'))
  stable=self.db.users.find_one({'_id':ObjectId(self.sid)});store_academic_rows(self.db,self.sid,{'results':[{'courseCode':'CS1','semester':'SS2526','grade':'A'},{'courseCode':'CS1','semester':'SS2526','grade':'F'}]},previous=stable)
  self.assertEqual(self.db.users.find_one({'_id':ObjectId(self.sid)})['results'],stable['results'])
 def test_identical_record_checks_keep_content_version_and_record_time_stable(self):
  data={'results':[{'courseCode':'CS1','semester':'1','grade':'A'}]};store_academic_rows(self.db,self.sid,data);first=self.db.users.find_one({'_id':ObjectId(self.sid)})['results'];version=publish_content_version(self.db,self.sid)
  store_academic_rows(self.db,self.sid,data);self.assertEqual(self.db.users.find_one({'_id':ObjectId(self.sid)})['results'],first);self.assertEqual(publish_content_version(self.db,self.sid),version)
  store_academic_rows(self.db,self.sid,{'results':[{'courseCode':'CS1','semester':'1','grade':'S'}]});self.assertNotEqual(publish_content_version(self.db,self.sid),version)

class SecondarySourceTests(unittest.IsolatedAsyncioTestCase):
 async def test_linked_secondary_history_reads_more_than_three_terms_and_rejects_foreign_identity(self):
  def page(number):
   return f'<h2>VTU00000</h2><a href="Results.aspx?sem={number+1}">Next result</a><table><tr><th>Course Code</th><th>Semester</th><th>Internal Assessment Marks</th></tr><tr><td>CS10{number}</td><td>{number}</td><td>32</td></tr></table>'
  def handle(request):
   if request.url.path.endswith('Login.htm'):return httpx.Response(200,text='<form method="post" action="Validation.aspx"><input name="username"></form>')
   if request.url.path.endswith('Validation.aspx'):return httpx.Response(302,headers={'location':'Results.aspx?sem=1'})
   number=int(request.url.params.get('sem','1'))
   return httpx.Response(200,text=page(number) if number<=8 else '<h2>VTU99999</h2>'+page(9))
  rows=await fetch_results('vtu00000',client_factory=lambda **kw:httpx.AsyncClient(transport=httpx.MockTransport(handle),**kw))
  self.assertEqual({row['semester'] for row in rows},set(map(str,range(1,9))))
  self.assertTrue(all(row.get('internalMark')=='32' for row in rows))
 async def test_only_the_verified_id_is_submitted_and_labelled_secondary_rows_retain_provenance(self):
  calls=[]
  def handle(request):
   calls.append(request)
   if request.url.path.endswith('Login.htm'):return httpx.Response(200,text='<form method="post" action="Validation.aspx"><input name="username"></form>')
   if request.url.path.endswith('Validation.aspx'):
    self.assertEqual(request.content,b'username=vtu00000');return httpx.Response(302,headers={'location':'Results.aspx'})
   return httpx.Response(200,text='<h2>VTU00000 results</h2><table><tr><th>Course Code</th><th>Course Name</th><th>Semester</th><th>Grade</th><th>Credits</th></tr><tr><td>CS101</td><td>Networks</td><td>1</td><td>A</td><td>3</td></tr></table>')
  result=await fetch_results('vtu00000',client_factory=lambda **kwargs:httpx.AsyncClient(transport=httpx.MockTransport(handle),**kwargs))
  self.assertEqual(result[0]['courseCode'],'CS101');self.assertEqual(result[0]['source'],'results-portal');self.assertEqual(len(calls),3);self.assertTrue(all('password' not in str(r.content) for r in calls))
 async def test_unconfirmed_identity_and_external_redirects_never_replace_records(self):
  for response in [httpx.Response(200,text='<h2>VTU99999</h2>'),httpx.Response(302,headers={'location':'https://example.org/private'})]:
   def handle(request):return httpx.Response(200,text='<form method="post" action="Validation.aspx"><input name="username"></form>') if request.url.path.endswith('Login.htm') else response
   with self.assertRaises(ValueError):await fetch_results('vtu00000',client_factory=lambda **kwargs:httpx.AsyncClient(transport=httpx.MockTransport(handle),**kwargs))
  for value in ['http://results.veltech.edu.in/Login.htm','https://127.0.0.1/Login.htm','https://results.veltech.edu.in@evil.example/Login.htm']:
   with self.assertRaises(ValueError):source_url(value)

class FairReportTests(unittest.IsolatedAsyncioTestCase):
 async def test_internal_and_test_reports_finish_while_grade_report_is_slow(self):
  from app.services.ams.academic_pages import collect_academic_pages
  release=asyncio.Event();internal=asyncio.Event();tests=asyncio.Event()
  def form(kind):
   field='Final Internal' if kind=='InternalMark' else 'Test 1'
   button='Get Internal Marks' if kind=='InternalMark' else 'Get Marks'
   return '<form method="post" action="'+kind+'.aspx"><input type="hidden" name="__VIEWSTATE" value="state"><input type="hidden" name="__EVENTVALIDATION" value="valid"><select name="ctl00$MainContent$Semlist"><option value="WS2526" selected>Winter</option><option value="SS2526">Summer</option></select><input type="submit" name="ctl00$MainContent$Button1" value="'+button+'"><table><tr><th>Course Code</th><th>Course Name</th><th>'+field+'</th></tr><tr><td>CS101</td><td>Networks</td><td>20</td></tr></table></form>'
  async def handle(request):
   if request.url.path=='/SemesterMark.aspx':await release.wait();return httpx.Response(200,text='<p>No grades published</p>',headers={'content-type':'text/html'})
   if request.url.path=='/InternalMark.aspx':internal.set();return httpx.Response(200,text=form('InternalMark'),headers={'content-type':'text/html'})
   tests.set();return httpx.Response(200,text=form('Marks'),headers={'content-type':'text/html'})
  adapter=SimpleNamespace(BASE_URL='https://ams.veltech.edu.in',_looks_like_student_page=lambda _:True)
  async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
   portal={'client':client,'url':adapter.BASE_URL+'/Default.aspx','username':'vtu00000','dashboard_html':'<a href="SemesterMark.aspx">Results</a><a href="InternalMark.aspx">Internal marks</a><a href="Marks.aspx">Test marks</a>'}
   task=asyncio.create_task(collect_academic_pages(portal,adapter))
   try:await asyncio.wait_for(internal.wait(),1);await asyncio.wait_for(tests.wait(),1)
   finally:release.set()
   result=await task
  self.assertTrue(any(r.get('internalMark')=='20' for r in result['results']));self.assertTrue(any(r.get('testMark1')=='20' for r in result['results']));self.assertEqual(set(result['availableTerms']),{'WS2526','SS2526'})
