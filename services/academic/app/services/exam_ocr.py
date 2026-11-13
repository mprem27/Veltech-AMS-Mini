"""Bounded local OCR fallback for scanned schedules. No network OCR service."""
import csv
import io
import math
import os
import re
import shutil
import subprocess
import tempfile
import threading
import time
from pathlib import Path

_render_lock=threading.Lock()

def scanned_schedule(content):
    executable=shutil.which('tesseract')
    if not executable and os.name=='nt':
        from app.services.planning_import import read_document
        from app.services.exam_schedule import _table
        tables,lines,warnings=read_document('schedule.pdf',content)
        rows=[]
        for table in tables:
            found,_=_table(table,warnings)
            rows.extend(found)
        return rows,'\n'.join(lines),warnings
    if not executable:
        return [], '', ['Scanned PDF text recognition is unavailable in this local runtime. Use the Docker academic service or upload a searchable PDF.']
    import pypdfium2 as pdfium
    from app.services.exam_schedule import _positioned_page,_range
    if not _render_lock.acquire(timeout=2):
        raise ValueError('Another scanned document is being read. Retry the import shortly.')
    session_times={};rows=[];text=[];warnings=['Scanned PDF: text recognition was used. Review every course code, date and time against the original.']
    document=None;deadline=time.monotonic()+120
    try:
        document=pdfium.PdfDocument(content)
        if len(document)>8:
            raise ValueError('Split scanned schedules into files of at most eight pages.')
        with tempfile.TemporaryDirectory(prefix='campus-exam-ocr-') as directory:
            for number in range(len(document)):
                if time.monotonic()>deadline:raise ValueError('Scanned document import timed out. Split it into smaller files.')
                page=document[number];bitmap=None
                try:
                    width,height=page.get_size()
                    scale=min(2.5,math.sqrt(6_000_000/max(1,width*height)))
                    bitmap=page.render(scale=scale)
                    image=bitmap.to_pil();path=Path(directory)/f'page-{number}.png';image.save(path);pixel_height=image.height;image.close()
                finally:
                    if bitmap is not None:bitmap.close()
                    page.close()
                output=subprocess.run([executable,str(path),'stdout','-l','eng','--psm','6','tsv'],capture_output=True,timeout=min(18,max(1,deadline-time.monotonic())),check=False)
                if output.returncode:raise ValueError('Text recognition could not read this PDF. Try a clearer scan.')
                if len(output.stdout)>2_000_000:raise ValueError('The scanned document contains too much text.')
                groups={};word_count=0
                for word in csv.DictReader(io.StringIO(output.stdout.decode('utf-8','replace')),delimiter='\t'):
                    value=word.get('text','').strip()
                    if not value:continue
                    key=(word.get('block_num'),word.get('par_num'),word.get('line_num'))
                    groups.setdefault(key,[]).append({'text':value,'left':int(word['left']),'top':int(word['top']),'width':int(word['width']),'height':int(word['height'])})
                    word_count+=1
                    if word_count>20000:raise ValueError('Too many scanned text cells.')
                tokens=[]
                for words in groups.values():
                    words.sort(key=lambda item:item['left']);line=' '.join(item['text'] for item in words);text.append(line);cells=[]
                    match=re.search(r'\b(FN|AN)\s*:\s*(.+)',line,re.I)
                    if match:
                        value=_range(match[2]);key=match[1].upper()
                        if all(value):
                            if key in session_times and session_times[key]!=value:raise ValueError('The scan defines conflicting times for one session. Enter times manually.')
                            session_times[key]=value
                    for word in words:
                        if cells and word['left']-(cells[-1]['left']+cells[-1]['width'])<max(15,word['height']*1.2):
                            cell=cells[-1];cell['text']+=' '+word['text'];cell['width']=word['left']+word['width']-cell['left']
                        else:cells.append(dict(word))
                    for cell in cells:tokens.append({'text':cell['text'],'x':cell['left']/scale,'y':(pixel_height-cell['top']-cell['height'])/scale,'height':cell['height']/scale})
                rows.extend(_positioned_page(tokens,session_times,warnings,number+1))
                if len(rows)>500:raise ValueError('Use at most 500 examination rows.')
        return rows,'\n'.join(text),warnings
    except subprocess.TimeoutExpired as error:
        raise ValueError('Text recognition timed out. Use a smaller or clearer scanned PDF.') from error
    finally:
        if document is not None:document.close()
        _render_lock.release()
