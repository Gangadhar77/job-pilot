import { useState, useEffect } from 'react'
import { trackerAPI, interviewAPI } from '../lib/api'
import toast from 'react-hot-toast'
import { MessageSquare, ChevronDown, ChevronUp, Zap } from 'lucide-react'

const TYPE_COLORS = { behavioral: 'text-blue-400 bg-blue-400/10', technical: 'text-purple-400 bg-purple-400/10', situational: 'text-yellow-400 bg-yellow-400/10', company: 'text-emerald-400 bg-emerald-400/10' }

export default function InterviewPage() {
  const [apps, setApps] = useState([])
  const [selectedApp, setSelectedApp] = useState('')
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [expanded, setExpanded] = useState({})

  useEffect(() => {
    trackerAPI.board().then(r => {
      const all = Object.values(r.data.board || {}).flat()
      setApps(all)
      if (all.length) setSelectedApp(all[0].id)
    })
  }, [])

  const loadPrep = async (appId) => {
    setLoading(true)
    try {
      const res = await interviewAPI.get(appId)
      setQuestions(res.data.questions || [])
    } catch {
      setQuestions([])
    }
    setLoading(false)
  }

  const generate = async () => {
    if (!selectedApp) return
    setGenerating(true)
    try {
      const res = await interviewAPI.generate({ application_id: selectedApp })
      setQuestions(res.data.questions || [])
      toast.success('Interview prep generated!')
    } catch { toast.error('Failed to generate') }
    finally { setGenerating(false) }
  }

  useEffect(() => { if (selectedApp) loadPrep(selectedApp) }, [selectedApp])

  const toggle = (i) => setExpanded(e => ({ ...e, [i]: !e[i] }))

  return (
    <div className="p-8 max-w-3xl">
      <h1 className="text-2xl font-bold text-white mb-2 flex items-center gap-2"><MessageSquare size={24} className="text-pink-400" /> Interview Prep</h1>
      <p className="text-gray-500 text-sm mb-6">AI generates role-specific interview questions for each application</p>

      <div className="flex gap-4 mb-6">
        <select value={selectedApp} onChange={e => setSelectedApp(e.target.value)}
          className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500">
          {apps.map(a => <option key={a.id} value={a.id}>{a.title} @ {a.company}</option>)}
        </select>
        <button onClick={generate} disabled={generating || !selectedApp}
          className="flex items-center gap-2 px-5 py-2.5 bg-pink-600 hover:bg-pink-500 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors">
          <Zap size={15} />
          {generating ? 'Generating...' : 'Generate'}
        </button>
      </div>

      {loading && <div className="text-center py-8 text-gray-600">Loading...</div>}

      {!loading && questions.length > 0 && (
        <div className="space-y-3">
          {questions.map((q, i) => (
            <div key={i} className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
              <button onClick={() => toggle(i)} className="w-full flex items-center gap-3 p-4 text-left hover:bg-gray-800/50 transition-colors">
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${TYPE_COLORS[q.type] || 'text-gray-400 bg-gray-800'}`}>{q.type}</span>
                <span className="text-sm text-white font-medium flex-1">{q.question}</span>
                {expanded[i] ? <ChevronUp size={16} className="text-gray-500 shrink-0" /> : <ChevronDown size={16} className="text-gray-500 shrink-0" />}
              </button>
              {expanded[i] && (
                <div className="px-4 pb-4 space-y-3 border-t border-gray-800">
                  <div className="pt-3">
                    <p className="text-xs font-semibold text-yellow-400 mb-1">Why they ask this:</p>
                    <p className="text-xs text-gray-400">{q.why_asked}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-emerald-400 mb-1">How to answer:</p>
                    <p className="text-xs text-gray-400">{q.tip}</p>
                  </div>
                  {q.sample_answer_framework && (
                    <div>
                      <p className="text-xs font-semibold text-indigo-400 mb-1">Framework:</p>
                      <p className="text-xs text-gray-400">{q.sample_answer_framework}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!loading && questions.length === 0 && (
        <div className="text-center py-12 text-gray-600">
          <MessageSquare size={40} className="mx-auto mb-3 opacity-20" />
          <p className="text-sm">Select an application and click Generate</p>
        </div>
      )}
    </div>
  )
}
