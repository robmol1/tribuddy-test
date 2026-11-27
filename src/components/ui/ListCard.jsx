// Compacte kaart voor lijsten: (optioneel een foto/icoon) titel + subregel links, actie of status rechts
export default function ListCard({ title, meta, leading = null, children, className = "" }) {
  return (
    <div
      className={
        "flex flex-wrap items-center justify-between gap-3 rounded-card border border-line " +
        `bg-page p-4 ${className}`
      }
    >
      <div className="flex min-w-0 items-center gap-3">
        {leading}
        <div className="min-w-0">
          <div className="font-bold text-ink">{title}</div>
          {meta && <div className="text-sm text-muted">{meta}</div>}
        </div>
      </div>
      {children && <div className="flex items-center gap-3">{children}</div>}
    </div>
  )
}
