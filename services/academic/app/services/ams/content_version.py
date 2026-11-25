"""Content-only revision; status checks and identical records do not change it."""
import hashlib
import json
from bson import ObjectId

def publish_content_version(db,sid):
    user=db.users.find_one({'_id':ObjectId(sid)}) or {}
    metadata=db.timetable_metadata.find_one({'studentId':sid}) or {}
    def clean(value):
        if isinstance(value,dict):return {k:clean(v) for k,v in value.items() if k not in {'_id','sourceUpdatedAt','updatedAt','createdAt','lastSyncedAt','checkedAt','verifiedAt','portalPrincipalVerifiedAt','lastAttemptAt','lastSuccessAt','sourceCheckedAt','amsSync'}}
        if isinstance(value,list):return [clean(row) for row in value]
        return value
    fields=['amsAvailableTerms','secondaryResults','amsAttendanceSummary','amsAttendanceSummaryMissing','amsClassRecords','results','resultSummary','credits','creditSummary','fees','examinations','documents','requests','officialAcademic','name','branch','semester','degree','batch','regulation','photoDataUri','mentorPhone']
    fields.extend(['vtuNumber','rollNumber','phoneNumber','gender','dateOfBirth','fatherName','motherName',
                   'community','religion','nationality','aadhaarNumber','academicBankCreditsId',
                   'registrationStatus','amsEmail','academicYear','year','section','mentorName','department','amsOfficialProfile'])
    from app.models.timetable import TIMETABLE
    timetable=list(db[TIMETABLE].find({'studentId':sid,'active':{'$ne':False}}))
    content={'timetable':timetable,'student':{k:user.get(k) for k in fields},'metadata':{k:metadata.get(k) for k in ['courses','amsRegisteredCourses','registeredCourses','offerings','registrationWarnings','gradeScale','creditDetails','fees','examinations','documents']}}
    version=hashlib.sha256(json.dumps(clean(content),sort_keys=True,default=str,separators=(',',':')).encode()).hexdigest()
    db.timetable_metadata.update_one({'studentId':sid},{'$set':{'amsSync.contentVersion':version}},upsert=True)
    return version
