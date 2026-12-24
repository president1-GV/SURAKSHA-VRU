import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/server'
import { DashboardShell } from '@/components/dashboard-shell'

async function AuthenticatedShell({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  const claims = data?.claims

  if (error || !claims) {
    redirect('/auth/login')
  }

  const email = typeof claims.email === 'string' ? claims.email : 'Signed-in user'
  const appMetadata = claims.app_metadata as Record<string, unknown> | undefined
  const role = typeof appMetadata?.role === 'string' ? appMetadata.role : 'VIEWER'

  return (
    <DashboardShell userEmail={email} userRole={role}>
      {children}
    </DashboardShell>
  )
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Verifying session…
        </div>
      }
    >
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  )
}
