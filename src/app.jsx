import { useEffect, useState } from "react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import { supabase } from "./supabaseClient"
import Dashboard from "./components/Dashboard"
import Login from "./components/Login"
import LandingPage from "./components/landing/LandingPage"
import LandingTopBar from "./components/landing/LandingTopBar"
import LandingFooter from "./components/landing/LandingFooter"
import HelpPage from "./components/HelpPage"
import ScrollToTop from "./components/ScrollToTop"
import DeletedAccount from "./components/DeletedAccount"
import { MasterDataProvider } from "./masterData"
import PublicStoryPage from "./components/stories/PublicStoryPage"

export default function App() {
  // undefined = sessie wordt nog opgehaald, null = niet ingelogd
  const [session, setSession] = useState(undefined)

  useEffect(() => {
    // 1. Huidige sessie ophalen
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
    })

    // 2. Luisteren op login/logout
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession)
      }
    )

    // Cleanup
    return () => listener.subscription.unsubscribe()
  }, [])

  // Is het eigen account verwijderd of geschorst? (blocked: undefined = nog aan het controleren)
  const userId = session?.user?.id
  const [accountFor, setAccountFor] = useState({ userId: null, blocked: undefined })

  useEffect(() => {
    if (!userId) return
    let cancelled = false

    // select("*"): werkt ook als een kolom (bijv. is_suspended) nog niet bestaat
    supabase
      .from("users")
      .select("*")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) console.error("[AUTH] account check failed", error)
        // Nog geen profiel of fout → gewoon doorgaan
        const blocked = data?.is_deleted ? "deleted" : data?.is_suspended ? "suspended" : null
        setAccountFor({ userId, blocked })
      })

    return () => {
      cancelled = true
    }
  }, [userId])

  // Nog aan het laden → niets tonen (voorkomt dat landingspagina even zichtbaar is)
  if (session === undefined) return null
  if (session && accountFor.userId !== userId) return null
  if (session && accountFor.blocked) return <DeletedAccount kind={accountFor.blocked} />

  return (
    <BrowserRouter>
      <ScrollToTop />
      {session ? (
        // Ingelogd → dashboard + session object
        <MasterDataProvider>
          <Dashboard session={session} />
        </MasterDataProvider>
      ) : (
        // Niet ingelogd → landingspagina en login; overige adressen naar /
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<Login />} />
          <Route
            path="/help"
            element={
              <>
                <LandingTopBar anchors={false} />
                <main><HelpPage session={null} /></main>
                <LandingFooter anchors={false} />
              </>
            }
          />
          <Route
            path="/stories/:id"
            element={
              <>
                <LandingTopBar anchors={false} />
                <main className="py-8"><PublicStoryPage /></main>
                <LandingFooter anchors={false} />
              </>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </BrowserRouter>
  )
}
