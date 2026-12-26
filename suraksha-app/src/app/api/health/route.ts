import { NextResponse } from 'next/server'

export async function GET() {
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )
  const cvServiceConfigured = Boolean(
    process.env.CV_SERVICE_URL || process.env.NEXT_PUBLIC_CV_SERVICE_URL
  )

  return NextResponse.json({
    status: 'ok',
    service: 'suraksha-vru-web',
    supabase_configured: supabaseConfigured,
    cv_service_configured: cvServiceConfigured,
    timestamp: new Date().toISOString(),
  })
}
