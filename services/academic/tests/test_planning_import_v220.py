import io
import unittest
from app.services.planning_import import parse_planning_file,parse_planning_rows
from app.services.ams.academic_pages import parse_academic_page

class PlanningImportTests(unittest.TestCase):
 def test_training_csv_uses_explicit_headers_and_retains_batch_metadata(self):
  result=parse_planning_file('roster.csv',b'Student ID,Name,Dept,Batch,Mentor Name,Batch Internal,Language,Session\n10001,Sample Student,CSE,Alpha,Sample Mentor,Group A,Java,FN\n','training')
  row=result['assignments'][0];self.assertEqual(row['studentId'],'VTU10001');self.assertEqual(row['internalBatch'],'Group A');self.assertEqual(row['language'],'Java');self.assertTrue(result['requiresReview'])
 def test_calendar_dates_and_cutoff_are_printed_not_inferred_from_filename(self):
  result=parse_planning_file('wrong-2099.txt',b'Last Instructional Day  5 Nov 2026\nCommencement of Winter Semester  21 Dec 2026\nCommencement of Semester End Theory Examination  18 Nov 2026','calendar')
  self.assertEqual(result['metadata'],{'lastWorkingDay':'2026-11-05','resumeDate':'2026-12-21'});self.assertEqual(len(result['milestones']),3)
 def test_unlabelled_names_cannot_become_student_assignments(self):
  result=parse_planning_file('roster.csv',b'Name,Batch\nSample Student,Alpha','training');self.assertEqual(result['assignments'],[]);self.assertTrue(result['warnings'])
 def test_ocr_uncertainty_retains_the_row_for_manual_correction(self):
  result=parse_planning_file('roster.csv',b'Student ID,Name,Batch\nI000I,Sample Student,Alpha','training')
  self.assertEqual(len(result['assignments']),1);self.assertEqual(result['assignments'][0]['studentId'],'I000I');self.assertTrue(any('Correct the retained assignment' in w for w in result['warnings']))
 def test_explicit_holiday_type_is_retained_separately_from_milestones(self):
  result=parse_planning_file('dates.csv',b'Activity,Date,Type\nCampus holiday,2026-11-10,holiday\nTheory examinations,2026-11-18,milestone','calendar')
  self.assertEqual([r['mode'] for r in result['milestones'][:2]],['holiday','milestone'])
 def test_cropped_repeat_header_preserves_confirmed_columns_only(self):
  tables=[['Student ID,Name,Language,Session'.split(','),['10001','Sample One','Java','FN']], [['Student ID','Name','',''],['10002','Sample Two','Python','AN']]]
  result=parse_planning_rows(tables,[],'training');self.assertEqual(result['assignments'][1]['language'],'Python');self.assertEqual(result['assignments'][1]['session'],'AN')
 def test_changed_header_positions_do_not_borrow_previous_column_meanings(self):
  tables=[[['Student ID','Name','Language'],['10001','Sample','Java']],[['Name','Student ID',''],['Sample','10002','Secret']]]
  result=parse_planning_rows(tables,[],'training');self.assertEqual(result['assignments'][1]['language'],'')
 def test_xlsx_dates_and_formulas_are_handled_explicitly(self):
  from openpyxl import Workbook
  b=Workbook();s=b.active;s.append(['Student ID','Name','Batch']);s.append(['10001','Sample','A']);stream=io.BytesIO();b.save(stream)
  self.assertEqual(len(parse_planning_file('roster.xlsx',stream.getvalue(),'training')['assignments']),1)
  s['A2']='=1+2';stream=io.BytesIO();b.save(stream)
  with self.assertRaisesRegex(ValueError,'formulas'):parse_planning_file('roster.xlsx',stream.getvalue(),'training')
 def test_invalid_archive_is_an_actionable_error_and_limits_are_bounded(self):
  with self.assertRaisesRegex(ValueError,'could not be read'):parse_planning_file('bad.xlsx',b'not-an-archive','training')
  with self.assertRaises(ValueError):parse_planning_file('bad.csv',b'','training')
 def test_internal_and_midterm_aliases_retain_zero_marks(self):
  html='<table><tr><th>Subject Code</th><th>Course Name</th><th>Internal Assessment Marks</th><th>MT1</th><th>Lab Marks</th><th>Assignment Total</th></tr><tr><td>CS101</td><td>Sample</td><td>37</td><td>0</td><td>18</td><td>9</td></tr></table>'
  rows=parse_academic_page(html)['results'];self.assertTrue(any(row.get('internalMark')=='37' for row in rows));self.assertTrue(any(row.get('midTestMark1')=='0' for row in rows));self.assertTrue(any(row.get('assignmentMark')=='9' for row in rows))
