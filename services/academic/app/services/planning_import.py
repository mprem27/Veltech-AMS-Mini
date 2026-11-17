"""Local calendar/training draft extraction. Printed values only; staff reviews before publication."""
import csv
import io
import os
import re
import shutil
import subprocess
import tempfile
import time
import zipfile
from datetime import date,datetime
from pathlib import Path
from app.services.exam_schedule import _date, _time

LIMIT = 40 * 1024 * 1024
ALIASES = {
 'studentId': {'studentid','vtunumber','vtu','rollnumber','registrationnumber'},
 'name': {'name','studentname'}, 'department': {'department','dept','branch'},
 'batch': {'batch','trainingbatch'}, 'mentor': {'mentorname','mentor','trainer','trainername'},
 'internalBatch': {'batchinternal','internalbatch','btachinternal'}, 'language': {'language','technology','langauage'},
 'session': {'session'}, 'date': {'date','dates','trainingdate'}, 'day': {'day','weekday'},
 'startTime': {'starttime','fromtime'}, 'endTime': {'endtime','totime'},
 'room': {'room','venue'}, 'label': {'label','activity','academicactivities','milestone'},
 'title': {'trainingname','trainingtitle','programme','program'},
 'mode': {'mode','type','activitytype'},
}
KEYS={alias:key for key,aliases in ALIASES.items() for alias in aliases}
norm=lambda value: re.sub(r'[^a-z0-9]','',str(value).lower())

def _safe(value):
 if isinstance(value,(date,datetime)):value=value.strftime('%Y-%m-%d')
 value=str(value if value is not None else '').strip()
 if len(value)>1000 or '\x00' in value or value.startswith(('=','+','@')):raise ValueError('Use plain text cells of at most 1,000 characters; replace formulas with values.')
 return value

def _archive(content):
 with zipfile.ZipFile(io.BytesIO(content)) as z:
  files=z.infolist()
  if len(files)>3000 or sum(f.file_size for f in files)>64*1024*1024 or len({f.filename for f in files})!=len(files):raise ValueError('The document expands beyond the import limit.')
  for f in files:
   if re.search(r'vbaproject|externallinks/|embeddings/',f.filename,re.I):raise ValueError('Embedded objects, macros and external links are unsupported.')
   if f.filename.endswith(('.xml','.rels')):
    data=z.read(f).replace(b'\x00',b'')
    if re.search(br'<!\s*(DOCTYPE|ENTITY)\b|TargetMode\s*=\s*[\'"]External',data,re.I):raise ValueError('External relationships and XML entities are unsupported.')

def _ocr_page(page, executable, deadline):
 import pypdfium2 as pdfium
 width,height=page.get_size();scale=min(2.4,2400/max(width,height),(6_000_000/max(1,width*height))**.5)
 with tempfile.TemporaryDirectory(prefix='campus-plan-') as directory:
  bitmap=page.render(scale=scale)
  try:
   picture=bitmap.to_pil();target=Path(directory)/'page.png'
   gray=picture.convert('L');threshold=gray.point(lambda v:255 if v<235 else 0)
   if threshold.getbbox() is None:
    threshold.close();gray.close();picture.close()
    return []
   picture.save(target)
   # Long vertical rules define actual printed columns. They preserve spaces
   # inside names/batches even when OCR treats underscores as word gaps.
   rules=[]
   for x in range(threshold.width):
    strip=threshold.crop((x,0,x+1,threshold.height));longest=run=0
    for pixel in strip.getdata():
     run=run+1 if pixel else 0;longest=max(longest,run)
    strip.close()
    if longest>threshold.height*.3:
     if not rules or x-rules[-1][-1]>4:rules.append([x])
     else:rules[-1].append(x)
   boundaries=[sum(group)/len(group) for group in rules]
   if len(boundaries)<5 or len(boundaries)>40:boundaries=[]
   threshold.close();gray.close();picture.close()
  finally:bitmap.close()
  command=[executable,str(target),'stdout','-l','eng','--psm','6','tsv'] if executable else ['powershell.exe','-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',str(Path(__file__).with_name('windows_ocr.ps1')),'-ImagePath',str(target)]
  try:result=subprocess.run(command,capture_output=True,timeout=min(25,max(1,deadline-time.monotonic())),check=False)
  except subprocess.TimeoutExpired as error:raise ValueError('Text recognition timed out. Use a smaller scan or upload a spreadsheet.') from error
  if result.returncode or len(result.stdout)>2_000_000:raise ValueError('Text recognition failed. Upload a clearer scan or a spreadsheet.')
 words=[]
 for word in csv.DictReader(io.StringIO(result.stdout.decode('utf-8','replace')),delimiter='\t'):
  if word.get('text','').strip():words.append(word)
 # OCR engines may report every table cell as a separate line. Rejoin only
 # words on the same visual baseline before identifying column gaps.
 groups=[]
 for word in sorted(words,key=lambda w:int(w['top'])+int(w['height'])/2):
  center=int(word['top'])+int(word['height'])/2
  if groups and abs(groups[-1][0]-center)<=max(4,int(word['height'])*.55):groups[-1][1].append(word)
  else:groups.append((center,[word]))
 # Keep column gaps; a roster name may contain spaces but must not consume its department.
 lines=[]
 for _,words in groups:
  words.sort(key=lambda w:int(w['left']));line='';right=0
  if boundaries:
   cells=['']*(len(boundaries)-1)
   for word in words:
    center=int(word['left'])+int(word['width'])/2
    for index,(left,end) in enumerate(zip(boundaries,boundaries[1:])):
     if left<=center<end:cells[index]+=(' ' if cells[index] else '')+word['text'];break
   if sum(bool(value) for value in cells)>=2:
    lines.append('\t'.join(cells));continue
  for word in words:
   left=int(word['left']);gap=left-right
   line+=('  ' if line and gap>max(12,int(word['height'])*.85) else ' ' if line else '')+word['text'];right=left+int(word['width'])
  lines.append(line)
 return lines

def read_document(filename,content):
 if not isinstance(content,bytes) or not content or len(content)>LIMIT:raise ValueError('Upload one document up to 40 MB.')
 ext=filename.lower().rsplit('.',1)[-1];warnings=[];tables=[];lines=[]
 if ext in {'csv','tsv','txt'}:
  value=content.decode('utf-16' if content.startswith((b'\xff\xfe',b'\xfe\xff')) else 'utf-8-sig')
  if len(value)>1_500_000 or '\x00' in value:raise ValueError('Use a smaller plain text document.')
  try:delimiter=csv.Sniffer().sniff(value[:8192],delimiters=',;\t|').delimiter
  except csv.Error:delimiter='\t' if ext=='tsv' else ','
  tables.append(list(csv.reader(io.StringIO(value),delimiter=delimiter)));lines=value.splitlines()
 elif ext=='xlsx':
  _archive(content)
  from openpyxl import load_workbook
  book=load_workbook(io.BytesIO(content),read_only=True,data_only=False,keep_links=False)
  try:
   if len(book.worksheets)>10:raise ValueError('Use at most ten worksheets per import.')
   for sheet in book:
    if sheet.max_row>2100 or sheet.max_column>40:raise ValueError('Use at most 2,000 records and 40 columns per worksheet.')
    rows=[]
    for row in sheet.iter_rows():
     if any(c.data_type=='f' for c in row):raise ValueError('Replace spreadsheet formulas with values.')
     rows.append([_safe(c.value) for c in row])
    tables.append(rows);lines.extend('  '.join(row) for row in rows)
  finally:book.close()
 elif ext=='docx':
  _archive(content)
  from xml.etree import ElementTree as ET
  with zipfile.ZipFile(io.BytesIO(content)) as z:root=ET.fromstring(z.read('word/document.xml'))
  ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
  text=lambda e:''.join(e.itertext())
  for table in root.findall('.//w:tbl',ns):tables.append([[text(cell) for cell in row.findall('w:tc',ns)] for row in table.findall('w:tr',ns)])
  lines=[text(p) for p in root.findall('.//w:p',ns)]
 elif ext=='pdf':
  import pypdfium2 as pdfium
  from app.services.exam_ocr import _render_lock
  if not _render_lock.acquire(timeout=2):raise ValueError('Another scanned import is running. Retry shortly.')
  document=None
  try:
   document=pdfium.PdfDocument(content)
   if len(document)>60:raise ValueError('Split PDF imports into files of at most 60 pages.')
   executable=shutil.which('tesseract');deadline=time.monotonic()+240;scanned=False
   for page in document:
    try:
     textpage=page.get_textpage()
     try:source=textpage.get_text_range()
     finally:textpage.close()
     if len(source.strip())<30:
      if not executable and os.name!='nt':raise ValueError('This PDF is scanned. Enable Tesseract in the academic service (included in Docker), or upload CSV/XLSX. No records were changed.')
      if time.monotonic()>deadline:raise ValueError('Scan recognition exceeded four minutes. Split the PDF and import each part.')
      page_lines=_ocr_page(page,executable,deadline);scanned=True
     else:page_lines=source.splitlines()
     lines.extend(page_lines);tables.append([line.split('\t') if '\t' in line else re.split(r'\s{2,}',line.strip()) for line in page_lines])
    finally:page.close()
   if scanned:warnings.append('Scanned PDF: review every identifier, date, column and name against the original. OCR can misread characters.')
  finally:
   if document is not None:document.close()
   _render_lock.release()
 else:raise ValueError('Choose PDF, CSV, TSV, XLSX, DOCX or text.')
 if sum(len(t) for t in tables)>6000 or sum(map(len,lines))>1_500_000:raise ValueError('The document contains too many rows or too much text. Split it into smaller files.')
 return tables,lines,warnings

DATE=r'(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{4}|\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+20\d{2})'
def parse_planning_file(filename,content,kind):
 if kind not in {'calendar','training'}:raise ValueError('Choose calendar or training.')
 try:tables,lines,warnings=read_document(filename,content)
 except ValueError:raise
 except subprocess.TimeoutExpired as error:raise ValueError('Text recognition timed out. Split the scan or use a clearer document.') from error
 except Exception as error:raise ValueError('This document could not be read. Try a searchable PDF, CSV or XLSX; no existing records were changed.') from error
 return parse_planning_rows(tables,lines,kind,warnings)

def parse_planning_rows(tables,lines,kind,warnings=None):
 warnings=list(warnings or []);assignments=[];sessions=[];milestones=[];metadata={};seen=set()
 previous_headers={};previous_width=0
 for table_index,table in enumerate(tables):
  headers={}
  for row_index,cells in enumerate(table):
   cells=[_safe(cell) for cell in cells]
   mapping={i:KEYS[norm(c)] for i,c in enumerate(cells) if norm(c) in KEYS}
   if len(mapping)>=2 and ('studentId' in mapping.values() or 'date' in mapping.values()):
    # A cropped repeat header may omit its last cells. Retain only columns
    # confirmed on the previous page with the same width and ID/name positions.
    matching=kind=='training' and len(cells)==previous_width and all(next((i for i,k in mapping.items() if k==key),None)==next((i for i,k in previous_headers.items() if k==key),None) for key in ('studentId','name'))
    headers={**previous_headers,**mapping} if matching else mapping
    previous_headers=headers;previous_width=len(cells);continue
   if not headers:continue
   row={key:cells[i] for i,key in headers.items() if i<len(cells)}
   if kind=='training' and ('studentId' in headers.values()) and (row.get('studentId') or row.get('name') and cells and re.fullmatch(r'\d+',cells[0])):
    student=re.sub(r'\s','',row.get('studentId','')).upper()
    if re.fullmatch(r'\d{3,12}',student):student='VTU'+student
    if not re.fullmatch(r'VTU\d{3,12}',student):warnings.append(f'Table/page {table_index+1}, row {row_index+1}: student ID could not be confirmed. Correct the retained assignment before saving; no identifier was guessed.')
    value={key:row.get(key,'') for key in ('name','department','batch','mentor','internalBatch','language','session')};value['studentId']=student
    identity=tuple(value.items())
    if identity not in seen:assignments.append(value);seen.add(identity)
   if row.get('date'):
    date=_date(row['date'])
    if not date:continue
    if kind=='calendar' and row.get('label'):milestones.append({'label':row['label'],'date':date,'mode':'holiday' if row.get('mode','').lower()=='holiday' or re.search(r'\bholiday\b',row['label'],re.I) else 'milestone'})
    elif kind=='training':sessions.append({'date':date,'name':row.get('title',''),'startTime':_time(row.get('startTime','')),'endTime':_time(row.get('endTime','')),'room':row.get('room',''),'trainer':row.get('mentor',''),'batch':row.get('batch','')})
 if kind=='calendar':
  for line in lines:
   match=re.search(DATE,str(line),re.I)
   if not match:continue
   label=str(line)[:match.start()].strip(' |:-.\t');date=_date(match[0])
   if date and len(label)>5 and re.search(r'class|instruction|exam|holiday|semester|registration|working',label,re.I):
    value={'label':label[:250],'date':date,'mode':'holiday' if re.search(r'\bholiday\b',label,re.I) else 'milestone'}
    if value not in milestones:milestones.append(value)
    if re.search(r'last\s+(?:instructional|working)\s+day',label,re.I):metadata['lastWorkingDay']=date
    if re.search(r'commencement.*(?:winter|next).*semester',label,re.I):metadata['resumeDate']=date
 if not assignments and not sessions and not milestones:warnings.append('No labelled records were recognized. Enter rows manually or use the supplied templates; no dates or student matches were guessed.')
 if len(assignments)>2000 or len(sessions)>500 or len(milestones)>200:raise ValueError('Split large imports: at most 2,000 assignments, 500 sessions and 200 calendar dates.')
 return {'metadata':metadata,'assignments':assignments,'sessions':sessions,'milestones':milestones,'warnings':list(dict.fromkeys(warnings))[:30],'requiresReview':True}
