export function BrandLogo({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="SURAKSHA-VRU logo"
    >
      <rect width="40" height="40" rx="10" fill="#102A43" />
      <path
        d="M20 7L30 11.2V19.6C30 26 25.7 31.1 20 33C14.3 31.1 10 26 10 19.6V11.2L20 7Z"
        stroke="#0891B2"
        strokeWidth="2.2"
        fill="#0F3556"
      />
      <path d="M16 25.5L19 14.5H21L24 25.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="20" cy="19.5" r="2.2" fill="#22C55E" />
    </svg>
  )
}
