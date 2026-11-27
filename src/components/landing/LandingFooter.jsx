import { Link } from "react-router-dom"
import { Logo } from "../ui"
import { useT } from "../../i18n/LanguageProvider"

const LINK_CLASS = "text-[11px] font-semibold text-muted hover:text-ink sm:text-xs"

// anchors: false op andere pagina's dan de landingspagina (bijv. /help)
export default function LandingFooter({ anchors = true }) {
  const { t } = useT()

  return (
    <footer className="mx-auto flex max-w-shell flex-wrap items-center justify-between gap-5 border-t border-line px-4 py-6 sm:flex-nowrap sm:px-6">
      <Link to="/">
        <Logo />
      </Link>
      <p className="order-3 w-full text-xs text-muted sm:order-none sm:w-auto">
        {t("landing.footer.tagline")}
      </p>
      <div className="flex gap-3 sm:gap-[18px]">
        {anchors && <a href="#kalender" className={LINK_CLASS}>{t("landing.nav.calendar")}</a>}
        {anchors && <a href="#startersgids" className={LINK_CLASS}>{t("landing.nav.guide")}</a>}
        <Link to="/help" className={LINK_CLASS}>{t("nav.help")}</Link>
        <Link to="/login" className={LINK_CLASS}>{t("landing.nav.login")}</Link>
      </div>
    </footer>
  )
}
