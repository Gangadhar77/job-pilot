import { useState, useEffect } from 'react'
import { trackerAPI, interviewAPI } from '../lib/api'
import toast from 'react-hot-toast'
import { KanbanSquare, Mail, BookOpen, Trash2, ExternalLink, RefreshCw } from 'lucide-react'
import clsx from 'clsx'

const COLUMNS = [
  { key: 'saved',      label: 'Saved',      color: 'border-gray-600',    dot: 'bg-gray-400' },
  { key: 'applied',    label: 'Applied',    color: 'border-blue-600',    dot: 'bg-blue-400' },
  { key: 'screening',  label: 'Screening',  color: 'border-yellow-600',  dot: 'bg-yellow-400' },
  { key: 'interview',  label: 'Interview',  color: 'border-purple-600',  dot: 'bg-purple-400' },
  { key: 'offer',      label: 'Offer 🎉',   color: 'border-emerald-600', dot: 'bg-emerald-400' },
  { key: 'rejected',   label: 'Rejected',   color: 'border-red-800',     dot: 'bg-red-400' },
]

export default function TrackerPage() {
  const [board, setBoard] = useState({})
  const [stats, setStats] = useState({})
  const [loading, setLoading] = useState(true)
  const [followups, setFollowups] = useState([])

  const load = async () => {
    setLoading(true)
    try {
      const [boardRes, fuRes] = await Promise.all([trackerAPI.board(), trackerAPI.followups()])
      setBoard(boardRes.data.board || {})
      setStats(boardRes.data.stats || {})
      setFollowups(fuRes.data || [])
    } catch { toast.error('Failed to load tracker') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const updateStatus = async (appId, status) => {
    try {
      await trackerAPI.updateStatus(appId, { status })
      toast.success(`Moved to ${status}`)
      load()
    } catch { toast.error('Update failed') }
  }

  const generateFollowup = async (appId) => {
    try {
      const res = await trackerAPI.generateFollowup(appId)
      alert(res.data.email) // TODO: nice modal
      toast.success('Follow-up email generated!')
    } catch { toast.error('Failed to generate email') }
  }

  const generateInterviewPrep = async (appId) => {
    try {
      toast.loading('Generating interview questions...')
      await interviewAPI.generate({ application_id: appId })
      toast.dismiss()
      toast.success('Interview prep ready! Go to Interview tab.')
    } catch { toast.dismiss(); toast.error('Failed') }
  }

  const deleteApp = async (appId) => {
    if (!confirm('Remove this application?')) return
    try {
      await trackerAPI.delete(appId)
      load()
    } catch { toast.error('Delete failed') }
  }

  return (
    <div className="p-6 h-full overflow-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <KanbanSquare size={24} className="text-indigo-400" />
            Job Tracker
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Track every application in one place</p>
        </div>
        <button onClick={load} className="flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm rounded-lg transition-colors">
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Total Applied', value: stats.total_applied || 0, color: 'text-blue-400' },
          { label: 'In Progress', value: stats.in_progress || 0, color: 'text-yellow-400' },
          { label: 'Offers', value: stats.offers || 0, color: 'text-emerald-400' },
          { label: 'Response Rate', value: `${stats.response_rate || 0}%`, color: 'text-indigo-400' },
        ].map(s => (
          <div key={s.label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <div className={clsx('text-2xl font-bold', s.color)}>{s.value}</div>
            <div className="text-xs text-gray-500 mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Follow-up alerts */}
      {followups.length > 0 && (
        <div className="bg-yellow-900/20 border border-yellow-800/50 rounded-xl p-4 mb-6">
          <p className="text-yellow-400 text-sm font-semibold mb-2">⏰ {followups.length} application(s) ready for follow-up</p>
          <div className="flex flex-wrap gap-2">
            {followups.map(f => (
              <button key={f.id} onClick={() => generateFollowup(f.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-900/40 hover:bg-yellow-900/60 text-yellow-300 text-xs rounded-lg transition-colors">
                <Mail size={12} />
                {f.company} - {f.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Kanban Board */}
      {loading ? (
        <div className="text-center py-12 text-gray-600">Loading board...</div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {COLUMNS.map(col => (
            <div key={col.key} className="w-72 shrink-0">
              <div className={clsx('flex items-center gap-2 px-3 py-2 rounded-t-lg border-t-2 bg-gray-900/60 mb-2', col.color)}>
                <div className={clsx('w-2 h-2 rounded-full', col.dot)} />
                <span className="text-sm font-semibold text-gray-200">{col.label}</span>
                <span className="ml-auto text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded-full">
                  {board[col.key]?.length || 0}
                </span>
              </div>

              <div className="space-y-2">
                {(board[col.key] || []).map(app => (
                  <div key={app.id} className="bg-gray-900 border border-gray-800 rounded-xl p-3 hover:border-gray-700 transition-colors">
                    <p className="text-sm font-semibold text-white">{app.title}</p>
                    <p className="text-xs text-indigo-400">{app.company}</p>
                    {app.applied_at && (
                      <p className="text-xs text-gray-600 mt-1">Applied {new Date(app.applied_at).toLocaleDateString()}</p>
                    )}
                    {app.tailored_resumes?.ats_score_after && (
                      <div className="mt-2 text-xs text-emerald-400">ATS: {app.tailored_resumes.ats_score_after}%</div>
                    )}

                    {/* Move to */}
                    <div className="mt-3 pt-2 border-t border-gray-800">
                      <select
                        value={app.status}
                        onChange={e => updateStatus(app.id, e.target.value)}
                        className="w-full bg-gray-800 border border-gray-700 text-xs text-gray-300 rounded-lg px-2 py-1.5 mb-2"
                      >
                        {COLUMNS.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                      </select>
                      <div className="flex gap-1">
                        <button onClick={() => generateInterviewPrep(app.id)} title="Interview Prep"
                          className="flex-1 p-1.5 bg-purple-900/40 hover:bg-purple-900/60 text-purple-300 rounded-lg transition-colors flex items-center justify-center">
                          <BookOpen size={12} />
                        </button>
                        {app.apply_url && (
                          <a href={app.apply_url} target="_blank" rel="noopener noreferrer"
                            className="flex-1 p-1.5 bg-blue-900/40 hover:bg-blue-900/60 text-blue-300 rounded-lg transition-colors flex items-center justify-center">
                            <ExternalLink size={12} />
                          </a>
                        )}
                        <button onClick={() => deleteApp(app.id)} title="Delete"
                          className="flex-1 p-1.5 bg-red-900/20 hover:bg-red-900/40 text-red-400 rounded-lg transition-colors flex items-center justify-center">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                {(board[col.key] || []).length === 0 && (
                  <div className="text-center py-6 text-gray-700 text-xs border border-dashed border-gray-800 rounded-xl">
                    Empty
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
