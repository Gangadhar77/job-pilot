from fastapi import APIRouter, UploadFile, File, HTTPException, Header
from pydantic import BaseModel
from services.resume_parser import extract_text_from_pdf, parse_resume_with_extracta
from utils.supabase_client import get_supabase
import uuid

router = APIRouter()

def get_user_id(authorization: str) -> str:
    """Extract user from Supabase JWT token."""
    supabase = get_supabase()
    token = authorization.replace("Bearer ", "")
    user = supabase.auth.get_user(token)
    if not user or not user.user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return user.user.id

@router.post("/upload")
async def upload_resume(
    file: UploadFile = File(...),
    authorization: str = Header(...)
):
    """Upload and parse a resume PDF."""
    user_id = get_user_id(authorization)

    if not file.filename.endswith(('.pdf', '.docx')):
        raise HTTPException(status_code=400, detail="Only PDF and DOCX supported")

    file_bytes = await file.read()
    if len(file_bytes) > 10 * 1024 * 1024:  # 10MB limit
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")

    supabase = get_supabase()

    # Upload to Supabase storage
    file_path = f"{user_id}/{uuid.uuid4()}/{file.filename}"
    supabase.storage.from_("resumes").upload(file_path, file_bytes)
    file_url = supabase.storage.from_("resumes").get_public_url(file_path)

    # Extract text
    raw_text = await extract_text_from_pdf(file_bytes)

    # Parse structured data
    parsed_data = await parse_resume_with_extracta(file_bytes, file.filename)

    # Get version number
    existing = supabase.table("resumes").select("version").eq("user_id", user_id).order("version", desc=True).limit(1).execute()
    next_version = (existing.data[0]["version"] + 1) if existing.data else 1

    # Save to DB
    resume_record = supabase.table("resumes").insert({
        "user_id": user_id,
        "version": next_version,
        "label": f"Resume v{next_version}",
        "file_url": file_url,
        "file_name": file.filename,
        "raw_text": raw_text,
        "parsed_data": parsed_data,
        "is_base": next_version == 1
    }).execute()

    # Update profile with parsed data
    if parsed_data.get("full_name"):
        supabase.table("profiles").update({
            "full_name": parsed_data.get("full_name"),
            "phone": parsed_data.get("phone"),
            "linkedin_url": parsed_data.get("linkedin_url"),
            "location": parsed_data.get("location")
        }).eq("id", user_id).execute()

    return {
        "message": "Resume uploaded and parsed",
        "resume": resume_record.data[0],
        "parsed_data": parsed_data,
        "raw_text_preview": raw_text[:500]
    }

@router.get("/list")
async def list_resumes(authorization: str = Header(...)):
    """Get all resumes for current user."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()
    result = supabase.table("resumes").select("*").eq("user_id", user_id).order("created_at", desc=True).execute()
    return result.data

@router.get("/{resume_id}")
async def get_resume(resume_id: str, authorization: str = Header(...)):
    """Get a specific resume."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()
    result = supabase.table("resumes").select("*").eq("id", resume_id).eq("user_id", user_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Resume not found")
    return result.data[0]

@router.delete("/{resume_id}")
async def delete_resume(resume_id: str, authorization: str = Header(...)):
    """Delete a resume."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()
    supabase.table("resumes").delete().eq("id", resume_id).eq("user_id", user_id).execute()
    return {"message": "Resume deleted"}
