from fastapi import APIRouter, HTTPException, Header
from pydantic import BaseModel
from typing import Optional
from services.ai_service import generate_followup_email
from utils.supabase_client import get_supabase
from datetime import datetime

router = APIRouter()

def get_user_id(authorization: str) -> str:
    supabase = get_supabase()
    token = authorization.replace("Bearer ", "")
    user = supabase.auth.get_user(token)
    if not user or not user.user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return user.user.id

class AddApplicationRequest(BaseModel):
    job_listing_id: Optional[str] = None
    tailored_resume_id: Optional[str] = None
    company: str
    title: str
    status: str = "saved"
    notes: Optional[str] = None
    apply_url: Optional[str] = None

class UpdateStatusRequest(BaseModel):
    status: str
    notes: Optional[str] = None

@router.post("/add")
async def add_application(data: AddApplicationRequest, authorization: str = Header(...)):
    """Add a job to tracker."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()

    applied_at = datetime.utcnow().isoformat() if data.status == "applied" else None
    follow_up_date = None
    if applied_at:
        from datetime import timedelta
        follow_up_date = (datetime.utcnow() + timedelta(days=7)).isoformat()

    record = supabase.table("job_applications").insert({
        "user_id": user_id,
        "job_listing_id": data.job_listing_id,
        "tailored_resume_id": data.tailored_resume_id,
        "company": data.company,
        "title": data.title,
        "status": data.status,
        "notes": data.notes,
        "applied_at": applied_at,
        "follow_up_date": follow_up_date
    }).execute()

    return record.data[0]

@router.get("/board")
async def get_board(authorization: str = Header(...)):
    """Get all applications grouped by status (Kanban)."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()

    result = supabase.table("job_applications")\
        .select("*, job_listings(title, company, location, apply_url, company_logo), tailored_resumes(file_url, file_name, ats_score_after)")\
        .eq("user_id", user_id)\
        .order("updated_at", desc=True)\
        .execute()

    # Group by status
    statuses = ["saved", "applied", "screening", "interview", "offer", "rejected"]
    board = {s: [] for s in statuses}

    for app in result.data:
        status = app.get("status", "saved")
        if status in board:
            board[status].append(app)

    return {
        "board": board,
        "total": len(result.data),
        "stats": {
            "total_applied": len(board["applied"]) + len(board["screening"]) + len(board["interview"]) + len(board["offer"]),
            "in_progress": len(board["screening"]) + len(board["interview"]),
            "offers": len(board["offer"]),
            "response_rate": calculate_response_rate(board)
        }
    }

@router.patch("/{app_id}/status")
async def update_status(app_id: str, data: UpdateStatusRequest, authorization: str = Header(...)):
    """Update application status."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()

    updates = {
        "status": data.status,
        "updated_at": datetime.utcnow().isoformat()
    }
    if data.notes:
        updates["notes"] = data.notes
    if data.status == "applied":
        updates["applied_at"] = datetime.utcnow().isoformat()
        from datetime import timedelta
        updates["follow_up_date"] = (datetime.utcnow() + timedelta(days=7)).isoformat()

    supabase.table("job_applications").update(updates).eq("id", app_id).eq("user_id", user_id).execute()
    return {"message": "Status updated"}

@router.get("/followups")
async def get_followups(authorization: str = Header(...)):
    """Get applications due for follow-up (7 days, no response)."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()

    now = datetime.utcnow().isoformat()
    result = supabase.table("job_applications")\
        .select("*")\
        .eq("user_id", user_id)\
        .eq("status", "applied")\
        .eq("follow_up_sent", False)\
        .lte("follow_up_date", now)\
        .execute()

    return result.data

@router.post("/{app_id}/followup-email")
async def generate_followup(app_id: str, authorization: str = Header(...)):
    """Generate follow-up email for an application."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()

    app = supabase.table("job_applications").select("*").eq("id", app_id).eq("user_id", user_id).execute()
    if not app.data:
        raise HTTPException(status_code=404, detail="Application not found")

    profile = supabase.table("profiles").select("full_name").eq("id", user_id).execute()
    user_name = profile.data[0]["full_name"] if profile.data else "Applicant"

    a = app.data[0]
    applied_date = a.get("applied_at", "recently")[:10] if a.get("applied_at") else "recently"

    email = await generate_followup_email(
        user_name=user_name,
        job_title=a["title"],
        company=a["company"],
        applied_date=applied_date
    )

    # Mark follow-up sent
    supabase.table("job_applications").update({"follow_up_sent": True}).eq("id", app_id).execute()

    return {"email": email}

@router.delete("/{app_id}")
async def delete_application(app_id: str, authorization: str = Header(...)):
    """Remove application from tracker."""
    user_id = get_user_id(authorization)
    supabase = get_supabase()
    supabase.table("job_applications").delete().eq("id", app_id).eq("user_id", user_id).execute()
    return {"message": "Application removed"}

def calculate_response_rate(board: dict) -> int:
    total = sum(len(v) for v in board.values())
    responded = len(board.get("screening", [])) + len(board.get("interview", [])) + len(board.get("offer", []))
    if total == 0:
        return 0
    return int((responded / total) * 100)
