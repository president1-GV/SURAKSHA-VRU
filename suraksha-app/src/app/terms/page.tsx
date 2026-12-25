import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-slate-900">Scope Boundaries &amp; Terms of Use</h1>
        <div className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700">
          <p>
            SURAKSHA-VRU is a research and prototype platform. It is not a certified roadside safety device and must not be deployed to control live public traffic without independent safety review and authority approval.
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>Surrogate safety metrics (TTC, PET) and heuristic risk scores do not guarantee collision prediction or fatality reduction.</li>
            <li>When camera visibility, calibration, or detection confidence degrades, the system reports <code className="font-mono text-xs">DEGRADED</code> / <code className="font-mono text-xs">UNKNOWN</code> instead of issuing unsafe claims.</li>
            <li>Hardware warning delivery is never displayed as confirmed until the physical device acknowledges receipt.</li>
            <li>All interactive sandbox calculations are explicitly labeled <code className="font-mono text-xs">SIMULATED</code> and separated from real event records.</li>
          </ul>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
