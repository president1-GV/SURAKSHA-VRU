import Image from 'next/image'

export function BrandLogo({
  size = 36,
  className = '',
  priority = false,
}: {
  size?: number
  className?: string
  priority?: boolean
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#010a19] ring-1 ring-slate-200/80 shadow-sm ${className}`}
      style={{ width: size, height: size }}
    >
      <Image
        src="/brand/suraksha-logo-mark.png"
        alt="SURAKSHA-VRU logo"
        width={size}
        height={size}
        priority={priority}
        className="h-full w-full object-cover"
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
        src="/brand/suraksha-logo-full.jpg"
        alt="SURAKSHA-VRU — AI-Powered Road Safety & Smart Traffic Intelligence full logo featuring protective shield, traffic signal, motorcycle rider, pedestrians, Indian tricolor wings, safety pillars, and India map"
        width={1536}
        height={1023}
        priority={priority}
        className="h-auto w-full object-contain"
      />
    </div>
  )
}
