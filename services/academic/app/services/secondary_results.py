"""Explicit secondary results connector. Never uses or receives an AMS password."""
import asyncio
import re
import secrets
from datetime import datetime,timezone
from urllib.parse import urljoin,urlsplit,parse_qsl
from bson import ObjectId
from bs4 import BeautifulSoup
import httpx
from app.services.ams.academic_pages import parse_academic_page
from app.services.ams.content_version import publish_content_version

DEFAULT_URL='https://results.veltech.edu.in/Stulogin/Parent/Login.htm'
_tasks={};slots=asyncio.Semaphore(3)

def source_url(value):
    p=urlsplit(value)
    if p.scheme!='https' or p.hostname!='results.veltech.edu.in' or p.port not in (None,443) or p.username or p.password or p.query or p.fragment or not p.path.lower().endswith(('.htm','.html','.aspx')) or '%' in p.path or '..' in p.path or '\\' in p.path:raise ValueError('Use an HTTPS login page on results.veltech.edu.in.')
    return value

async def fetch_results(principal,login_url=DEFAULT_URL,client_factory=httpx.AsyncClient):
    source_url(login_url)
    if not re.fullmatch(r'vtu[0-9]{3,12}',principal,re.I):raise ValueError('A verified university identifier is required.')
    root=login_url.rsplit('/',1)[0]+'/'
    async def read(client,url,method='GET',data=None):
        if not url.startswith(root) or urlsplit(url).hostname!='results.veltech.edu.in':raise ValueError('The secondary portal left its approved source directory.')
        async with client.stream(method,url,data=data,follow_redirects=False,timeout=10) as response:
            if response.status_code in {301,302,303}:
                target=urljoin(url,response.headers.get('location',''))
                if target==url:raise ValueError('Invalid secondary results redirect.')
                return None,target
            if response.status_code!=200:raise ValueError('Secondary results are temporarily unavailable.')
            content=bytearray()
            async for chunk in response.aiter_bytes():
                content.extend(chunk)
                if len(content)>2_000_000:raise ValueError('Secondary results page exceeds the supported size.')
            return content.decode(response.encoding or 'utf-8',errors='replace'),None
    async with client_factory(headers={'User-Agent':'Mozilla/5.0 VeltechMiniAMS/2.2.0','Accept':'text/html'},follow_redirects=False,timeout=10) as client:
        login,redirect=await read(client,login_url)
        if redirect or login is None:raise ValueError('The secondary login moved. Ask an authorized operator to update its source URL.')
        soup=BeautifulSoup(login,'html.parser');forms=[f for f in soup.find_all('form') if f.find('input',attrs={'name':'username'})]
        if len(forms)!=1 or forms[0].find('input',attrs={'type':'password'}):raise ValueError('The secondary portal login changed. Open the official portal to continue.')
        form=forms[0];action=urljoin(login_url,form.get('action',''))
        if str(form.get('method','')).lower()!='post' or not action.startswith(root) or urlsplit(action).path.rsplit('/',1)[-1].lower()!='validation.aspx':raise ValueError('Unsupported secondary results login form.')
        html,target=await read(client,action,'POST',{'username':principal})
        for _ in range(3):
            if not target:break
            html,target=await read(client,target)
        if target or not html:raise ValueError('Secondary results could not be opened safely.')
        document=BeautifulSoup(html,'html.parser');visible=document.get_text(' ',strip=True)
        identities={v.lower() for v in re.findall(r'\bVTU[0-9]{3,12}\b',visible,re.I)}
        if identities!={principal.lower()}:raise ValueError('The secondary portal did not confirm this student identity. Saved AMS records were retained.')
        output=[];pages=[html];seen=set();pending=[(html,action)]
        # Read linked history rather than silently stopping after three terms.
        # Only read-only labelled result links inside the approved directory qualify.
        while pending and len(seen)<24:
            source,current_url=pending.pop(0)
            for anchor in BeautifulSoup(source,'html.parser').find_all('a',href=True):
                target=urljoin(current_url,anchor['href']);parts=urlsplit(target)
                if not target.startswith(root) or target in seen or parts.fragment or not parts.path.lower().endswith('.aspx') or not re.search(r'result|marks|grade',anchor.get_text(' ',strip=True)+' '+parts.path,re.I) or re.search(r'delete|edit|save|logout|print|download|payment|submit',target,re.I):continue
                if any(key.lower() not in {'semester','sem','year','type','exam','page'} or not re.fullmatch(r'[A-Za-z0-9_. -]{1,30}',value) for key,value in parse_qsl(parts.query)):continue
                seen.add(target)
                try:page,moved=await read(client,target)
                except (ValueError,httpx.HTTPError):continue
                if page and not moved:
                    owners={v.lower() for v in re.findall(r'\bVTU[0-9]{3,12}\b',BeautifulSoup(page,'html.parser').get_text(' ',strip=True),re.I)}
                    if owners and owners!={principal.lower()}:continue
                    pages.append(page);pending.append((page,target))
                if len(seen)>=24:break
        now=datetime.now(timezone.utc).isoformat()
        for page in pages:
            for row in parse_academic_page(page,[principal])['results']:
                value={**row,'source':'results-portal','sourceUrl':login_url,'sourceUpdatedAt':now,'sourceReport':'Secondary university results'}
                if value not in output:output.append(value)
        if not output:raise ValueError('No supported labelled result table was returned. Open the secondary portal or retry later; saved AMS records were retained.')
        return output[:4000]

async def queue_secondary(db,sid,principal,login_url=DEFAULT_URL):
    source_url(login_url)
    user=db.users.find_one({'_id':ObjectId(sid),'role':'student','active':True})
    if not user or str(user.get('portalVerifiedPrincipal','')).lower()!=principal.lower():raise ValueError('The secondary request does not match the verified AMS owner.')
    if len(_tasks)>=100 and sid not in _tasks:raise ValueError('The secondary source is busy. Retry shortly.')
    if sid in _tasks:return {'queued':True,'alreadyRunning':True}
    previous=user.get('secondaryResultsSync',{});now=datetime.now(timezone.utc)
    try:
        recent=datetime.fromisoformat(previous.get('attemptedAt',''))
        if (now-recent).total_seconds()<60:return {'queued':False,'retryAfter':60,'message':'The secondary source was checked recently.'}
    except (ValueError,TypeError):pass
    token=secrets.token_hex(16);attempt=now.isoformat()
    metadata=db.timetable_metadata.find_one({'studentId':sid}) or {};primary=metadata.get('amsSync',{})
    own_sync=primary.get('state')!='syncing' and (not primary.get('lastSuccessAt') or primary.get('state')=='failed' or primary.get('source')=='results-portal')
    db.users.update_one({'_id':ObjectId(sid)},{'$set':{'secondaryResultsSync':{'state':'syncing','attemptedAt':attempt,'sourceUrl':login_url}}})
    if own_sync:db.timetable_metadata.update_one({'studentId':sid},{'$set':{'amsSync.state':'syncing','amsSync.lastAttemptAt':attempt,'amsSync.source':'results-portal','amsSync.secondaryJob':token,'amsSync.message':'AMS needs reconnection. Checking secondary results; attendance and timetable remain from AMS.'}},upsert=True)
    async def run():
        message='Secondary published results updated. AMS remains the source for attendance, timetable and internal reports.';state='available'
        try:
            async with slots:
                async with asyncio.timeout(45):rows=await fetch_results(principal,login_url)
            old=user.get('secondaryResults',[]);keys=lambda row:(row.get('courseCode'),row.get('semester'),row.get('resultType'),row.get('examinationSession'))
            merged={keys(row):row for row in old}
            for row in rows:merged[keys(row)]=row
            db.users.update_one({'_id':ObjectId(sid)},{'$set':{'secondaryResults':list(merged.values())[-4000:]}})
            publish_content_version(db,sid)
        except asyncio.CancelledError:
            state='unavailable';message='The secondary results check was interrupted. Saved AMS data is retained.'
            raise
        except Exception:
            state='unavailable';message='The secondary results source could not return supported records. Saved AMS data is retained; reconnect AMS or open the official results portal.'
        finally:
            db.users.update_one({'_id':ObjectId(sid)},{'$set':{'secondaryResultsSync':{'state':state,'attemptedAt':attempt,'message':message,'sourceUrl':login_url}}})
            if own_sync:db.timetable_metadata.update_one({'studentId':sid,'amsSync.secondaryJob':token},{'$set':{'amsSync.state':'partial','amsSync.message':message},'$unset':{'amsSync.secondaryJob':1}})
            _tasks.pop(sid,None)
    _tasks[sid]=asyncio.create_task(run())
    return {'queued':True,'source':'results-portal','message':'Checking secondary results. Other academic records remain from AMS.'}
