import io
import subprocess
import time
import unittest
from unittest.mock import MagicMock,patch
from pypdf import PdfWriter
from PIL import Image,ImageDraw
from app.services.exam_schedule import parse_exam_schedule_file
from app.services.planning_import import _ocr_page

class BlankImportTests(unittest.TestCase):
 def test_blank_pdf_returns_reviewable_empty_rows_without_launching_ocr(self):
  writer=PdfWriter();writer.add_blank_page(600,800);content=io.BytesIO();writer.write(content)
  with patch('app.services.planning_import.subprocess.run',side_effect=AssertionError('Blank pages do not need OCR')):
   result=parse_exam_schedule_file('blank.pdf',content.getvalue())
  self.assertEqual(result['rows'],[]);self.assertTrue(result['requiresReview'])
 def test_slow_ocr_has_a_specific_retry_message_and_releases_rendered_bitmap(self):
  image=Image.new('RGB',(100,100),'white');ImageDraw.Draw(image).rectangle((10,10,20,20),fill='black')
  bitmap=MagicMock();bitmap.to_pil.return_value=image
  page=MagicMock();page.get_size.return_value=(100,100);page.render.return_value=bitmap
  with patch('app.services.planning_import.subprocess.run',side_effect=subprocess.TimeoutExpired('ocr',25)):
   with self.assertRaisesRegex(ValueError,'Text recognition timed out'):_ocr_page(page,None,time.monotonic()+30)
  bitmap.close.assert_called_once()
