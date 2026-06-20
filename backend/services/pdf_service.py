import io
import re
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, HRFlowable
from reportlab.lib.enums import TA_LEFT, TA_CENTER

def generate_resume_pdf(
    resume_text: str,
    user_name: str,
    job_title: str,
    company: str,
    skills: list[str] = None,
    date_str: str = None
) -> bytes:
    """
    Generate ATS-clean PDF from resume text.
    Injects metadata: author, keywords, subject.
    Smart filename: Name.JobTitle-Company-Date.pdf
    """
    if not date_str:
        date_str = datetime.now().strftime("%Y%m%d")

    buffer = io.BytesIO()

    # ATS-safe: no columns, no tables, standard fonts
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=0.75 * inch,
        leftMargin=0.75 * inch,
        topMargin=0.75 * inch,
        bottomMargin=0.75 * inch,
        # --- METADATA INJECTION ---
        title=f"{user_name} - {job_title} Resume",
        author=user_name,
        subject=f"{job_title} at {company}",
        keywords=", ".join(skills or []) + f", {job_title}, {company}",
        creator="JobPilot AI"
    )

    styles = getSampleStyleSheet()

    # Custom styles - ATS safe fonts only
    name_style = ParagraphStyle(
        'NameStyle', parent=styles['Normal'],
        fontSize=18, fontName='Helvetica-Bold',
        alignment=TA_CENTER, spaceAfter=4
    )
    section_style = ParagraphStyle(
        'SectionStyle', parent=styles['Normal'],
        fontSize=11, fontName='Helvetica-Bold',
        spaceBefore=10, spaceAfter=4,
        textColor=colors.HexColor('#1a1a2e')
    )
    body_style = ParagraphStyle(
        'BodyStyle', parent=styles['Normal'],
        fontSize=10, fontName='Helvetica',
        leading=14, spaceAfter=2
    )
    contact_style = ParagraphStyle(
        'ContactStyle', parent=styles['Normal'],
        fontSize=9, fontName='Helvetica',
        alignment=TA_CENTER, spaceAfter=8,
        textColor=colors.HexColor('#444444')
    )

    story = []
    lines = resume_text.strip().split('\n')
    current_section = None
    is_first_line = True

    for line in lines:
        line = line.strip()
        if not line:
            story.append(Spacer(1, 4))
            continue

        # Detect name (first non-empty line)
        if is_first_line:
            story.append(Paragraph(escape_xml(line), name_style))
            is_first_line = False
            continue

        # Detect contact info lines (contains @ or phone pattern)
        if re.search(r'@|\(\d{3}\)|\+1|linkedin\.com|github\.com|portfolio', line.lower()):
            story.append(Paragraph(escape_xml(line), contact_style))
            continue

        # Detect section headers (all caps or ends with :)
        if is_section_header(line):
            story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor('#1a1a2e'), spaceAfter=4))
            story.append(Paragraph(escape_xml(line.upper()), section_style))
            current_section = line.lower()
            continue

        # Bullet points
        if line.startswith(('•', '-', '·', '*', '▪')):
            clean = line.lstrip('•-·*▪ ')
            story.append(Paragraph(f"• {escape_xml(clean)}", body_style))
            continue

        # Regular text
        story.append(Paragraph(escape_xml(line), body_style))

    doc.build(story)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes


def is_section_header(line: str) -> bool:
    """Detect if a line is a resume section header."""
    headers = [
        'summary', 'objective', 'experience', 'work experience',
        'education', 'skills', 'technical skills', 'certifications',
        'projects', 'achievements', 'awards', 'publications',
        'volunteer', 'languages', 'interests', 'references'
    ]
    clean = line.strip().lower().rstrip(':')
    return clean in headers or (line.isupper() and len(line.split()) <= 4)


def escape_xml(text: str) -> str:
    """Escape XML special characters for ReportLab."""
    return (text
        .replace('&', '&amp;')
        .replace('<', '&lt;')
        .replace('>', '&gt;')
        .replace('"', '&quot;')
        .replace("'", '&#39;'))


def generate_filename(user_name: str, job_title: str, company: str, version: int = 1) -> str:
    """
    Generate smart filename: Ghani.AIEngineer-NVIDIA-20260606-v1.pdf
    Your exact specification from your notes!
    """
    date_str = datetime.now().strftime("%Y%m%d")
    clean_name = user_name.replace(' ', '')
    clean_title = job_title.replace(' ', '').replace('/', '')
    clean_company = company.replace(' ', '').replace(',', '')
    return f"{clean_name}.{clean_title}-{clean_company}-{date_str}-v{version}.pdf"
