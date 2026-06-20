import axios from 'axios'
import { supabase } from './supabase'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
})

// Auto-attach auth token
api.interceptors.request.use(async (config) => {
  const { data } = await supabase.auth.getSession()
  if (data.session?.access_token) {
    config.headers.Authorization = `Bearer ${data.session.access_token}`
  }
  return config
})

// ============================================
// RESUME
// ============================================
export const resumeAPI = {
  upload: (formData) => api.post('/api/resume/upload', formData),
  list: () => api.get('/api/resume/list'),
  get: (id) => api.get(`/api/resume/${id}`),
  delete: (id) => api.delete(`/api/resume/${id}`),
}

// ============================================
// JOBS
// ============================================
export const jobsAPI = {
  search: (params) => api.get('/api/jobs/search', { params }),
  details: (jobId) => api.get(`/api/jobs/details/${jobId}`),
  salary: (params) => api.get('/api/jobs/salary', { params }),
  saved: () => api.get('/api/jobs/saved'),
}

// ============================================
// TAILOR
// ============================================
export const tailorAPI = {
  tailorResume: (data) => api.post('/api/tailor/resume', data),
  coverLetter: (data) => api.post('/api/tailor/cover-letter', data),
  download: (id) => api.get(`/api/tailor/download/${id}`, { responseType: 'blob' }),
  skillsGap: (data) => api.post('/api/tailor/skills-gap', data),
}

// ============================================
// TRACKER
// ============================================
export const trackerAPI = {
  add: (data) => api.post('/api/tracker/add', data),
  board: () => api.get('/api/tracker/board'),
  updateStatus: (id, data) => api.patch(`/api/tracker/${id}/status`, data),
  followups: () => api.get('/api/tracker/followups'),
  generateFollowup: (id) => api.post(`/api/tracker/${id}/followup-email`),
  delete: (id) => api.delete(`/api/tracker/${id}`),
}

// ============================================
// INTERVIEW
// ============================================
export const interviewAPI = {
  generate: (data) => api.post('/api/interview/generate', data),
  get: (applicationId) => api.get(`/api/interview/${applicationId}`),
}

export default api
