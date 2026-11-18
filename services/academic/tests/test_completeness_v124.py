import unittest
from unittest.mock import patch
from app.services.ams.academic_pages import parse_academic_page,_append_unique,_empty
from app.services.ams.report_views import report_choices,report_payload

class StudentLayoutTests(unittest.TestCase):
 def test_fraction_marks_and_grouped_obtained_labels_remain_numeric(self):
  rows=parse_academic_page('<table><tr><th>Course Code</th><th>Unit Test 1 Marks Obtained</th><th>Assignment 1</th></tr><tr><td>CS101</td><td>0 / 30</td><td>8 out of 10</td></tr></table>')['results'];fields={key:value for row in rows for key,value in row.items()};self.assertEqual((fields['testMark1'],fields['testMark1Max'],fields['assignmentMark1'],fields['assignmentMark1Max']),('0','30','8','10'))
 def test_attendance_table_scan_limit_does_not_hide_a_later_result_table(self):
  html='<table><tr><th>Course Code</th><th>Total Classes</th><th>Present</th></tr>'+''.join('<tr><td>CS'+str(n)+'</td><td>10</td><td>9</td></tr>' for n in range(4))+'</table><table><tr><th>Course Code</th><th>Test 1</th></tr><tr><td>CS900</td><td>20</td></tr></table>'
  with patch('app.services.ams.academic_pages.MAX_ROWS',2):rows=parse_academic_page(html)
  self.assertEqual(rows['results'][0]['courseCode'],'CS900');self.assertIn('summary',rows.truncated_kinds)
 def test_long_attendance_does_not_starve_results_or_summary(self):
  output=_empty();seen={key:set() for key in output}
  with patch('app.services.ams.academic_pages.MAX_ROWS',2):
   for n in range(3):_append_unique(output,seen,'records',{'subjectCode':'CS101','period':str(n)})
   _append_unique(output,seen,'results',{'courseCode':'CS101','testMark1':'0'})
   _append_unique(output,seen,'summary',{'subjectCode':'CS101','percentage':90})
  self.assertEqual(len(output['results']),1);self.assertEqual(len(output['summary']),1);self.assertEqual(output.truncated_kinds,{'records'})
 def test_grouped_td_headers_preserve_each_assessment_column(self):
  html='<table><tr><td rowspan="2">Course Code</td><td colspan="2">Test 1</td><td colspan="2">Test 2</td></tr><tr><td>Marks</td><td>Max</td><td>Marks</td><td>Max</td></tr><tr><td>CS101</td><td>0</td><td>30</td><td>24</td><td>30</td></tr></table>'
  rows=parse_academic_page(html)['results'];self.assertTrue(rows);self.assertEqual(rows[0]['testMark1'],'0');self.assertEqual(rows[0]['testMark2'],'24');self.assertEqual(rows[0]['testMark2Max'],'30')
 def test_grouped_header_does_not_consume_a_real_body_row_as_a_header(self):
  html='<table><tr><td rowspan="2">Course Code</td><td colspan="2">Test 1</td></tr><tr><td>CS101</td><td>12</td><td>30</td></tr></table>'
  self.assertEqual(parse_academic_page(html)['results'],[])
 def test_attendance_td_headers_and_span_identity_are_supported(self):
  html='<table><tr><td>Course</td><td>Student Session</td><td>Present</td><td>Absent</td><td>Present %</td></tr><tr><td><span class="code">CS101</span><span class="name">Computing</span></td><td>10</td><td>9</td><td>1</td><td>90</td></tr></table>'
  self.assertEqual(parse_academic_page(html)['summary'][0]['percentage'],90)
 def test_case_and_submit_element_variants_keep_only_the_known_read_button(self):
  url='https://ams.veltech.edu.in/internalmark.aspx'
  html='<form method="post" action="internalmark.aspx"><input type="hidden" name="__VIEWSTATE" value="state"><input type="hidden" name="__EVENTVALIDATION" value="valid"><select name="ctl00$MainContent$Semlist"><option value="WS2526">WS2526</option></select><button type="submit" name="ctl00$MainContent$Button1" value="View Internal Marks">View Internal Marks</button><input name="DeleteButton" value="Delete"></form>'
  self.assertEqual(len(report_choices(html,url)),1);payload=report_payload(html,url,'WS2526');self.assertEqual(payload['ctl00$MainContent$Button1'],'View Internal Marks');self.assertNotIn('DeleteButton',payload)
  self.assertEqual(report_choices(html.replace('View Internal Marks','Delete'),url),[])

class DashboardCompletenessTests(unittest.IsolatedAsyncioTestCase):
 async def test_inline_dashboard_truncation_is_never_reported_as_complete(self):
  from types import SimpleNamespace
  from app.services.ams.academic_pages import collect_academic_pages
  html='<table><tr><th>Course Code</th><th>Test 1</th></tr>'+''.join('<tr><td>CS'+str(n)+'</td><td>20</td></tr>' for n in range(4))+'</table>'
  session={'client':object(),'dashboard_html':html,'url':'https://ams.veltech.edu.in/Student.aspx'}
  with patch('app.services.ams.academic_pages.MAX_ROWS',2):data=await collect_academic_pages(session,SimpleNamespace())
  self.assertEqual(len(data['results']),2);self.assertIn('results',data['truncatedKinds']);self.assertEqual(data['modules'][0]['pendingReports'],1);self.assertTrue(data['modules'][0]['rowLimitReached'])
