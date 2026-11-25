"""Persist source rows in the authenticated student's document, retaining partial data."""
from datetime import datetime, timezone
import logging
import json
from decimal import Decimal,InvalidOperation
from app.services.result_merge import ASSESSMENTS, GRADES, published
from app.services.ams.record_limits import COLLECTED_ROW_LIMITS

_META={'source','sourceUpdatedAt','sourceUrl','sourceReport','retainedFields'}
def _same_value(field,left,right):
    if isinstance(left,str) and isinstance(right,str) and left.strip()==right.strip():return True
    if field in ASSESSMENTS or field.endswith(('Max','Maximum')) or field in {'credits','gradePoints','gradePoint','gpa','cgpa'}:
        try:return Decimal(str(left))==Decimal(str(right))
        except InvalidOperation:pass
    return left==right

from bson import ObjectId


def store_academic_rows(db, student_id, data, *, previous=None):
    own={'_id':ObjectId(student_id),'active':{'$ne':False}}
    persisted=db.users.find_one(own)
    if not persisted:return {'summary':0,'records':0,'results':0}
    # Incremental checkpoints always merge against the job's original records.
    # A later contradictory view must restore those records, rather than keep
    # the provisional first value written by an earlier checkpoint.
    existing=persisted if previous is None else previous
    persisted_keys={(row.get('subjectCode',''),row.get('date',''),row.get('period',''))
                    for row in persisted.get('amsClassRecords',[]) if isinstance(row,dict)}
    new_absences=[]
    now=datetime.now(timezone.utc).isoformat()
    updates={};accepted={'summary':0,'records':0,'results':0}
    if data.get('records') and data.get('attendanceSummaryMissing') is True:
        # Keep the old official summary for recovery, but do not present its old
        # totals as current when a fresh matrix explicitly has no summary.
        updates['amsAttendanceSummaryMissing']=True
    specs=(('summary','amsAttendanceSummary',('subjectCode',)),
           ('records','amsClassRecords',('subjectCode','date','period')),
           ('results','results',('courseCode','semester','resultType','examinationSession','sourceSelection')))
    for kind, field, keys in specs:
        incoming=data.get(kind) or []
        if not incoming:
            continue
        previous=[row for row in existing.get(field,[]) if isinstance(row,dict)]
        if kind=='results':
            # New, explicitly identified selector reports replace only the old
            # ambiguous copy of that same course/report/term. Other history stays.
            base_keys=keys[:-1]
            identified={tuple(row.get(k,'') for k in base_keys) for row in incoming if row.get('sourceSelection')}
            previous=[row for row in previous if row.get('sourceSelection') or tuple(row.get(k,'') for k in base_keys) not in identified]
        merged={tuple(row.get(k,'') for k in keys):row for row in previous}
        grouped={}
        checkpoint_index={tuple(row.get(k,'') for k in keys):row for row in persisted.get(field,[]) if isinstance(row,dict)}
        for row in incoming:
            key=tuple(row.get(k,'') for k in keys)
            grouped.setdefault(key,[]).append(row)
        for key, rows in grouped.items():
            unique={json.dumps(row,sort_keys=True,default=str) for row in rows}
            if len(unique)>1:
                if kind=='results':
                    combined={};conflict=False
                    for row in rows:
                        for column,item in row.items():
                            if item in (None,''):continue
                            # A placeholder in one view cannot contradict a published mark in another.
                            if column in (*ASSESSMENTS, *GRADES) and not published(item):
                                continue
                            if column not in _META and column in combined and not _same_value(column,combined[column],item):conflict=True
                            combined[column]=item
                    if conflict:continue
                    value=combined
                elif kind!='records':
                    continue  # Contradictory totals cannot replace confirmed source data.
                else:value={**rows[0],'status':'unknown'}
            else:
                value=rows[0]
            old=merged.get(key)
            if kind=='results':
                checkpoint=checkpoint_index.get(key,{})
                fallback={**(old or {}),**checkpoint}
                retained=[name for name in (*ASSESSMENTS,*GRADES) if not published(value.get(name)) and published(fallback.get(name))]
                if retained:
                    value={**value,**{field:fallback[field] for field in retained},'retainedFields':retained}
                    for retained_field in retained:
                        for suffix in ('Max','Maximum'):
                            if retained_field+suffix in fallback:value[retained_field+suffix]=fallback[retained_field+suffix]
            comparable=lambda item:{k:v for k,v in item.items() if k not in {'source','sourceUpdatedAt'}}
            merged[key]=old if old and comparable(old)==comparable(value) else {**value,'source':'ams','sourceUpdatedAt':now}
            if kind=='records' and key not in persisted_keys and str(value.get('status','')).lower()=='absent':
                new_absences.append(merged[key])
            accepted[kind]+=1
        updates[field]=list(merged.values())[-COLLECTED_ROW_LIMITS[kind]:]
    if accepted['summary']:
        updates['amsAttendanceSummaryMissing']=False
    if data.get('availableTerms'):
        updates['amsAvailableTerms']=list(dict.fromkeys([*existing.get('amsAvailableTerms',[]),*data['availableTerms']]))[-60:]
    if data.get('resultSummary'):
        summaries=[row for row in existing.get('resultSummary',[]) if isinstance(row,dict)]
        incoming={}
        for row in data['resultSummary']:
            key=(row.get('label'),row.get('semester'),row.get('examinationSession'))
            group=incoming.setdefault(key,[])
            if row not in group:group.append(row)
        for key,rows in incoming.items():
            summaries=[old for old in summaries if (old.get('label'),old.get('semester'),old.get('examinationSession'))!=key]
            summaries.extend({**row,'source':'ams','sourceUpdatedAt':now} for row in rows)
        updates['resultSummary']=summaries[-200:]
    if updates:
        saved=db.users.update_one(own,{'$set':updates})
        if saved.matched_count and new_absences:
            # Repeated incremental checkpoints must not replay old records.
            # The notification service also validates date, preferences and a
            # deterministic owner/class identity before delivery.
            try:
                from app.services.notification_service import NotificationService
                NotificationService(db).notify_new_absences(student_id,new_absences)
            except Exception:
                logging.getLogger(__name__).warning('New attendance notification could not be prepared.')
    return accepted
