import httpx
import fitz  # PyMuPDF
import json
from pathlib import Path
from config import get_settings

settings = get_settings()

async def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract raw text from PDF using PyMuPDF."""
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    text = ""
    for page in doc:
        text += page.get_text()
    doc.close()
    return text.strip()

async def parse_resume_with_extracta(file_bytes: bytes, filename: str) -> dict:
    """
    Send resume to Extracta.ai for structured parsing.
    Falls back to Claude-based parsing if Extracta key not set.
    """
    if not settings.extracta_api_key:
        return await parse_resume_with_claude(file_bytes)

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            # Step 1: Upload to Extracta
            response = await client.post(
                "https://api.extracta.ai/api/v1/createExtraction",
                headers={"apiKey": settings.extracta_api_key},
                json={
                    "documentType": "resume",
                    "fields": [
                        "full_name", "email", "phone", "location",
                        "linkedin_url", "portfolio_url",
                        "summary", "skills", "experience",
                        "education", "certifications", "languages"
                    ]
                }
            )
            extraction = response.json()
            extraction_id = extraction.get("extractionId")

            # Step 2: Upload file
            await client.post(
                f"https://api.extracta.ai/api/v1/uploadFile/{extraction_id}",
                headers={"apiKey": settings.extracta_api_key},
                files={"file": (filename, file_bytes, "application/pdf")}
            )

            # Step 3: Poll for result
            for _ in range(15):
                import asyncio
                await asyncio.sleep(2)
                result = await client.get(
                    f"https://api.extracta.ai/api/v1/getResults/{extraction_id}",
                    headers={"apiKey": settings.extracta_api_key}
                )
                data = result.json()
                if data.get("status") == "completed":
                    return data.get("results", {})

        # If polling timed out, fall back
        return await parse_resume_with_claude(file_bytes)

    except Exception:
        return await parse_resume_with_claude(file_bytes)


async def parse_resume_with_claude(file_bytes: bytes) -> dict:
    """Fallback: use Claude to parse resume text into structured data."""
    import anthropic
    raw_text = await extract_text_from_pdf(file_bytes)

    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    message = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=2000,
        messages=[{
            "role": "user",
            "content": f"""Parse this resume into structured JSON. Return ONLY valid JSON, no markdown.

Resume text:
{raw_text}

Return this exact structure:
{{
  "full_name": "",
  "email": "",
  "phone": "",
  "location": "",
  "linkedin_url": "",
  "portfolio_url": "",
  "summary": "",
  "skills": [],
  "experience": [
    {{"title": "", "company": "", "duration": "", "description": ""}}
  ],
  "education": [
    {{"degree": "", "institution": "", "year": ""}}
  ],
  "certifications": [],
  "languages": []
}}"""
        }]
    )

    try:
        return json.loads(message.content[0].text)
    except Exception:
        return {"raw_text": raw_text, "parse_error": "Could not parse structure"}
