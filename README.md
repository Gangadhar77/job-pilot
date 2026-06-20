# ✈ JobPilot — AI Job Application Platform

> Resume tailoring + job discovery + auto-tracking + interview prep — all in one tool.

---
## Contact Info

- Name: Gangadhar Sanniboyina(ghani)
- Gmail: gangadharsanniboyina@gmail.com

## 🗂️ Project Structure

```
jobpilot/
├── backend/          ← FastAPI Python backend
├── frontend/         ← React + Tailwind web app
├── extension/        ← Chrome extension
└── supabase/         ← Database schema
```

---

## ⚡ Setup in 4 Steps

### Step 1 — Supabase

1. Go to supabase.com → New Project → name it `jobpilot`
2. Go to **SQL Editor** → paste entire contents of `supabase/schema.sql` → Run
3. Go to **Storage** → Create two buckets:
   - `resumes` (private)
   - `tailored-resumes` (private)
4. Copy from **Settings → API**:
   - Project URL
   - anon public key
   - service_role key (secret)

---

### Step 2 — Backend

```bash
cd backend

# Copy and fill env file
cp .env.example .env
# → Fill in all API keys

# Install dependencies
pip install -r requirements.txt

# Install Playwright browser
playwright install chromium

# Run server
uvicorn main:app --reload --port 8000
```

API runs at: http://localhost:8000
API docs at: http://localhost:8000/docs

---

### Step 3 — Frontend

```bash
cd frontend

# Copy and fill env file
cp .env.example .env
# → Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY

# Install dependencies
npm install

# Run dev server
npm run dev
```

App runs at: http://localhost:5173

---

### Step 4 — Chrome Extension

1. Open Chrome → go to `chrome://extensions/`
2. Enable **Developer mode** (top right toggle)
3. Click **Load unpacked**
4. Select the `extension/` folder
5. Pin the JobPilot extension to your toolbar
6. Click the ✈ icon → sign in with your JobPilot account

---

## 🔑 API Keys Needed

| Service | Where to get | Cost |
|---------|-------------|------|
| Anthropic | console.anthropic.com | ~$0.003/tailor |
| JSearch | rapidapi.com → JSearch | Free 200/mo |
| Supabase | supabase.com | Free |
| Extracta.ai | app.extracta.ai | 50 free pages |

---

## 🚀 Features

### Phase 1 — Resume Engine
- Upload existing resume (PDF) → auto-parsed by Extracta.ai
- Build resume from scratch → manually enter details
- ATS formatting cleaner (auto-removes tables/columns)
- Resume version control (v1, v2, v3...)

### Phase 2 — Job Discovery
- Search via JSearch API (Google Jobs + LinkedIn + Indeed + Glassdoor)
- AI match score per job (0-100% against your resume)
- Filters: remote, job type, date posted
- Salary estimates

### Phase 3 — Resume Tailoring
- AI tailors resume to specific JD (Claude API)
- ATS score before vs after
- Keywords added automatically
- Cover letter generation
- PDF generated with:
  - Smart filename: `Ghani.AIEngineer-NVIDIA-20260606-v3.pdf`
  - Metadata injection (author, keywords, subject)
  - ATS-safe formatting (no tables, standard fonts)

### Phase 4 — Chrome Extension
- Floating ✈ button on LinkedIn, Indeed, Glassdoor, Lever, Greenhouse
- Auto-detects job title, company, location, JD from page
- Sidebar with Tailor Resume + Cover Letter + Save buttons
- Works on unknown company career pages (generic DOM extraction)

### Phase 5 — Job Tracker + Interview Prep
- Kanban board: Saved → Applied → Screening → Interview → Offer
- ATS score displayed per application
- Follow-up email generator (auto-triggers at 7 days)
- Interview prep: 12 role-specific questions per application
- Skills gap analysis across all applied JDs
- Response rate analytics

---

## 🏗️ Tech Stack

| Layer | Tech |
|-------|------|
| Backend | FastAPI + Python 3.11 |
| Frontend | React 18 + Vite + Tailwind |
| Database | Supabase (PostgreSQL) |
| Auth | Supabase Auth |
| Storage | Supabase Storage |
| AI | Claude API (claude-sonnet-4) |
| Jobs | JSearch via RapidAPI |
| Resume Parsing | Extracta.ai + PyMuPDF fallback |
| PDF Generation | ReportLab |
| Extension | Chrome Manifest V3 |

---

## 📁 Backend API Endpoints

```
POST /api/auth/signup
POST /api/auth/signin

POST /api/resume/upload
GET  /api/resume/list
GET  /api/resume/{id}

GET  /api/jobs/search
GET  /api/jobs/details/{job_id}
GET  /api/jobs/salary

POST /api/tailor/resume
POST /api/tailor/cover-letter
GET  /api/tailor/download/{id}
POST /api/tailor/skills-gap

POST /api/tracker/add
GET  /api/tracker/board
PATCH /api/tracker/{id}/status
GET  /api/tracker/followups
POST /api/tracker/{id}/followup-email

POST /api/interview/generate
GET  /api/interview/{application_id}
```

---

## 💰 Cost to Run

| Usage | Monthly Cost |
|-------|-------------|
| Personal (50 tailors/mo) | ~$0.15 Claude API |
| JSearch | Free tier |
| Supabase | Free tier |
| Extracta.ai | Free (50 pages) |
| **Total** | **~$0–5/month** |


## Contact Info

- Name: Gangadhar Sanniboyina(ghani)
- Gmail: gangadharsanniboyina@gmail.com
