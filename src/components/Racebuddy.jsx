import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Avatar, Button, EmptyState, PageContainer, StatusText } from "./ui"
import { useT } from "../i18n/LanguageProvider"
import { usePhotoUrls } from "../photos"
import { buddyLink, loadMyBuddies } from "../buddies"
import MyEvents from "./MyEvents"

// Pagina Racebuddy (dashboard-voorstel H1/H2): je wedstrijden met buddy-schakelaar en je buddy's per wedstrijd.
// Wedstrijden zoeken gaat via de Kalender (/events).
export default function Racebuddy({ session }) {
  const { t } = useT()

  return (
    <PageContainer size="lg" className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-link">{t("racebuddy.eyebrow")}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">{t("racebuddy.title")}</h1>
          <p className="mt-2 max-w-2xl text-muted">{t("racebuddy.intro")}</p>
        </div>
        <Button as={Link} to="/events">{t("racebuddy.findRace")} →</Button>
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="space-y-4">
          <h2 className="text-2xl font-extrabold tracking-tight">{t("myEvents.title")}</h2>
          <MyEvents session={session} />
        </section>
        <section className="space-y-4">
          <h2 className="text-2xl font-extrabold tracking-tight">{t("racebuddy.buddiesTitle")}</h2>
          <MyBuddies userId={session?.user?.id} />
        </section>
      </div>
    </PageContainer>
  )
}

function MyBuddies({ userId }) {
  const { t, formatDate } = useT()
  const [data, setData] = useState(undefined) // undefined = laden, null = fout
  const all = data ? [...data.incoming, ...data.buddies, ...data.outgoing] : []
  const photos = usePhotoUrls(all.map((r) => r.buddyId))

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    loadMyBuddies(userId).then((result) => {
      if (!cancelled) setData(result)
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  if (data === undefined) return <StatusText>{t("common.loading")}</StatusText>
  if (data === null) return <StatusText tone="danger">{t("racebuddy.buddiesFailed")}</StatusText>
  if (all.length === 0)
    return (
      <EmptyState
        title={t("racebuddy.noBuddies")}
        action={<Button as={Link} to="/events" variant="link">{t("racebuddy.findRace")} →</Button>}
      >
        {t("racebuddy.noBuddiesText")}
      </EmptyState>
    )

  const group = (key, rows) =>
    rows.length > 0 && (
      <div className="space-y-2">
        <h3 className="text-sm font-extrabold uppercase tracking-widest text-muted">
          {t(`racebuddy.group.${key}`)} ({rows.length})
        </h3>
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.match.id}>
              <Link
                to={buddyLink(r)}
                className="flex items-center gap-3 rounded-card border border-line bg-page p-3 transition hover:border-link"
              >
                <Avatar url={photos.get(r.buddyId) ?? null} size="md" alt="" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{r.name || t("notify.someone")}</span>
                  <span className="block truncate text-sm text-muted">
                    {[r.event?.name, r.event && formatDate(r.event.event_date)].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span aria-hidden="true" className="text-muted">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    )

  return (
    <div className="space-y-6">
      {group("incoming", data.incoming)}
      {group("buddies", data.buddies)}
      {group("outgoing", data.outgoing)}
    </div>
  )
}
