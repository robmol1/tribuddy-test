import { useEffect, useId, useRef } from "react"

// Algemeen popup-venster op basis van <dialog>: focus blijft in het venster,
// Esc, de sluitknop en klikken naast het venster sluiten het.
// STANDAARD voor popups: de kopregel blijft staan bij scrollen. De hoofdactie (Opslaan, Melden …) staat in
// `actions` in de kopregel, naast het kruisje; bij een formulier via <Button type="submit" form={formId}>.
// Geen Annuleren/Sluiten onderaan (dat doet het kruisje). Onderaan alleen acties die je niet per ongeluk
// wilt raken, zoals Verwijderen. Meldingen (fout/gelukt) in `notice`, zodat ze ook na scrollen zichtbaar zijn.
export default function Dialog({ open, title, closeLabel, onClose, actions = null, notice = null, children }) {
  const ref = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        // Esc in een venster hierbinnen (bijv. ConfirmDialog) sluit alleen dat venster
        if (e.target !== ref.current) return
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-card border border-line bg-page p-0 text-ink shadow-xl backdrop:bg-navy/60"
    >
      {open && (
        <>
          {/* Kopregel blijft bovenaan staan bij scrollen: titel, acties (bijv. Opslaan), sluitknop en melding */}
          <div className="sticky top-0 z-10 border-b border-line bg-page px-6 py-4">
            <div className="flex items-start justify-between gap-4">
              <h2 id={titleId} className="min-w-0 text-xl font-bold">
                {title}
              </h2>
              <div className="flex shrink-0 items-center gap-2">
                {actions}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={closeLabel}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-control text-muted transition hover:bg-surface hover:text-ink"
                >
                  ✕
                </button>
              </div>
            </div>
            {notice && <div className="mt-3">{notice}</div>}
          </div>
          <div className="px-6 pb-6 pt-4">{children}</div>
        </>
      )}
    </dialog>
  )
}
