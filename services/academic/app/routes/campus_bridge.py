import secrets
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from app.config.database import get_db
from app.config.settings import settings
from app.services.campus_bridge import campus_session, bind_verified_account

router = APIRouter(prefix='/campus/bridge', tags=['internal-campus'])

def require_service(x_campus_service_key: str = Header(default='')):
    configured = settings.campus_service_key
    if len(configured) < 64 or not secrets.compare_digest(x_campus_service_key.encode('utf-8'), configured.encode('utf-8')):
        raise HTTPException(403, 'Internal campus service authentication required.')

class CampusIdentity(BaseModel):
    model_config = ConfigDict(extra='forbid')
    campusId: str = Field(pattern=r'^[a-f0-9]{24}$')
    email: str = Field(min_length=3, max_length=200, pattern=r'^[^\s@]+@[^\s@]+\.[^\s@]+$')
    name: str = Field(min_length=1, max_length=120)
    department: str = Field(default='', max_length=120)

class VerifiedBinding(CampusIdentity):
    academicId: str = Field(pattern=r'^[a-f0-9]{24}$')

@router.post('/session', dependencies=[Depends(require_service)])
def session(body: CampusIdentity, db=Depends(get_db)):
    return campus_session(db, body.model_dump())

@router.post('/bind', dependencies=[Depends(require_service)])
def bind(body: VerifiedBinding, db=Depends(get_db)):
    return bind_verified_account(db, body.model_dump())

class AdminIdentity(BaseModel):
    model_config=ConfigDict(extra='forbid')
    campusAdminId:str=Field(pattern=r'^[a-f0-9]{24}$')
    name:str=Field(min_length=1,max_length=120)

@router.post('/admin-session',dependencies=[Depends(require_service)])
def admin_session(body:AdminIdentity,db=Depends(get_db)):
    from app.security.jwt import create_access_token
    from app.security.password import hash_password
    from app.utils.dates import utc_now
    import hashlib
    from pymongo.errors import DuplicateKeyError
    db.users.create_index('campusAdminId',unique=True,sparse=True)
    user=db.users.find_one({'campusAdminId':body.campusAdminId})
    if not user:
        now=utc_now();user={'campusAdminId':body.campusAdminId,'email':'admin-'+hashlib.sha256(body.campusAdminId.encode()).hexdigest()+'@campus.invalid','name':body.name,'role':'admin','active':True,'passwordHash':hash_password(secrets.token_urlsafe(40)),'createdAt':now,'updatedAt':now}
        try:user['_id']=db.users.insert_one(user).inserted_id
        except DuplicateKeyError:user=db.users.find_one({'campusAdminId':body.campusAdminId})
    if not user or user.get('role')!='admin' or not user.get('active'):raise HTTPException(403,'The internal academic administration workspace is disabled.')
    return {'token':create_access_token(str(user['_id']),'admin'),'user':{'id':str(user['_id']),'name':user.get('name'),'role':'admin'}}


class SecondaryResultInput(BaseModel):
    model_config=ConfigDict(extra='forbid')
    academicId:str=Field(pattern=r'^[a-f0-9]{24}$')
    principal:str=Field(pattern=r'^[Vv][Tt][Uu][0-9]{3,12}$')
    loginUrl:str=Field(default='https://results.veltech.edu.in/Stulogin/Parent/Login.htm',max_length=1500)

@router.post('/secondary-results',dependencies=[Depends(require_service)])
async def secondary_results(body:SecondaryResultInput,db=Depends(get_db)):
    from app.services.secondary_results import queue_secondary
    try:return await queue_secondary(db,body.academicId,body.principal,body.loginUrl)
    except ValueError as error:raise HTTPException(400,str(error))


class AccountPurge(BaseModel):
    model_config=ConfigDict(extra='forbid')
    campusId:str=Field(pattern=r'^[a-f0-9]{24}$')
    academicId:str=Field(pattern=r'^[a-f0-9]{24}$')
    portalPrincipal:str|None=Field(default=None,pattern=r'^[Vv][Tt][Uu][0-9]{3,12}$')

@router.post('/purge-account',dependencies=[Depends(require_service)])
async def purge_account(body:AccountPurge,db=Depends(get_db)):
    from bson import ObjectId
    identity={'_id':ObjectId(body.academicId)}
    user=db.users.find_one(identity)
    if not user:return {'deleted':True}
    binding=user.get('campusUserId')
    if binding is not None:
        # A different explicit owner is never overridden by portal or email data.
        if binding!=body.campusId:raise HTTPException(409,'Academic workspace ownership does not match.')
        own={**identity,'campusUserId':body.campusId}
    else:
        # Direct AMS login predates campusUserId binding. Both services must hold
        # the same upstream-verified principal AND the same academic object ID.
        # An email match, portalUsername or caller-selected ID is insufficient.
        principal=user.get('portalVerifiedPrincipal')
        if user.get('role')!='student' or not user.get('portalPrincipalVerifiedAt') or not isinstance(principal,str) or not body.portalPrincipal or principal.casefold()!=body.portalPrincipal.casefold():
            raise HTTPException(409,'Academic workspace ownership does not match.')
        own={**identity,'campusUserId':None,'role':'student','portalVerifiedPrincipal':principal,'portalPrincipalVerifiedAt':user['portalPrincipalVerifiedAt']}
    # Disable only the verified record before waiting for source-job cancellation.
    if not db.users.update_one(own,{'$set':{'active':False}}).matched_count:
        raise HTTPException(409,'Academic workspace ownership changed. Retry deletion.')
    from app.services.ams.active_sessions import active_ams_sessions
    await active_ams_sessions.revoke(body.academicId)
    # Recheck after the await: a changed owner must never lose private records.
    if not db.users.find_one(own):
        if not db.users.find_one(identity):return {'deleted':True}
        raise HTTPException(409,'Academic workspace ownership changed. Retry deletion.')
    for collection in ('notifications','push_subscriptions','refresh_tokens'):
        db[collection].delete_many({'studentId':body.academicId})
    if not db.users.delete_one(own).deleted_count:
        raise HTTPException(409,'Academic workspace ownership changed. Retry deletion.')
    return {'deleted':True}
