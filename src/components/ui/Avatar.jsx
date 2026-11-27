// Profielfoto als rondje; zonder foto een algemeen grijs silhouet (keuze punt 2).
const SIZES = {
  xs: "h-7 w-7",
  sm: "h-9 w-9",
  md: "h-12 w-12",
  lg: "h-24 w-24",
  xl: "h-32 w-32",
}

export default function Avatar({ url, size = "sm", alt = "", className = "" }) {
  const box = `${SIZES[size] ?? SIZES.sm} shrink-0 overflow-hidden rounded-full border border-line bg-surface ${className}`

  if (url) {
    return <img src={url} alt={alt} className={`${box} object-cover`} loading="lazy" />
  }

  return (
    <span className={`${box} grid place-items-center text-muted`} role={alt ? "img" : undefined} aria-label={alt || undefined}>
      <svg viewBox="0 0 24 24" className="h-3/5 w-3/5" fill="currentColor" aria-hidden="true">
        <circle cx="12" cy="8.5" r="4" />
        <path d="M4 20.5c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z" />
      </svg>
    </span>
  )
}
