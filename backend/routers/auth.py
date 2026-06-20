from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, EmailStr
from utils.supabase_client import get_supabase

router = APIRouter()

class SignUpRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str

class SignInRequest(BaseModel):
    email: EmailStr
    password: str

@router.post("/signup")
async def signup(data: SignUpRequest):
    supabase = get_supabase()
    try:
        result = supabase.auth.sign_up({
            "email": data.email,
            "password": data.password,
            "options": {"data": {"full_name": data.full_name}}
        })
        return {"message": "Account created. Check email to verify.", "user_id": result.user.id}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/signin")
async def signin(data: SignInRequest):
    supabase = get_supabase()
    try:
        result = supabase.auth.sign_in_with_password({
            "email": data.email,
            "password": data.password
        })
        return {
            "access_token": result.session.access_token,
            "refresh_token": result.session.refresh_token,
            "user": {
                "id": result.user.id,
                "email": result.user.email,
                "full_name": result.user.user_metadata.get("full_name", "")
            }
        }
    except Exception as e:
        raise HTTPException(status_code=401, detail="Invalid credentials")

@router.post("/signout")
async def signout():
    supabase = get_supabase()
    supabase.auth.sign_out()
    return {"message": "Signed out"}
