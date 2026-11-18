import asyncio,os,unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock,patch
from urllib.parse import parse_qs
from bson import ObjectId
from pymongo import MongoClient
import httpx
from app.services.ams.pagination import pagination_requests,iter_table_pages
from app.services.ams.academic_pages import parse_academic_page,collect_academic_pages,fetch_session_view
from app.services.ams.storage import store_academic_rows
from app.services.secondary_results import fetch_results,queue_secondary,_tasks
BASE='https://ams.veltech.edu.in'
ADAPTER=SimpleNamespace(BASE_URL=BASE,_looks_like_student_page=lambda _:True)
def table(code='CS101',field='Internal Marks',value='31'):
 return f'<table><tr><th>Course Code</th><th>{field}</th></tr><tr><td>{code}</td><td>{value}</td></tr></table>'
def grid(page):
 return f'<form method="post" action="Marks.aspx"><input type="hidden" name="__VIEWSTATE" value="state{page}"><input type="hidden" name="__EVENTVALIDATION" value="valid"><input name="DeleteButton" value="never"><table id="MainContent_GridView1"><tr><th>Course Code</th><th>Internal Marks</th></tr><tr><td>CS10{page}</td><td>30</td></tr><tr><td colspan="2"><a href="javascript:__doPostBack(\'ctl00$MainContent$GridView1\',\'Page${page+1}\')">{page+1}</a></td></tr></table></form>'
class ParserTests(unittest.TestCase):
 def test_explicit_mark_maxima_and_advanced_assessment_columns(self):
  data=parse_academic_page('<table><tr><th>Course Code</th><th>Test 4 (out of 30)</th><th>Assignment 2</th><th>Assignment 2 Max</th><th>Lab 3</th></tr><tr><td>CS101</td><td>0</td><td>8</td><td>10</td><td>22</td></tr></table>')['results']
  merged={key:value for row in data for key,value in row.items()};self.assertEqual((merged['testMark4'],merged['testMark4Max'],merged['assignmentMark2Max'],merged['labMark3']),('0','30','10','22'))
 def test_explicit_numeric_date_format_is_read_without_guessing_unlabelled_dates(self):
  html='<table><tr><th>Course Code</th><th>Date (DD/MM/YYYY)</th><th>Period</th><th>Status</th></tr><tr><td>CS101</td><td>02/03/2026</td><td>1</td><td>P</td></tr></table>'
  self.assertEqual(parse_academic_page(html)['records'][0]['date'],'2026-03-02');self.assertEqual(parse_academic_page(html.replace('Date (DD/MM/YYYY)','Date'))['records'],[])
 def test_pager_rejects_mutations_foreign_pages_and_non_grid_events(self):
  for html in [grid(1).replace('Page$2','Delete$2'),grid(1).replace('GridView1','DeleteButton'),grid(1).replace('action="Marks.aspx"','action="https://foreign.test/Marks.aspx"'),'<a href="Marks.aspx?page=2&studentId=OTHER">2</a>']:
   self.assertEqual(pagination_requests(html,BASE+'/Marks.aspx'),[])

class PagingTests(unittest.IsolatedAsyncioTestCase):
 async def test_asp_grid_pages_use_fresh_state_and_never_send_write_controls(self):
  calls=[]
  def handle(req):
   fields=parse_qs(req.content.decode());calls.append(fields);number=int(fields['__EVENTARGUMENT'][0].split('$')[1]);self.assertNotIn('DeleteButton',fields);self.assertEqual(fields['__VIEWSTATE'],['state'+str(number-1)])
   return httpx.Response(200,text=grid(number) if number<3 else grid(3).replace('href=','data-unused='),headers={'content-type':'text/html'})
  async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
   first=httpx.Response(200,text=grid(1),request=httpx.Request('GET',BASE+'/Marks.aspx'));views=[view async for view in iter_table_pages({'client':client},first,ADAPTER,[0],asyncio.get_running_loop().time()+10)]
  self.assertEqual(len(views),2);self.assertEqual(len(calls),2);self.assertIn('CS103',views[-1].text)
 async def test_discovered_get_pagination_loads_all_attendance_pages(self):
  def handle(req):
   number=int(req.url.params.get('page','1'));html=table('CS10'+str(number),'Test 1',str(number))
   if number<3:html+=f'<a href="Marks.aspx?page={number+1}">{number+1}</a>'
   return httpx.Response(200,text=html,headers={'content-type':'text/html'})
  async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
   result=await collect_academic_pages({'client':client,'username':'vtu00000','url':BASE+'/Default.aspx','dashboard_html':'<a href="Marks.aspx">Marks</a>'},ADAPTER)
  self.assertEqual({row['courseCode'] for row in result['results']},{'CS101','CS102','CS103'})
 async def test_identical_parallel_views_make_one_http_request_and_keep_owners_separate(self):
  calls=[]
  async def handle(req):calls.append(req);await asyncio.sleep(.01);return httpx.Response(200,text=table(),headers={'content-type':'text/html'})
  async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
   portal={'client':client};await asyncio.gather(*(fetch_session_view(portal,BASE+'/Marks.aspx',ADAPTER) for _ in range(8)));self.assertEqual(len(calls),1)
   await fetch_session_view({'client':client},BASE+'/Marks.aspx',ADAPTER);self.assertEqual(len(calls),2)
 async def test_pagination_failure_is_explicit_and_does_not_turn_into_a_complete_refresh(self):
  async def fail(*args):raise ValueError('Synthetic source error')
  first=httpx.Response(200,text=grid(1),request=httpx.Request('GET',BASE+'/Marks.aspx'))
  self.assertEqual([x async for x in iter_table_pages({},first,ADAPTER,[0],asyncio.get_running_loop().time()+5,fetch=fail)],[]);self.assertTrue(first.extensions['ams_pagination_pending'])
 async def test_unloaded_selected_marks_form_is_actually_submitted(self):
  from app.services.ams.report_views import iter_read_only_reports
  form='<form method="post" action="Marks.aspx"><input type="hidden" name="__VIEWSTATE" value="test"><input type="hidden" name="__EVENTVALIDATION" value="test"><select name="ctl00$MainContent$Semlist"><option selected value="SS2627">SS2627</option></select><input type="submit" name="ctl00$MainContent$Button1" value="Get Marks"></form>'
  async with httpx.AsyncClient(transport=httpx.MockTransport(lambda req:httpx.Response(200,text=form+table(),headers={'content-type':'text/html'}))) as client:
   portal={'client':client};first=httpx.Response(200,text=form,request=httpx.Request('GET',BASE+'/Marks.aspx'));views=[]
   async for response in iter_read_only_reports(portal,first,ADAPTER,[0],asyncio.get_running_loop().time()+10):response.extensions['ams_report_validated']=True;views.append(response)
  self.assertEqual(len(views),1);self.assertEqual(portal['_ams_report_pending'][BASE+'/Marks.aspx'],0)
 async def test_secondary_history_beyond_old_limit_and_hidden_login_fields(self):
  def handle(req):
   if req.url.path.endswith('Login.htm'):return httpx.Response(200,text='<form method="post" action="Validation.aspx"><input type="hidden" name="__VIEWSTATE" value="test"><input name="username"></form>')
   if req.method=='POST':self.assertEqual(parse_qs(req.content.decode())['__VIEWSTATE'],['test']);return httpx.Response(302,headers={'location':'Results.aspx?sem=1'})
   number=int(req.url.params.get('sem','1'));return httpx.Response(200,text=f'<h2>VTU00000 Semester {number}</h2>'+table('CS'+str(100+number))+ (f'<a href="Results.aspx?sem={number+1}">Next result</a>' if number<30 else ''))
  rows=await fetch_results('vtu00000',client_factory=lambda **kw:httpx.AsyncClient(transport=httpx.MockTransport(handle),**kw));self.assertEqual(len(rows),30);self.assertFalse(rows.incomplete)

 async def test_links_found_on_paginated_secondary_tables_are_also_read(self):
  def handle(req):
   if req.url.path.endswith('Login.htm'):return httpx.Response(200,text='<form method="post" action="Validation.aspx"><input name="username"></form>')
   if req.url.path.endswith('Validation.aspx'):return httpx.Response(302,headers={'location':'Results.aspx'})
   if req.url.path.endswith('OldResults.aspx'):return httpx.Response(200,text='<h2>VTU00000</h2>'+table('OLD101'),headers={'content-type':'text/html'})
   second=req.url.params.get('page')=='2'
   return httpx.Response(200,text='<h2>VTU00000</h2>'+table('CS102' if second else 'CS101')+('<a href="OldResults.aspx?sem=1">Old results</a>' if second else '<a href="Results.aspx?page=2">2</a>'))
  rows=await fetch_results('vtu00000',client_factory=lambda **kw:httpx.AsyncClient(transport=httpx.MockTransport(handle),**kw));self.assertEqual({row['courseCode'] for row in rows},{'CS101','CS102','OLD101'});self.assertFalse(rows.incomplete)

 async def test_selected_report_pagination_finishes_before_posting_another_semester(self):
  state=0;posts=[]
  def page(semester='SS2627',number=1):
   select=''.join('<option '+('selected ' if value==semester else '')+'value="'+value+'">'+value+'</option>' for value in ['SS2627','WS2526'])
   pager='<tr><td><a href="javascript:__doPostBack(\'ctl00$MainContent$GridView1\',\'Page$2\')">2</a></td></tr>' if semester=='SS2627' and number==1 else ''
   return '<form method="post" action="Marks.aspx"><input type="hidden" name="__VIEWSTATE" value="s'+str(state)+'"><input type="hidden" name="__EVENTVALIDATION" value="valid"><select name="ctl00$MainContent$Semlist">'+select+'</select><input type="submit" name="ctl00$MainContent$Button1" value="Get Marks"><table id="MainContent_GridView1"><tr><th>Course Code</th><th>Test 1</th></tr><tr><td>CS10'+str(number if semester=='SS2627' else 3)+'</td><td>20</td></tr>'+pager+'</table></form>'
  def handle(req):
   nonlocal state
   if req.method=='GET':return httpx.Response(200,text=page(),headers={'content-type':'text/html'})
   fields=parse_qs(req.content.decode());posts.append(fields);self.assertEqual(fields['__VIEWSTATE'],['s'+str(state)]);state+=1
   return httpx.Response(200,text=page(fields['ctl00$MainContent$Semlist'][0],2 if fields.get('__EVENTARGUMENT')==['Page$2'] else 1),headers={'content-type':'text/html'})
  async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
   result=await collect_academic_pages({'client':client,'username':'vtu00000','url':BASE+'/Default.aspx','dashboard_html':'<a href="Marks.aspx">Marks</a>'},ADAPTER)
  self.assertEqual({row['courseCode'] for row in result['results']},{'CS101','CS102','CS103'});self.assertEqual(len(posts),2)

class PersistenceTests(unittest.IsolatedAsyncioTestCase):
 def setUp(self):self.client=MongoClient('mongodb://127.0.0.1:27017');self.db=self.client['academic_v123_'+str(os.getpid())];self.sid=str(self.db.users.insert_one({'role':'student','active':True,'portalVerifiedPrincipal':'vtu00000'}).inserted_id)
 async def asyncTearDown(self):
  for task in list(_tasks.values()):task.cancel();await asyncio.gather(task,return_exceptions=True)
  self.client.drop_database(self.db.name);self.client.close()
 async def test_placeholders_cannot_erase_confirmed_marks_and_zero_is_preserved(self):
  store_academic_rows(self.db,self.sid,{'results':[{'courseCode':'CS101','semester':'1','testMark1':'20','testMark2':'25','grade':'A'}]})
  store_academic_rows(self.db,self.sid,{'results':[{'courseCode':'CS101','semester':'1','testMark1':'?','testMark2':0,'grade':'--'}]})
  row=self.db.users.find_one({'_id':ObjectId(self.sid)})['results'][0];self.assertEqual((row['testMark1'],row['testMark2'],row['grade']),('20',0,'A'));self.assertIn('testMark1',row['retainedFields'])
 async def test_metadata_and_numeric_format_differences_do_not_discard_complementary_marks(self):
  store_academic_rows(self.db,self.sid,{'results':[{'courseCode':'CS101','testMark1':'20','sourceUrl':'one'},{'courseCode':'CS101','testMark1':'20.0','testMark2':'22','sourceUrl':'two'}]})
  row=self.db.users.find_one({'_id':ObjectId(self.sid)})['results'][0];self.assertEqual(row['testMark2'],'22')
 async def test_secondary_uses_latest_database_rows_and_retains_complementary_fields(self):
  entered=asyncio.Event();release=asyncio.Event()
  async def fetch(*args):entered.set();await release.wait();return [{'courseCode':'CS101','semester':'1','internalMark':'35'}]
  with patch('app.services.secondary_results.fetch_results',fetch):
   await queue_secondary(self.db,self.sid,'vtu00000');await entered.wait();self.db.users.update_one({'_id':ObjectId(self.sid)},{'$set':{'secondaryResults':[{'courseCode':'CS101','semester':'1','labMark':'20'},{'courseCode':'OLD','semester':'2','grade':'A'}]}});release.set();await _tasks[self.sid]
  rows=self.db.users.find_one({'_id':ObjectId(self.sid)})['secondaryResults'];self.assertEqual(len(rows),2);self.assertEqual(rows[0]['labMark'],'20');self.assertEqual(rows[0]['internalMark'],'35')
 async def test_expired_or_changed_secondary_owner_cannot_be_updated_by_old_job(self):
  entered=asyncio.Event();release=asyncio.Event()
  async def fetch(*args):entered.set();await release.wait();return [{'courseCode':'CS101','semester':'1','grade':'A'}]
  with patch('app.services.secondary_results.fetch_results',fetch):
   await queue_secondary(self.db,self.sid,'vtu00000');await entered.wait();self.db.users.update_one({'_id':ObjectId(self.sid)},{'$set':{'portalVerifiedPrincipal':'vtu99999'}});release.set();await _tasks[self.sid]
  self.assertNotIn('secondaryResults',self.db.users.find_one({'_id':ObjectId(self.sid)}))
 async def test_background_job_continues_unread_reports_without_another_user_request(self):
  from app.services.ams import sync_jobs
  from app.services.ams.active_sessions import ActiveSessionStore
  store=ActiveSessionStore();await store.retain(self.sid,{'client':SimpleNamespace(is_closed=False,aclose=AsyncMock())},AsyncMock())
  calls=[];done=asyncio.Event()
  async def sync(*args):calls.append(1);done.set() if len(calls)==3 else None;return {'pendingReports':max(0,3-len(calls))}
  with patch.object(sync_jobs,'active_ams_sessions',store),patch.object(sync_jobs,'begin_sync'),patch.object(sync_jobs,'sync_authenticated_records',sync):
   await sync_jobs.enqueue_sync(self.db,self.sid);await asyncio.wait_for(done.wait(),1)
  self.assertEqual(len(calls),3);await store.close_all()

 async def test_fifty_progress_chunks_keep_first_data_fast_and_reduce_full_document_checkpoints(self):
  from app.services.ams.sync_service import sync_authenticated_records
  from app.services.ams import sync_service
  from unittest.mock import MagicMock
  original=sync_service.store_academic_rows;writes=[]
  def save(*args,**kwargs):writes.append(len(args[2].get('results',[])));return original(*args,**kwargs)
  async def collect(portal,adapter,on_progress):
   output={'summary':[],'records':[],'results':[],'modules':[],'notes':[],'pendingPages':0}
   for index in range(50):output['results'].append({'courseCode':'CS'+str(100+index),'testMark1':'20'});on_progress(output)
   return output
  async def source(*args,**kwargs):return {'modules':[],'registeredCourses':[],'notes':[]}
  service=MagicMock();service.sync_timetable=AsyncMock(return_value={'inserted':0})
  with patch.object(sync_service,'TimetableService',return_value=service),patch.object(sync_service,'collect_academic_pages',collect),patch.object(sync_service,'collect_source_modules',source),patch.object(sync_service,'store_academic_rows',save):
   await sync_authenticated_records(self.db,self.sid,{},ADAPTER,{})
  self.assertEqual(writes[0],1);self.assertEqual(writes[-1],50);self.assertLessEqual(len(writes),3);self.assertEqual(len(self.db.users.find_one({'_id':ObjectId(self.sid)})['results']),50)
 async def test_inactive_student_records_do_not_receive_late_source_updates(self):
  self.db.users.update_one({'_id':ObjectId(self.sid)},{'$set':{'active':False}})
  self.assertEqual(store_academic_rows(self.db,self.sid,{'results':[{'courseCode':'CS101','grade':'A'}]})['results'],0)
 async def test_budgeted_ancillary_modules_accumulate_until_every_discovered_page_was_read(self):
  from app.services.ams.source_modules import collect_source_modules
  def handle(req):
   return httpx.Response(200,text='<table><tr><th>Fee Name</th><th>Amount</th></tr><tr><td>'+req.url.path+'</td><td>100</td></tr></table>',headers={'content-type':'text/html'})
  async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
   portal={'client':client,'url':BASE+'/Default.aspx','dashboard_html':''.join(f'<a href="Fees{i}.aspx">Fees</a>' for i in range(30))}
   first=await collect_source_modules(portal,ADAPTER);self.assertTrue(any(row['status']=='not-loaded' for row in first['modules']))
   portal.pop('_ams_view_cache',None);second=await collect_source_modules(portal,ADAPTER);self.assertEqual(len(second['fees']),30);self.assertFalse(any(row['status']=='not-loaded' for row in second['modules']))

 async def test_secondary_admission_wait_expires_inside_the_durable_lease(self):
  from app.services import secondary_results as secondary
  timeout=asyncio.timeout
  with patch.object(secondary,'slots',asyncio.Semaphore(0)),patch.object(secondary.asyncio,'timeout',side_effect=lambda _:timeout(.02)),patch.object(secondary,'fetch_results',new=AsyncMock()) as fetch:
   await queue_secondary(self.db,self.sid,'vtu00000');await _tasks[self.sid];self.assertEqual(fetch.await_count,0)
  self.assertEqual(self.db.users.find_one({'_id':ObjectId(self.sid)})['secondaryResultsSync']['state'],'unavailable')
