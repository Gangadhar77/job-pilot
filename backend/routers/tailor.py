from fastapi import APIRouter, HTTPException, Header
from fastapi.responses import Response
from pydantic import BaseModel
from services.ai_service import tailor_resume, generate_cover_letter, analyze_skills_gap
from services.pdf_service import generate_resume_pdf, generate_filename
from utils.supabase_client import get_supabase
import uuid

router = APIRouter()

def get_user_id(authorization: str) -> str:
    supabase = get_supabase()
    token = authorization.replace("Bearer ", "")
    user = supabase.auth.get_user(token)
    if not user or not user.user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return user.user.id

class TailorRequest(BaseModel):
    resume_id: str
    job_listing_id: str = None
    jd_text: str               # job description text
    job_title: str
    company: str
    location: str = "USA"

class CoverLetterRequest(BaseModel):
    resume_id: str
    jd_text: str
    job_title: str
    company: str

class SkillsGapRequest(BaseModel):
    resume_id: str

@router.post("/resume")
async def tailor_resume_endpoint(data: TailorRequest, authorization: str = Header(...)):
    """Tailor resume to a specific job description."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()

    # Get resume
    resume_result = supabase.table("resumes").select("*").eq("id", data.resume_id).eq("user_id", user_id).execute()
    if not resume_result.data:
        raise HTTPException(status_code=404, detail="Resume not found")
    resume = resume_result.data[0]

    # Tailor with AI
    result = await tailor_resume(
        resume_text=resume["raw_text"],
        jd_text=data.jd_text,
        job_title=data.job_title,
        company=data.company,
        location=data.location
    )

    # Get user profile for name
    profile = supabase.table("profiles").select("full_name").eq("id", user_id).execute()
    user_name = profile.data[0]["full_name"] if profile.data else "User"

    # Generate PDF
    skills = resume.get("parsed_data", {}).get("skills", [])
    pdf_bytes = generate_resume_pdf(
        resume_text=result["tailored_resume"],
        user_name=user_name,
        job_title=data.job_title,
        company=data.company,
        skills=skills
    )

    # Get version number for this user
    existing = supabase.table("tailored_resumes").select("id").eq("user_id", user_id).execute()
    version = len(existing.data) + 1

    filename = generate_filename(user_name, data.job_title, data.company, version)

    # Upload PDF to storage
    file_path = f"{user_id}/tailored/{filename}"
    supabase.storage.from_("tailored-resumes").upload(file_path, pdf_bytes)
    file_url = supabase.storage.from_("tailored-resumes").get_public_url(file_path)

    # Save tailored resume record
    record = supabase.table("tailored_resumes").insert({
        "user_id": user_id,
        "base_resume_id": data.resume_id,
        "job_listing_id": data.job_listing_id,
        "tailored_text": result["tailored_resume"],
        "file_url": file_url,
        "file_name": filename,
        "ats_score_before": result["ats_score_before"],
        "ats_score_after": result["ats_score_after"],
        "keywords_added": result.get("keywords_added", []),
        "metadata_injected": True
    }).execute()

    return {
        "tailored_resume_id": record.data[0]["id"],
        "file_url": file_url,
        "file_name": filename,
        "ats_score_before": result["ats_score_before"],
        "ats_score_after": result["ats_score_after"],
        "keywords_added": result.get("keywords_added", []),
        "changes_made": result.get("changes_made", []),
        "missing_keywords": result.get("missing_keywords", []),
        "ats_tips": result.get("ats_tips", [])
    }

@router.post("/cover-letter")
async def cover_letter_endpoint(data: CoverLetterRequest, authorization: str = Header(...)):
    """Generate a personalized cover letter."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()

    resume_result = supabase.table("resumes").select("raw_text").eq("id", data.resume_id).eq("user_id", user_id).execute()
    if not resume_result.data:
        raise HTTPException(status_code=404, detail="Resume not found")

    profile = supabase.table("profiles").select("full_name").eq("id", user_id).execute()
    user_name = profile.data[0]["full_name"] if profile.data else "Applicant"

    cover_letter = await generate_cover_letter(
        resume_text=resume_result.data[0]["raw_text"],
        jd_text=data.jd_text,
        job_title=data.job_title,
        company=data.company,
        user_name=user_name
    )

    return {"cover_letter": cover_letter}

@router.get("/download/{tailored_resume_id}")
async def download_pdf(tailored_resume_id: str, authorization: str = Header(...)):
    """Download tailored resume as PDF."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()

    record = supabase.table("tailored_resumes").select("*").eq("id", tailored_resume_id).eq("user_id", user_id).execute()
    if not record.data:
        raise HTTPException(status_code=404, detail="Resume not found")

    r = record.data[0]
    profile = supabase.table("profiles").select("full_name").eq("id", user_id).execute()
    user_name = profile.data[0]["full_name"] if profile.data else "User"

    resume_result = supabase.table("resumes").select("parsed_data").eq("id", r["base_resume_id"]).execute()
    skills = []
    if resume_result.data:
        skills = resume_result.data[0].get("parsed_data", {}).get("skills", [])

    pdf_bytes = generate_resume_pdf(
        resume_text=r["tailored_text"],
        user_name=user_name,
        job_title="Resume",
        company="",
        skills=skills
    )

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{r["file_name"]}"'}
    )

@router.post("/skills-gap")
async def skills_gap_endpoint(data: SkillsGapRequest, authorization: str = Header(...)):
    """Analyze skills gap across recent job listings."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()

    resume_result = supabase.table("resumes").select("raw_text").eq("id", data.resume_id).eq("user_id", user_id).execute()
    if not resume_result.data:
        raise HTTPException(status_code=404, detail="Resume not found")

    # Get recent JDs from tracker
    apps = supabase.table("job_applications")\
        .select("job_listings(description)")\
        .eq("user_id", user_id)\
        .limit(10)\
        .execute()

    jd_texts = [a["job_listings"]["description"] for a in apps.data if a.get("job_listings", {}).get("description")]

    if not jd_texts:
        return {"message": "Apply to some jobs first to generate skills gap analysis"}

    return await analyze_skills_gap(resume_result.data[0]["raw_text"], jd_texts)
