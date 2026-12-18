import { useEffect, useId, useRef, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { Avatar } from "./ui"
import { useT } from "../i18n/LanguageProvider"
import { usePhotoUrls } from "../photos"

// Menu onder het profielicoon (dashboard-voorstel H5): Profiel, Mijn verhalen, Hulp, Beheer (alleen beheerders)
// en Uitloggen. placement "top" = in de topbar (uitklappen naar beneden), "bottom" = in de mobiele tabbalk
// (uitklappen naar boven). Sluit met Esc, klikken ernaast en bij het wisselen van pagina.
export default function ProfileMenu({ userId, isAdmin, onLogout, placement = "top", children }) {
  const { t } = useT()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const menuId = useId()
  const { pathname } = useLocation()
  const photos = usePhotoUrls(userId ? [userId] : [])

  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === "Escape" && setOpen(false)
    const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    document.addEventListener("keydown", onKey)
    document.addEventListener("mousedown", onClick)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("mousedown", onClick)
    }
  }, [open])

  const items = [
    { to: "/profile", label: t("nav.profile") },
    { to: "/stories/mine", label: t("stories.mine.title") },
    { to: "/help", label: t("nav.help") },
    isAdmin && { to: "/admin", label: t("nav.admin") },
  ].filter(Boolean)

  const itemClass = "block w-full px-4 py-2.5 text-left text-sm font-semibold text-ink hover:bg-surface"

  return (
    <div ref={ref} className={placement === "bottom" ? "relative flex flex-1" : "relative"}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={t("nav.profileMenu")}
        className={
          placement === "bottom"
            ? "flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-bold text-muted transition hover:text-ink"
            : "grid h-10 w-10 place-items-center rounded-full transition hover:ring-2 hover:ring-link/30"
        }
      >
        {children ?? <Avatar url={photos.get(userId) ?? null} size="sm" alt="" />}
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          className={
            "absolute z-20 w-56 overflow-hidden rounded-card border border-line bg-page py-1 shadow-xl " +
            (placement === "bottom" ? "bottom-full right-1 mb-2" : "right-0 top-full mt-2")
          }
        >
          {items.map((item) => (
            <Link key={item.to} to={item.to} role="menuitem" className={itemClass}>
              {item.label}
            </Link>
          ))}
          <div className="my-1 border-t border-line" />
          <button type="button" role="menuitem" onClick={onLogout} className={itemClass}>
            {t("nav.logout")}
          </button>
        </div>
      )}
    </div>
  )
}
