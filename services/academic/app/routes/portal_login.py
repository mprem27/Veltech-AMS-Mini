"""Internal manual AMS sign-in. Passwords and challenge answers are never persisted."""
import asyncio
import hashlib
import secrets
import logging
import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from pymongo.errors import DuplicateKeyError
from app.config.database import get_db
from app.routes.campus_bridge import require_service
from app.services.ams.manual_session import prepare_challenge,take_challenge
from app.services.ams.ams_adapter import AmsAdapter,AmsAuthenticationError,AmsCaptchaError
from app.services.ams.source_diagnostics import describe_failure
from app.services.ams.login_admission import SourceLoginBusy,source_login_admission
from app.security.jwt import create_access_token
from app.security.password import hash_password
from app.utils.dates import utc_now
from app.services.ams.sync_status import begin_sync,fail_sync,read_sync_status
from app.services.ams.active_sessions import active_ams_sessions
from app.services.ams.sync_jobs import enqueue_sync
from app.college.parser import parse_ams_profile
from app.services.student_service import StudentService
from app.services.ams.sync_status import report_module

router=APIRouter(prefix='/campus/portal-login',tags=['internal-campus'],dependencies=[Depends(require_service)])
class ChallengeInput(BaseModel):
    model_config=ConfigDict(extra='forbid')
    owner:str=Field(min_length=32,max_length=128,pattern=r'^[A-Za-z0-9_-]+$')
class LoginInput(ChallengeInput):
    requireChallenge:bool=False
    challengeId:str|None=Field(default=None,min_length=20,max_length=100)
    username:str=Field(min_length=1,max_length=100)
    password:str=Field(min_length=1,max_length=200)
    answer:str=Field(default='',max_length=30)

def challenge_failure(error):
    issue = describe_failure(error)
    status = issue['status']
    logging.getLogger(__name__).warning('AMS sign-in failure: category=%s phase=%s status=%s', issue['category'], issue['phase'], status)
    if status==403:
        return HTTPException(503,'The college portal is refusing this server connection. Please try again later or contact the app administrator.',headers={'Retry-After':'60'})
    if status==429:
        return HTTPException(503,'The college portal is busy. Please wait a minute before signing in again.',headers={'Retry-After':'60'})
    if isinstance(error,(TimeoutError,httpx.TimeoutException)):
        return HTTPException(504,'The college portal took too long to respond. Please retry shortly.')
    if issue['category']=='upstream_unavailable':
        return HTTPException(502,'The college portal is temporarily unavailable. Please try again shortly.')
    if isinstance(error,httpx.RequestError):
        return HTTPException(503,'The college portal could not be reached securely. Please retry later or contact the app administrator.')
    return HTTPException(502,'The official college CAPTCHA could not be prepared. Reload and try again shortly.')


@router.post('/challenge')
async def challenge(body:ChallengeInput):
    try:return await asyncio.wait_for(prepare_challenge('browser:'+body.owner),15)
    except SourceLoginBusy:raise
    except Exception as error:raise challenge_failure(error) from None

def resolve_portal_student(db,principal,profile):
    users=db.users
    users.create_index('portalVerifiedPrincipal',unique=True,sparse=True)
    existing=users.find_one({'portalVerifiedPrincipal':principal})
    if existing:
        if existing.get('role')!='student' or not existing.get('active'):raise HTTPException(403,'An active student workspace is required.')
        return existing
    if users.find_one({'portalUsername':principal,'portalVerifiedPrincipal':{'$exists':False}}):raise HTTPException(409,'An existing workspace needs password-verified migration before AMS sign-in can use it.')
    alias='ams-'+hashlib.sha256(principal.encode()).hexdigest()+'@portal.invalid'
    now=utc_now()
    user={'email':alias,'emailIsInternalAlias':True,'name':str(profile.get('name') or 'Student')[:120],'role':'student','active':True,'portalUsername':principal,'portalVerifiedPrincipal':principal,'portalPrincipalVerifiedAt':now,'passwordHash':hash_password(secrets.token_urlsafe(40)),'source':'ams','createdAt':now,'updatedAt':now}
    try:user['_id']=users.insert_one(user).inserted_id
    except DuplicateKeyError:
        user=users.find_one({'portalVerifiedPrincipal':principal})
        if not user:raise HTTPException(409,'The portal workspace could not be linked safely.')
    return user

@router.post('/session')
async def session(body:LoginInput,db=Depends(get_db)):
    try:return await asyncio.wait_for(_session(body,db),35)
    except TimeoutError:raise HTTPException(503,'The college portal is taking too long to respond. Saved records remain available.')

async def _session(body:LoginInput,db):
    challenge_id=body.challengeId
    if not challenge_id:
        try:challenge=await prepare_challenge('browser:'+body.owner)
        except SourceLoginBusy:raise
        except Exception as error:raise challenge_failure(error) from None
        # Primary sign-in always needs an official, browser-answered CAPTCHA.
        if challenge.get('requiresCaptcha') is not True:
            raise HTTPException(502,'The university CAPTCHA could not be loaded. Reload and try again.')
        return {'verificationRequired':True,'challenge':challenge}
    adapter=None;prepared=None;portal=None;sid=None;retained=False
    try:
        async with source_login_admission.slot():
            try:prepared=await take_challenge('browser:'+body.owner,challenge_id)
            except ValueError as error:raise HTTPException(409,str(error))
            if prepared.get('requiresCaptcha') is not True:
                raise HTTPException(409,'Load a fresh university CAPTCHA and try again.')
            if not body.answer.strip():
                raise HTTPException(400,'Enter the university CAPTCHA. Load a fresh challenge and retry.')
            adapter=AmsAdapter()
            portal=await adapter.login(body.username.strip(),body.password,captcha=body.answer,prepared=prepared)
        profile=parse_ams_profile(portal.get('dashboard_html',''))
        if not profile.get('name'):profile=await adapter.get_student_profile(portal)
        if not profile or not profile.get('name'):raise HTTPException(502,'AMS did not return a supported student profile. No account was created.')
        principal=str(portal.get('portalUsername') or portal.get('username') or '').strip()
        if not principal:raise HTTPException(502,'AMS did not confirm the authenticated student identity.')
        student=resolve_portal_student(db,principal,profile);sid=str(student['_id'])
        StudentService(db)._save_ams_profile(sid,profile)
        portal['_initial_profile']=profile
        retained=await active_ams_sessions.retain(sid,portal,adapter)
        if retained:
            await enqueue_sync(db,sid,initial=True)
            report_module(db,sid,'profile','available',record_count=1)
        else:
            begin_sync(db,sid)
            fail_sync(db,sid,'The AMS refresh service is busy. Your verified sign-in is complete; reconnect later to refresh records.')
        status=read_sync_status(db,sid)
        return {'token':create_access_token(sid,'student'),'user':{'id':sid,'email':student['email'],'name':profile['name'],'emailIsInternalAlias':bool(student.get('emailIsInternalAlias'))},'portalPrincipal':principal,'profile':{key:profile[key] for key in ('name','department','branch') if profile.get(key)},'source':'ams-manual-login','partial':status['state']!='idle','syncPending':retained,'refreshAvailable':retained,'amsSessionExpiresIn':(await active_ams_sessions.capability(sid))['expiresInSeconds'] if retained else 0,'notes':[] if retained else [status['message']],'syncStatus':status}

    except HTTPException:
        if sid:fail_sync(db,sid,'AMS sign-in sync could not complete. Previous records retained.')
        raise
    except AmsCaptchaError:raise HTTPException(400,'AMS did not accept the CAPTCHA. Load a fresh code and retry.') from None
    except AmsAuthenticationError:raise HTTPException(400,'AMS did not accept the login or CAPTCHA. Load a fresh challenge and retry.') from None
    except (httpx.HTTPError, TimeoutError) as error:
        if isinstance(error, httpx.HTTPStatusError) and error.response.status_code == 401 and getattr(error, 'ams_phase', None) == 'submit':
            raise HTTPException(400, 'AMS did not accept your username or password.') from None
        raise challenge_failure(error) from None
    except Exception:
        if sid:fail_sync(db,sid,'AMS sign-in sync could not complete. Previous records retained.')
        raise HTTPException(502,'AMS sign-in could not be completed. Existing records were retained.')
    finally:
        if portal and not retained:
            try:await asyncio.wait_for(adapter.logout(portal),2)
            except Exception:pass
        elif not portal and prepared:
            try:await asyncio.wait_for(prepared['client'].aclose(),2)
            except Exception:pass
