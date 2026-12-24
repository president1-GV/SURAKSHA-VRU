'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/client'
import type { AlertRow, DeviceRow } from '@/lib/types'
import { DeliveryBadge } from '@/components/status-badge'

export default function DevicesPage() {
  const [devices, setDevices] = useState<DeviceRow[]>([])
  const [alerts, setAlerts] = useState<AlertRow[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    Promise.all([
      supabase.from('devices').select('*').order('created_at', { ascending: false }),
      supabase.from('alerts').select('*').order('created_at', { ascending: false }).limit(30),
    ]).then(([devRes, alRes]) => {
      if (devRes.error) setError(devRes.error.message)
      if (alRes.error) setError(alRes.error.message)
      setDevices((devRes.data as DeviceRow[]) ?? [])
      setAlerts((alRes.data as AlertRow[]) ?? [])
    })
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Alert Devices &amp; Delivery Log</h1>
        <p className="text-sm text-slate-600">
          Hardware warnings are never marked <code className="font-mono text-xs">ACKNOWLEDGED</code> without explicit device confirmation. Currently no physical hardware is connected unless listed <code className="font-mono text-xs">ONLINE</code> below.
        </p>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">{error}</div>}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">Registered Hardware</div>
        {devices.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No physical warning hardware connected or registered.</div>
        ) : (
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
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">Alert Delivery History</div>
        {alerts.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No alerts issued yet.</div>
        ) : (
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
                  <td className="px-4 py-2.5 text-xs text-slate-600">{new Date(a.created_at).toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-xs font-medium">{a.alert_type}</td>
                  <td className="px-4 py-2.5"><DeliveryBadge status={a.delivery_status} /></td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{a.acknowledgement_status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
