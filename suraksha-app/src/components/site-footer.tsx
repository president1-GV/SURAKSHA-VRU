import Link from 'next/link'
import { BrandLogo } from '@/components/brand-logo'

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-start gap-3">
          <BrandLogo size={40} className="mt-0.5" />
          <div>
            <p className="font-semibold text-slate-700">
              SURAKSHA-VRU — PS 2: Protecting Two-Wheeler Riders & Pedestrians
            </p>
            <p className="mt-1">
              Research & prototype platform. Not a certified roadside safety product; does not replace road engineering, traffic police, or human supervision.
            </p>
          </div>
        </div>
        <div className="flex gap-4 whitespace-nowrap">
          <Link href="/research" className="hover:text-teal-700">
            References
          </Link>
          <Link href="/privacy" className="hover:text-teal-700">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-teal-700">
            Terms
          </Link>
          <a
            href="https://github.com/president1-GV/SURAKSHA-VRU"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-teal-700"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  )
}
