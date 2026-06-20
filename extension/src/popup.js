const API_URL = 'http://localhost:8000'

async function checkAuth() {
  return new Promise(resolve => {
    chrome.storage.local.get('jobpilot_token', data => {
      resolve(data.jobpilot_token || null)
    })
  })
}

async function init() {
  const token = await checkAuth()

  if (token) {
    document.getElementById('status').textContent = '✓ Connected'
    document.getElementById('status').className = 'status-value connected'
    document.getElementById('logged-section').style.display = 'block'
    document.getElementById('auth-section').style.display = 'none'
  } else {
    document.getElementById('status').textContent = 'Not signed in'
    document.getElementById('auth-section').style.display = 'block'
    document.getElementById('logged-section').style.display = 'none'
  }
}

// Sign in
document.getElementById('signin-btn')?.addEventListener('click', async () => {
  const email = document.getElementById('email').value
  const password = document.getElementById('password').value
  if (!email || !password) return

  document.getElementById('signin-btn').textContent = 'Signing in...'

  try {
    const res = await fetch(`${API_URL}/api/auth/signin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    })
    const data = await res.json()

    if (data.access_token) {
      chrome.storage.local.set({ jobpilot_token: data.access_token })
      init()
    } else {
      alert('Sign in failed: ' + (data.detail || 'Unknown error'))
    }
  } catch {
    alert('Cannot connect to JobPilot backend. Make sure it is running.')
  } finally {
    document.getElementById('signin-btn').textContent = 'Sign In'
  }
})

// Activate on current page
document.getElementById('activate-btn')?.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => {
      const fab = document.getElementById('jp-fab')
      if (fab) fab.click()
      else {
        // Force inject if not already there
        const script = document.createElement('script')
        script.src = chrome.runtime.getURL('src/content.js')
        document.head.appendChild(script)
      }
    }
  })
  window.close()
})

// Sign out
document.getElementById('signout-btn')?.addEventListener('click', () => {
  chrome.storage.local.remove('jobpilot_token')
  init()
})

init()
