"""Persist optional source profile/photo enrichment as soon as it arrives."""
async def enrich_owned_profile(db,student_id,portal,adapter):
    profile=await adapter.get_student_profile(portal)
    if isinstance(profile,dict) and profile:
        from app.services.student_service import StudentService
        from app.services.ams.content_version import publish_content_version
        StudentService(db)._save_ams_profile(student_id,profile)
        publish_content_version(db,student_id)
    return profile
