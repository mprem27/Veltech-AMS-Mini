import io
import pytest
from pypdf import PdfWriter
from app.services.exam_metadata import schedule_metadata
from app.services.exam_schedule import parse_exam_schedule_file
from test_exam_schedule import text_pdf


def test_printed_metadata_is_extracted_without_filename_guessing():
    content=text_pdf([[(60,760,'Mid Term Test II Schedule'),(60,738,'Academic Year: 2026-2027'),(60,716,'Semester: VII'),(60,694,'Department: CSE'),(380,670,'FN: 9 AM to 11 AM'),(60,640,'Course Code'),(180,640,'Course Title'),(400,640,'Date'),(520,640,'Session'),(60,600,'CS101'),(180,600,'Networks'),(400,600,'12.11.2026'),(520,600,'FN')]])
    result=parse_exam_schedule_file('Wrong-Test-III-2030.pdf',content)
    assert result['metadata']['title']=='Mid Term Test II Schedule'
    assert result['metadata']['academicYear']=='2026–2027'
    assert result['metadata']['semester']=='VII'
    assert result['metadata']['department']=='CSE'
    assert result['rows'][0]['courseCode']=='CS101'
    assert result['rows'][0]['startTime']=='09:00'
    assert schedule_metadata('Academic Year: 2026-2030')=={}


def test_missing_ocr_reports_an_actionable_warning(monkeypatch):
    from app.services import exam_ocr
    monkeypatch.setattr(exam_ocr,'os',__import__('types').SimpleNamespace(name='posix'))
    monkeypatch.setattr(exam_ocr.shutil,'which',lambda _:None)
    rows,text,warnings=exam_ocr.scanned_schedule(b'not used')
    assert rows==[] and not text
    assert 'Docker' in warnings[0]


def test_scanned_document_page_limit_is_checked_before_starting_ocr(monkeypatch):
    from app.services import exam_ocr
    writer=PdfWriter()
    for _ in range(9):writer.add_blank_page(600,800)
    output=io.BytesIO();writer.write(output)
    monkeypatch.setattr(exam_ocr.shutil,'which',lambda _:'test-only-tesseract')
    with pytest.raises(ValueError,match='eight pages'):
        exam_ocr.scanned_schedule(output.getvalue())
    assert not exam_ocr._render_lock.locked()

def test_scanned_rows_use_the_printed_session_times(monkeypatch):
    from app.services import exam_ocr
    from types import SimpleNamespace
    writer=PdfWriter();writer.add_blank_page(600,800);pdf=io.BytesIO();writer.write(pdf)
    fields=['level','page_num','block_num','par_num','line_num','word_num','left','top','width','height','conf','text']
    cells=[(1,100,100,400,'FN: 9 AM to 11 AM'),(2,150,350,180,'Course Code'),(2,450,350,260,'Course Title'),(2,1000,350,120,'Date'),(2,1300,350,130,'Session'),(3,150,450,110,'CS101'),(3,450,450,200,'Networks'),(3,1000,450,180,'12.11.2026'),(3,1300,450,40,'FN')]
    import csv
    data=io.StringIO();tsv=csv.DictWriter(data,fieldnames=fields,delimiter='\t',lineterminator='\n');tsv.writeheader()
    for i,(line,left,top,width,text) in enumerate(cells):tsv.writerow(dict(zip(fields,[5,1,1,1,line,i,left,top,width,25,95,text])))
    def recognize(command,**options):
        assert command[-1]=='tsv' and options['timeout']<=18
        return SimpleNamespace(returncode=0,stdout=data.getvalue().encode())
    monkeypatch.setattr(exam_ocr.shutil,'which',lambda _:'local-test-recognizer')
    monkeypatch.setattr(exam_ocr.subprocess,'run',recognize)
    rows,text,warnings=exam_ocr.scanned_schedule(pdf.getvalue())
    assert rows[0]['courseCode']=='CS101'
    assert rows[0]['startTime']=='09:00' and rows[0]['endTime']=='11:00'
    assert 'FN: 9 AM to 11 AM' in text and 'Review' in warnings[0]
