'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { createClient } from '@/lib/client'
import type { ProfileRow } from '@/lib/types'

export default function SettingsPage() {
  const [profile, setProfile] = useState<ProfileRow | null>(null)
  const [fullName, setFullName] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingProfile, setSavingProfile] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [pwMsg, setPwMsg] = useState<string | null>(null)
  const [pwError, setPwError] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth
      .getUser()
      .then(async ({ data, error: userErr }) => {
        if (userErr || !data.user) {
          setError(userErr?.message ?? 'Session unavailable. Please sign in again.')
          return
        }
        const { data: row, error: err } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .maybeSingle()
        if (err) setError(err.message)
        if (row) {
          setProfile(row as ProfileRow)
          setFullName((row as ProfileRow).full_name ?? '')
        } else if (!err) {
          setError('Profile record not found for the active account.')
        }
      })
      .finally(() => setLoading(false))
  }, [])

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMsg(null)
    if (!profile) return
    const trimmed = fullName.trim()
    if (trimmed.length < 2 || trimmed.length > 100) {
      setError('Full name must be between 2 and 100 characters.')
      return
    }
    setSavingProfile(true)
    try {
      const supabase = createClient()
      const { error: err } = await supabase
        .from('profiles')
        .update({ full_name: trimmed })
        .eq('id', profile.id)
      if (err) {
        setError(err.message)
        return
      }
      setProfile({ ...profile, full_name: trimmed })
      setMsg('Display name updated. Roles are read-only and managed via protected admin workflows.')
    } finally {
      setSavingProfile(false)
    }
  }

  async function handlePasswordUpdate(e: FormEvent) {
    e.preventDefault()
    setPwError(null)
    setPwMsg(null)
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters long.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.')
      return
    }
    setSavingPassword(true)
    try {
      const supabase = createClient()
      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      })
      if (updateErr) {
        setPwError(updateErr.message)
        return
      }
      setNewPassword('')
      setConfirmPassword('')
      setPwMsg('Password updated successfully.')
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Account Settings</h1>
        <p className="text-sm text-slate-600">
          Role and account status are protected by PostgreSQL RLS and cannot be self-elevated.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-slate-900">Profile Details</h2>
        {loading ? (
          <div className="text-sm text-slate-500">Loading profile…</div>
        ) : (
          <>
            <div>
              <label className="block text-xs font-medium text-slate-500">Email</label>
              <div className="mt-1 text-sm font-medium text-slate-900">{profile?.email ?? '—'}</div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Assigned Role</label>
              <div className="mt-1 inline-block rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-800">
                {profile?.role ?? 'VIEWER'}
              </div>
            </div>
            <div>
              <label htmlFor="fullName" className="block text-sm font-medium text-slate-700">
                Full name
              </label>
              <input
                id="fullName"
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">{error}</div>}
            {msg && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">{msg}</div>}
            <button
              type="submit"
              disabled={savingProfile || !profile}
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {savingProfile ? 'Saving…' : 'Save profile'}
            </button>
          </>
        )}
      </form>

      <form onSubmit={handlePasswordUpdate} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Change / Set Password</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Also used to complete password recovery after clicking a reset link.
          </p>
        </div>
        <div>
          <label htmlFor="newPassword" className="block text-sm font-medium text-slate-700">
            New password (min 8 characters)
          </label>
          <input
            id="newPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-700">
            Confirm new password
          </label>
          <input
            id="confirmPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        {pwError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">{pwError}</div>}
        {pwMsg && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">{pwMsg}</div>}
        <button
          type="submit"
          disabled={savingPassword}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {savingPassword ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </div>
  )
}
