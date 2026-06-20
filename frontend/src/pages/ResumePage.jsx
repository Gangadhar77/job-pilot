import { useState, useEffect, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { resumeAPI } from '../lib/api'
import toast from 'react-hot-toast'
import { Upload, FileText, Trash2, Star, CheckCircle } from 'lucide-react'

export default function ResumePage() {
  const [resumes, setResumes] = useState([])
  const [uploading, setUploading] = useState(false)

  const load = () => resumeAPI.list().then(r => setResumes(r.data || [])).catch(() => {})
  useEffect(() => { load() }, [])

  const onDrop = useCallback(async (files) => {
    const file = files[0]
    if (!file) return
    setUploading(true)
    const formData = new FormData()
    formData.append('file', file)
    try {
      await resumeAPI.upload(formData)
      toast.success('Resume uploaded and parsed!')
      load()
    } catch { toast.error('Upload failed') }
    finally { setUploading(false) }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop, accept: { 'application/pdf': ['.pdf'] }, multiple: false })

  const deleteResume = async (id) => {
    if (!confirm('Delete this resume?')) return
    await resumeAPI.delete(id)
    load()
  }

  return (
    <div className="p-8 max-w-3xl">
      <h1 className="text-2xl font-bold text-white mb-2 flex items-center gap-2"><FileText size={24} className="text-indigo-400" /> My Resumes</h1>
      <p className="text-gray-500 text-sm mb-6">Upload your resume — JobPilot will parse, store, and use it for tailoring</p>

      {/* Dropzone */}
      <div {...getRootProps()} className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all mb-8 ${isDragActive ? 'border-indigo-500 bg-indigo-900/20' : 'border-gray-700 hover:border-gray-600 bg-gray-900/40'}`}>
        <input {...getInputProps()} />
        <Upload size={32} className="mx-auto mb-3 text-gray-500" />
        {uploading ? <p className="text-indigo-400 font-medium">Parsing resume with AI...</p>
          : isDragActive ? <p className="text-indigo-400 font-medium">Drop it here</p>
          : <div><p className="text-gray-300 font-medium">Drop your resume PDF here</p><p className="text-gray-600 text-sm mt-1">or click to browse</p></div>}
      </div>

      {/* Resume list */}
      <div className="space-y-3">
        {resumes.map(r => (
          <div key={r.id} className="bg-gray-900 border border-gray-800 rounded-xl p-5 flex items-center gap-4">
            <div className="w-10 h-10 bg-indigo-900/40 rounded-lg flex items-center justify-center">
              <FileText size={20} className="text-indigo-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-semibold text-white text-sm">{r.label || r.file_name}</p>
                {r.is_base && <span className="text-xs bg-indigo-900/50 text-indigo-300 px-2 py-0.5 rounded-full flex items-center gap-1"><Star size={10} /> Base</span>}
              </div>
              <p className="text-xs text-gray-500 mt-0.5">Version {r.version} · {new Date(r.created_at).toLocaleDateString()}</p>
              {r.parsed_data?.skills?.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {r.parsed_data.skills.slice(0, 6).map(s => <span key={s} className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded-full">{s}</span>)}
                  {r.parsed_data.skills.length > 6 && <span className="text-xs text-gray-600">+{r.parsed_data.skills.length - 6} more</span>}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              {r.ats_score && <div className="text-center"><div className="text-sm font-bold text-emerald-400">{r.ats_score}%</div><div className="text-xs text-gray-600">ATS</div></div>}
              <a href={r.file_url} target="_blank" rel="noopener noreferrer" className="p-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg transition-colors" title="View"><CheckCircle size={16} /></a>
              <button onClick={() => deleteResume(r.id)} className="p-2 bg-gray-800 hover:bg-red-900/40 text-gray-500 hover:text-red-400 rounded-lg transition-colors"><Trash2 size={16} /></button>
            </div>
          </div>
        ))}
        {resumes.length === 0 && !uploading && (
          <div className="text-center py-8 text-gray-600"><p>No resumes yet. Upload one above.</p></div>
        )}
      </div>
    </div>
  )
}
