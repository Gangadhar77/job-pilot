import { useEffect, useState } from 'react'
import { trackerAPI, resumeAPI } from '../lib/api'
import { useAuthStore } from '../store/authStore'
import { Link } from 'react-router-dom'
import { FileText, Briefcase, Wand2, KanbanSquare, MessageSquare, TrendingUp, Upload } from 'lucide-react'

export default function DashboardPage() {
  const { user } = useAuthStore()
  const [stats, setStats] = useState(null)
  const [resumes, setResumes] = useState([])

  useEffect(() => {
    trackerAPI.board().then(r => setStats(r.data.stats)).catch(() => {})
    resumeAPI.list().then(r => setResumes(r.data || [])).catch(() => {})
  }, [])

  const name = user?.user_metadata?.full_name?.split(' ')[0] || 'there'

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">Hey {name} 👋</h1>
        <p className="text-gray-400 mt-1">Your AI-powered job application cockpit</p>
      </div>

      {/* Quick stats */}
      {stats && (
        <div className="grid grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Total Applied', value: stats.total_applied || 0, color: 'text-blue-400', icon: Briefcase },
            { label: 'In Progress', value: stats.in_progress || 0, color: 'text-yellow-400', icon: TrendingUp },
            { label: 'Offers', value: stats.offers || 0, color: 'text-emerald-400', icon: KanbanSquare },
            { label: 'Response Rate', value: `${stats.response_rate || 0}%`, color: 'text-indigo-400', icon: TrendingUp },
          ].map(s => (
            <div key={s.label} className="bg-gray-900 border border-gray-800 rounded-xl p-5">
              <s.icon size={20} className={s.color + ' mb-2'} />
              <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
              <div className="text-xs text-gray-500 mt-1">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Get started */}
      {resumes.length === 0 && (
        <div className="bg-indigo-900/20 border border-indigo-800/50 rounded-2xl p-6 mb-8">
          <h2 className="text-lg font-semibold text-white mb-2">🚀 Get started</h2>
          <p className="text-gray-400 text-sm mb-4">Upload your resume to unlock AI tailoring, job matching, and more.</p>
          <Link to="/resume" className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-lg transition-colors">
            <Upload size={16} /> Upload Resume
          </Link>
        </div>
      )}

      {/* Quick actions */}
      <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Quick Actions</h2>
      <div className="grid grid-cols-3 gap-4">
        {[
          { to: '/resume',    icon: FileText,       label: 'My Resumes',      desc: 'Upload & manage resume versions',   color: 'text-blue-400',    bg: 'bg-blue-400/10' },
          { to: '/jobs',      icon: Briefcase,      label: 'Find Jobs',       desc: 'AI-matched jobs from JSearch',      color: 'text-green-400',   bg: 'bg-green-400/10' },
          { to: '/tailor',    icon: Wand2,          label: 'Tailor Resume',   desc: 'Claude tailors to any JD',         color: 'text-purple-400',  bg: 'bg-purple-400/10' },
          { to: '/tracker',   icon: KanbanSquare,   label: 'Job Tracker',     desc: 'Kanban board for all applications', color: 'text-yellow-400',  bg: 'bg-yellow-400/10' },
          { to: '/interview', icon: MessageSquare,  label: 'Interview Prep',  desc: 'AI questions per role',            color: 'text-pink-400',    bg: 'bg-pink-400/10' },
        ].map(item => (
          <Link key={item.to} to={item.to}
            className="bg-gray-900 border border-gray-800 rounded-xl p-5 hover:border-gray-700 transition-all hover:scale-[1.02] group">
            <div className={`w-10 h-10 ${item.bg} rounded-lg flex items-center justify-center mb-3`}>
              <item.icon size={20} className={item.color} />
            </div>
            <div className="font-semibold text-white text-sm mb-1">{item.label}</div>
            <div className="text-xs text-gray-500">{item.desc}</div>
          </Link>
        ))}
      </div>
    </div>
  )
}
