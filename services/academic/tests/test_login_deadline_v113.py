import asyncio
import unittest
from unittest.mock import AsyncMock, MagicMock, patch
from fastapi import HTTPException
from app.routes.portal_login import LoginInput, ChallengeInput, session, challenge


class LoginDeadlineTests(unittest.IsolatedAsyncioTestCase):
 async def test_slow_signin_is_cancelled_before_the_proxy_deadline(self):
  cancelled=asyncio.Event()
  async def slow(*args):
   try:await asyncio.sleep(10)
   finally:cancelled.set()
  real_wait_for=asyncio.wait_for
  async def short_deadline(work,timeout):
   self.assertEqual(timeout,35)
   return await real_wait_for(work,.01)
  with patch('app.routes.portal_login._session',side_effect=slow),patch('app.routes.portal_login.asyncio.wait_for',side_effect=short_deadline):
   with self.assertRaises(HTTPException) as result:await session(LoginInput(owner='a'*64,username='fictional',password='synthetic'),MagicMock())
   self.assertEqual(result.exception.status_code,503)
   self.assertTrue(cancelled.is_set())

 async def test_slow_challenge_is_cancelled_without_starting_login(self):
  real_wait_for=asyncio.wait_for
  async def short_deadline(work,timeout):
   self.assertEqual(timeout,15)
   return await real_wait_for(work,.01)
  async def slow(*args):await asyncio.sleep(10)
  with patch('app.routes.portal_login.prepare_challenge',side_effect=slow),patch('app.routes.portal_login.asyncio.wait_for',side_effect=short_deadline),patch('app.routes.portal_login.AmsAdapter') as adapter:
   with self.assertRaises(HTTPException) as result:await challenge(ChallengeInput(owner='a'*64))
   self.assertEqual(result.exception.status_code,502);adapter.assert_not_called()
