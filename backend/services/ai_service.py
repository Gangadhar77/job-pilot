import anthropic
import json
import re
from config import get_settings

settings = get_settings()
client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

# ============================================
# ATS SCORE
# ============================================
def calculate_ats_score(resume_text: str, jd_text: str) -> dict:
    """Calculate keyword match score between resume and JD."""
    # Extract keywords from JD (basic NLP)
    jd_words = set(re.findall(r'\b[a-zA-Z]{3,}\b', jd_text.lower()))
    resume_words = set(re.findall(r'\b[a-zA-Z]{3,}\b', resume_text.lower()))

    # Common tech/professional stop words to ignore
    stop_words = {'the', 'and', 'for', 'with', 'you', 'are', 'will', 'our',
                  'have', 'this', 'that', 'from', 'they', 'their', 'been'}
    jd_words -= stop_words
    resume_words -= stop_words

    matched = jd_words.intersection(resume_words)
    score = int((len(matched) / max(len(jd_words), 1)) * 100)
    missing = list(jd_words - resume_words)[:20]

    return {
        "score": min(score, 100),
        "matched_keywords": list(matched)[:20],
        "missing_keywords": missing,
        "total_jd_keywords": len(jd_words),
        "matched_count": len(matched)
    }

# ============================================
# TAILOR RESUME
# ============================================
async def tailor_resume(
    resume_text: str,
    jd_text: str,
    job_title: str,
    company: str,
    location: str = "USA"
) -> dict:
    """Use Claude to tailor resume to a specific job description."""

    ats_before = calculate_ats_score(resume_text, jd_text)

    message = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=4000,
        messages=[{
            "role": "user",
            "content": f"""You are an expert resume writer and ATS optimization specialist.

Tailor this resume for the job below. Return ONLY valid JSON, no markdown.

JOB DETAILS:
Title: {job_title}
Company: {company}
Location: {location}

JOB DESCRIPTION:
{jd_text}

CURRENT RESUME:
{resume_text}

Instructions:
1. Rewrite the summary to align with this specific role and company
2. Add missing keywords from the JD naturally into experience bullets
3. Reorder/highlight skills that match the JD requirements
4. Add required experience points and certifications mentioned in JD
5. Keep all facts truthful - only rephrase and reorder, don't fabricate
6. Make it ATS-friendly (no tables, no columns, plain text)

Return this exact JSON structure:
{{
  "tailored_resume": "complete tailored resume text ready to use",
  "summary_new": "the new tailored summary paragraph",
  "keywords_added": ["list", "of", "keywords", "added"],
  "changes_made": ["bullet list of what was changed"],
  "ats_tips": ["additional tips to further improve score"]
}}"""
        }]
    )

    try:
        result = json.loads(message.content[0].text)
    except Exception:
        result = {
            "tailored_resume": message.content[0].text,
            "keywords_added": [],
            "changes_made": [],
            "ats_tips": []
        }

    ats_after = calculate_ats_score(result.get("tailored_resume", ""), jd_text)

    return {
        **result,
        "ats_score_before": ats_before["score"],
        "ats_score_after": ats_after["score"],
        "missing_keywords": ats_before["missing_keywords"],
        "matched_keywords": ats_after["matched_keywords"]
    }

# ============================================
# COVER LETTER
# ============================================
async def generate_cover_letter(
    resume_text: str,
    jd_text: str,
    job_title: str,
    company: str,
    user_name: str,
    location: str = "USA"
) -> str:
    """Generate a personalized cover letter."""

    message = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=1500,
        messages=[{
            "role": "user",
            "content": f"""Write a professional, personalized cover letter for this job application.

APPLICANT: {user_name}
JOB: {job_title} at {company} ({location})

JOB DESCRIPTION:
{jd_text}

RESUME:
{resume_text}

Instructions:
- 3 paragraphs max
- Opening: strong hook connecting my background to their specific need
- Middle: 2-3 specific achievements from resume that directly match JD requirements
- Closing: confident call to action
- Tone: professional but human, not generic
- Do NOT use phrases like "I am writing to express my interest"
- Reference the company by name at least twice
- Keep it under 300 words

Return only the cover letter text, no subject line needed."""
        }]
    )

    return message.content[0].text

# ============================================
# INTERVIEW PREP
# ============================================
async def generate_interview_prep(
    resume_text: str,
    jd_text: str,
    job_title: str,
    company: str
) -> list:
    """Generate role-specific interview questions and tips."""

    message = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=3000,
        messages=[{
            "role": "user",
            "content": f"""Generate interview preparation for this specific job application. Return ONLY valid JSON.

JOB: {job_title} at {company}
JOB DESCRIPTION: {jd_text}
MY RESUME: {resume_text}

Return a JSON array of 12 questions in this format:
[
  {{
    "question": "the interview question",
    "type": "behavioral|technical|situational|company",
    "why_asked": "why they ask this for this specific role",
    "tip": "how to answer this well based on my resume",
    "sample_answer_framework": "STAR method hint or specific framework"
  }}
]

Mix of: 4 behavioral, 4 technical (specific to JD skills), 2 situational, 2 company-specific.
Make questions SPECIFIC to this exact role and company, not generic."""
        }]
    )

    try:
        return json.loads(message.content[0].text)
    except Exception:
        return []

# ============================================
# FOLLOW-UP EMAIL
# ============================================
async def generate_followup_email(
    user_name: str,
    job_title: str,
    company: str,
    applied_date: str
) -> str:
    """Generate a follow-up email for a job application."""

    message = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=500,
        messages=[{
            "role": "user",
            "content": f"""Write a brief, professional follow-up email.

Applicant: {user_name}
Role: {job_title}
Company: {company}
Applied: {applied_date}

Instructions:
- Subject line included
- Max 4 sentences in body
- Polite, not pushy
- Reaffirm interest
- Request status update
- Format: Subject: ... \n\n [body]"""
        }]
    )

    return message.content[0].text

# ============================================
# SKILLS GAP ANALYSIS
# ============================================
async def analyze_skills_gap(
    resume_text: str,
    jd_texts: list[str]
) -> dict:
    """Analyze skills gap across multiple JDs."""

    combined_jds = "\n---\n".join(jd_texts[:10])  # limit to 10 JDs

    message = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=2000,
        messages=[{
            "role": "user",
            "content": f"""Analyze the skills gap between this resume and multiple job descriptions.
Return ONLY valid JSON.

RESUME:
{resume_text}

JOB DESCRIPTIONS (multiple roles):
{combined_jds}

Return:
{{
  "skills_you_have": ["skills present in resume AND required in JDs"],
  "skills_missing": [
    {{"skill": "skill name", "frequency": 3, "priority": "high|medium|low"}}
  ],
  "skills_to_add_immediately": ["top 5 skills to learn/add to resume"],
  "overall_match_percentage": 72,
  "recommendation": "one paragraph summary of what to focus on"
}}"""
        }]
    )

    try:
        return json.loads(message.content[0].text)
    except Exception:
        return {}
