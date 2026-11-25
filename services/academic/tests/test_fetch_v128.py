import unittest
from unittest.mock import patch
from app.services.ams.ams_adapter import parse_login_form
from app.services.ams.source_modules import _partial_rows


class FetchRegression(unittest.TestCase):
    def test_login_uses_clicked_submit_with_hidden_fields(self):
        form = parse_login_form('<form><input type="hidden" name="state" value="abc">'
            '<input name="captcha"><button name="refresh" type="button">Reload</button>'
            '<input name="ctl$Login" type="submit" value="Sign in"></form>')
        self.assertEqual(form['fields'], {'state': 'abc', 'ctl$Login': 'Sign in'})
        self.assertTrue(form['requiresCaptcha'])

    def test_partial_sibling_report_keeps_history_and_adds_new_fields(self):
        saved = [{'reference':'r1','name':'Fee','amount':10}, {'reference':'r2','amount':30}]
        fresh = [{'reference':'r1','status':'Paid'}, {'reference':'r3','amount':50}]
        self.assertEqual(_partial_rows('fees',saved,fresh), [
            {**saved[0], 'status':'Paid'}, saved[1], fresh[1]])
        self.assertEqual(saved[0], {'reference':'r1','name':'Fee','amount':10})

    def test_partial_ambiguous_identity_does_not_replace_old_rows(self):
        saved = [{'reference':'a','name':'One'},{'reference':'a','name':'Two'}]
        self.assertEqual(_partial_rows('fees',saved,[{'reference':'a','amount':60}]),saved)


class ProfileRegression(unittest.IsolatedAsyncioTestCase):
    async def test_named_dashboard_enriches_only_from_own_profile(self):
        import httpx
        from app.services.ams.ams_adapter import AmsAdapter
        base = 'https://ams.veltech.edu.in'
        dashboard = '<span id="MainContent_lblStuname">Example Student</span><a href="PersonalDetails.aspx">Personal details</a>'
        session = {'username':'vtu00000', 'dashboard_html':dashboard, 'url':base+'/Default.aspx'}
        for candidate_id, expected in [('VTU00000', 'Synthetic Branch'), ('VTU11111', None)]:
            async def views(*args):
                html = '<span id="MainContent_lblID">'+candidate_id+'</span><table><tr><td>Branch</td><td>Synthetic Branch</td></tr></table>'
                yield httpx.Response(200, text=html, request=httpx.Request('GET',base+'/PersonalDetails.aspx'))
            with patch('app.services.ams.academic_pages.iter_module_views', views):
                session['client'] = object()
                profile = await AmsAdapter().get_student_profile(session)
            self.assertEqual(profile.get('branch'), expected)
