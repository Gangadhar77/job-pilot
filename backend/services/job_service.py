import httpx
from config import get_settings

settings = get_settings()

JSEARCH_BASE = "https://jsearch.p.rapidapi.com"
HEADERS = {
    "X-RapidAPI-Key": settings.jsearch_api_key,
    "X-RapidAPI-Host": settings.jsearch_api_host
}

async def search_jobs(
    query: str,
    location: str = "USA",
    job_type: str = None,         # fulltime, parttime, contractor
    remote_only: bool = False,
    num_pages: int = 1,
    date_posted: str = "week",    # all, today, 3days, week, month
    visa_sponsorship: bool = False
) -> list[dict]:
    """Search jobs via JSearch API."""

    params = {
        "query": f"{query} in {location}",
        "num_pages": str(num_pages),
        "date_posted": date_posted,
        "country": "us",
        "language": "en"
    }

    if job_type:
        params["employment_types"] = job_type.upper()
    if remote_only:
        params["remote_jobs_only"] = "true"

    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.get(
            f"{JSEARCH_BASE}/search",
            headers=HEADERS,
            params=params
        )
        data = response.json()

    jobs = data.get("data", [])
    return [normalize_job(job) for job in jobs]


async def get_job_details(job_id: str) -> dict:
    """Get full details for a specific job."""
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.get(
            f"{JSEARCH_BASE}/job-details",
            headers=HEADERS,
            params={"job_id": job_id, "extended_publisher_details": "false"}
        )
        data = response.json()

    jobs = data.get("data", [])
    if jobs:
        return normalize_job(jobs[0])
    return {}


async def get_estimated_salary(
    job_title: str,
    location: str = "New York, USA",
    radius: int = 100
) -> dict:
    """Get salary estimate for a role."""
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.get(
            f"{JSEARCH_BASE}/estimated-salary",
            headers=HEADERS,
            params={
                "job_title": job_title,
                "location": location,
                "radius": str(radius)
            }
        )
        data = response.json()

    salaries = data.get("data", [])
    if salaries:
        s = salaries[0]
        return {
            "min_salary": s.get("min_salary"),
            "max_salary": s.get("max_salary"),
            "median_salary": s.get("median_salary"),
            "currency": s.get("salary_currency", "USD"),
            "period": s.get("salary_period", "YEAR")
        }
    return {}


def normalize_job(job: dict) -> dict:
    """Normalize JSearch job object to our standard format."""
    return {
        "external_id": job.get("job_id", ""),
        "title": job.get("job_title", ""),
        "company": job.get("employer_name", ""),
        "location": f"{job.get('job_city', '')}, {job.get('job_state', '')}".strip(", "),
        "country": job.get("job_country", "US"),
        "job_type": job.get("job_employment_type", "").lower(),
        "work_mode": detect_work_mode(job),
        "salary_min": job.get("job_min_salary"),
        "salary_max": job.get("job_max_salary"),
        "salary_period": job.get("job_salary_period", "YEAR"),
        "salary_currency": job.get("job_salary_currency", "USD"),
        "description": job.get("job_description", ""),
        "requirements": job.get("job_highlights", {}).get("Qualifications", []),
        "benefits": job.get("job_highlights", {}).get("Benefits", []),
        "responsibilities": job.get("job_highlights", {}).get("Responsibilities", []),
        "apply_url": job.get("job_apply_link", ""),
        "company_logo": job.get("employer_logo", ""),
        "posted_at": job.get("job_posted_at_datetime_utc", ""),
        "source": job.get("job_publisher", "").lower(),
        "is_remote": job.get("job_is_remote", False),
        "visa_sponsorship": False,  # JSearch doesn't always provide this
        "experience_required": job.get("job_required_experience", {}).get("required_experience_in_months"),
        "skills_required": job.get("job_required_skills", []) or [],
        "education_required": job.get("job_required_education", {}).get("postgraduate_degree", False)
    }

def detect_work_mode(job: dict) -> str:
    """Detect remote/hybrid/onsite from job data."""
    if job.get("job_is_remote"):
        return "remote"
    title = (job.get("job_title", "") + " " + job.get("job_description", "")[:200]).lower()
    if "hybrid" in title:
        return "hybrid"
    if "remote" in title:
        return "remote"
    return "onsite"
