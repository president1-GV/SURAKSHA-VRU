export function RiskBadge({ level }: { level: string }) {
  const styles: Record<string, string> = {
    HIGH: 'bg-red-100 text-red-800 border-red-200',
    MEDIUM: 'bg-amber-100 text-amber-800 border-amber-200',
    LOW: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    UNKNOWN: 'bg-slate-200 text-slate-700 border-slate-300',
  }
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        styles[level] ?? styles.UNKNOWN
      }`}
    >
      {level}
    </span>
  )
}

export function ModeBadge({ mode }: { mode: string }) {
  const styles: Record<string, string> = {
    REAL: 'bg-teal-50 text-teal-800 border-teal-200',
    SIMULATED: 'bg-violet-50 text-violet-800 border-violet-200',
    DEMO: 'bg-sky-50 text-sky-800 border-sky-200',
  }
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${
        styles[mode] ?? 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {mode}
    </span>
  )
}

export function DeliveryBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    ACKNOWLEDGED: 'bg-emerald-100 text-emerald-800',
    SENT: 'bg-sky-100 text-sky-800',
    QUEUED: 'bg-amber-100 text-amber-800',
    PENDING: 'bg-slate-100 text-slate-700',
    FAILED: 'bg-red-100 text-red-800',
    EXPIRED: 'bg-zinc-200 text-zinc-700',
  }
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-semibold ${
        styles[status] ?? 'bg-slate-100 text-slate-700'
      }`}
    >
      {status}
    </span>
  )
}
