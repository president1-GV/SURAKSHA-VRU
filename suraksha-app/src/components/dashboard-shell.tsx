'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  BellRing,
  Box,
  ChevronLeft,
  ChevronRight,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  Radio,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/client'

export interface DashboardSubRoute {
  href: string
  label: string
  description: string
}

export interface DashboardNavGroup {
  id: string
  label: string
  href: string
  icon: typeof LayoutDashboard
  description: string
  routes: DashboardSubRoute[]
}

/**
 * Strictly SEVEN primary top-level navigation categories.
 * Every single existing dashboard route (24/24) is preserved under its owning category
 * with zero feature deletion, zero duplication, and zero broken direct links.
 */
export const DASHBOARD_NAV_GROUPS: DashboardNavGroup[] = [
  {
    id: 'command-center',
    label: 'Command Center',
    href: '/dashboard',
    icon: LayoutDashboard,
    description: 'Operational overview, KPIs, system health & verification hub',
    routes: [
      { href: '/dashboard', label: 'Overview', description: 'Operational KPIs, live status & priority alerts' },
      { href: '/dashboard/health', label: 'System Health', description: 'API, database, CV engine & model readiness' },
      { href: '/dashboard/evaluator', label: 'Evaluator Centre', description: '95-Q bank, baselines, checklist & pitch kit' },
      { href: '/dashboard/acceptance', label: 'Acceptance (7 Qs)', description: 'Mandatory acceptance criteria execution proof' },
      { href: '/dashboard/testing', label: 'Testing Lab', description: 'Python unit, API, security & SUMO test logs' },
    ],
  },
  {
    id: 'live-monitoring',
    label: 'Live Monitoring',
    href: '/dashboard/live',
    icon: Radio,
    description: 'Cameras, live feeds, video processing, AI demo & calibration',
    routes: [
      { href: '/dashboard/live', label: 'Live Feeds', description: 'Authorized browser/camera stream monitoring' },
      { href: '/dashboard/cameras', label: 'Cameras', description: 'Camera registry, site info & heartbeats' },
      { href: '/dashboard/videos', label: 'Video Processing', description: 'Private uploads & processing workflow' },
      { href: '/dashboard/ai-demo', label: 'AI Model Demo', description: 'Real YOLOv8n + ByteTrack dataset replay' },
      { href: '/dashboard/calibration', label: 'Calibration', description: '4-point ground-plane homography survey' },
    ],
  },
  {
    id: 'risk-intelligence',
    label: 'Risk Intelligence',
    href: '/dashboard/risk-events',
    icon: ShieldAlert,
    description: 'Risk events, TTC/PET explanations & officer incident review',
    routes: [
      { href: '/dashboard/risk-events', label: 'Risk Events', description: 'Detected conflict events, TTC/PET & explanations' },
      { href: '/dashboard/incidents', label: 'Incident Review', description: 'Confirm near-misses & log false positives' },
    ],
  },
  {
    id: 'simulation-lab',
    label: '3D Simulation Lab',
    href: '/dashboard/simulation',
    icon: Box,
    description: '3D digital twin, TTC sandbox & reproducible scenario testing',
    routes: [
      { href: '/dashboard/simulation', label: '3D Digital Twin', description: 'Three.js + Eclipse SUMO 1.29 intersection' },
      { href: '/dashboard/sandbox', label: 'TTC Sandbox', description: 'Interactive 2D/3D conflict calculator (SIM)' },
      { href: '/dashboard/demo', label: 'Demo Console', description: 'Scenario runner & deterministic replays (SIM)' },
    ],
  },
  {
    id: 'data-analytics',
    label: 'Data & Analytics',
    href: '/dashboard/datasets',
    icon: Database,
    description: 'Datasets, annotations, models, hotspots, reports & impact',
    routes: [
      { href: '/dashboard/datasets', label: 'Indian Datasets', description: 'IDD/ITD/MOTOR provenance, QA & splits' },
      { href: '/dashboard/annotate', label: 'GT Annotation', description: 'Video timeline ground-truth workbench' },
      { href: '/dashboard/models', label: 'Model Monitoring', description: 'YOLOv8n training curves & held-out metrics' },
      { href: '/dashboard/analytics', label: 'Analytics', description: 'Risk distributions & intervention triggers' },
      { href: '/dashboard/hotspots', label: 'Hotspot Map', description: 'Leaflet/OSM event-based spatial view' },
      { href: '/dashboard/reports', label: 'Reports & Export', description: 'Safe CSV export separating REAL vs SIM' },
      { href: '/dashboard/impact', label: 'Impact Calculator', description: 'Pilot BOM, commercial costs & 4-phase TCO' },
    ],
  },
  {
    id: 'alerts-devices',
    label: 'Alerts & Devices',
    href: '/dashboard/devices',
    icon: BellRing,
    description: 'Warning beacons, delivery lifecycle & acknowledgements',
    routes: [
      { href: '/dashboard/devices', label: 'Alert Devices', description: 'Hardware registry, PENDING/SENT/FAILED logs' },
    ],
  },
  {
    id: 'administration',
    label: 'Administration',
    href: '/dashboard/settings',
    icon: Settings,
    description: 'Account settings, role permissions, integrations & audit info',
    routes: [
      { href: '/dashboard/settings', label: 'Account Settings', description: 'Profile, role access, security & preferences' },
    ],
  },
]

function findActiveGroupAndRoute(pathname: string): {
  group: DashboardNavGroup
  route: DashboardSubRoute
} {
  let bestGroup = DASHBOARD_NAV_GROUPS[0]
  let bestRoute = DASHBOARD_NAV_GROUPS[0].routes[0]
  let bestLen = -1

  for (const group of DASHBOARD_NAV_GROUPS) {
    for (const route of group.routes) {
      const exact = pathname === route.href
      const prefix = route.href !== '/dashboard' && pathname.startsWith(`${route.href}/`)
      if (exact || prefix) {
        if (route.href.length > bestLen) {
          bestLen = route.href.length
          bestGroup = group
          bestRoute = route
        }
      }
    }
  }
  return { group: bestGroup, route: bestRoute }
}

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
  const [collapsed, setCollapsed] = useState(false)
  const [quickQuery, setQuickQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)

  const { group: activeGroup, route: activeRoute } = useMemo(
    () => findActiveGroupAndRoute(pathname),
    [pathname]
  )

  const allRoutes = useMemo(
    () =>
      DASHBOARD_NAV_GROUPS.flatMap((g) =>
        g.routes.map((r) => ({ ...r, groupLabel: g.label }))
      ),
    []
  )

  const searchResults = useMemo(() => {
    const q = quickQuery.trim().toLowerCase()
    if (!q) return allRoutes.slice(0, 7)
    return allRoutes.filter(
      (r) =>
        r.label.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.groupLabel.toLowerCase().includes(q) ||
        r.href.toLowerCase().includes(q)
    )
  }, [allRoutes, quickQuery])

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/auth/login')
    router.refresh()
  }

  const renderPrimaryNav = (isCollapsed: boolean, onNavigate?: () => void) =>
    DASHBOARD_NAV_GROUPS.map((group) => {
      const Icon = group.icon
      const isActive = group.id === activeGroup.id
      return (
        <Link
          key={group.id}
          href={group.href}
          onClick={onNavigate}
          title={isCollapsed ? group.label : undefined}
          aria-current={isActive ? 'page' : undefined}
          className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
            isActive
              ? 'bg-teal-50 text-teal-900 ring-1 ring-inset ring-teal-200'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          } ${isCollapsed ? 'justify-center px-2' : ''}`}
        >
          <Icon
            className={`h-4 w-4 shrink-0 ${
              isActive ? 'text-teal-700' : 'text-slate-500'
            }`}
          />
          {!isCollapsed && <span className="truncate">{group.label}</span>}
        </Link>
      )
    })

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar — Clean white command-centre chrome with EXACTLY 7 primary options */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 md:flex ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
          <Link
            href="/dashboard"
            className={`flex items-center gap-2.5 overflow-hidden ${collapsed ? 'mx-auto' : ''}`}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="leading-tight">
                <div className="text-sm font-bold tracking-tight text-slate-900">SURAKSHA-VRU</div>
                <div className="text-[11px] font-medium text-slate-500">Safety Command</div>
              </div>
            )}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            className="mx-auto mt-3 flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}

        <nav aria-label="Primary dashboard navigation" className="flex-1 space-y-1 px-3 py-4">
          {!collapsed && (
            <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Operations (7)
            </div>
          )}
          {renderPrimaryNav(collapsed)}
        </nav>

        <div className="border-t border-slate-200 p-3 text-xs">
          {!collapsed ? (
            <>
              <div className="truncate font-medium text-slate-800">{userEmail}</div>
              <div className="mt-1 inline-flex items-center rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-800">
                {userRole}
              </div>
            </>
          ) : null}
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Sign out' : undefined}
            className={`mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 ${
              collapsed ? 'px-2' : ''
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && 'Sign out'}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <span className="text-sm font-bold text-slate-900">SURAKSHA-VRU</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav aria-label="Mobile primary navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
              {renderPrimaryNav(false, () => setMobileMenuOpen(false))}
              <div className="mt-4 border-t border-slate-200 pt-3">
                <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {activeGroup.label} Pages
                </div>
                <div className="mt-1 space-y-0.5">
                  {activeGroup.routes.map((r) => (
                    <Link
                      key={r.href}
                      href={r.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`block rounded-md px-3 py-1.5 text-xs font-medium ${
                        r.href === activeRoute.href
                          ? 'bg-slate-100 text-teal-800'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {r.label}
                    </Link>
                  ))}
                </div>
              </div>
            </nav>

            <div className="border-t border-slate-200 p-4 text-xs">
              <div className="truncate font-medium text-slate-800">{userEmail}</div>
              <div className="mt-1 inline-block rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-800">
                {userRole}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header — Enterprise Navy-Slate ITS Command Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
          <div className="flex h-16 items-center justify-between gap-3 bg-[#0f2437] px-4 text-white sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-lg border border-white/20 p-1.5 text-slate-100 hover:bg-white/10 md:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
                <Link href={activeGroup.href} className="truncate font-medium text-slate-300 hover:text-white">
                  {activeGroup.label}
                </Link>
                {activeGroup.routes.length > 1 && (
                  <>
                    <span className="text-slate-500">/</span>
                    <span className="truncate font-semibold text-white">{activeRoute.label}</span>
                  </>
                )}
              </nav>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden rounded border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-teal-200 lg:inline-flex">
                {userRole}
              </span>
              <div className="relative hidden w-60 sm:block lg:w-72">
                <div className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs focus-within:border-teal-300 focus-within:bg-white/15">
                  <Search className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                  <input
                    type="search"
                    value={quickQuery}
                    onChange={(e) => setQuickQuery(e.target.value)}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => window.setTimeout(() => setSearchFocused(false), 150)}
                    placeholder="Jump to any module (24 screens)…"
                    aria-label="Quick navigate dashboard screens"
                    className="w-full bg-transparent text-xs text-white placeholder:text-slate-300 outline-none"
                  />
                </div>
                {searchFocused && (
                  <div className="absolute right-0 mt-1.5 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-lg">
                    <div className="border-b border-slate-100 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      {quickQuery ? 'Matching screens' : 'Quick jump'}
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-50">
                      {searchResults.length === 0 ? (
                        <div className="px-3 py-3 text-xs text-slate-500">No matching dashboard screen.</div>
                      ) : (
                        searchResults.map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            onMouseDown={(e) => {
                              e.preventDefault()
                              setQuickQuery('')
                              setSearchFocused(false)
                              router.push(item.href)
                            }}
                            className="block px-3 py-2 hover:bg-slate-50"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900">
                              <span>{item.label}</span>
                              <span className="font-mono text-[9px] text-teal-700">{item.groupLabel}</span>
                            </div>
                            <div className="truncate text-[11px] text-slate-500">{item.description}</div>
                          </Link>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Contextual Sub-Navigation Tabs inside the active primary option */}
          {activeGroup.routes.length > 1 && (
            <div className="border-t border-slate-100 bg-slate-50/70 px-4 sm:px-6 lg:px-8">
              <nav
                aria-label={`${activeGroup.label} sub-navigation`}
                className="flex items-center gap-1 overflow-x-auto py-1.5"
              >
                {activeGroup.routes.map((sub) => {
                  const active = sub.href === activeRoute.href
                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      aria-current={active ? 'page' : undefined}
                      className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-white text-teal-800 shadow-sm ring-1 ring-inset ring-slate-200'
                          : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                      }`}
                    >
                      {sub.label}
                    </Link>
                  )
                })}
              </nav>
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  )
}
