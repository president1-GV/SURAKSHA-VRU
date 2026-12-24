'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { createClient } from '@/lib/client'
import type { ProfileRow } from '@/lib/types'

export default function SettingsPage() {
  const [profile, setProfile] = useState<ProfileRow | null>(null)
  const [fullName, setFullName] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return
      const { data: row, error: err } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle()
      if (err) setError(err.message)
      if (row) {
        setProfile(row as ProfileRow)
        setFullName((row as ProfileRow).full_name ?? '')
      }
    })
  }, [])

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMsg(null)
    if (!profile) return
    const supabase = createClient()
    const { error: err } = await supabase
      .from('profiles')
      .update({ full_name: fullName.trim() })
      .eq('id', profile.id)
    if (err) {
      setError(err.message)
      return
    }
    setMsg('Display name updated. Roles are read-only and managed via protected admin workflows.')
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Account Settings</h1>
        <p className="text-sm text-slate-600">Role and account status are protected by PostgreSQL RLS and cannot be self-elevated.</p>
      </div>
      <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <label className="block text-xs font-medium text-slate-500">Email</label>
          <div className="mt-1 text-sm font-medium text-slate-900">{profile?.email ?? '—'}</div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500">Assigned Role</label>
          <div className="mt-1 inline-block rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-800">{profile?.role ?? 'VIEWER'}</div>
        </div>
        <div>
          <label htmlFor="fullName" className="block text-sm font-medium text-slate-700">Full name</label>
          <input
            id="fullName"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">{error}</div>}
        {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">{msg}</div>}
        <button type="submit" className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">
          Save profile
        </button>
      </form>
    </div>
  )
}
