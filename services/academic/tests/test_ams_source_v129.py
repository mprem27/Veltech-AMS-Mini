import json
import unittest
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
from fastapi import HTTPException
from app.routes.portal_login import LoginInput, session
from app.services.ams.ams_adapter import AmsAdapter, AmsCaptchaError
from app.services.ams.source_diagnostics import describe_failure, probe

LOGIN = """<form method="post" action="/Validation.aspx">
<input type="text" name="username">
<input type="password" name="password">
<input type="text" name="captcha">
<img id="captchaImage" src="/CaptchaImage.ashx">
</form>"""
CREDS = {"owner":"a"*64,"challengeId":"fictional-challenge-for-test","username":"fixture","password":"synthetic","answer":"example"}


class SourceDiagnosticsTests(unittest.IsolatedAsyncioTestCase):
    async def run_probe(self, responses):
        requests = []
        real_client = httpx.AsyncClient

        async def respond(request):
            requests.append((request.method, request.url.path))
            return responses[request.url.path]

        with patch("app.services.ams.ams_adapter.httpx.AsyncClient", side_effect=lambda **kwargs:
                   real_client(transport=httpx.MockTransport(respond), **kwargs)):
            report = await probe()
        return report, requests

    async def test_browser_only_refusal_has_no_source_body_or_secrets(self):
        report, requests = await self.run_probe({
            "/Login.aspx":httpx.Response(403, text="<title>Open in a browser</title>Private synthetic body")
        })
        self.assertEqual(report, {"phase":"login-page","status":403,"category":"upstream_refused","browserOnlyNotice":True})
        self.assertNotIn("Private synthetic body", json.dumps(report))
        self.assertEqual(requests,[("GET","/Login.aspx")])

    async def test_captcha_image_refusal_is_distinguishable(self):
        report, requests = await self.run_probe({
            "/Login.aspx":httpx.Response(200,text=LOGIN),
            "/CaptchaImage.ashx":httpx.Response(403),
        })
        self.assertEqual(report["phase"],"captcha-image")
        self.assertEqual(report["category"],"upstream_refused")
        self.assertEqual(requests, [("GET","/Login.aspx"),("GET","/CaptchaImage.ashx")])

    async def test_allowed_portal_prepares_challenge_without_submitting_credentials(self):
        report, requests = await self.run_probe({
            "/Login.aspx":httpx.Response(200,text=LOGIN),
            "/CaptchaImage.ashx":httpx.Response(200,headers={"Content-Type":"image/png"},content=b"\x89PNG\r\n\x1a\nfixture"),
        })
        self.assertEqual(report, {"category":"ready"})
        self.assertEqual(requests, [("GET","/Login.aspx"),("GET","/CaptchaImage.ashx")])

    async def test_upstream_refusal_on_submit_is_not_invalid_credentials(self):
        adapter = AmsAdapter()
        async def respond(request):
            return httpx.Response(403,text="Open in a browser")
        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
            prepared = {"client":client,"fields":{},"requiresCaptcha":True}
            with self.assertRaises(httpx.HTTPStatusError) as caught:
                await adapter.login("fixture","synthetic",captcha="example",prepared=prepared)
            self.assertEqual(describe_failure(caught.exception),{"phase":"submit","status":403,"category":"upstream_refused"})

    async def test_public_message_distinguishes_explicit_captcha_error(self):
        client = MagicMock(aclose=AsyncMock())
        prepared = {"client":client,"requiresCaptcha":True}
        adapter = MagicMock(login=AsyncMock(side_effect=AmsCaptchaError()))
        with patch("app.routes.portal_login.take_challenge", AsyncMock(return_value=prepared)), patch("app.routes.portal_login.AmsAdapter",return_value=adapter):
            with self.assertRaises(HTTPException) as caught:
                await session(LoginInput(**CREDS),MagicMock())
        self.assertEqual(caught.exception.status_code,400)
        self.assertIn("did not accept the CAPTCHA",caught.exception.detail)
        client.aclose.assert_awaited_once()
