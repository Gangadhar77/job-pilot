import { useEffect } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useAuthStore } from './store/authStore'

import Layout from './components/layout/Layout'
import DashboardPage from './pages/DashboardPage'
import ResumePage from './pages/ResumePage'
import JobsPage from './pages/JobsPage'
import TailorPage from './pages/TailorPage'
import TrackerPage from './pages/TrackerPage'
import InterviewPage from './pages/InterviewPage'

function ProtectedRoute({ children }) {
  const { loading } = useAuthStore()
  if (loading) return <div className="min-h-screen bg-gray-950 flex items-center justify-center"><div className="text-indigo-400 text-lg">Loading JobPilot...</div></div>
  return children
}

export default function App() {
  const init = useAuthStore(s => s.init)
  useEffect(() => { init() }, [])

  return (
    <BrowserRouter>
      <Toaster position="top-right" toastOptions={{ style: { background: '#1e293b', color: '#f1f5f9', border: '1px solid #334155' } }} />
      <Routes>
        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<DashboardPage />} />
          <Route path="resume" element={<ResumePage />} />
          <Route path="jobs" element={<JobsPage />} />
          <Route path="tailor/:jobId?" element={<TailorPage />} />
          <Route path="tracker" element={<TrackerPage />} />
          <Route path="interview/:appId?" element={<InterviewPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
