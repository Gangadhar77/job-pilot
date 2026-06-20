import { useState } from 'react'
import { jobsAPI, tailorAPI, trackerAPI } from '../lib/api'
import toast from 'react-hot-toast'
import { Search, MapPin, Briefcase, DollarSign, Wifi, Star, BookmarkPlus, Wand2, ExternalLink, Filter } from 'lucide-react'
import clsx from 'clsx'

export default function JobsPage() {
  const [query, setQuery] = useState('')
  const [location, setLocation] = useState('USA')
  const [remote, setRemote] = useState(false)
  const [datePosted, setDatePosted] = useState('week')
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState(null)
  const [tailoring, setTailoring] = useState(false)

  const search = async (e) => {
    e.preventDefault()
    if (!query.trim()) return
    setLoading(true)
    setSelected(null)
    try {
      const res = await jobsAPI.search({ query, location, remote_only: remote, date_posted: datePosted })
      setJobs(res.data.jobs || [])
      if (!res.data.jobs?.length) toast('No jobs found. Try different keywords.')
    } catch {
      toast.error('Search failed. Check your API key.')
    } finally {
      setLoading(false)
    }
  }

  const saveJob = async (job) => {
    try {
      await trackerAPI.add({
        job_listing_id: job.id,
        company: job.company,
        title: job.title,
        status: 'saved'
      })
      toast.success('Saved to tracker!')
    } catch {
      toast.error('Could not save job')
    }
  }

  const quickTailor = async (job) => {
    setTailoring(true)
    try {
      const resumes = await import('../lib/api').then(m => m.resumeAPI.list())
      const baseResume = resumes.data.find(r => r.is_base) || resumes.data[0]
      if (!baseResume) { toast.error('Upload a resume first'); return }

      const res = await tailorAPI.tailorResume({
        resume_id: baseResume.id,
        jd_text: job.description,
        job_title: job.title,
        company: job.company,
        location: job.location
      })
      toast.success(`ATS: ${res.data.ats_score_before}% → ${res.data.ats_score_after}% ✓ Resume tailored!`)
    } catch {
      toast.error('Tailoring failed')
    } finally {
      setTailoring(false)
    }
  }

  const scoreColor = (score) => {
    if (score >= 70) return 'text-emerald-400 bg-emerald-400/10'
    if (score >= 40) return 'text-yellow-400 bg-yellow-400/10'
    return 'text-red-400 bg-red-400/10'
  }

  return (
    <div className="flex h-full">
      {/* Left panel - search + results */}
      <div className="w-96 border-r border-gray-800 flex flex-col">
        {/* Search */}
        <div className="p-4 border-b border-gray-800">
          <h1 className="text-lg font-bold text-white mb-4">Find Jobs</h1>
          <form onSubmit={search} className="space-y-3">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="AI Engineer, Python Developer..."
                className="w-full bg-gray-800 border border-gray-700 rounded-lg pl-9 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="flex gap-2">
              <select value={datePosted} onChange={e => setDatePosted(e.target.value)}
                className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none">
                <option value="today">Today</option>
                <option value="3days">3 days</option>
                <option value="week">This week</option>
                <option value="month">This month</option>
              </select>
              <label className="flex items-center gap-2 px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg cursor-pointer">
                <input type="checkbox" checked={remote} onChange={e => setRemote(e.target.checked)} className="accent-indigo-500" />
                <span className="text-sm text-gray-300">Remote</span>
              </label>
            </div>
            <button type="submit" disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold py-2.5 rounded-lg transition-colors">
              {loading ? 'Searching...' : 'Search Jobs'}
            </button>
          </form>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-auto">
          {loading && (
            <div className="p-8 text-center text-gray-500">
              <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full mx-auto mb-3" />
              Finding best matches...
            </div>
          )}
          {!loading && jobs.map((job, i) => (
            <div key={job.external_id || i}
              onClick={() => setSelected(job)}
              className={clsx(
                'p-4 border-b border-gray-800 cursor-pointer hover:bg-gray-800/50 transition-colors',
                selected?.external_id === job.external_id && 'bg-indigo-900/20 border-l-2 border-l-indigo-500'
              )}>
              <div className="flex items-start justify-between gap-2 mb-1">
                <p className="text-sm font-semibold text-white leading-tight">{job.title}</p>
                {job.match_score !== undefined && (
                  <span className={clsx('text-xs font-bold px-2 py-0.5 rounded-full shrink-0', scoreColor(job.match_score))}>
                    {job.match_score}%
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-400">{job.company}</p>
              <div className="flex items-center gap-3 mt-2">
                <span className="text-xs text-gray-500 flex items-center gap-1"><MapPin size={10} />{job.location || 'USA'}</span>
                {job.work_mode && <span className="text-xs text-gray-500 capitalize">{job.work_mode}</span>}
                {job.salary_min && <span className="text-xs text-emerald-400">${Math.round(job.salary_min/1000)}k+</span>}
              </div>
            </div>
          ))}
          {!loading && !jobs.length && (
            <div className="p-8 text-center text-gray-600">
              <Briefcase size={32} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">Search for jobs above</p>
            </div>
          )}
        </div>
      </div>

      {/* Right panel - job detail */}
      <div className="flex-1 overflow-auto p-6">
        {selected ? (
          <div className="max-w-2xl">
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold text-white">{selected.title}</h2>
                <p className="text-indigo-400 font-medium mt-1">{selected.company}</p>
                <div className="flex items-center gap-4 mt-2 text-sm text-gray-400">
                  <span className="flex items-center gap-1"><MapPin size={13} />{selected.location}</span>
                  <span className="capitalize">{selected.work_mode}</span>
                  {selected.salary_min && <span className="text-emerald-400 flex items-center gap-1"><DollarSign size={13} />${Math.round(selected.salary_min/1000)}k - ${Math.round((selected.salary_max||selected.salary_min*1.3)/1000)}k</span>}
                </div>
              </div>
              {selected.match_score !== undefined && (
                <div className={clsx('text-center px-4 py-2 rounded-xl', scoreColor(selected.match_score))}>
                  <div className="text-2xl font-bold">{selected.match_score}%</div>
                  <div className="text-xs">Match</div>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-3 mb-6">
              <button onClick={() => quickTailor(selected)} disabled={tailoring}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors">
                <Wand2 size={15} />
                {tailoring ? 'Tailoring...' : 'Quick Tailor'}
              </button>
              <button onClick={() => saveJob(selected)}
                className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-medium rounded-lg transition-colors">
                <BookmarkPlus size={15} />
                Save
              </button>
              <a href={selected.apply_url} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg transition-colors">
                <ExternalLink size={15} />
                Apply Now
              </a>
            </div>

            {/* Skills */}
            {selected.matched_keywords?.length > 0 && (
              <div className="bg-emerald-900/20 border border-emerald-800/50 rounded-xl p-4 mb-4">
                <p className="text-xs font-semibold text-emerald-400 mb-2">✓ Keywords matched in your resume</p>
                <div className="flex flex-wrap gap-2">
                  {selected.matched_keywords.map(k => (
                    <span key={k} className="text-xs bg-emerald-400/10 text-emerald-300 px-2 py-0.5 rounded-full">{k}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Description */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-gray-300 mb-3">Job Description</h3>
              <p className="text-sm text-gray-400 whitespace-pre-wrap leading-relaxed">
                {selected.description?.slice(0, 2000)}{selected.description?.length > 2000 ? '...' : ''}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-gray-600">
            <div className="text-center">
              <Search size={48} className="mx-auto mb-3 opacity-20" />
              <p>Select a job to view details</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
