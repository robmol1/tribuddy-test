import { useCallback, useEffect, useMemo, useState } from "react"
import { supabase } from "../../supabaseClient"
import { Badge, Field, Input, ListCard, Select, StatusText } from "../ui"
import { useT } from "../../i18n/LanguageProvider"
import { UserDialog } from "./AdminUsers"
import { EventDialog } from "./AdminEvents"

// Tab Matches (punt 11d): alleen bekijken. Gegevens via admin_list_matches() (admin-matches.sql),
// met het aantal chatberichten maar zonder inhoud.
const STATUSES = ["pending", "accepted", "rejected", "withdrawn", "ended"]

const STATUS_STYLE = {
  pending: "bg-link-soft text-link",
  accepted: "bg-success/10 text-success",
  rejected: "bg-surface text-muted",
  withdrawn: "bg-surface text-muted",
  ended: "bg-surface text-ink",
}

export default function AdminMatches({ session }) {
  const { t, formatDate } = useT()
  const currentUserId = session?.user?.id

  // Popups: gegevens worden bij openen opgehaald (zelfde bron als de tabs Gebruikers en Wedstrijden)
  const [openUser, setOpenUser] = useState(null)
  const [openEvent, setOpenEvent] = useState(null) // { event, counts }
  const [openFailed, setOpenFailed] = useState(false)

  const fetchUser = async (userId) => {
    const { data, error } = await supabase.rpc("admin_list_users")
    if (error) throw error
    return (data || []).find((u) => u.id === userId) ?? null
  }

  const showUser = async (userId) => {
    if (!userId) return
    setOpenFailed(false)
    try {
      const user = await fetchUser(userId)
      if (!user) throw new Error("user not found")
      setOpenUser(user)
    } catch (error) {
      console.error("[ADMIN] open user failed", error)
      setOpenFailed(true)
    }
  }

  const showEvent = async (eventId) => {
    if (!eventId) return
    setOpenFailed(false)
    const [eventRes, countsRes] = await Promise.all([
      supabase.from("events").select("*, event_distance_categories(category_code)").eq("id", eventId).single(),
      supabase.rpc("admin_event_counts"),
    ])
    if (eventRes.error || countsRes.error) {
      console.error("[ADMIN] open event failed", eventRes.error || countsRes.error)
      setOpenFailed(true)
      return
    }
    const counts = (countsRes.data || []).find((c) => c.event_id === eventId) ?? null
    setOpenEvent({ event: eventRes.data, counts })
  }

  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [eventFilter, setEventFilter] = useState("")

  // Alleen de eerste keer "Laden" tonen; daarna op de achtergrond verversen, zodat een open popup blijft staan
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_matches")
    if (error) {
      console.error("[ADMIN] list matches failed", error)
      setLoadFailed(true)
    } else {
      setMatches(data || [])
      setLoadFailed(false)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Events die in matches voorkomen, op datum
  const eventOptions = useMemo(() => {
    const byId = new Map()
    for (const m of matches) {
      if (m.event_id && !byId.has(m.event_id)) byId.set(m.event_id, m)
    }
    return [...byId.values()].sort((a, b) => String(a.event_date).localeCompare(String(b.event_date)))
  }, [matches])

  const visibleMatches = useMemo(() => {
    const q = search.trim().toLowerCase()
    return matches.filter((m) => {
      if (statusFilter !== "all" && m.status !== statusFilter) return false
      if (eventFilter && m.event_id !== eventFilter) return false
      if (q && !`${m.user1_name ?? ""} ${m.user2_name ?? ""} ${m.event_name ?? ""}`.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [matches, search, statusFilter, eventFilter])

  if (loading) return <StatusText>{t("common.loading")}</StatusText>
  if (loadFailed) return <StatusText tone="danger">{t("admin.matches.loadFailed")}</StatusText>

  const linkClass = "text-left hover:text-link hover:underline"

  // Naam (opent de gebruikerspopup) met labels voor verwijderd / geschorst
  const person = (userId, name, deleted, suspended) => (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <button type="button" className={linkClass} onClick={() => showUser(userId)} disabled={!userId}>
        {name || t("safety.unknownUser")}
      </button>
      {deleted && <Badge className="bg-danger/10 text-danger">{t("admin.users.filter.deleted")}</Badge>}
      {suspended && <Badge className="bg-danger/10 text-danger">{t("admin.users.filter.suspended")}</Badge>}
    </span>
  )

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{t("admin.matches.intro")}</p>

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t("admin.matches.search")}>
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("admin.matches.searchPlaceholder")}
          />
        </Field>
        <Field label={t("admin.matches.status")}>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">{t("admin.matches.filterAll")}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{t(`admin.matches.statusLabel.${s}`)}</option>
            ))}
          </Select>
        </Field>
        <Field label={t("admin.matches.event")}>
          <Select value={eventFilter} onChange={(e) => setEventFilter(e.target.value)}>
            <option value="">{t("admin.matches.filterAll")}</option>
            {eventOptions.map((m) => (
              <option key={m.event_id} value={m.event_id}>
                {m.event_name ?? "—"} ({formatDate(m.event_date)})
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <p className="text-xs text-muted">
        {t("admin.matches.count", { shown: visibleMatches.length, total: matches.length })}
      </p>

      {openFailed && <StatusText tone="danger">{t("admin.matches.openFailed")}</StatusText>}

      {visibleMatches.length === 0 && <StatusText>{t("admin.matches.empty")}</StatusText>}

      {visibleMatches.map((m) => {
        const dates = [
          t("admin.matches.requested", { date: formatDate(m.matched_on) }),
          m.status !== "pending" && m.status_changed_at &&
            t(`admin.matches.changed.${m.status}`, { date: formatDate(m.status_changed_at) }),
          t("admin.matches.messages", { count: m.messages }),
        ].filter(Boolean).join(" · ")

        return (
          <ListCard
            key={m.id}
            title={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {person(m.user1_id, m.user1_name, m.user1_deleted, m.user1_suspended)}
                <span className="text-muted" aria-label={t("admin.matches.to")}>→</span>
                {person(m.user2_id, m.user2_name, m.user2_deleted, m.user2_suspended)}
              </span>
            }
            meta={
              <>
                {m.event_id ? (
                  <button type="button" className="text-left text-link hover:underline" onClick={() => showEvent(m.event_id)}>
                    {m.event_name ?? "—"}
                  </button>
                ) : (
                  "—"
                )}
                {m.event_date && ` (${formatDate(m.event_date)})`}
                <span className="block">{dates}</span>
              </>
            }
          >
            <Badge className={STATUS_STYLE[m.status] ?? "bg-surface text-muted"}>
              {STATUSES.includes(m.status) ? t(`admin.matches.statusLabel.${m.status}`) : (m.status ?? "—")}
            </Badge>
          </ListCard>
        )
      })}

      <UserDialog
        user={openUser}
        isSelf={openUser?.id === currentUserId}
        onClose={() => setOpenUser(null)}
        onChanged={async () => {
          // Na een actie (bijv. schorsen): popup en lijst bijwerken
          if (openUser) setOpenUser(await fetchUser(openUser.id).catch(() => openUser))
          await load()
        }}
      />

      <EventDialog
        event={openEvent?.event ?? null}
        counts={openEvent?.counts ?? null}
        onClose={() => setOpenEvent(null)}
        onChanged={load}
      />
    </div>
  )
}
