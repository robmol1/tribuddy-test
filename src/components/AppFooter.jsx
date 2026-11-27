import { Link } from "react-router-dom"
import { useT } from "../i18n/LanguageProvider"

// Footer voor ingelogde gebruikers (punt 12): link naar Hulp en contact
export default function AppFooter() {
  const { t } = useT()
  const linkClass = "text-xs font-semibold text-muted hover:text-ink"

  return (
    <footer className="mx-auto mt-12 flex max-w-shell flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-6 sm:px-6">
      <p className="text-xs text-muted">{t("landing.footer.tagline")}</p>
      <nav className="flex gap-4">
        <Link to="/help" className={linkClass}>{t("nav.help")}</Link>
        <Link to="/help#contact" className={linkClass}>{t("help.contactTitle")}</Link>
      </nav>
    </footer>
  )
}
