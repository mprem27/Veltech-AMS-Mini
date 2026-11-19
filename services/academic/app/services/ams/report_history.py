"""Owner-bound completion receipts, never source HTML, credentials or cookies."""
import asyncio
import time
import re
import logging

log=logging.getLogger(__name__)
from bson import ObjectId
from app.services.ams.metadata import owned_metadata

_KEY=re.compile(r'https://ams\.veltech\.edu\.in/(?:Marks|InternalMark|SemesterMark)\.aspx#[A-Za-z0-9_.-]{1,40}#(?:Regular|Arrear|Revaluation)?\Z',re.I)

def _restore_report_history(db,student_id,session):
    if session.get('_ams_report_history_loaded'):return
    session['_ams_report_history_loaded']=True
    if not db.users.find_one({'_id':ObjectId(student_id),'active':{'$ne':False}}):return
    wall=time.time();clock=asyncio.get_running_loop().time();seen=session.setdefault('_ams_report_checked',{})
    rows=owned_metadata(db,student_id).get('amsReportChecks',[])
    if not isinstance(rows,list):return
    for row in rows[:300]:
        if not isinstance(row,dict) or not _KEY.fullmatch(str(row.get('key',''))):continue
        stamp=row.get('checkedAt')
        if type(stamp) not in (int,float) or not 0<=wall-stamp<300:continue
        seen.setdefault(row['key'],clock-(wall-stamp))

def _save_report_history(db,student_id,session):
    seen=session.get('_ams_report_checked',{})
    if not seen or not db.users.find_one({'_id':ObjectId(student_id),'active':{'$ne':False}}):return
    wall=time.time();clock=asyncio.get_running_loop().time()
    checks=[{'key':key,'checkedAt':wall-max(0,clock-stamp)} for key,stamp in seen.items()
            if isinstance(key,str) and _KEY.fullmatch(key) and type(stamp) in (int,float) and 0<=clock-stamp<300]
    if checks:db.timetable_metadata.update_one({'studentId':student_id},{'$set':{'amsReportChecks':sorted(checks,key=lambda row:row['checkedAt'],reverse=True)[:300]}},upsert=True)


def restore_report_history(db,student_id,session):
    try:_restore_report_history(db,student_id,session)
    except Exception:
        # Completion receipts only accelerate history. A failed cache read must
        # never prevent real source reads or leak connection details to the UI.
        session.pop('_ams_report_history_loaded',None)
        log.warning('Report completion receipts could not be read; checking source reports.')


def save_report_history(db,student_id,session):
    try:_save_report_history(db,student_id,session)
    except Exception:
        log.warning('Report completion receipts could not be saved; source records are unaffected.')
