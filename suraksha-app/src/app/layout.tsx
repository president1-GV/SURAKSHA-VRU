import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  metadataBase: new URL('https://suraksha-vru.vercel.app'),
  title: 'SURAKSHA-VRU — AI-Powered Vulnerable Road User Protection',
  description:
    'India-focused road-safety platform for detecting and preventing pedestrian and two-wheeler crossing conflicts using calibrated trajectories, TTC/PET, and explainable risk assessment.',
  openGraph: {
    title: 'SURAKSHA-VRU — AI-Powered Vulnerable Road User Protection',
    description:
      'India-focused road-safety platform for detecting and preventing pedestrian and two-wheeler crossing conflicts.',
    images: [{ url: '/brand/suraksha-logo-full.jpg', width: 1536, height: 1023, alt: 'SURAKSHA-VRU full logo' }],
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 font-sans">
        {children}
      </body>
    </html>
  )
}
