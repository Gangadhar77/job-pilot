// JobPilot Content Script
// Runs on LinkedIn, Indeed, Glassdoor, Lever, Greenhouse

const API_URL = 'http://localhost:8000'

// ============================================
// JD EXTRACTION - per site
// ============================================
function extractJobData() {
  const url = window.location.href
  const hostname = window.location.hostname

  // LinkedIn
  if (hostname.includes('linkedin.com')) {
    return {
      title: document.querySelector('.job-details-jobs-unified-top-card__job-title, h1.t-24')?.innerText?.trim() || '',
      company: document.querySelector('.job-details-jobs-unified-top-card__company-name, .topcard__org-name-link')?.innerText?.trim() || '',
      location: document.querySelector('.job-details-jobs-unified-top-card__bullet, .topcard__flavor--bullet')?.innerText?.trim() || '',
      description: document.querySelector('.jobs-description__content, .description__text')?.innerText?.trim() || '',
      apply_url: url,
      source: 'linkedin'
    }
  }

  // Indeed
  if (hostname.includes('indeed.com')) {
    return {
      title: document.querySelector('[data-testid="jobsearch-JobInfoHeader-title"], h1.jobsearch-JobInfoHeader-title')?.innerText?.trim() || '',
      company: document.querySelector('[data-testid="inlineHeader-companyName"], .icl-u-lg-mr--sm')?.innerText?.trim() || '',
      location: document.querySelector('[data-testid="job-location"], .icl-u-xs-mt--xs')?.innerText?.trim() || '',
      description: document.querySelector('#jobDescriptionText, .jobsearch-jobDescriptionText')?.innerText?.trim() || '',
      apply_url: url,
      source: 'indeed'
    }
  }

  // Glassdoor
  if (hostname.includes('glassdoor.com')) {
    return {
      title: document.querySelector('[data-test="job-title"], .css-1j389vi')?.innerText?.trim() || '',
      company: document.querySelector('[data-test="employer-name"]')?.innerText?.trim() || '',
      location: document.querySelector('[data-test="location"]')?.innerText?.trim() || '',
      description: document.querySelector('[class*="JobDetails_jobDescription"]')?.innerText?.trim() || '',
      apply_url: url,
      source: 'glassdoor'
    }
  }

  // Lever
  if (hostname.includes('lever.co')) {
    return {
      title: document.querySelector('.posting-headline h2')?.innerText?.trim() || '',
      company: document.querySelector('.main-header-logo img')?.alt?.trim() || document.title,
      location: document.querySelector('.posting-categories .sort-by-time')?.innerText?.trim() || '',
      description: document.querySelector('.posting-description')?.innerText?.trim() || '',
      apply_url: url,
      source: 'lever'
    }
  }

  // Greenhouse
  if (hostname.includes('greenhouse.io')) {
    return {
      title: document.querySelector('#header h1')?.innerText?.trim() || '',
      company: document.querySelector('.company-name')?.innerText?.trim() || '',
      location: document.querySelector('.location')?.innerText?.trim() || '',
      description: document.querySelector('#content')?.innerText?.trim() || '',
      apply_url: url,
      source: 'greenhouse'
    }
  }

  // Generic fallback - grab visible text content
  const bodyText = document.body.innerText
  return {
    title: document.title,
    company: '',
    location: '',
    description: bodyText.substring(0, 5000),
    apply_url: url,
    source: 'unknown'
  }
}

// ============================================
// SIDEBAR INJECTION
// ============================================
function injectSidebar(jobData) {
  // Remove existing sidebar
  const existing = document.getElementById('jobpilot-sidebar')
  if (existing) { existing.remove(); return }

  const sidebar = document.createElement('div')
  sidebar.id = 'jobpilot-sidebar'
  sidebar.innerHTML = `
    <div class="jp-header">
      <div class="jp-logo">✈ JobPilot</div>
      <button class="jp-close" onclick="document.getElementById('jobpilot-sidebar').remove()">✕</button>
    </div>

    <div class="jp-job-info">
      <div class="jp-job-title">${jobData.title || 'Job Title'}</div>
      <div class="jp-company">${jobData.company || 'Company'}</div>
      <div class="jp-location">${jobData.location || ''}</div>
    </div>

    <div class="jp-actions">
      <button class="jp-btn jp-btn-primary" id="jp-tailor-btn">
        ✨ Tailor Resume
      </button>
      <button class="jp-btn jp-btn-secondary" id="jp-cover-btn">
        📝 Cover Letter
      </button>
      <button class="jp-btn jp-btn-outline" id="jp-save-btn">
        🔖 Save to Tracker
      </button>
    </div>

    <div id="jp-result" class="jp-result" style="display:none"></div>
    <div id="jp-loading" class="jp-loading" style="display:none">
      <div class="jp-spinner"></div>
      <span id="jp-loading-text">Processing...</span>
    </div>
  `

  document.body.appendChild(sidebar)

  // Tailor resume
  document.getElementById('jp-tailor-btn').addEventListener('click', async () => {
    showLoading('Tailoring resume with AI...')
    try {
      const token = await getToken()
      if (!token) { showResult('⚠️ Please sign in to JobPilot first', 'error'); return }

      // Get base resume
      const resumeRes = await fetch(`${API_URL}/api/resume/list`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      const resumes = await resumeRes.json()
      const base = resumes.find(r => r.is_base) || resumes[0]
      if (!base) { showResult('⚠️ Upload a resume in JobPilot first', 'error'); return }

      const res = await fetch(`${API_URL}/api/tailor/resume`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          resume_id: base.id,
          jd_text: jobData.description,
          job_title: jobData.title,
          company: jobData.company,
          location: jobData.location
        })
      })
      const data = await res.json()

      showResult(`
        <div class="jp-score-row">
          <span class="jp-score-before">ATS Before: ${data.ats_score_before}%</span>
          <span class="jp-arrow">→</span>
          <span class="jp-score-after">After: ${data.ats_score_after}%</span>
        </div>
        <div class="jp-keywords">+${data.keywords_added?.length || 0} keywords added</div>
        <a href="${data.file_url}" target="_blank" class="jp-download-btn">⬇ Download PDF</a>
      `, 'success')
    } catch (e) {
      showResult('❌ Tailoring failed. Check connection.', 'error')
    }
  })

  // Cover letter
  document.getElementById('jp-cover-btn').addEventListener('click', async () => {
    showLoading('Writing cover letter...')
    try {
      const token = await getToken()
      if (!token) { showResult('⚠️ Please sign in to JobPilot first', 'error'); return }

      const resumeRes = await fetch(`${API_URL}/api/resume/list`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      const resumes = await resumeRes.json()
      const base = resumes.find(r => r.is_base) || resumes[0]
      if (!base) { showResult('⚠️ Upload a resume first', 'error'); return }

      const res = await fetch(`${API_URL}/api/tailor/cover-letter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          resume_id: base.id,
          jd_text: jobData.description,
          job_title: jobData.title,
          company: jobData.company
        })
      })
      const data = await res.json()

      showResult(`
        <div class="jp-cover-letter">
          <p class="jp-cl-label">📄 Cover Letter Generated</p>
          <div class="jp-cl-text">${data.cover_letter?.substring(0, 300)}...</div>
          <button onclick="copyToClipboard('${encodeURIComponent(data.cover_letter)}')" class="jp-copy-btn">📋 Copy Full Letter</button>
        </div>
      `, 'success')
    } catch {
      showResult('❌ Failed to generate cover letter', 'error')
    }
  })

  // Save to tracker
  document.getElementById('jp-save-btn').addEventListener('click', async () => {
    showLoading('Saving to tracker...')
    try {
      const token = await getToken()
      if (!token) { showResult('⚠️ Please sign in to JobPilot first', 'error'); return }

      await fetch(`${API_URL}/api/tracker/add`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          company: jobData.company,
          title: jobData.title,
          status: 'saved'
        })
      })
      showResult('✅ Saved to Job Tracker!', 'success')
    } catch {
      showResult('❌ Could not save', 'error')
    }
  })
}

async function getToken() {
  return new Promise(resolve => {
    chrome.storage.local.get('jobpilot_token', data => {
      resolve(data.jobpilot_token || null)
    })
  })
}

function showLoading(text) {
  document.getElementById('jp-result').style.display = 'none'
  document.getElementById('jp-loading').style.display = 'flex'
  document.getElementById('jp-loading-text').textContent = text
}

function showResult(html, type) {
  document.getElementById('jp-loading').style.display = 'none'
  const el = document.getElementById('jp-result')
  el.style.display = 'block'
  el.className = `jp-result jp-result-${type}`
  el.innerHTML = html
}

function copyToClipboard(encoded) {
  navigator.clipboard.writeText(decodeURIComponent(encoded))
  alert('Cover letter copied!')
}

// ============================================
// INIT - show floating button on job pages
// ============================================
function addFloatingButton() {
  if (document.getElementById('jp-fab')) return

  const fab = document.createElement('button')
  fab.id = 'jp-fab'
  fab.innerHTML = '✈'
  fab.title = 'Open JobPilot'
  fab.addEventListener('click', () => {
    const jobData = extractJobData()
    injectSidebar(jobData)
  })
  document.body.appendChild(fab)
}

// Run
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', addFloatingButton)
} else {
  addFloatingButton()
}

// Re-inject on SPA navigation (LinkedIn uses React Router)
let lastUrl = location.href
new MutationObserver(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href
    setTimeout(addFloatingButton, 1500)
  }
}).observe(document, { subtree: true, childList: true })
