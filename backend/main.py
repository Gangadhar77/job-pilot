from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from config import get_settings

from routers import resume, jobs, tailor, tracker, interview, auth

settings = get_settings()

app = FastAPI(
    title="JobPilot API",
    description="AI-powered job application platform",
    version="1.0.0"
)

# CORS - allow frontend, extension, and injected content scripts during development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth.router,      prefix="/api/auth",      tags=["Auth"])
app.include_router(resume.router,    prefix="/api/resume",    tags=["Resume"])
app.include_router(jobs.router,      prefix="/api/jobs",      tags=["Jobs"])
app.include_router(tailor.router,    prefix="/api/tailor",    tags=["Tailor"])
app.include_router(tracker.router,   prefix="/api/tracker",   tags=["Tracker"])
app.include_router(interview.router, prefix="/api/interview", tags=["Interview"])

@app.get("/")
def root():
    return {"status": "JobPilot API running", "version": "1.0.0"}

@app.get("/health")
def health():
    return {"status": "ok"}
