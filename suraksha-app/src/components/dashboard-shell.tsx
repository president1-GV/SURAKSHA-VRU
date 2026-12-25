'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Calculator,
  Camera,
  ClipboardCheck,
  Compass,
  Cpu,
  Database,
  FileBarChart2,
  FlaskConical,
  Layers,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PlayCircle,
  Radio,
  Settings,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/client'

const NAV = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/evaluator', label: 'Evaluator Centre', icon: ShieldCheck },
  { href: '/dashboard/live', label: 'Live Monitoring', icon: Radio },
  { href: '/dashboard/simulation', label: 'Digital Twin (SIM)', icon: FlaskConical },
  { href: '/dashboard/risk-events', label: 'Risk Events', icon: AlertTriangle },
  { href: '/dashboard/incidents', label: 'Incident Review', icon: ClipboardCheck },
  { href: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/dashboard/cameras', label: 'Cameras', icon: Camera },
  { href: '/dashboard/calibration', label: 'Calibration', icon: Compass },
  { href: '/dashboard/datasets', label: 'Indian Datasets', icon: Database },
  { href: '/dashboard/annotate', label: 'GT Annotation', icon: ClipboardCheck },
  { href: '/dashboard/ai-demo', label: 'AI Model Demo', icon: PlayCircle },
  { href: '/dashboard/videos', label: 'Video Processing', icon: Upload },
  { href: '/dashboard/hotspots', label: 'Hotspot Map', icon: MapPin },
  { href: '/dashboard/devices', label: 'Alert Devices', icon: Cpu },
  { href: '/dashboard/reports', label: 'Reports & Export', icon: FileBarChart2 },
  { href: '/dashboard/sandbox', label: 'TTC Sandbox (SIM)', icon: FlaskConical },
  { href: '/dashboard/demo', label: 'Demo Console (SIM)', icon: PlayCircle },
  { href: '/dashboard/impact', label: 'Impact Calculator', icon: Calculator },
  { href: '/dashboard/models', label: 'Model Monitoring', icon: Layers },
  { href: '/dashboard/testing', label: 'Testing Lab', icon: FlaskConical },
  { href: '/dashboard/acceptance', label: 'Acceptance (7 Qs)', icon: ClipboardCheck },
  { href: '/dashboard/health', label: 'System Health', icon: Activity },
  { href: '/dashboard/settings', label: 'Account Settings', icon: Settings },
]

export function DashboardShell({
  userEmail,
  userRole,
  children,
}: {
  userEmail: string
  userRole: string
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/auth/login')
    router.refresh()
  }

  const renderNavLinks = (onNavigate?: () => void) =>
    NAV.map((item) => {
      const Icon = item.icon
      const active =
        item.href === '/dashboard'
          ? pathname === '/dashboard'
          : pathname.startsWith(item.href)
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={onNavigate}
          className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            active
              ? 'bg-teal-600 text-white'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <Icon className="h-4 w-4 shrink-0" />
          {item.label}
        </Link>
      )
    })

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-900 text-slate-100 md:flex">
        <div className="flex items-center gap-2.5 border-b border-slate-800 px-5 py-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-500 text-slate-950">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight">SURAKSHA-VRU</div>
            <div className="text-[11px] text-slate-400">Safety Command</div>
          </div>
        </div>
        <nav aria-label="Dashboard navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {renderNavLinks()}
        </nav>
        <div className="border-t border-slate-800 p-4 text-xs">
          <div className="truncate font-medium text-slate-200">{userEmail}</div>
          <div className="mt-0.5 inline-block rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-teal-300">
            {userRole}
          </div>
          <button
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative flex w-72 max-w-[85vw] flex-col bg-slate-900 text-slate-100 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-500 text-slate-950">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <span className="text-sm font-bold">SURAKSHA-VRU</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
              {renderNavLinks(() => setMobileMenuOpen(false))}
            </nav>
            <div className="border-t border-slate-800 p-4 text-xs">
              <div className="truncate font-medium text-slate-200">{userEmail}</div>
              <div className="mt-0.5 inline-block rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-teal-300">
                {userRole}
              </div>
              <button
                onClick={handleLogout}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-100"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link href="/dashboard" className="flex items-center gap-2 font-bold text-slate-900">
              <ShieldCheck className="h-5 w-5 text-teal-700" />
              SURAKSHA-VRU
            </Link>
          </div>
          <button
            onClick={handleLogout}
            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700"
          >
            Sign out
          </button>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  )
}
