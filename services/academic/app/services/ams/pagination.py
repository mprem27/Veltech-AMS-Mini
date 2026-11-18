"""Read table pages only: same-document GETs and GridView Page postbacks."""
import asyncio,hashlib,re
import httpx
from urllib.parse import urljoin,urlsplit,parse_qsl
from bs4 import BeautifulSoup

MAX_TABLE_PAGES=120
_STATE=re.compile(r'__(?:VIEWSTATE\d*|VIEWSTATEFIELDCOUNT|VIEWSTATEGENERATOR|EVENTVALIDATION|EVENTTARGET|EVENTARGUMENT|LASTFOCUS)\Z')
_POST=re.compile(r"\s*javascript:__doPostBack\(\s*(['\"])([A-Za-z0-9_$]{1,180})\1\s*,\s*(['\"])(Page\$(?:[1-9][0-9]{0,3}|Next|Previous|First|Last))\3\s*\)\s*;?\s*",re.I)
_BAD=re.compile(r'login|logout|validation|delete|edit|save|update|submit|upload|withdraw|remove|enroll|confirm|paynow|register|dropcourse|addcourse',re.I)

def table_fingerprint(html):
    soup=BeautifulSoup(html,'html.parser')
    return hashlib.sha256('\n'.join(table.get_text(' ',strip=True) for table in soup.find_all('table')).encode()).hexdigest()

def pagination_requests(html,url,identifiers=()):
    origin=urlsplit(url)
    if origin.scheme!='https' or origin.hostname not in {'ams.veltech.edu.in','results.veltech.edu.in'} or origin.username or origin.password or origin.port not in (None,443) or _BAD.search(origin.path):return []
    soup=BeautifulSoup(html,'html.parser');requests=[];seen=set()
    for anchor in soup.find_all('a',href=True):
        href=anchor['href'];label=anchor.get_text(' ',strip=True)
        match=_POST.fullmatch(href)
        if match:
            target,argument=match[2],match[4]
            # A grid's own numeric page event is a read operation; arbitrary
            # controls, row commands and selected/action buttons are not allowed.
            table=anchor.find_parent('table');form=anchor.find_parent('form')
            if not table or not form or not re.search(r'grid(?:view)?',target,re.I) or not table.find('th') or form.find('input',attrs={'type':'password'}):continue
            table_id=re.sub(r'[^A-Za-z0-9]','',table.get('id','')).lower();control=re.sub(r'[^A-Za-z0-9]','',target).lower()
            if not table_id or not control.endswith(table_id) or str(form.get('method','')).lower()!='post' or urljoin(url,form.get('action',''))!=url:continue
            fields={};valid=True
            for node in form.select('input[type="hidden"][name]'):
                if _STATE.fullmatch(node['name']):
                    if node['name'] in fields:valid=False;break
                    fields[node['name']]=str(node.get('value',''))
            if not valid or not fields.get('__VIEWSTATE') or not fields.get('__EVENTVALIDATION'):continue
            for select in form.select('select[name]'):
                name=select['name']
                if not re.search(r'sem|year|exam|term|yop|report|type',name,re.I):continue
                selected=select.find('option',selected=True) or select.find('option')
                if selected is not None and not selected.has_attr('disabled'):fields[name]=str(selected.get('value',''))
            for radio in form.select('input[type="radio"][name][checked]'):
                if re.search(r'group|report|type',radio['name'],re.I):fields[radio['name']]=str(radio.get('value',''))
            fields.update(__EVENTTARGET=target,__EVENTARGUMENT=argument)
            identity=('POST',url,target,argument)
            request={'url':url,'method':'POST','data':fields,'identity':identity}
        else:
            if not re.fullmatch(r'[0-9]{1,4}|next(?:\s+page)?|previous(?:\s+page)?|first|last|[<>»«›‹]+',label,re.I):continue
            next_url=urljoin(url,href);parts=urlsplit(next_url)
            if (parts.scheme,parts.netloc,parts.path)!=(origin.scheme,origin.netloc,origin.path) or parts.fragment or '\\' in href or '%' in parts.path:continue
            pairs=parse_qsl(parts.query,keep_blank_values=True);original=dict(parse_qsl(origin.query));changed=False;allowed=True
            for key,value in pairs:
                if key.lower() in {'page','pageno','pagenumber','pageindex'}:
                    if not re.fullmatch(r'[0-9]{1,4}',value):allowed=False
                    changed=changed or value!=original.get(key)
                elif original.get(key)!=value:allowed=False
            if not allowed or not changed or set(original)-{k for k,_ in pairs}:continue
            identity=('GET',next_url);request={'url':next_url,'method':'GET','data':None,'identity':identity}
        if identity not in seen:seen.add(identity);requests.append(request)
    return requests

async def iter_table_pages(session,response,adapter,budget,deadline,*,fetch=None):
    from .academic_pages import fetch_bounded_html,_login_or_error
    from .ams_adapter import AmsAuthenticationError
    initial=response;queue=[response];visited={table_fingerprint(response.text)};attempts=set();loaded=0
    while queue:
        current=queue.pop(0);fingerprint=table_fingerprint(current.text)
        for request in pagination_requests(current.text,str(current.url)):
            key=(request['identity'],fingerprint)
            if key in attempts:continue
            attempts.add(key)
            remaining=deadline-asyncio.get_running_loop().time()
            if budget[0]>=MAX_TABLE_PAGES or loaded>=MAX_TABLE_PAGES or remaining<=0:
                initial.extensions['ams_pagination_pending']=True;return
            budget[0]+=1
            try:
                async with asyncio.timeout(remaining):
                    view=await (fetch(request['url'],request['method'],request['data']) if fetch else fetch_bounded_html(session['client'],request['url'],method=request['method'],data=request['data']))
                if _login_or_error(view.text,adapter):raise AmsAuthenticationError('Source table requires authentication.')
            except AmsAuthenticationError:raise
            except (TimeoutError,ValueError,OSError,httpx.HTTPError):
                initial.extensions['ams_pagination_pending']=True;continue
            for name in ('ams_report','ams_report_unconfirmed'):
                if name in response.extensions:view.extensions[name]=response.extensions[name]
            digest=table_fingerprint(view.text)
            if digest in visited:
                if request['method']=='POST':break
                continue
            visited.add(digest);loaded+=1;queue.append(view);yield view
            # ASP.NET event validation changes after each postback. Discover
            # the next command from the returned page, not an older form.
            if request['method']=='POST':break
