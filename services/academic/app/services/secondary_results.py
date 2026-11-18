"""Explicit secondary results connector. Never uses or receives an AMS password."""
import asyncio
import re
import secrets
from collections import deque
from datetime import datetime,timezone
from urllib.parse import urljoin,urlsplit,parse_qsl
from bson import ObjectId
from pymongo import ReturnDocument
from app.services.result_merge import published
from bs4 import BeautifulSoup
import httpx
from app.services.ams.academic_pages import parse_academic_page
from app.services.ams.content_version import publish_content_version

DEFAULT_URL='https://results.veltech.edu.in/Stulogin/Parent/Login.htm'
_tasks={};slots=asyncio.Semaphore(3)
class SecondaryRows(list):
    def __init__(self,rows,*,incomplete=False):super().__init__(rows);self.incomplete=incomplete

def source_url(value):
    p=urlsplit(value)
    if p.scheme!='https' or p.hostname!='results.veltech.edu.in' or p.port not in (None,443) or p.username or p.password or p.query or p.fragment or not p.path.lower().endswith(('.htm','.html','.aspx')) or '%' in p.path or '..' in p.path or '\\' in p.path:raise ValueError('Use an HTTPS login page on results.veltech.edu.in.')
    return value

async def fetch_results(principal,login_url=DEFAULT_URL,client_factory=httpx.AsyncClient):
    from types import SimpleNamespace
    from app.services.ams.pagination import iter_table_pages
    source_url(login_url)
    if not re.fullmatch(r'vtu[0-9]{3,12}',principal,re.I):raise ValueError('A verified university identifier is required.')
    root=login_url.rsplit('/',1)[0]+'/'
    def approved(url):
        p=urlsplit(url)
        return url.startswith(root) and p.scheme=='https' and p.hostname=='results.veltech.edu.in' and p.port in (None,443) and not p.username and not p.password and not p.fragment and not re.search(r'%|\\|\.\.',p.path)
    def identity(html,required=False):
        owners={v.lower() for v in re.findall(r'\bVTU[0-9]{3,12}\b',BeautifulSoup(html,'html.parser').get_text(' ',strip=True),re.I)}
        if owners and owners!={principal.lower()} or required and not owners:raise ValueError('The secondary portal did not confirm this student identity.')
    async def read(client,url,method='GET',data=None):
        for redirect in range(5):
            if not approved(url):raise ValueError('The secondary portal left its approved source directory.')
            async with client.stream(method,url,data=data,follow_redirects=False,timeout=10) as response:
                if response.status_code in {301,302,303,307,308}:
                    if response.status_code in {307,308} and method!='GET':raise ValueError('Unsupported secondary login redirect.')
                    target=urljoin(url,response.headers.get('location',''))
                    if target==url or redirect==4:raise ValueError('Invalid secondary results redirect.')
                    url=target;method='GET';data=None;continue
                if response.status_code!=200:raise ValueError('Secondary results are temporarily unavailable.')
                mime=response.headers.get('content-type','text/html').lower()
                if not any(value in mime for value in ['text/html','application/xhtml+xml','text/plain']):raise ValueError('Secondary results did not return HTML.')
                content=bytearray()
                async for chunk in response.aiter_bytes():
                    if len(content)+len(chunk)>2_000_000:raise ValueError('Secondary results page exceeds the supported size.')
                    content.extend(chunk)
                if 'text/plain' in mime and not bytes(content).lstrip().startswith(b'<'):raise ValueError('Secondary results did not return HTML.')
                return httpx.Response(200,content=bytes(content),headers={'content-type':mime},request=response.request)
        raise ValueError('Secondary redirect limit reached.')
    async with client_factory(headers={'User-Agent':'Mozilla/5.0 VeltechMiniAMS/1.2.3','Accept':'text/html'},follow_redirects=False,timeout=10) as client:
        login=await read(client,login_url)
        soup=BeautifulSoup(login.text,'html.parser');forms=[f for f in soup.find_all('form') if f.find('input',attrs={'name':'username'})]
        if len(forms)!=1 or forms[0].find('input',attrs={'type':'password'}):raise ValueError('The secondary portal login changed. Open the official portal to continue.')
        form=forms[0];action=urljoin(str(login.url),form.get('action',''))
        if str(form.get('method','')).lower()!='post' or not approved(action) or urlsplit(action).path.rsplit('/',1)[-1].lower()!='validation.aspx':raise ValueError('Unsupported secondary results login form.')
        fields={node['name']:str(node.get('value','')) for node in form.select('input[type="hidden"][name]') if re.fullmatch(r'__(?:VIEWSTATE\d*|VIEWSTATEFIELDCOUNT|VIEWSTATEGENERATOR|EVENTVALIDATION)',node['name'])}
        fields['username']=principal
        first=await read(client,action,'POST',fields);identity(first.text,True)
        incomplete=False;pending=deque();seen={str(first.url)};budget=[0];deadline=asyncio.get_running_loop().time()+90
        now=datetime.now(timezone.utc).isoformat();output=[];row_keys=set();page_count=0
        async def page_fetch(url,method,data):
            response=await read(client,url,method,data);identity(response.text);return response
        def consume(page):
            nonlocal page_count,incomplete,pending
            page_count+=1;seen.add(str(page.url))
            pending=deque(url for url in pending if url!=str(page.url))
            soup=BeautifulSoup(page.text,'html.parser');text=soup.get_text(' ',strip=True)
            terms=set(re.findall(r'\bSemester\s*[:#-]?\s*(1[0-6]|[1-9])\b',text,re.I))
            for row in parse_academic_page(page.text,[principal])['results']:
                if not row.get('semester') and len(terms)==1:row['semester']=next(iter(terms))
                value={**row,'source':'results-portal','sourceUrl':str(page.url),'sourceUpdatedAt':now,'sourceReport':'Secondary university results'}
                key=tuple(sorted((name,str(value)) for name,value in row.items()))
                if key not in row_keys:
                    if len(output)>=4000:incomplete=True;continue
                    row_keys.add(key);output.append(value)
            for anchor in soup.find_all('a',href=True):
                target=urljoin(str(page.url),anchor['href']);parts=urlsplit(target)
                if not approved(target) or target in seen or not parts.path.lower().endswith('.aspx') or not re.search(r'result|marks|grade',anchor.get_text(' ',strip=True)+' '+parts.path,re.I) or re.search(r'delete|edit|save|logout|print|download|payment|submit',target,re.I):continue
                valid=True
                for key,value in parse_qsl(parts.query):
                    if key.lower() in {'studentid','username','vtu','vtunumber'}:valid=valid and value.lower()==principal.lower()
                    elif key.lower() not in {'semester','sem','year','type','exam','page','pageno','pagenumber','pageindex'} or not re.fullmatch(r'[A-Za-z0-9_. -]{1,30}',value):valid=False
                if valid:
                    seen.add(target)
                    if page_count+len(pending)<96:pending.append(target)
                    else:incomplete=True
        async def consume_pages(response):
            nonlocal incomplete
            consume(response)
            async for paged in iter_table_pages({},response,SimpleNamespace(),budget,deadline,fetch=page_fetch):
                if page_count>=96:incomplete=True;break
                consume(paged)
            if response.extensions.get('ams_pagination_pending'):incomplete=True
        await consume_pages(first)
        # Retain URLs and parsed rows, not the HTML for the entire student history.
        while pending and page_count<96:
            urls=[pending.popleft() for _ in range(min(3,len(pending),96-page_count))]
            group=await asyncio.gather(*(page_fetch(url,'GET',None) for url in urls),return_exceptions=True)
            for page in group:
                if isinstance(page,Exception):incomplete=True;continue
                if page_count>=96:incomplete=True;break
                await consume_pages(page)
            if asyncio.get_running_loop().time()>deadline:raise ValueError('Secondary history exceeded its read deadline.')
        if pending:incomplete=True
        if not output:raise ValueError('No supported labelled result table was returned. Saved AMS records were retained.')
        if len(output)>4000:incomplete=True
        return SecondaryRows(output[:4000],incomplete=incomplete)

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
    from datetime import timedelta
    claim=db.users.find_one_and_update({'_id':ObjectId(sid),'role':'student','active':True,'portalVerifiedPrincipal':user.get('portalVerifiedPrincipal'),'$or':[{'secondaryResultsSync.leaseUntil':{'$lte':now}},{'secondaryResultsSync.leaseUntil':{'$exists':False}}]}, {'$set':{'secondaryResultsSync':{'state':'syncing','attemptedAt':attempt,'sourceUrl':login_url,'job':token,'leaseUntil':now+timedelta(seconds=110)}}},return_document=ReturnDocument.AFTER)
    if not claim:return {'queued':True,'alreadyRunning':True}
    fence={'_id':ObjectId(sid),'active':True,'portalVerifiedPrincipal':user.get('portalVerifiedPrincipal'),'secondaryResultsSync.job':token}
    metadata=db.timetable_metadata.find_one({'studentId':sid}) or {};primary=metadata.get('amsSync',{})
    own_sync=primary.get('state')!='syncing' and (not primary.get('lastSuccessAt') or primary.get('state')=='failed' or primary.get('source')=='results-portal')
    if own_sync:db.timetable_metadata.update_one({'studentId':sid},{'$set':{'amsSync.state':'syncing','amsSync.lastAttemptAt':attempt,'amsSync.source':'results-portal','amsSync.secondaryJob':token,'amsSync.message':'AMS needs reconnection. Checking secondary results; attendance and timetable remain from AMS.'}},upsert=True)
    async def run():
        message='Secondary published results updated. AMS remains the source for attendance, timetable and internal reports.';state='available'
        try:
            # Admission wait is inside the lease deadline as well as source I/O.
            async with asyncio.timeout(95):
                async with slots:
                    if not db.users.find_one(fence):return
                    rows=await fetch_results(principal,login_url)
            current=db.users.find_one(fence)
            if not current:return
            if getattr(rows,'incomplete',False):state='partial';message='Some published result pages could not be read. Successfully read records were updated; saved history was retained.'
            old=current.get('secondaryResults',[]);keys=lambda row:(row.get('courseCode'),row.get('semester'),row.get('resultType'),row.get('examinationSession'))
            merged={keys(row):row for row in old}
            for row in rows:merged[keys(row)]={**merged.get(keys(row),{}),**{key:value for key,value in row.items() if published(value)}}
            saved=db.users.update_one(fence,{'$set':{'secondaryResults':list(merged.values())[-4000:]}})
            if saved.matched_count:publish_content_version(db,sid)
        except asyncio.CancelledError:
            state='unavailable';message='The secondary results check was interrupted. Saved AMS data is retained.'
            raise
        except Exception:
            state='unavailable';message='The secondary results source could not return supported records. Saved AMS data is retained; reconnect AMS or open the official results portal.'
        finally:
            saved=db.users.update_one(fence,{'$set':{'secondaryResultsSync':{'state':state,'attemptedAt':attempt,'message':message,'sourceUrl':login_url}}})
            if own_sync and saved.matched_count:db.timetable_metadata.update_one({'studentId':sid,'amsSync.secondaryJob':token},{'$set':{'amsSync.state':'partial','amsSync.message':message},'$unset':{'amsSync.secondaryJob':1}})
            _tasks.pop(sid,None)
    _tasks[sid]=asyncio.create_task(run())
    return {'queued':True,'source':'results-portal','message':'Checking secondary results. Other academic records remain from AMS.'}
