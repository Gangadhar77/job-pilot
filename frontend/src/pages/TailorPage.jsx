import { useState, useEffect } from 'react'
import { resumeAPI, tailorAPI, trackerAPI } from '../lib/api'
import toast from 'react-hot-toast'
import { Wand2, Download, BookmarkPlus, TrendingUp, ChevronDown } from 'lucide-react'

export default function TailorPage() {
  const [resumes, setResumes] = useState([])
  const [selectedResume, setSelectedResume] = useState('')
  const [jdText, setJdText] = useState('')
  const [jobTitle, setJobTitle] = useState('')
  const [company, setCompany] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [coverLetter, setCoverLetter] = useState('')
  const [genCL, setGenCL] = useState(false)

  useEffect(() => {
    resumeAPI.list().then(r => {
      setResumes(r.data || [])
      const base = r.data?.find(x => x.is_base) || r.data?.[0]
      if (base) setSelectedResume(base.id)
    })
  }, [])

  const tailor = async () => {
    if (!selectedResume || !jdText || !jobTitle || !company) {
      toast.error('Fill in all fields')
      return
    }
    setLoading(true)
    setResult(null)
    try {
      const res = await tailorAPI.tailorResume({ resume_id: selectedResume, jd_text: jdText, job_title: jobTitle, company })
      setResult(res.data)
      toast.success('Resume tailored!')
    } catch { toast.error('Tailoring failed') }
    finally { setLoading(false) }
  }

  const generateCL = async () => {
    if (!selectedResume || !jdText || !jobTitle || !company) return
    setGenCL(true)
    try {
      const res = await tailorAPI.coverLetter({ resume_id: selectedResume, jd_text: jdText, job_title: jobTitle, company })
      setCoverLetter(res.data.cover_letter)
    } catch { toast.error('Failed') }
    finally { setGenCL(false) }
  }

  const download = async () => {
    const res = await tailorAPI.download(result.tailored_resume_id)
    const url = URL.createObjectURL(new Blob([res.data]))
    const a = document.createElement('a'); a.href = url; a.download = result.file_name; a.click()
  }

  const saveToTracker = async () => {
    await trackerAPI.add({ tailored_resume_id: result.tailored_resume_id, company, title: jobTitle, status: 'saved' })
    toast.success('Saved to tracker!')
  }

  return (
    <div className="p-8 max-w-4xl">
      <h1 className="text-2xl font-bold text-white mb-2 flex items-center gap-2"><Wand2 size={24} className="text-purple-400" /> Tailor Resume</h1>
      <p className="text-gray-500 text-sm mb-6">AI tailors your resume to any job description with ATS optimization</p>

      <div className="grid grid-cols-2 gap-6">
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1.5">Base Resume</label>
            <select value={selectedResume} onChange={e => setSelectedResume(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500">
              {resumes.map(r => <option key={r.id} value={r.id}>{r.label || r.file_name} (v{r.version})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1.5">Job Title</label>
            <input value={jobTitle} onChange={e => setJobTitle(e.target.value)} placeholder="AI Engineer"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500" />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1.5">Company</label>
            <input value={company} onChange={e => setCompany(e.target.value)} placeholder="NVIDIA"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500" />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1.5">Job Description</label>
            <textarea value={jdText} onChange={e => setJdText(e.target.value)} rows={10} placeholder="Paste full job description here..."
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500 resize-none" />
          </div>
          <button onClick={tailor} disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2">
            <Wand2 size={16} />
            {loading ? 'Tailoring with AI...' : 'Tailor Resume'}
          </button>
        </div>

        <div>
          {result ? (
            <div className="space-y-4">
              {/* ATS Score */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold text-white flex items-center gap-2"><TrendingUp size={16} className="text-emerald-400" /> ATS Score</span>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-red-400">{result.ats_score_before}%</div>
                    <div className="text-xs text-gray-500">Before</div>
                  </div>
                  <div className="text-gray-600 text-xl">→</div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-emerald-400">{result.ats_score_after}%</div>
                    <div className="text-xs text-gray-500">After</div>
                  </div>
                  <div className="text-emerald-400 text-sm font-semibold ml-2">+{result.ats_score_after - result.ats_score_before}%</div>
                </div>
              </div>

              {/* Keywords added */}
              {result.keywords_added?.length > 0 && (
                <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                  <p className="text-xs font-semibold text-gray-400 mb-2">Keywords Added ({result.keywords_added.length})</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.keywords_added.map(k => <span key={k} className="text-xs bg-emerald-900/40 text-emerald-300 px-2 py-0.5 rounded-full">{k}</span>)}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3">
                <button onClick={download} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-xl transition-colors">
                  <Download size={15} /> Download PDF
                </button>
                <button onClick={saveToTracker} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-semibold rounded-xl transition-colors">
                  <BookmarkPlus size={15} /> Save
                </button>
              </div>

              {/* Cover letter */}
              <button onClick={generateCL} disabled={genCL} className="w-full py-2.5 bg-purple-900/40 hover:bg-purple-900/60 text-purple-300 text-sm font-semibold rounded-xl transition-colors border border-purple-800/50">
                {genCL ? 'Writing...' : '📝 Generate Cover Letter'}
              </button>

              {coverLetter && (
                <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-gray-400">Cover Letter</p>
                    <button onClick={() => navigator.clipboard.writeText(coverLetter).then(() => toast.success('Copied!'))} className="text-xs text-indigo-400 hover:text-indigo-300">Copy</button>
                  </div>
                  <p className="text-xs text-gray-400 whitespace-pre-wrap leading-relaxed">{coverLetter}</p>
                </div>
              )}

              <p className="text-xs text-gray-600 text-center">📁 {result.file_name}</p>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-gray-700">
              <div className="text-center">
                <Wand2 size={48} className="mx-auto mb-3 opacity-20" />
                <p className="text-sm">Fill in the form and click Tailor</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
