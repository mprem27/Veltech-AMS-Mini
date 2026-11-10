"""Live data endpoint - returns current DB data for polling (no fresh AMS fetch)."""
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from app.config.database import get_db
from app.security.permissions import get_current_user
from app.services.ams.sync_status import read_sync_status

router = APIRouter(prefix='/portal', tags=['portal'])


@router.get('/live-data')
async def live_data(
    current_user: dict = Depends(get_current_user),
    db=Depends(get_db),
):
    """Returns current attendance + sync status for live polling.
    Does NOT trigger a new AMS sync - just returns what's in DB."""
    sid = str(current_user.get('id') or current_user.get('_id', ''))

    # Get latest attendance summary from DB (no AMS call)
    subjects = list(db.subjects.find({'studentId': sid}, {
        'subjectCode': 1,
        'subjectName': 1,
        'presentCount': 1,
        'absentCount': 1,
        'percentage': 1,
        'syncStatus': 1,
    }))

    if not subjects and not db.users.find_one({'_id': current_user.get('_id') or current_user.get('id')}):
        raise HTTPException(status_code=503, detail='No active AMS session. Sign in via the portal to sync attendance records.')

    # Normalize _id -> id
    for s in subjects:
        s['id'] = str(s.pop('_id'))

    sync_status = read_sync_status(db, sid)

    # Compute attendance summary from subjects
    total_present = sum(int(s.get('presentCount') or 0) for s in subjects)
    total_classes = sum(int(s.get('presentCount') or 0) + int(s.get('absentCount') or 0) for s in subjects)
    pct = round((total_present / total_classes * 100), 1) if total_classes > 0 else 0

    last_sync = sync_status.get('lastSync') or sync_status.get('updatedAt')

    return {
        'subjects': subjects,
        'syncStatus': sync_status,
        'lastSync': last_sync,
        'attendanceSummary': {
            'present': total_present,
            'total': total_classes,
            'pct': pct,
        },
        'timestamp': datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z'),
    }
