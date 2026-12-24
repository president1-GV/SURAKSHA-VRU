/**
 * Security helpers for safe redirects and input handling.
 */

export function safeInternalPath(raw: string | null | undefined, fallback = '/dashboard'): string {
  if (!raw || typeof raw !== 'string') return fallback
  const trimmed = raw.trim()
  // Reject non-relative, protocol-relative, backslash, or control-character paths
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback
  }
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    return fallback
  }
  try {
    const base = 'https://suraksha.local'
    const parsed = new URL(trimmed, base)
    if (parsed.origin !== base) return fallback
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return fallback
  }
}
