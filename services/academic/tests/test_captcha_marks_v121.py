import unittest
from unittest.mock import patch
import httpx
from app.services.ams.ams_adapter import AmsAdapter, AmsChallengeRequired, parse_login_form, captcha_image_data
from app.services.ams.report_views import report_choices, report_payload
from app.services.ams.academic_pages import parse_academic_page

class CaptchaTests(unittest.IsolatedAsyncioTestCase):
    async def test_primary_manual_session_requires_captcha_and_closes_unusable_client(self):
        from unittest.mock import AsyncMock
        from app.services.ams.manual_session import prepare_challenge
        client=type('Client',(),{'aclose':AsyncMock()})()
        with patch('app.services.ams.manual_session.AmsAdapter.prepare_login',AsyncMock(return_value={'client':client,'requiresCaptcha':False,'challenge':''})):
            with self.assertRaises(AmsChallengeRequired):await prepare_challenge('fixture-no-code')
        client.aclose.assert_awaited_once()

    async def test_repeated_wrong_captcha_answers_never_resolve_a_student_account(self):
        from unittest.mock import AsyncMock, MagicMock
        from fastapi import HTTPException
        from app.routes.portal_login import session, LoginInput
        from app.services.ams.ams_adapter import AmsAuthenticationError
        prepared={'client':MagicMock(aclose=AsyncMock()),'requiresCaptcha':True}
        adapter=MagicMock(login=AsyncMock(side_effect=AmsAuthenticationError()))
        with patch('app.routes.portal_login.take_challenge',AsyncMock(return_value=prepared)), patch('app.routes.portal_login.AmsAdapter',return_value=adapter), patch('app.routes.portal_login.resolve_portal_student') as resolve:
            for attempt in range(4):
                with self.assertRaises(HTTPException) as error:
                    await session(LoginInput(owner='a'*64,username='fixture',password='synthetic',challengeId='fresh-session-fixture-'+str(attempt),answer='WRONG'),db=MagicMock())
                self.assertEqual(error.exception.status_code,400)
            resolve.assert_not_called()
            self.assertEqual(adapter.login.await_count,4)

    async def test_visible_text_and_control_names(self):
        form=parse_login_form('<form action="Validation.aspx"><span class="captcha">AB82CD</span><input name="ctl$user"><input type="password" name="ctl$pass"><input name="ctl$captcha"><input type="hidden" name="nonce" value="test"></form>')
        self.assertEqual(form['challenge'],'AB82CD')
        self.assertEqual(form['captchaField'],'ctl$captcha')
        self.assertEqual(form['usernameField'],'ctl$user')
        self.assertEqual(form['passwordField'],'ctl$pass')
        self.assertEqual(form['fields'],{'nonce':'test'})

    async def test_image_is_loaded_in_same_cookie_client(self):
        calls=[]
        def handle(req):
            calls.append(req.url.path)
            if req.url.path=='/Login.aspx':return httpx.Response(200,text='<form><input name="captcha"><img id="captchaImage" src="/Captcha.ashx"></form>')
            return httpx.Response(200,content=b'\x89PNG\r\n\x1a\nfictional-image',headers={'Content-Type':'image/png'})
        client=httpx.AsyncClient(transport=httpx.MockTransport(handle))
        with patch('app.services.ams.ams_adapter.httpx.AsyncClient',return_value=client):
            prepared=await AmsAdapter().prepare_login()
        self.assertTrue(prepared['challengeImage'].startswith('data:image/png;base64,'))
        self.assertEqual(calls,['/Login.aspx','/Captcha.ashx'])
        await client.aclose()

    async def test_empty_or_foreign_image_challenge_never_submits_credentials(self):
        for markup in ['<form><input name="captcha"><label>CAPTCHA</label></form>', '<form><input name="captcha"><img id="captcha" src="https://foreign.test/code.png"></form>']:
            calls=[]
            def handle(req):
                calls.append(req.method)
                return httpx.Response(200,text=markup)
            client=httpx.AsyncClient(transport=httpx.MockTransport(handle))
            with patch('app.services.ams.ams_adapter.httpx.AsyncClient',return_value=client):
                with self.assertRaises(AmsChallengeRequired):await AmsAdapter().prepare_login()
            self.assertEqual(calls,['GET'])
            self.assertTrue(client.is_closed)

    async def test_image_mime_size_and_form_destination_are_restricted(self):
        for data,mime in [(b'<svg>bad</svg>','image/svg+xml'),(b'not-a-png-file','image/png'),(b'GIF89a'+b'a'*131072,'image/gif')]:
            with self.assertRaises(AmsChallengeRequired):captcha_image_data(data,mime)
        for action in ['https://foreign.test/Validation.aspx','//evil.test/Login.aspx','/Payment.aspx','/Login.aspx?next=bad']:
            with self.assertRaises(AmsChallengeRequired):AmsAdapter()._login_action({'formAction':action})

class MarksTests(unittest.TestCase):
    def test_duplicate_term_labels_keep_distinct_source_values(self):
        html='''<form method="post" action="./Marks.aspx"><input type="hidden" name="__VIEWSTATE" value="test"><input type="hidden" name="__EVENTVALIDATION" value="test"><select name="ctl00$MainContent$Semlist"><option value="1">SS2324</option><option value="100">SS2324</option><option value="archive_winter">SWS2526</option><option value="unsafe/../write">SS2627</option></select><input type="submit" name="ctl00$MainContent$Button1" value="Get Marks"></form>'''
        choices=report_choices(html,'https://ams.veltech.edu.in/Marks.aspx')
        self.assertEqual([(c['value'],c.get('semester')) for c in choices],[('1','SS2324'),('100','SS2324'),('archive_winter','SWS2526')])
        self.assertEqual(report_payload(html,'https://ams.veltech.edu.in/Marks.aspx','100')['ctl00$MainContent$Semlist'],'100')

    def test_additional_explicit_assessment_columns_are_preserved(self):
        html='<h2>Test marks</h2><table><tr><th>Course Code</th><th>Course Name</th><th>Test 4</th><th>Assignment 2</th><th>Lab 3</th></tr><tr><td>CS101</td><td>Computing</td><td>18</td><td>9</td><td>24</td></tr></table>'
        row={key:value for result in parse_academic_page(html)['results'] for key,value in result.items()}
        self.assertEqual((row['testMark4'],row['assignmentMark2'],row['labMark3']),('18','9','24'))
