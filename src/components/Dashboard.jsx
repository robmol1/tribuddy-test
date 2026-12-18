import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { supabase } from "../supabaseClient"
import EventsList from "./EventsList"
import EventDetail from "./EventDetail"
import ProfileForm from "../ProfileForm"
import Home from "../Home"
import UiShowcase from "./UiShowcase"
import AdminPage from "./admin/AdminPage"
import HelpPage from "./HelpPage"
import NotificationBell from "./NotificationBell"
import { NotificationsProvider } from "../notifications"
import AppFooter from "./AppFooter"
import { Suspense, lazy, useEffect, useState } from "react"
import StoriesList from "./stories/StoriesList"
import StoryPage from "./stories/StoryPage"
import MyStories from "./stories/MyStories"
import Racebuddy from "./Racebuddy"
import ProfileMenu from "./ProfileMenu"
import {
  TopBar, TopBarLink, BottomNav, BottomNavLink, LanguageSwitch,
  PageContainer, StatusText, HomeIcon, UsersIcon, BookIcon, CalendarIcon, UserIcon,
} from "./ui"
import { useT } from "../i18n/LanguageProvider"

// De editor (TipTap) pas laden als iemand een verhaal gaat schrijven
const StoryEditor = lazy(() => import("./stories/StoryEditor"))


export default function Dashboard({ session }) {
  const [profileDirty, setProfileDirty] = useState(false)
  const [logoutFailed, setLogoutFailed] = useState(false)
  const [isAdmin, setIsAdmin] = useState(null) // null = nog aan het controleren
  const { t } = useT()

  // Beheerder? Alleen voor het tonen van de link; de database controleert elke beheeractie zelf.
  useEffect(() => {
    supabase.rpc("is_admin").then(({ data, error }) => {
      if (error) console.error("[ADMIN] is_admin check failed", error)
      setIsAdmin(data === true)
    })
  }, [session?.user?.id])

  const handleLogout = async () => {
    setLogoutFailed(false)
    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error("[AUTH] logout failed", error)
      setLogoutFailed(true)
      return
    }

    console.info("[AUTH] user logged out")
    window.location.reload()
  }

  // Router staat in app.jsx
  return (
    <NotificationsProvider userId={session?.user?.id}>
      {/* ⭐ Topbar (links op desktop) */}
      <TopBar
        actions={
          <>
            <NotificationBell />
            <LanguageSwitch />
            {/* Profiel, Mijn verhalen, Hulp, Beheer en Uitloggen onder het profielicoon (dashboard-voorstel H5) */}
            {/* Op mobiel zit het menu onder "Profiel" in de tabbalk */}
            <div className="hidden md:block">
              <ProfileMenu userId={session?.user?.id} isAdmin={isAdmin === true} onLogout={handleLogout} />
            </div>
          </>
        }
      >
        <TopBarLink to="/" end>{t("nav.home")}</TopBarLink>
        <TopBarLink to="/racebuddy">{t("nav.racebuddy")}</TopBarLink>
        <TopBarLink to="/events">{t("nav.calendar")}</TopBarLink>
        <TopBarLink to="/stories">{t("nav.community")}</TopBarLink>
      </TopBar>

      {logoutFailed && (
        <PageContainer className="py-3">
          <StatusText tone="danger">{t("nav.logoutFailed")}</StatusText>
        </PageContainer>
      )}

      {/* ⭐ Router — onderaan ruimte voor de mobiele tabbalk */}
      <main className="pb-20 md:pb-0">
        <Routes>
          <Route path="/" element={<Home session={session} />} />
          <Route
            path="/profile"
            element={
              <ProfileForm
                session={session}
                profileDirty={profileDirty}
                setProfileDirty={setProfileDirty}
              />
            }
          />
          <Route path="/racebuddy" element={<Racebuddy session={session} />} />
          <Route path="/events" element={<EventsList session={session} />} />
          <Route path="/events/:id" element={<EventDetail session={session} />} />
          <Route path="/stories" element={<StoriesList />} />
          <Route path="/stories/mine" element={<MyStories session={session} />} />
          <Route path="/stories/new" element={<StoryEditorRoute session={session} isAdmin={isAdmin === true} />} />
          <Route path="/stories/:id/edit" element={<StoryEditorRoute session={session} isAdmin={isAdmin === true} />} />
          <Route path="/stories/:id" element={<StoryPage session={session} />} />
          <Route path="/ui" element={<UiShowcase />} />
          <Route path="/help" element={<HelpPage session={session} />} />
          <Route
            path="/admin"
            element={isAdmin === null ? null : isAdmin ? <AdminPage session={session} /> : <Navigate to="/" replace />}
          />
          {/* Al ingelogd → login niet nodig */}
          <Route path="/login" element={<Navigate to="/" replace />} />
        </Routes>
        <AppFooter />
      </main>

      {/* ⭐ Tabbalk (alleen mobiel) */}
      <BottomNav label={t("nav.main")}>
        <BottomNavLink to="/" end icon={<HomeIcon />}>{t("nav.home")}</BottomNavLink>
        <BottomNavLink to="/racebuddy" icon={<UsersIcon />}>{t("nav.racebuddy")}</BottomNavLink>
        <BottomNavLink to="/events" icon={<CalendarIcon />}>{t("nav.calendar")}</BottomNavLink>
        <BottomNavLink to="/stories" icon={<BookIcon />}>{t("nav.community")}</BottomNavLink>
        <ProfileMenu userId={session?.user?.id} isAdmin={isAdmin === true} onLogout={handleLogout} placement="bottom">
          <UserIcon />
          {t("nav.profile")}
        </ProfileMenu>
      </BottomNav>
    </NotificationsProvider>
  )
}

// Editor met laadtekst; key zorgt dat "nieuw" en "bewerken" elk een eigen, lege editor krijgen
function StoryEditorRoute({ session, isAdmin }) {
  const { t } = useT()
  const { pathname } = useLocation()
  return (
    <Suspense fallback={<PageContainer><StatusText>{t("common.loading")}</StatusText></PageContainer>}>
      <StoryEditor key={pathname} session={session} isAdmin={isAdmin} />
    </Suspense>
  )
}
