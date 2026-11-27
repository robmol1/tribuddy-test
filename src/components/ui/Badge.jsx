// Klein statuslabel, bijv. "Geannuleerd" of "Concept". Kleur via className.
export default function Badge({ className = "bg-surface text-muted", children }) {
  return <span className={`rounded-control px-2 py-0.5 text-xs font-bold ${className}`}>{children}</span>
}
