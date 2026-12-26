import Image from 'next/image'

const FULL_LOGO_SRC = '/brand/suraksha-logo-full.jpg'
const FULL_LOGO_ALT =
  'SURAKSHA-VRU — AI-Powered Road Safety & Smart Traffic Intelligence full logo'

export function BrandLogo({
  size = 40,
  className = '',
  priority = false,
}: {
  size?: number
  className?: string
  priority?: boolean
}) {
  const height = size
  const width = Math.round(size * (1536 / 1023))

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#010a19] ring-1 ring-slate-200/80 shadow-sm ${className}`}
      style={{ width, height }}
    >
      <Image
        src={FULL_LOGO_SRC}
        alt={FULL_LOGO_ALT}
        width={width}
        height={height}
        priority={priority}
        className="h-full w-full object-contain"
      />
    </span>
  )
}

export function BrandEmblem({
  className = '',
  priority = false,
}: {
  className?: string
  priority?: boolean
}) {
  return (
    <div
      className={`overflow-hidden rounded-2xl bg-[#010a19] ring-1 ring-white/15 shadow-2xl ${className}`}
    >
      <Image
        src={FULL_LOGO_SRC}
        alt={FULL_LOGO_ALT}
        width={1536}
        height={1023}
        priority={priority}
        className="h-auto w-full object-contain"
      />
    </div>
  )
}
