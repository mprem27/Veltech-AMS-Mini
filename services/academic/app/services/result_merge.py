"""Preserve primary grades without hiding complementary secondary assessments."""
ASSESSMENTS=('testMark1','testMark2','testMark3','midTestMark1','midTestMark2','labMark','modelLabMark','assignmentMark','internalMark')
ASSESSMENTS=tuple(dict.fromkeys((*ASSESSMENTS,*(prefix+str(i) for prefix in ('testMark','midTestMark','labMark','modelLabMark','assignmentMark') for i in range(1,11)))))
GRADES=('grade','gradePoints','gradePoint','credits','gpa','cgpa','sgpa','overallPercentage','status')
def published(value):
 return value is not None and str(value).strip().casefold() not in {'','?','--','-','n/a','not published','not updated'}
def identity(row):
 return (str(row.get('courseCode') or row.get('subjectCode') or '').strip().upper(),str(row.get('semester','')).strip().upper())
def merge_primary_secondary(primary,secondary):
 output=list(primary)
 indexed={}
 for old in primary:
  if isinstance(old,dict):
   key=identity(old)
   if all(key):indexed.setdefault(key,[]).append(old)
 for row in secondary:
  if not isinstance(row,dict):continue
  matches=[old for old in indexed.get(identity(row),()) if not (old.get('examinationSession') and row.get('examinationSession') and old['examinationSession']!=row['examinationSession'])]
  copy=dict(row)
  # A final grade covers grade fields, not tests/internal marks for that course.
  if any(published(old.get(k)) for old in matches for k in ('grade','gradePoints','gradePoint')):
   for field in GRADES:copy.pop(field,None)
  for field in ASSESSMENTS:
   if any(published(old.get(field)) for old in matches):
    copy.pop(field,None);copy.pop(field+'Max',None);copy.pop(field+'Maximum',None)
  if any(published(copy.get(k)) for k in (*ASSESSMENTS,'grade','gradePoints','gradePoint')):output.append(copy)
 return output
