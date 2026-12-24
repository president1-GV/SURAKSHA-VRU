'use client'

import { Suspense, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ShieldCheck } from 'lucide-react'
import { z } from 'zod'
import { createClient } from '@/lib/client'
import { safeInternalPath } from '@/lib/security'

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

const ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed: 'Authentication link could not be verified or has expired. Please try again.',
  auth_not_configured: 'Authentication service is not configured on this environment.',
}

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = safeInternalPath(searchParams.get('next'), '/dashboard')
  const queryErrorCode = searchParams.get('error')
  const initialError = queryErrorCode ? ERROR_MESSAGES[queryErrorCode] ?? 'Authentication failed. Please sign in.' : null

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(initialError)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const parsed = loginSchema.safeParse({ email, password })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid input')
      return
    }

    setLoading(true)
    try {
      const supabase = createClient()
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      })
      if (authError) {
        setError(authError.message)
        return
      }
      router.push(nextPath)
      router.refresh()
    } catch {
      setError('Unable to reach Supabase authentication. Check environment configuration.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <Link href="/" className="flex items-center gap-2 text-slate-900">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <span className="text-base font-bold tracking-tight">SURAKSHA-VRU</span>
      </Link>
      <h1 className="mt-6 text-2xl font-bold text-slate-900">Sign in to Safety Dashboard</h1>
      <p className="mt-1 text-sm text-slate-600">Authenticated via Supabase Auth with Row Level Security.</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-slate-700">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            placeholder="officer@agency.gov.in"
          />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <Link href="/auth/forgot-password" className="text-xs font-medium text-teal-700 hover:underline">
              Forgot password?
            </Link>
          </div>
          <input
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 transition-colors"
        >
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-slate-600">
        Need an account?{' '}
        <Link href="/auth/signup" className="font-medium text-teal-700 hover:underline">
          Request access / Sign up
        </Link>
      </p>
    </div>
  )
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-12">
      <Suspense fallback={<div className="text-sm text-slate-500">Loading sign-in…</div>}>
        <LoginForm />
      </Suspense>
    </div>
  )
}
