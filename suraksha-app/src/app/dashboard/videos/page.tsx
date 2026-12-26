'use client'

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { createClient } from '@/lib/client'
import type { VideoSourceRow } from '@/lib/types'

const ALLOWED_TYPES = ['video/mp4', 'video/webm', 'video/quicktime']
const ALLOWED_EXTS = ['.mp4', '.webm', '.mov']
const MAX_BYTES = 200 * 1024 * 1024

export default function VideosPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [sources, setSources] = useState<VideoSourceRow[]>([])
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  const load = useCallback(async () => {
    try {
      const supabase = createClient()
      const { data, error: err } = await supabase
        .from('video_sources')
        .select('*')
        .order('created_at', { ascending: false })
      if (err) setError(err.message)
      setSources((data as VideoSourceRow[]) ?? [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [load])

  async function handleUpload(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMsg(null)
    if (!file) {
      setError('Select an authorized MP4, WebM, or MOV video file.')
      return
    }
    if (file.size === 0) {
      setError('Selected file is empty (0 bytes).')
      return
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Unsupported MIME type. Allowed: video/mp4, video/webm, video/quicktime.')
      return
    }
    const lowerName = file.name.toLowerCase()
    if (!ALLOWED_EXTS.some((ext) => lowerName.endsWith(ext))) {
      setError('Unsupported file extension. Allowed: .mp4, .webm, .mov.')
      return
    }
    if (file.size > MAX_BYTES) {
      setError('File exceeds 200 MB limit.')
      return
    }

    setUploading(true)
    try {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        setError('Authentication required.')
        return
      }
      const safeName = file.name.replace(/\.\.+/g, '_').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120)
      const storagePath = `${userData.user.id}/${Date.now()}_${safeName}`

      const { error: uploadErr } = await supabase.storage
        .from('video-uploads')
        .upload(storagePath, file, { contentType: file.type, upsert: false })
      if (uploadErr) {
        setError(`${uploadErr.message} (Uploads require OPERATOR, SAFETY_OFFICER, ADMIN, or SUPER_ADMIN role.)`)
        return
      }

      const { data: src, error: srcErr } = await supabase
        .from('video_sources')
        .insert({
          source_type: 'UPLOAD',
          storage_path: storagePath,
          original_filename: safeName,
          mime_type: file.type,
          file_size_bytes: file.size,
          processing_status: 'QUEUED',
          created_by: userData.user.id,
        })
        .select()
        .single()

      if (srcErr) {
        // Best-effort cleanup to avoid orphaned private storage objects
        await supabase.storage.from('video-uploads').remove([storagePath])
        setError(`Database insert failed; uploaded file rolled back: ${srcErr.message}`)
        return
      }

      const { error: jobErr } = await supabase.from('processing_jobs').insert({
        source_id: src.id,
        job_status: 'QUEUED',
        threshold_version: '1.0.0-draft',
      })

      setFile(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }

      if (jobErr) {
        setError(`Video uploaded and recorded, but processing job could not be queued: ${jobErr.message}`)
      } else {
        setMsg('Video uploaded to private bucket `video-uploads` and queued for processing by the Python CV worker.')
      }
      await load()
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Video Upload &amp; Processing Queue</h1>
        <p className="text-sm text-slate-600">
          Uploads go to the private Supabase Storage bucket <code className="font-mono text-xs">video-uploads</code> (max 200 MB). Only upload permitted, privacy-reviewed footage.
        </p>
      </div>

      <form onSubmit={handleUpload} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-5">
        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="text-sm text-slate-700"
        />
        <button
          type="submit"
          disabled={uploading}
          className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {uploading ? 'Uploading…' : 'Upload & queue job'}
        </button>
      </form>

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">{error}</div>}
      {msg && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-900">{msg}</div>}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading video queue…</div>
        ) : sources.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No video sources uploaded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Filename</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Uploaded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {sources.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{s.original_filename ?? s.storage_path ?? '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{s.source_type}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {s.file_size_bytes ? `${(s.file_size_bytes / 1024 / 1024).toFixed(2)} MB` : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">{s.processing_status}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{new Date(s.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
