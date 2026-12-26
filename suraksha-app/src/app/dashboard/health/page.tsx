'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/client'

interface Check {
  name: string
  status: 'OK' | 'NOT_CONFIGURED' | 'ERROR' | 'CHECKING'
  detail: string
}

export default function HealthPage() {
  const [checks, setChecks] = useState<Check[]>([
    { name: 'Next.js API (/api/health)', status: 'CHECKING', detail: 'Checking…' },
    { name: 'Supabase Auth Session', status: 'CHECKING', detail: 'Checking…' },
    { name: 'Supabase PostgreSQL (RLS)', status: 'CHECKING', detail: 'Checking…' },
    { name: 'Supabase Edge Functions (/functions/v1/health)', status: 'CHECKING', detail: 'Checking…' },
    { name: 'Python CV Service (/health)', status: 'CHECKING', detail: 'Checking…' },
    { name: 'Authenticated CV Proxy Parity (POST /api/cv/analyze)', status: 'CHECKING', detail: 'Checking…' },
    { name: 'Alert Hardware Beacon', status: 'NOT_CONFIGURED', detail: 'No physical beacon connected or verified.' },
  ])

  useEffect(() => {
    async function run() {
      const next: Check[] = []
      try {
        const res = await fetch('/api/health')
        next.push({
          name: 'Next.js API (/api/health)',
          status: res.ok ? 'OK' : 'ERROR',
          detail: `HTTP ${res.status}`,
        })
      } catch {
        next.push({ name: 'Next.js API (/api/health)', status: 'ERROR', detail: 'Request failed' })
      }

      const supabase = createClient()
      const { data: claimsData, error: authErr } = await supabase.auth.getClaims()
      next.push({
        name: 'Supabase Auth Session',
        status: !authErr && claimsData?.claims ? 'OK' : 'ERROR',
        detail: !authErr && claimsData?.claims ? 'Valid JWT session verified' : authErr?.message ?? 'No active session',
      })

      const { error: dbErr } = await supabase.from('cameras').select('id', { count: 'exact', head: true })
      next.push({
        name: 'Supabase PostgreSQL (RLS)',
        status: dbErr ? 'ERROR' : 'OK',
        detail: dbErr ? dbErr.message : 'Connected and RLS query succeeded',
      })

      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
      if (supabaseUrl) {
        try {
          const edgeRes = await fetch(`${supabaseUrl.replace(/\/$/, '')}/functions/v1/health`)
          next.push({
            name: 'Supabase Edge Functions (/functions/v1/health)',
            status: edgeRes.ok ? 'OK' : 'ERROR',
            detail: `HTTP ${edgeRes.status}`,
          })
        } catch {
          next.push({
            name: 'Supabase Edge Functions (/functions/v1/health)',
            status: 'ERROR',
            detail: 'Edge health probe failed',
          })
        }
      } else {
        next.push({
          name: 'Supabase Edge Functions (/functions/v1/health)',
          status: 'NOT_CONFIGURED',
          detail: 'NEXT_PUBLIC_SUPABASE_URL is not configured.',
        })
      }

      const cvUrl = process.env.NEXT_PUBLIC_CV_SERVICE_URL
      if (cvUrl) {
        try {
          const cvRes = await fetch(`${cvUrl.replace(/\/$/, '')}/health`)
          next.push({
            name: 'Python CV Service (/health)',
            status: cvRes.ok ? 'OK' : 'ERROR',
            detail: `HTTP ${cvRes.status} (${cvUrl})`,
          })
        } catch {
          next.push({ name: 'Python CV Service (/health)', status: 'ERROR', detail: `Unreachable at ${cvUrl}` })
        }

        // Harmless empty-track authenticated proxy parity check (never reveals CV_API_KEY)
        try {
          const parityRes = await fetch('/api/cv/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ now_s: 1.0, processing_mode: 'SIMULATED', tracks: [] }),
          })
          if (parityRes.ok) {
            next.push({
              name: 'Authenticated CV Proxy Parity (POST /api/cv/analyze)',
              status: 'OK',
              detail: `HTTP ${parityRes.status} — Vercel CV_API_KEY matches Railway`,
            })
          } else {
            let msg = `HTTP ${parityRes.status}`
            try {
              const body = (await parityRes.json()) as { error?: string }
              if (body?.error) msg = `HTTP ${parityRes.status} — ${body.error}`
            } catch {
              // ignore non-JSON
            }
            next.push({
              name: 'Authenticated CV Proxy Parity (POST /api/cv/analyze)',
              status: 'ERROR',
              detail: msg,
            })
          }
        } catch {
          next.push({
            name: 'Authenticated CV Proxy Parity (POST /api/cv/analyze)',
            status: 'ERROR',
            detail: 'Authenticated proxy request failed',
          })
        }
      } else {
        next.push({
          name: 'Python CV Service (/health)',
          status: 'NOT_CONFIGURED',
          detail: 'Optional external service URL not configured (NEXT_PUBLIC_CV_SERVICE_URL).',
        })
        next.push({
          name: 'Authenticated CV Proxy Parity (POST /api/cv/analyze)',
          status: 'NOT_CONFIGURED',
          detail: 'NEXT_PUBLIC_CV_SERVICE_URL is not configured.',
        })
      }

      next.push({
        name: 'Alert Hardware Beacon',
        status: 'NOT_CONFIGURED',
        detail: 'No physical LED/buzzer hardware verified.',
      })
      setChecks(next)
    }
    void run()
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">System Health &amp; Connectivity</h1>
        <p className="text-sm text-slate-600">Truthful live runtime status checks across services, including authenticated CV proxy key parity.</p>
      </div>
      <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {checks.map((c) => (
          <div key={c.name} className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
            <div>
              <div className="text-sm font-semibold text-slate-900">{c.name}</div>
              <div className="text-xs text-slate-600">{c.detail}</div>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                c.status === 'OK'
                  ? 'bg-emerald-100 text-emerald-800'
                  : c.status === 'ERROR'
                    ? 'bg-red-100 text-red-800'
                    : 'bg-slate-100 text-slate-700'
              }`}
            >
              {c.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
