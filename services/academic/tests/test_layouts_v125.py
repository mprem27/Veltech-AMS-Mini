import unittest
from app.services.ams.academic_pages import parse_academic_page
SUMMARY='<table><tr><td>Course</td><td>Student Session</td><td>Present</td><td>Absent</td><td>present %</td></tr><tr><td>CS101<br>Computing</td><td>10</td><td>8</td><td>2</td><td>80</td></tr></table>'
GRID='<table><tr><td>Date</td><td>hr1</td><td>HR 2</td></tr><tr><td>15-10-2026</td><td>CS101(P)</td><td>CS101(A)</td></tr></table>'
class AttendanceVariants(unittest.TestCase):
 def test_plain_explicit_course_identity_and_td_hour_headers(self):
  data=parse_academic_page(SUMMARY+GRID);self.assertEqual(data['summary'][0]['percentage'],80);self.assertEqual([row['status'] for row in data['records']],['present','absent'])
 def test_conflicting_css_still_rejects_a_period(self):
  data=parse_academic_page(SUMMARY+GRID.replace('<td>CS101(A)</td>','<td class="present">CS101(A)</td>'));self.assertEqual(len(data['records']),1)
 def test_conflicting_summary_does_not_lend_an_identity_to_period_rows(self):
  self.assertEqual(parse_academic_page(SUMMARY.replace('<td>2</td>','<td>5</td>')+GRID)['records'],[])
 def test_delimited_identity_is_supported_but_arbitrary_single_line_is_not_guessed(self):
  self.assertEqual(len(parse_academic_page(SUMMARY.replace('CS101<br>Computing','CS101 - Computing'))['summary']),1)
  self.assertEqual(parse_academic_page(SUMMARY.replace('CS101<br>Computing','CS101 Computing'))['summary'],[])
