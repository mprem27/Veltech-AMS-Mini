import io
import zipfile
from app.services.exam_schedule import parse_exam_schedule_file


def test_word_table_preserves_central_course_fields_and_explicit_times():
    cells = [['Subject Code','Subject','Date','Start Time','End Time'],['CS101','Networks','12 November 2026','9 AM','11 AM']]
    body = ''.join('<w:tr>'+''.join('<w:tc><w:p><w:r><w:t>'+v+'</w:t></w:r></w:p></w:tc>' for v in row)+'</w:tr>' for row in cells)
    output=io.BytesIO()
    with zipfile.ZipFile(output,'w') as document:
        document.writestr('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:tbl>'+body+'</w:tbl></w:body></w:document>')
    result=parse_exam_schedule_file('schedule.docx',output.getvalue())
    assert result['rows'][0]['courseCode']=='CS101'
    assert result['rows'][0]['date']=='2026-11-12'
    assert result['rows'][0]['startTime']=='09:00'
    assert result['rows'][0]['endTime']=='11:00'
    assert result['requiresReview'] is True


def test_utf16_tsv_does_not_drop_excel_exported_rows():
    source='Course Code\tCourse Title\tDate\tStart Time\tEnd Time\nCS102\tDatabases\t2026-11-12\t09:00\t11:00\n'
    result=parse_exam_schedule_file('schedule.tsv',source.encode('utf-16'))
    assert result['rows'][0]['courseCode']=='CS102'
    assert result['rows'][0]['date']=='2026-11-12'
