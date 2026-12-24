import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-slate-900">Privacy &amp; Data Governance</h1>
        <div className="mt-6 space-y-5 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700">
          <p>
            SURAKSHA-VRU processes road-scene footage strictly for safety conflict analysis and near-miss prevention. Road imagery may contain identifiable people and vehicle registration plates; therefore the platform enforces privacy-by-design controls:
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li><strong>Written authorization required:</strong> No camera or warning hardware may operate on a public or campus road without written approval from the site owner or authority.</li>
            <li><strong>No facial recognition or automated challans:</strong> The system does not identify individuals or issue legal/enforcement notices.</li>
            <li><strong>Private Storage &amp; RLS:</strong> Uploaded videos, incident evidence, and reports live in private Supabase Storage buckets protected by Row Level Security. Anonymous users have zero access to operational tables.</li>
            <li><strong>Minimal metadata retention:</strong> Prefer on-device processing and retaining anonymised event metadata instead of continuous raw video. Blur faces and plates in any retained research or demo clip unless lawfully authorised.</li>
            <li><strong>Audit logging:</strong> Officer review actions record actor ID, timestamp, and status in an append-only <code className="font-mono text-xs">audit_logs</code> table.</li>
          </ul>
          <p className="text-xs text-slate-500">
            This notice describes technical controls and planning requirements. It is not legal advice; verify compliance with applicable Indian laws (including the Digital Personal Data Protection Act, 2023 and local authority guidelines) prior to field deployment.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
