from fastapi import APIRouter, Query, Header, HTTPException
from services.job_service import search_jobs, get_job_details, get_estimated_salary
from services.ai_service import calculate_ats_score
from utils.supabase_client import get_supabase

router = APIRouter()

def get_user_id(authorization: str) -> str:
    supabase = get_supabase()
    token = authorization.replace("Bearer ", "")
    user = supabase.auth.get_user(token)
    if not user or not user.user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return user.user.id

@router.get("/search")
async def search(
    query: str = Query(..., description="Job title or keywords"),
    location: str = Query("USA"),
    job_type: str = Query(None),
    remote_only: bool = Query(False),
    date_posted: str = Query("week"),
    pages: int = Query(1),
    authorization: str = Header(...)
):
    """Search jobs and optionally score against user's base resume."""
    user_id = get_user_id(authorization)
    jobs = await search_jobs(
        query=query,
        location=location,
        job_type=job_type,
        remote_only=remote_only,
        date_posted=date_posted,
        num_pages=pages
    )

    # Get user's base resume for AI match scoring
    supabase = get_supabase()
    resume_result = supabase.table("resumes").select("raw_text").eq("user_id", user_id).eq("is_base", True).limit(1).execute()

    if resume_result.data:
        resume_text = resume_result.data[0]["raw_text"] or ""
        # Score each job against resume
        for job in jobs:
            jd = job.get("description", "")
            if jd and resume_text:
                score_data = calculate_ats_score(resume_text, jd)
                job["match_score"] = score_data["score"]
                job["matched_keywords"] = score_data["matched_keywords"][:5]
            else:
                job["match_score"] = 0
        # Sort by match score
        jobs.sort(key=lambda x: x.get("match_score", 0), reverse=True)

    # Cache jobs in DB
    for job in jobs:
        try:
            supabase.table("job_listings").upsert(
                {k: v for k, v in job.items() if v is not None},
                on_conflict="external_id"
            ).execute()
        except Exception:
            pass

    return {
        "jobs": jobs,
        "total": len(jobs),
        "query": query,
        "location": location
    }

@router.get("/details/{job_id}")
async def job_details(job_id: str, authorization: str = Header(...)):
    """Get full job details."""
    get_user_id(authorization)
    job = await get_job_details(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job

@router.get("/salary")
async def salary_estimate(
    job_title: str = Query(...),
    location: str = Query("New York, USA"),
    authorization: str = Header(...)
):
    """Get salary estimate for a role."""
    get_user_id(authorization)
    return await get_estimated_salary(job_title, location)

@router.get("/saved")
async def saved_jobs(authorization: str = Header(...)):
    """Get saved jobs from tracker."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()
    result = supabase.table("job_applications")\
        .select("*, job_listings(*)")\
        .eq("user_id", user_id)\
        .eq("status", "saved")\
        .execute()
    return result.data
