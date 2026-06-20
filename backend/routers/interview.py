from fastapi import APIRouter, HTTPException, Header
from pydantic import BaseModel
from services.ai_service import generate_interview_prep
from utils.supabase_client import get_supabase

router = APIRouter()

def get_user_id(authorization: str) -> str:
    supabase = get_supabase()
    token = authorization.replace("Bearer ", "")
    user = supabase.auth.get_user(token)
    if not user or not user.user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return user.user.id

class InterviewPrepRequest(BaseModel):
    application_id: str

@router.post("/generate")
async def generate_prep(data: InterviewPrepRequest, authorization: str = Header(...)):
    """Generate interview prep for a specific application."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()

    # Get application with job details
    app = supabase.table("job_applications")\
        .select("*, job_listings(title, company, description), tailored_resumes(tailored_text)")\
        .eq("id", data.application_id)\
        .eq("user_id", user_id)\
        .execute()

    if not app.data:
        raise HTTPException(status_code=404, detail="Application not found")

    a = app.data[0]
    job = a.get("job_listings") or {}
    tailored = a.get("tailored_resumes") or {}

    # Get base resume if no tailored
    resume_text = tailored.get("tailored_text", "")
    if not resume_text:
        base = supabase.table("resumes").select("raw_text").eq("user_id", user_id).eq("is_base", True).limit(1).execute()
        resume_text = base.data[0]["raw_text"] if base.data else ""

    questions = await generate_interview_prep(
        resume_text=resume_text,
        jd_text=job.get("description", ""),
        job_title=a.get("title", job.get("title", "")),
        company=a.get("company", job.get("company", ""))
    )

    # Save to DB
    existing = supabase.table("interview_prep").select("id").eq("application_id", data.application_id).execute()
    if existing.data:
        supabase.table("interview_prep").update({"questions": questions}).eq("application_id", data.application_id).execute()
    else:
        supabase.table("interview_prep").insert({
            "user_id": user_id,
            "application_id": data.application_id,
            "questions": questions
        }).execute()

    # Mark as generated
    supabase.table("job_applications").update({"interview_prep_generated": True}).eq("id", data.application_id).execute()

    return {
        "questions": questions,
        "total": len(questions),
        "job_title": a.get("title"),
        "company": a.get("company")
    }

@router.get("/{application_id}")
async def get_prep(application_id: str, authorization: str = Header(...)):
    """Get saved interview prep for an application."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()

    result = supabase.table("interview_prep")\
        .select("*")\
        .eq("application_id", application_id)\
        .eq("user_id", user_id)\
        .execute()

    if not result.data:
        raise HTTPException(status_code=404, detail="No interview prep found. Generate it first.")

    return result.data[0]
