import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { supabase } from "./supabaseClient"
import { Badge, Button, StatusText } from "./components/ui"
import { useT } from "./i18n/LanguageProvider"
import { useMasterData } from "./masterData"
import { usePhotoUrls } from "./photos"
import { eventLocation, todayKey } from "./events"
import { loadMyBuddies } from "./buddies"
import { coverUrls } from "./stories"
import { fetchUserLanguages } from "./languages"

// Persoonlijke homepage (dashboard-voorstel, H1 en H5): begroeting, Racebuddy en Trainingsbuddy (binnenkort),
// Mijn wedstrijden, Mijn buddy's, profiel aanvullen (alleen als er iets ontbreekt), nieuwe wedstrijden en verhalen.
// Elke kaart heeft altijd een volgende stap, ook als er (nog) niets is.
const NEW_EVENTS = 4
const STORIES = 3

// Hele dagen tussen vandaag en een datum ("YYYY-MM-DD"), in lokale tijd
function daysUntil(dateKey) {
  const [y, m, d] = String(dateKey).slice(0, 10).split("-").map(Number)
  const [ty, tm, td] = todayKey().split("-").map(Number)
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86400000)
}

function greetingKey() {
  const h = new Date().getHours()
  return h < 6 ? "evening" : h < 12 ? "morning" : h < 18 ? "afternoon" : "evening"
}

// Witte kaart op de lichtgrijze achtergrond
function Panel({ title, action, children, className = "" }) {
  return (
    <section className={`flex flex-col rounded-card border border-line bg-page p-5 sm:p-6 ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        {action}
      </div>
      <div className="flex-1">{children}</div>
    </section>
  )
}

const MORE = "shrink-0 text-sm font-semibold text-link hover:underline"

export default function Home({ session }) {
  const { t, formatDate } = useT()
  const { label } = useMasterData()
  const userId = session?.user?.id
  const photos = usePhotoUrls(userId ? [userId] : [])

  const [me, setMe] = useState(null)            // eigen users-rij
  const [hasLanguages, setHasLanguages] = useState(true)
  const [nextRace, setNextRace] = useState(undefined) // undefined = laden, null = geen
  const [raceCount, setRaceCount] = useState(0)
  const [buddies, setBuddies] = useState(undefined)
  const [newEvents, setNewEvents] = useState(undefined)
  const [stories, setStories] = useState(undefined)

  useEffect(() => {
    if (!userId) return
    let cancelled = false

    // Eigen profiel (voor de begroeting en "profiel aanvullen")
    supabase.from("users").select("*").eq("id", userId).maybeSingle().then(({ data, error }) => {
      if (error) console.error("[HOME] load profile failed", error)
      if (!cancelled) setMe(data ?? {})
    })
    fetchUserLanguages([userId]).then((map) => {
      if (!cancelled && map) setHasLanguages((map.get(userId) || []).length > 0)
    })

    // Mijn volgende wedstrijd
    const loadRaces = async () => {
      const { data: joins, error } = await supabase.from("user_events").select("event_id").eq("user_id", userId)
      if (error || !joins?.length) {
        if (error) console.error("[HOME] load joins failed", error)
        if (!cancelled) setNextRace(null)
        return
      }
      const { data: events, error: eventsError } = await supabase
        .from("events")
        .select("id, name, city, country, event_date, status")
        .in("id", joins.map((j) => j.event_id))
        .gte("event_date", todayKey())
        .neq("status", "cancelled")
        .order("event_date", { ascending: true })
      if (eventsError) console.error("[HOME] load my events failed", eventsError)
      if (cancelled) return
      setRaceCount(events?.length ?? 0)
      setNextRace(events?.[0] ?? null)
    }
    loadRaces()

    loadMyBuddies(userId).then((result) => {
      if (!cancelled) setBuddies(result)
    })

    // Laatst toegevoegde, komende wedstrijden
    supabase
      .from("events")
      .select("id, name, city, country, event_date")
      .eq("status", "published")
      .eq("is_visible", true)
      .gte("event_date", todayKey())
      .order("created_at", { ascending: false })
      .limit(NEW_EVENTS)
      .then(({ data, error }) => {
        if (error) console.error("[HOME] load new events failed", error)
        if (!cancelled) setNewEvents(data || [])
      })

    // Nieuwste verhalen
    const loadStories = async () => {
      const { data, error } = await supabase
        .from("stories")
        .select("id, title, intro, cover_path, published_at")
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .limit(STORIES)
      if (error) console.error("[HOME] load stories failed", error)
      const urls = await coverUrls((data || []).map((s) => s.cover_path))
      if (!cancelled) setStories((data || []).map((s) => ({ ...s, imageUrl: urls.get(s.cover_path) ?? null })))
    }
    loadStories()

    return () => {
      cancelled = true
    }
  }, [userId])

  // Wat ontbreekt er nog aan het profiel?
  const missing =
    me && photos.has(userId)
      ? [
          !photos.get(userId) && "photo",
          !me.location?.trim() && "location",
          !me.country_code && "country",
          !hasLanguages && "languages",
          !me.bio?.trim() && "bio",
        ].filter(Boolean)
      : []

  const firstName = me?.first_name?.trim()
  const loading = <StatusText>{t("common.loading")}</StatusText>

  return (
    <div className="bg-surface">
      {/* Begroeting */}
      <section className="bg-navy text-on-dark">
        <div className="mx-auto max-w-shell px-4 py-10 sm:px-6 sm:py-12">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            {t(`home.greeting.${greetingKey()}`, { name: firstName || "" }).replace(/,\s*!/, "!")}
          </h1>
          <p className="mt-2 text-on-dark-muted">{t("home.tagline")}</p>
        </div>
      </section>

      <div className="mx-auto max-w-shell space-y-6 px-4 py-8 sm:px-6">
        {/* Racebuddy en Trainingsbuddy */}
        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            to="/racebuddy"
            className="group rounded-card border border-line bg-page p-6 transition hover:-translate-y-0.5 hover:border-link"
          >
            <p className="text-xs font-extrabold uppercase tracking-widest text-link">{t("home.racebuddy.label")}</p>
            <h2 className="mt-2 text-xl font-bold">{t("home.racebuddy.title")}</h2>
            <p className="mt-1 text-sm text-muted">{t("home.racebuddy.text")} →</p>
          </Link>
          <div className="rounded-card border border-dashed border-line bg-page p-6">
            <div className="flex items-center gap-2">
              <p className="text-xs font-extrabold uppercase tracking-widest text-muted">{t("home.trainingbuddy.label")}</p>
              <Badge>{t("home.soon")}</Badge>
            </div>
            <h2 className="mt-2 text-xl font-bold text-muted">{t("home.trainingbuddy.title")}</h2>
            <p className="mt-1 text-sm text-muted">{t("home.trainingbuddy.text")}</p>
          </div>
        </div>

        {/* Mijn wedstrijden en Mijn buddy's */}
        <div className="grid gap-4 sm:grid-cols-2">
          <Panel
            title={t("myEvents.title")}
            action={raceCount > 1 && <Link to="/racebuddy" className={MORE}>{t("home.allRaces", { count: raceCount })}</Link>}
          >
            {nextRace === undefined && loading}
            {nextRace === null && (
              <div className="space-y-3">
                <p className="text-sm text-muted">{t("home.noRace")}</p>
                <Button as={Link} to="/events" size="sm">{t("home.discoverRaces")} →</Button>
              </div>
            )}
            {nextRace && (
              <Link to={`/events/${nextRace.id}`} className="block rounded-card bg-surface p-4 transition hover:text-link">
                <p className="text-3xl font-extrabold tracking-tight text-link">
                  {daysUntil(nextRace.event_date) === 0
                    ? t("home.raceToday")
                    : t("home.daysToGo", { count: daysUntil(nextRace.event_date) })}
                </p>
                <p className="mt-2 font-bold">{nextRace.name}</p>
                <p className="text-sm text-muted">
                  {[formatDate(nextRace.event_date), eventLocation(nextRace, label)].filter(Boolean).join(" · ")}
                </p>
              </Link>
            )}
          </Panel>

          <Panel title={t("racebuddy.buddiesTitle")} action={<Link to="/racebuddy" className={MORE}>{t("home.view")}</Link>}>
            {buddies === undefined && loading}
            {buddies === null && <StatusText tone="danger">{t("racebuddy.buddiesFailed")}</StatusText>}
            {buddies && buddies.buddies.length + buddies.incoming.length + buddies.outgoing.length === 0 && (
              <div className="space-y-3">
                <p className="text-sm text-muted">{t("home.noBuddies")}</p>
                <Button as={Link} to="/events" size="sm" variant="outline">{t("home.discoverRaces")} →</Button>
              </div>
            )}
            {buddies && buddies.buddies.length + buddies.incoming.length + buddies.outgoing.length > 0 && (
              <dl className="grid grid-cols-3 gap-3 text-center">
                {[
                  ["buddies", buddies.buddies.length],
                  ["incoming", buddies.incoming.length],
                  ["outgoing", buddies.outgoing.length],
                ].map(([key, n]) => (
                  <div key={key} className="rounded-card bg-surface p-3">
                    <dd className={`text-2xl font-extrabold ${key === "incoming" && n > 0 ? "text-action" : "text-ink"}`}>{n}</dd>
                    <dt className="text-xs text-muted">{t(`home.buddyCount.${key}`)}</dt>
                  </div>
                ))}
              </dl>
            )}
          </Panel>
        </div>

        {/* Profiel aanvullen: alleen als er iets ontbreekt */}
        {missing.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-link/30 bg-link-soft p-5">
            <p className="text-sm">
              <strong>{t("home.completeTitle")}</strong> {t("home.completeText")}{" "}
              <span className="text-muted">
                ({missing.map((k) => t(`home.missing.${k}`)).join(", ")})
              </span>
            </p>
            <Button as={Link} to="/profile" size="sm" variant="outline">{t("home.completeAction")} →</Button>
          </div>
        )}

        {/* Ontdek wedstrijden en Inspiratie */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title={t("home.newEvents")} action={<Link to="/events" className={MORE}>{t("home.toCalendar")}</Link>}>
            {newEvents === undefined && loading}
            {newEvents && newEvents.length === 0 && <p className="text-sm text-muted">{t("home.noNewEvents")}</p>}
            {newEvents && newEvents.length > 0 && (
              <ul className="divide-y divide-line">
                {newEvents.map((ev) => (
                  <li key={ev.id}>
                    <Link to={`/events/${ev.id}`} className="flex items-baseline justify-between gap-3 py-2.5 hover:text-link">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{ev.name}</span>
                        <span className="block truncate text-xs text-muted">{eventLocation(ev, label)}</span>
                      </span>
                      <span className="shrink-0 text-xs font-bold text-link">{formatDate(ev.event_date)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title={t("home.inspiration")} action={<Link to="/stories" className={MORE}>{t("home.toCommunity")}</Link>}>
            {stories === undefined && loading}
            {stories && stories.length === 0 && (
              <div className="space-y-3">
                <p className="text-sm text-muted">{t("home.noStories")}</p>
                <Button as={Link} to="/stories/new" size="sm" variant="outline">{t("stories.mine.new")} →</Button>
              </div>
            )}
            {stories && stories.length > 0 && (
              <ul className="space-y-3">
                {stories.map((s) => (
                  <li key={s.id}>
                    <Link to={`/stories/${s.id}`} className="flex gap-3 hover:text-link">
                      {s.imageUrl ? (
                        <img src={s.imageUrl} alt="" className="h-16 w-24 shrink-0 rounded-control object-cover" loading="lazy" />
                      ) : (
                        <span aria-hidden="true" className="h-16 w-24 shrink-0 rounded-control bg-feature" />
                      )}
                      <span className="min-w-0">
                        <span className="line-clamp-2 font-semibold">{s.title}</span>
                        {s.intro && <span className="line-clamp-1 text-xs text-muted">{s.intro}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  )
}
