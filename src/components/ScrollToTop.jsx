import { useEffect } from "react"
import { useLocation } from "react-router-dom"

// Bij een andere pagina bovenaan beginnen (React Router onthoudt de scrollpositie anders).
// Met een anker (bijv. /help#contact) scrolt de pagina zelf naar die plek.
export default function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])

  return null
}
