"""Fictional regressions for portal layouts inspected in November 2026."""
import asyncio
import unittest
from urllib.parse import parse_qs
import httpx
from app.services.ams.academic_pages import parse_academic_page,discover_academic_pages
from app.services.ams.report_views import report_choices,report_payload,iter_read_only_reports
from app.college.parser import parse_ams_profile

BASE='https://ams.veltech.edu.in'
GRID='<table><tr><th>Date</th><th>HR 1</th><th>HR 2</th></tr><tr><td>15-10-2026</td><td>CS101(P)</td><td>CS101(A)</td></tr></table>'

def results_form(selected='Nov.2025',mode=1):
    options=''.join(f'<option value="{v}" '+('selected' if v==selected else '')+f'>{v}</option>' for v in ['May.2025','Nov.2025'])
    radios=''
    for n,label in [(1,'Regular'),(2,'Arrear'),(3,'Revaluation')]:
        handler=f"javascript:setTimeout('__doPostBack(\\'ctl00$MainContent$RadioButton{n}\\',\\'\\')', 0)"
        state='checked' if n==mode else 'onclick="'+handler+'"'
        radios+=f'<input type="radio" id="MainContent_RadioButton{n}" name="ctl00$MainContent$group1" value="RadioButton{n}" {state}><label for="MainContent_RadioButton{n}">{label}</label>'
    return f'''<form method="post" action="SemesterMark.aspx"><input type="hidden" name="__VIEWSTATE" value="fictional"><input type="hidden" name="__EVENTVALIDATION" value="fictional"><select name="ctl00$MainContent$YoPList" onchange="javascript:setTimeout('__doPostBack(\\'ctl00$MainContent$YoPList\\',\\'\\')', 0)">{options}</select>{radios}</form>'''

class CoverageTests(unittest.TestCase):
    def test_matrix_remains_readable_without_summary_and_never_invents_summary(self):
        data=parse_academic_page(GRID+'<h3>Course-wise Percentage Summary</h3><p>No percentage records found.</p>')
        self.assertEqual(data['summary'],[])
        self.assertEqual([r['status'] for r in data['records']],['present','absent'])
        self.assertEqual(data['records'][0]['subjectName'],'')

    def test_matrix_fallback_rejects_conflicting_css_and_invalid_dates(self):
        self.assertEqual(len(parse_academic_page(GRID.replace('<td>CS101(A)</td>','<td class="present">CS101(A)</td>'))['records']),1)
        self.assertEqual(parse_academic_page(GRID.replace('15-10-2026','32-10-2026'))['records'],[])

    def test_model_lab_card_does_not_clobber_ordinary_lab_or_its_maximum(self):
        def card(title,value):
            return '<div class="marks-card"><div class="section-title">'+title+'</div><table><tr><th>Course Code</th><th>Lab Mark (out of 40)</th></tr><tr><td>CS101</td><td>'+value+'</td></tr></table></div>'
        rows=parse_academic_page(card('Model Lab Marks','18')+card('Lab Marks','35'))['results']
        self.assertEqual(len(rows),2)
        self.assertEqual(rows[0]['modelLabMark'],'18')
        self.assertEqual(rows[0]['modelLabMarkMax'],'40')
        self.assertEqual(rows[1]['labMark'],'35')

    def test_checked_radio_without_handler_remains_an_available_read_only_mode(self):
        html=results_form()
        choices=report_choices(html,BASE+'/SemesterMark.aspx')
        self.assertEqual(len(choices),6)
        self.assertEqual({c['resultType'] for c in choices},{'Regular','Arrear','Revaluation'})
        self.assertIsNotNone(report_payload(html,BASE+'/SemesterMark.aspx','May.2025','Regular'))
        self.assertEqual(report_payload(html,BASE+'/SemesterMark.aspx','May.2025','Regular')['__EVENTTARGET'],'ctl00$MainContent$YoPList')
        self.assertEqual(report_payload(html,BASE+'/SemesterMark.aspx','May.2025','Arrear')['__EVENTTARGET'],'ctl00$MainContent$RadioButton2')

    def test_source_mentor_contact_and_personnel_link_are_supported(self):
        profile=parse_ams_profile('<span id="MainContent_MentorNamelbl">Fictional Advisor</span><span id="MainContent_Mentornolbl">0000000000</span>')
        self.assertEqual(profile,{'mentorName':'Fictional Advisor','mentorPhone':'0000000000'})
        self.assertEqual(discover_academic_pages('<a href="Default.aspx">Personnel Information</a>',include_modules=True),[{'url':BASE+'/Default.aspx','kind':'profile'}])

class ReportCoverageTests(unittest.IsolatedAsyncioTestCase):
    async def test_matrix_refresh_identifies_missing_totals_instead_of_reusing_old_totals(self):
        from types import SimpleNamespace
        from app.services.ams.academic_pages import collect_academic_pages
        value=await collect_academic_pages({'client':object(),'url':BASE+'/StudentAttendance.aspx','dashboard_html':GRID},SimpleNamespace())
        self.assertTrue(value['attendanceSummaryMissing'])
        self.assertEqual(len(value['records']),2)

    async def test_selected_radio_does_not_stop_later_months_and_modes(self):
        calls=[]
        def handle(req):
            fields=parse_qs(req.content.decode())
            month=fields['ctl00$MainContent$YoPList'][0]
            mode=int(fields['ctl00$MainContent$group1'][0][-1])
            calls.append((month,mode))
            return httpx.Response(200,text=results_form(month,mode),headers={'content-type':'text/html'})
        async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
            first=httpx.Response(200,text=results_form(),request=httpx.Request('GET',BASE+'/SemesterMark.aspx'))
            session={'client':client}
            async for view in iter_read_only_reports(session,first,object(),[0],asyncio.get_running_loop().time()+10):
                view.extensions['ams_report_validated']=True
        self.assertEqual(len(set(calls)),6)
        self.assertEqual(session['_ams_report_pending'][BASE+'/SemesterMark.aspx'],0)

    async def test_latest_assessment_is_first_and_rechecked_inside_history_cooldown(self):
        calls=[]
        def form(selected='0'):
            options=''.join(f'<option value="{v}" '+('selected' if v==selected else '')+f'>{v}</option>' for v in ['0','SS2324','WS2526','SS2627'])
            return '<form method="post" action="Marks.aspx"><input type="hidden" name="__VIEWSTATE" value="fixture"><input type="hidden" name="__EVENTVALIDATION" value="fixture"><select name="ctl00$MainContent$Semlist">'+options+'</select><input type="submit" name="ctl00$MainContent$Button1" value="Get Marks"></form>'
        def handle(req):
            value=parse_qs(req.content.decode())['ctl00$MainContent$Semlist'][0]
            calls.append(value)
            return httpx.Response(200,text=form(value),headers={'content-type':'text/html'})
        async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
            session={'client':client}
            for run in range(2):
                first=httpx.Response(200,text=form(),request=httpx.Request('GET',BASE+'/Marks.aspx'))
                async for view in iter_read_only_reports(session,first,object(),[0],asyncio.get_running_loop().time()+10):
                    view.extensions['ams_report_validated']=True
                if run==0:self.assertEqual(calls[0],'SS2627');calls.clear()
        self.assertEqual(calls,['SS2627'])

class SavedAttendanceTests(unittest.TestCase):
    def test_missing_summary_retains_history_but_does_not_present_old_totals(self):
        import os
        from pymongo import MongoClient
        from app.services.ams.storage import store_academic_rows
        from app.routes.campus import snapshot
        client=MongoClient('mongodb://127.0.0.1:27017',serverSelectionTimeoutMS=2000)
        db=client['academic_v126_coverage_'+str(os.getpid())]
        try:
            owner=db.users.insert_one({'role':'student','active':True,'amsAttendanceSummary':[{'subjectCode':'CS101','presentCount':9,'totalCount':10}]}).inserted_id
            sid=str(owner)
            store_academic_rows(db,sid,{'records':[{'subjectCode':'CS101','date':'2026-10-15','period':'1','status':'present'}],'attendanceSummaryMissing':True})
            student=db.users.find_one({'_id':owner})
            self.assertEqual(len(student['amsAttendanceSummary']),1)
            self.assertEqual(snapshot(current_user={**student,'id':sid},db=db)['attendanceSummary'],[])
            store_academic_rows(db,sid,{'summary':[{'subjectCode':'CS101','presentCount':10,'totalCount':11}]})
            self.assertFalse(db.users.find_one({'_id':owner})['amsAttendanceSummaryMissing'])
            from app.services.ams.content_version import publish_content_version
            before=publish_content_version(db,sid)
            db.users.update_one({'_id':owner},{'$set':{'phoneNumber':'0000000000'}})
            self.assertNotEqual(before,publish_content_version(db,sid))
        finally:
            client.drop_database(db.name)
            client.close()
