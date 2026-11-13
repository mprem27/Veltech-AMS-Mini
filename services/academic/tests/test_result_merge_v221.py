import unittest
from app.services.result_merge import merge_primary_secondary
from app.services.ams.storage import store_academic_rows
from bson import ObjectId
from pymongo import MongoClient

class SecondaryMergeTests(unittest.TestCase):
 def test_unidentified_courses_are_not_merged_by_a_shared_empty_key(self):
  rows=merge_primary_secondary([{'semester':'2','grade':'A'}],[{'semester':'2','grade':'B'}])
  self.assertEqual([row['grade'] for row in rows],['A','B'])
 def test_singular_grade_point_counts_as_a_primary_result(self):
  rows=merge_primary_secondary([{'courseCode':'X','semester':'2','gradePoint':0}],[{'courseCode':'X','semester':'2','gradePoint':7,'testMark1':4}])
  self.assertNotIn('gradePoint',rows[1]);self.assertEqual(rows[1]['testMark1'],4)
 def test_primary_grade_does_not_hide_secondary_internal_or_assignment_marks(self):
  rows=merge_primary_secondary([{'courseCode':'CS101','semester':'1','grade':'A','credits':'3'}],[{'courseCode':'CS101','semester':'1','grade':'B','internalMark':'37','assignmentMark':'9','source':'results-portal'}])
  self.assertEqual(len(rows),2);self.assertNotIn('grade',rows[1]);self.assertEqual(rows[1]['internalMark'],'37');self.assertEqual(rows[0]['grade'],'A')
 def test_exact_primary_marks_take_priority_including_zero(self):
  rows=merge_primary_secondary([{'courseCode':'CS101','semester':'1','internalMark':0}],[{'courseCode':'CS101','semester':'1','internalMark':'37','labMark':'20'}]);self.assertNotIn('internalMark',rows[1]);self.assertEqual(rows[1]['labMark'],'20')
 def test_distinct_published_attempts_and_missing_primary_values_survive(self):
  primary=[{'courseCode':'CS101','semester':'1','grade':'?','examinationSession':'May.2026'}];secondary=[{'courseCode':'CS101','semester':'1','grade':'A','examinationSession':'Nov.2026'}]
  self.assertEqual(len(merge_primary_secondary(primary,secondary)),2)

class PartialStorageTests(unittest.TestCase):
 def test_partial_assessment_refresh_retains_unreturned_fields_and_labels_them(self):
  c=MongoClient('mongodb://127.0.0.1:27017',serverSelectionTimeoutMS=1000);db=c['academic_test_result_v221_'+str(__import__('os').getpid())]
  try:
   sid=str(db.users.insert_one({'name':'Fictional student','results':[{'courseCode':'CS101','semester':'1','resultType':'Test marks','testMark1':'20','testMark2':'25','testMark2Max':'30'}]}).inserted_id)
   store_academic_rows(db,sid,{'results':[{'courseCode':'CS101','semester':'1','resultType':'Test marks','testMark1':'22'}]});row=db.users.find_one({'_id':ObjectId(sid)})['results'][0]
   self.assertEqual((row['testMark1'],row['testMark2']),('22','25'));self.assertIn('testMark2',row['retainedFields']);self.assertEqual(row['testMark2Max'],'30')
  finally:c.drop_database(db.name);c.close()

 def test_incremental_checkpoint_keeps_a_mark_fetched_earlier_in_the_same_sync(self):
  c=MongoClient('mongodb://127.0.0.1:27017',serverSelectionTimeoutMS=1000);db=c['academic_test_checkpoint_v213_'+str(__import__('os').getpid())]
  try:
   initial={'results':[{'courseCode':'CS101','semester':'1','resultType':'Test marks','testMark1':'10'}]}
   sid=str(db.users.insert_one(initial.copy()).inserted_id)
   store_academic_rows(db,sid,{'results':[{'courseCode':'CS101','semester':'1','resultType':'Test marks','testMark1':'20','testMark2':'25'}]},previous=initial)
   store_academic_rows(db,sid,{'results':[{'courseCode':'CS101','semester':'1','resultType':'Test marks','testMark1':'22'}]},previous=initial)
   row=db.users.find_one({'_id':ObjectId(sid)})['results'][0]
   self.assertEqual(row['testMark1'],'22');self.assertEqual(row['testMark2'],'25')
  finally:c.drop_database(db.name);c.close()

 def test_new_course_checkpoint_preserves_previous_assessment_in_same_run(self):
  c=MongoClient('mongodb://127.0.0.1:27017',serverSelectionTimeoutMS=1000);db=c['academic_test_new_checkpoint_v213_'+str(__import__('os').getpid())]
  try:
   baseline={'results':[]};sid=str(db.users.insert_one(baseline.copy()).inserted_id)
   store_academic_rows(db,sid,{'results':[{'courseCode':'NEW','semester':'1','internalMark':'31','labMark':'22'}]},previous=baseline)
   store_academic_rows(db,sid,{'results':[{'courseCode':'NEW','semester':'1','internalMark':'32'}]},previous=baseline)
   self.assertEqual(db.users.find_one({'_id':ObjectId(sid)})['results'][0]['labMark'],'22')
  finally:c.drop_database(db.name);c.close()
