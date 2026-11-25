"""Bounded read-only reports from the three inspected AMS report forms.

These ASP.NET POSTs select an existing report. They never submit registrations,
feedback, payments, profile changes, print or export actions.
"""
import asyncio
import re
from urllib.parse import urljoin,urlsplit
from bs4 import BeautifulSoup

MAX_REPORT_VIEWS = 72
REPORT_SECONDS = 35
_STATE = re.compile(r'__(?:VIEWSTATE\d*|VIEWSTATEFIELDCOUNT|VIEWSTATEGENERATOR|EVENTVALIDATION|EVENTTARGET|EVENTARGUMENT|LASTFOCUS)\Z')
_FORMS = {
    '/semestermark.aspx':('ctl00$MainContent$YoPList',None,None,r'(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.20\d{2}','semester-grades'),
    '/internalmark.aspx':('ctl00$MainContent$Semlist','ctl00$MainContent$Button1','Get Internal Marks',r'(?:(?:SS|WS|SW)\d{4}|[1-9]|1[0-6])','internal-marks'),
    '/marks.aspx':('ctl00$MainContent$Semlist','ctl00$MainContent$Button1','Get Marks',r'(?:(?:SS|WS|SW)\d{4}|[1-9]|1[0-6])','assessment-marks'),
}


def _term_priority(choice):
    term=choice.get('semester',choice['value'])
    match=re.fullmatch(r'(SSS|SWS|SS|WS|SW)(\d{2})(\d{2})',term)
    if match:return int(match[2])*2+int(match[1].startswith('SS'))
    if term.isdigit():return int(term)
    match=re.fullmatch(r'(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.(20\d{2})',term)
    if match:return int(match[2])*12+('Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec').index(match[1])
    return 0


def report_choices(html,url):
    spec = _FORMS.get(urlsplit(url).path.lower())
    if not spec or urlsplit(url).query:
        return []
    name,button,label,pattern,kind = spec
    soup = BeautifulSoup(html,'html.parser')
    selects = soup.find_all('select',attrs={'name':name})
    if len(selects) != 1:
        return []
    form = selects[0].find_parent('form')
    if not form or str(form.get('method','')).lower() != 'post' or urljoin(url,form.get('action','')) != url:
        return []
    if form.find('input',attrs={'type':'password'}):return []
    if button:
        labels={'Get Marks':{'get marks','get test marks','view marks'},'Get Internal Marks':{'get internal marks','view internal marks'}}[label]
        inputs=[node for node in form.find_all(['input','button'],attrs={'type':'submit','name':button}) if ' '.join(str(node.get('value') or node.get_text(' ',strip=True)).split()).casefold() in labels]
        if len(inputs) != 1:return []
    elif not re.fullmatch(r"javascript:setTimeout\('__doPostBack\(\\'ctl00\$MainContent\$YoPList\\',\\'\\'\)', 0\)",str(selects[0].get('onchange',''))):
        return []
    values=[];terms={}
    for node in selects[0].find_all('option'):
        value=str(node.get('value','')).strip();label=node.get_text(' ',strip=True)
        term=re.sub(r'\s+','',label).upper()
        if node.has_attr('disabled') or not value or value in values:continue
        if re.fullmatch(pattern,value):
            if kind!='semester-grades' and re.fullmatch(r'(?:SSS|SWS|SS|WS|SW)\d{4}',term) and term!=value:terms[value]=term
        elif re.fullmatch(r'[A-Za-z0-9_-]{1,40}',value) and re.fullmatch(r'(?:SSS|SWS|SS|WS|SW)\d{4}',term):terms[value]=term
        else:continue
        values.append(value)
    if kind == 'semester-grades' and form.select('input[type="radio"]'):
        modes = []
        for number,title in ((1,'Regular'),(2,'Arrear'),(3,'Revaluation')):
            radio = form.find('input',attrs={'type':'radio','id':f'MainContent_RadioButton{number}',
                'name':'ctl00$MainContent$group1','value':f'RadioButton{number}'})
            text = form.find('label',attrs={'for':f'MainContent_RadioButton{number}'})
            handler = f"javascript:setTimeout('__doPostBack(\\'ctl00$MainContent$RadioButton{number}\\',\\'\\')', 0)"
            # ASP.NET omits the postback handler on the currently checked radio.
            # Keep that mode selectable for its other months. Requiring the
            # handler here dropped Regular after the first Regular report and
            # stopped the remaining history from being read.
            checked=form.select('input[type="radio"][name="ctl00$MainContent$group1"]:checked')
            selected_without_handler=(radio is not None and radio.has_attr('checked')
                                      and len(checked)==1 and not radio.get('onclick'))
            if radio and text and text.get_text(' ',strip=True) == title and (radio.get('onclick') == handler or selected_without_handler):
                modes.append({'resultType':title,'radioValue':f'RadioButton{number}',
                              'eventTarget':f'ctl00$MainContent$RadioButton{number}'})
        if not modes:
            return []
        values.sort(key=lambda value:(value.split('.')[1],['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].index(value.split('.')[0])),reverse=True)
        return [{'value':value,'kind':kind,**mode} for mode in modes for value in values[:24]]
    return [{'value':value,'kind':kind,**({'semester':terms[value]} if value in terms else {})} for value in values[:48]]


def report_payload(html,url,value,result_type=None):
    choices = report_choices(html,url)
    choice = next((choice for choice in choices if choice['value'] == value and
                   (result_type is None or choice.get('resultType') == result_type)),None)
    if not choice:
        return None
    name,button,label,_,_ = _FORMS[urlsplit(url).path.lower()]
    soup = BeautifulSoup(html,'html.parser')
    form = soup.find('select',attrs={'name':name}).find_parent('form')
    fields = {}
    for node in form.select('input[type="hidden"][name]'):
        key = node['name']
        if _STATE.fullmatch(key):
            if key in fields:
                return None
            fields[key] = str(node.get('value',''))
    if not fields.get('__VIEWSTATE') or not fields.get('__EVENTVALIDATION'):
        return None
    fields.update({name:value,'__EVENTTARGET':name if not button else '','__EVENTARGUMENT':''})
    if button:
        node=form.find(['input','button'],attrs={'type':'submit','name':button})
        fields[button]=str(node.get('value',node.get_text(' ',strip=True)))
    if choice.get('radioValue'):
        fields['ctl00$MainContent$group1'] = choice['radioValue']
        radio=form.find('input',attrs={'type':'radio','name':'ctl00$MainContent$group1','value':choice['radioValue']})
        # Changing month while keeping a checked mode is the select's observed
        # postback, not a synthetic click on a radio with no handler.
        fields['__EVENTTARGET'] = name if radio.has_attr('checked') else choice['eventTarget']
    return fields


def selected_report_choice(html,url):
    choices=report_choices(html,url)
    if not choices:return None
    name=_FORMS[urlsplit(url).path.lower()][0];soup=BeautifulSoup(html,'html.parser');select=soup.find('select',attrs={'name':name})
    selected=select.find('option',selected=True) or select.find('option')
    value=str(selected.get('value','')) if selected else ''
    radio=soup.select_one('input[type="radio"][name="ctl00$MainContent$group1"]:checked')
    return next((choice for choice in choices if choice['value']==value and (not choice.get('radioValue') or radio and choice['radioValue']==radio.get('value'))),None)


async def iter_read_only_reports(session,response,adapter,budget,deadline):
    from app.services.ams.academic_pages import fetch_bounded_html,_login_or_error
    from app.services.ams.ams_adapter import AmsAuthenticationError
    url=str(response.url);current=response;choices=report_choices(response.text,url)
    seen=session.setdefault('_ams_report_checked',{});now=asyncio.get_running_loop().time()
    selected=selected_report_choice(response.text,url)
    identity=lambda choice:url+'#'+choice['value']+'#'+choice.get('resultType','')
    if selected:
        response.extensions['ams_report']=selected
    from .pagination import iter_table_pages
    # Read every page of the initially selected report before changing its
    # semester. Each yielded page is parsed/validated by the collector.
    async for paged in iter_table_pages(session,response,adapter,budget,deadline):
        yield paged
        current=paged
        if paged.extensions.get('ams_report_validated'):response.extensions['ams_report_validated']=True
    if selected and response.extensions.get('ams_report_validated') and not response.extensions.get('ams_pagination_pending'):
        seen[identity(selected)]=now
    # Unread history is first. Completed historic selections are rechecked after
    # five minutes; the default/current report is fetched fresh on each sync.
    current_choices=[choice for choice in choices if choice.get('resultType') in (None,'Regular')]
    fresh=max(current_choices,key=_term_priority) if current_choices else None
    pending=[choice for choice in choices if now-seen.get(identity(choice),float('-inf'))>=300
             or choice==fresh and not (selected==fresh and response.extensions.get('ams_report_validated'))]
    # Current assessments arrive before old history even when AMS lists its
    # semesters oldest first. Recheck the latest report on each admitted sync;
    # the five-minute history cooldown must not hide current mark changes.
    attempted=session.setdefault('_ams_report_attempted',{})
    pending.sort(key=lambda choice:(choice!=fresh,identity(choice) in seen,attempted.get(identity(choice),0),seen.get(identity(choice),0),
                                   -_term_priority(choice) if choice['kind']!='semester-grades' else 0))
    state=session.setdefault('_ams_report_pending',{});state[url]=len(pending)
    for choice in pending:
        if budget[0]>=MAX_REPORT_VIEWS:break
        remaining=deadline-asyncio.get_running_loop().time()
        if remaining<=0:break
        payload=report_payload(current.text,url,choice['value'],choice.get('resultType'))
        if payload is None:break
        attempted[identity(choice)]=asyncio.get_running_loop().time()
        budget[0]+=1
        try:
            async with asyncio.timeout(remaining):
                next_view=await fetch_bounded_html(session['client'],url,method='POST',data=payload)
        except Exception as error:
            if isinstance(error,AmsAuthenticationError):raise
            # Recover fresh ASP.NET state after a failed read-only selection.
            try:current=await fetch_bounded_html(session['client'],url)
            except AmsAuthenticationError:raise
            except Exception:pass
            continue
        if _login_or_error(next_view.text,adapter):raise AmsAuthenticationError('AMS report requires authentication.')
        confirmed=selected_report_choice(next_view.text,url)
        if confirmed and identity(confirmed)!=identity(choice):
            current=next_view;continue
        if confirmed is None:next_view.extensions['ams_report_unconfirmed']=True
        next_view.extensions['ams_report']=choice
        current=next_view
        yield next_view
        from .pagination import iter_table_pages
        async for paged in iter_table_pages(session,next_view,adapter,budget,deadline):
            yield paged
            current=paged
            if paged.extensions.get('ams_report_validated'):next_view.extensions['ams_report_validated']=True
        if next_view.extensions.get('ams_report_validated') and not next_view.extensions.get('ams_report_unconfirmed') and not next_view.extensions.get('ams_pagination_pending'):
            seen[identity(choice)]=asyncio.get_running_loop().time();state[url]=max(0,state[url]-1)
    # This map contains selectors and timestamps only, never report HTML.
    if len(seen)>300:
        for key in sorted(seen,key=seen.get)[:-300]:seen.pop(key,None)
    if len(attempted)>300:
        for key in sorted(attempted,key=attempted.get)[:-300]:attempted.pop(key,None)
