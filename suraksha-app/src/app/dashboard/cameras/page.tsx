'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { createClient } from '@/lib/client'
import type { CameraRow } from '@/lib/types'

export default function CamerasPage() {
  const [cameras, setCameras] = useState<CameraRow[]>([])
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    const supabase = createClient()
    const { data, error: err } = await supabase
      .from('cameras')
      .select('*')
      .order('created_at', { ascending: false })
    if (err) setError(err.message)
    setCameras((data as CameraRow[]) ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [load])

  async function handleAdd(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setStatusMsg(null)
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) {
      setError('Authentication required.')
      return
    }
    const { error: insertErr } = await supabase.from('cameras').insert({
      camera_name: name.trim(),
      location_name: location.trim(),
      latitude: lat ? Number(lat) : null,
      longitude: lng ? Number(lng) : null,
      camera_status: 'UNVERIFIED',
      calibration_status: 'UNCALIBRATED_IMAGE_SPACE',
      created_by: userData.user.id,
    })
    if (insertErr) {
      setError(`${insertErr.message} (Requires SAFETY_OFFICER, ADMIN, or SUPER_ADMIN role in app_metadata.)`)
      return
    }
    setName('')
    setLocation('')
    setLat('')
    setLng('')
    setStatusMsg('Camera registered as UNVERIFIED / UNCALIBRATED until physically installed and calibrated.')
    load()
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Camera Registry</h1>
        <p className="text-sm text-slate-600">
          Newly registered cameras default to <code className="font-mono text-xs">UNVERIFIED</code> and <code className="font-mono text-xs">UNCALIBRATED_IMAGE_SPACE</code>.
        </p>
      </div>

      <form onSubmit={handleAdd} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-5">
        <input required placeholder="Camera name (e.g. Gate-1 North)" value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input required placeholder="Location / crossing" value={location} onChange={(e) => setLocation(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="number" step="any" placeholder="Latitude (optional)" value={lat} onChange={(e) => setLat(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="number" step="any" placeholder="Longitude (optional)" value={lng} onChange={(e) => setLng(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <button type="submit" className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">
          Register camera
        </button>
      </form>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">{error}</div>}
      {statusMsg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-900">{statusMsg}</div>}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading cameras…</div>
        ) : cameras.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No cameras registered yet.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Coords</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Calibration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {cameras.map((cam) => (
                <tr key={cam.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{cam.camera_name}</td>
                  <td className="px-4 py-3 text-slate-600">{cam.location_name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    {cam.latitude !== null && cam.longitude !== null
                      ? `${cam.latitude.toFixed(4)}, ${cam.longitude.toFixed(4)}`
                      : 'Not set'}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-slate-700">{cam.camera_status}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-600">{cam.calibration_status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
