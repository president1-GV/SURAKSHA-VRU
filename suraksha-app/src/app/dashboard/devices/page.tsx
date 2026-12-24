'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { createClient } from '@/lib/client'
import type { AlertRow, DeviceRow } from '@/lib/types'
import { DeliveryBadge } from '@/components/status-badge'

const DEVICE_TYPES: DeviceRow['device_type'][] = [
  'LED_BEACON',
  'BUZZER',
  'VOICE_UNIT',
  'EDGE_NODE',
  'CAMERA_UNIT',
]

export default function DevicesPage() {
  const [devices, setDevices] = useState<DeviceRow[]>([])
  const [alerts, setAlerts] = useState<AlertRow[]>([])
  const [deviceName, setDeviceName] = useState('')
  const [deviceType, setDeviceType] = useState<DeviceRow['device_type']>('LED_BEACON')
  const [location, setLocation] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const supabase = createClient()
      const [devRes, alRes] = await Promise.all([
        supabase.from('devices').select('*').order('created_at', { ascending: false }),
        supabase.from('alerts').select('*').order('created_at', { ascending: false }).limit(30),
      ])
      if (devRes.error || alRes.error) {
        setError(devRes.error?.message || alRes.error?.message || 'Failed to load device data.')
      }
      setDevices((devRes.data as DeviceRow[]) ?? [])
      setAlerts((alRes.data as AlertRow[]) ?? [])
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

  async function handleAdd(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMsg(null)
    const trimmedName = deviceName.trim()
    if (!trimmedName) {
      setError('Device name is required.')
      return
    }
    setSubmitting(true)
    try {
      const supabase = createClient()
      const { error: insertErr } = await supabase.from('devices').insert({
        device_name: trimmedName.slice(0, 120),
        device_type: deviceType,
        device_status: 'DISCONNECTED',
        location: location.trim().slice(0, 200) || null,
      })
      if (insertErr) {
        setError(`${insertErr.message} (Requires SAFETY_OFFICER, ADMIN, or SUPER_ADMIN role.)`)
        return
      }
      setDeviceName('')
      setLocation('')
      setMsg('Device registered as DISCONNECTED until a real heartbeat confirms connectivity.')
      await load()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Alert Devices &amp; Delivery Log</h1>
        <p className="text-sm text-slate-600">
          Hardware warnings are never marked <code className="font-mono text-xs">ACKNOWLEDGED</code> without explicit device confirmation. Currently no physical hardware is connected unless listed <code className="font-mono text-xs">ONLINE</code> below.
        </p>
      </div>

      <form onSubmit={handleAdd} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-4">
        <input required maxLength={120} placeholder="Device name (e.g. Beacon-Gate-1)" value={deviceName} onChange={(e) => setDeviceName(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <select value={deviceType} onChange={(e) => setDeviceType(e.target.value as DeviceRow['device_type'])} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          {DEVICE_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <input maxLength={200} placeholder="Site location (optional)" value={location} onChange={(e) => setLocation(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <button type="submit" disabled={submitting} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
          {submitting ? 'Registering…' : 'Register device'}
        </button>
      </form>

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">{error}</div>}
      {msg && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-900">{msg}</div>}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">Registered Hardware</div>
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading devices…</div>
        ) : devices.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No physical warning hardware connected or registered.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Device</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Last Seen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {devices.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{d.device_name}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{d.device_type}</td>
                    <td className="px-4 py-2.5 text-xs font-semibold">{d.device_status}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">{d.last_seen_at ? new Date(d.last_seen_at).toLocaleString() : 'Never'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">Alert Delivery History</div>
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading alerts…</div>
        ) : alerts.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No alerts issued yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Created</th>
                  <th className="px-4 py-2.5">Channel</th>
                  <th className="px-4 py-2.5">Delivery</th>
                  <th className="px-4 py-2.5">Acknowledgement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {alerts.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">{new Date(a.created_at).toLocaleString()}</td>
                    <td className="px-4 py-2.5 text-xs font-medium">{a.alert_type}</td>
                    <td className="px-4 py-2.5"><DeliveryBadge status={a.delivery_status} /></td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{a.acknowledgement_status}</td>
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
