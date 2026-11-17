import unittest
from unittest.mock import AsyncMock,MagicMock,patch
from fastapi import HTTPException
from app.routes.portal_login import LoginInput,session

class FreshChallengeTests(unittest.IsolatedAsyncioTestCase):
 async def test_fresh_login_always_prepares_a_browser_challenge_before_credentials_are_used(self):
  challenge={'challengeId':'fresh-session-fixture-12345','requiresCaptcha':False,'display':''}
  with patch('app.routes.portal_login.prepare_challenge',new_callable=AsyncMock,return_value=challenge),patch('app.routes.portal_login.take_challenge',new_callable=AsyncMock) as take,patch('app.routes.portal_login.AmsAdapter') as adapter:
   result=await session(LoginInput(owner='a'*64,username='fixture',password='synthetic',requireChallenge=True),db=MagicMock())
   self.assertTrue(result['verificationRequired']);take.assert_not_awaited();adapter.assert_not_called()
 async def test_missing_answer_does_not_attempt_upstream_login_and_closes_consumed_client(self):
  client=MagicMock(aclose=AsyncMock())
  with patch('app.routes.portal_login.take_challenge',new_callable=AsyncMock,return_value={'client':client,'requiresCaptcha':True}),patch('app.routes.portal_login.AmsAdapter') as adapter:
   with self.assertRaises(HTTPException) as error:
    await session(LoginInput(owner='a'*64,username='fixture',password='synthetic',challengeId='fresh-session-fixture-12345',answer='  '),db=MagicMock())
   self.assertEqual(error.exception.status_code,400);adapter.assert_not_called();client.aclose.assert_awaited_once()
