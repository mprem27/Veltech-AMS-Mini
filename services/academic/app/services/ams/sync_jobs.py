import asyncio
"""Bounded owner-session jobs let verified sign-in finish before academic reports."""
from app.services.ams.active_sessions import active_ams_sessions
from app.services.ams.sync_service import sync_authenticated_records
from app.services.ams.sync_status import begin_sync,fail_sync
from app.services.ams.ams_adapter import AmsAuthenticationError

async def enqueue_sync(db,student_id,*,initial=False):
    async def run(portal,adapter):
        enrichment=None
        portal.pop('_ams_source_partial',None)
        try:
            profile=portal.pop('_initial_profile',None) if initial else None
            if initial:enrichment=asyncio.create_task(adapter.get_student_profile(portal))
            result=await sync_authenticated_records(db,student_id,portal,adapter,profile)
            previous_pending=None
            # Finish unread historical selections inside the same owned job;
            # do not wait for another user tap or the two-minute refresh window.
            for _ in range(3):
                pending=result.get('pendingReports',0) if isinstance(result,dict) else 0
                if not isinstance(pending,int) or pending<=0 or pending==previous_pending:break
                previous_pending=pending
                portal.pop('_ams_view_cache',None)
                result=await sync_authenticated_records(db,student_id,portal,adapter,profile or {})
            if enrichment:
                try:enriched=await enrichment
                except AmsAuthenticationError:raise
                except Exception:
                    from app.services.ams.sync_status import report_module
                    report_module(db,student_id,'profile','error',error='Additional profile details could not be loaded. Academic records remain available.')
                    enriched=None
                if isinstance(enriched,dict) and enriched:
                    from app.services.student_service import StudentService
                    from app.services.ams.content_version import publish_content_version
                    StudentService(db)._save_ams_profile(student_id,enriched)
                    publish_content_version(db,student_id)
                from app.services.ams.sync_status import finish_sync
                if not isinstance(result,dict) or not result.get('pendingReports'):finish_sync(db,student_id)
            portal.pop('_ams_view_cache',None)
            return True
        except AmsAuthenticationError:
            fail_sync(db,student_id,'AMS sign-in expired or the source changed. Sign in again to refresh.')
            client=portal.get('client')
            if client:await client.aclose()
            return False
        except ValueError:
            fail_sync(db,student_id,'An AMS page changed or is unavailable. Your connection and previous records are retained; retry the missing sections.')
            return False
        except Exception:
            fail_sync(db,student_id,'AMS data could not be refreshed. Previous records were retained; retry when the portal is available.')
            return False
        finally:
            portal.pop('_ams_source_partial',None)
            portal.pop('_ams_view_cache',None)
            if enrichment and not enrichment.done():
                enrichment.cancel()
                await asyncio.gather(enrichment,return_exceptions=True)
    started=await active_ams_sessions.start_job(student_id,run,min_interval_seconds=120,on_cancel=lambda:fail_sync(db,student_id,'AMS sync stopped. Previous records were retained.'))
    if started:begin_sync(db,student_id)
    return started
