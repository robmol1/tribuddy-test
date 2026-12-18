import { useCallback, useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { supabase } from "../../supabaseClient"
import { Badge, Button, EmptyState, Input, Select, StatusText } from "../ui"
import { useT } from "../../i18n/LanguageProvider"
import { EVENT_CATEGORIES_SELECT, distanceGroups as buildDistanceGroups, eventCategories } from "../../distanceCategories"
import { todayKey } from "../../events"
import SectionHead from "./SectionHead"

// Openbare wedstrijdkalender op de landingspagina (zonder inloggen).
// Laadt zelf de gegevens: de stamtabellen (MasterDataProvider) zijn er alleen na inloggen.
// Toont komende gepubliceerde/geannuleerde, zichtbare wedstrijden, per 10; een kaart gaat naar /login.
// Aantal deelnemers via public_event_participant_counts() (public-participant-counts.sql);
// ontbreekt die functie, dan wordt het aantal gewoon niet getoond.
const PAGE_SIZE = 10

export default function CalendarSection() {
  const { t, lang, formatDate } = useT()
  const [modalOpen, setModalOpen] = useState(false)

  const [data, setData] = useState(null) // { events, counts, countries, groups, categories }
  const [loadFailed, setLoadFailed] = useState(false)
  const [search, setSearch] = useState("")
  const [distance, setDistance] = useState("")
  const [limit, setLimit] = useState(PAGE_SIZE)

  // Venster sluiten met Escape
  useEffect(() => {
    if (!modalOpen) return
    const onKey = (e) => e.key === "Escape" && setModalOpen(false)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [modalOpen])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const [eventsRes, countsRes, countriesRes, groupsRes, categoriesRes] = await Promise.all([
        supabase
          .from("events")
          .select(`id, name, event_date, city, country, status, ${EVENT_CATEGORIES_SELECT}`)
          .in("status", ["published", "cancelled"])
          .eq("is_visible", true)
          .gte("event_date", todayKey())
          .order("event_date", { ascending: true }),
        supabase.rpc("public_event_participant_counts"),
        supabase.from("countries").select("code, label_nl, label_en"),
        supabase.from("distance_groups").select("*"),
        supabase.from("distance_categories").select("*"),
      ])
      if (cancelled) return
      const failed = [eventsRes, countriesRes, groupsRes, categoriesRes].find((r) => r.error)
      if (failed) {
        console.error("[LANDING] load calendar failed", failed.error)
        setLoadFailed(true)
        return
      }
      if (countsRes.error) console.error("[LANDING] load participant counts failed", countsRes.error)
      setData({
        events: eventsRes.data || [],
        counts: countsRes.error
          ? null
          : Object.fromEntries((countsRes.data || []).map((c) => [c.event_id, Number(c.participants)])),
        countries: countriesRes.data || [],
        groups: groupsRes.data || [],
        categories: categoriesRes.data || [],
      })
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  // Naam in de huidige taal (zoals useMasterData().label)
  const rowsFor = useCallback(
    (key) =>
      ({ countries: data?.countries, distanceGroups: data?.groups, distanceCategories: data?.categories })[key] || [],
    [data]
  )
  const label = useCallback(
    (key, code) => {
      if (!code) return ""
      const row = rowsFor(key).find((r) => r.code === code)
      return row?.[`label_${lang}`] || row?.label_nl || row?.label_en || String(code)
    },
    [rowsFor, lang]
  )
  // Actieve rijen op volgorde en naam (zoals useMasterData().active), voor de afstandskeuze
  const active = useCallback(
    (key) =>
      rowsFor(key)
        .filter((r) => r.is_active !== false)
        .sort(
          (a, b) =>
            (a.sort_order ?? 0) - (b.sort_order ?? 0) || label(key, a.code).localeCompare(label(key, b.code), lang)
        ),
    [rowsFor, label, lang]
  )
  const distanceGroups = useMemo(() => buildDistanceGroups(active), [active])

  const filtered = useMemo(() => {
    if (!data) return []
    const q = search.trim().toLowerCase()
    return data.events.filter((ev) => {
      if (distance && !eventCategories(ev).includes(distance)) return false
      if (q && !`${ev.name ?? ""} ${ev.city ?? ""} ${label("countries", ev.country)}`.toLowerCase().includes(q))
        return false
      return true
    })
  }, [data, search, distance, label])

  // Bij een ander filter weer vanaf de eerste 10
  useEffect(() => {
    setLimit(PAGE_SIZE)
  }, [search, distance])

  const participantsText = (n) =>
    n === 0
      ? t("landing.calendar.participantsNone")
      : n === 1
        ? t("landing.calendar.participantsOne")
        : t("landing.calendar.participantsMany", { count: n })

  const renderList = () => {
    if (loadFailed) return <StatusText tone="danger">{t("landing.calendar.loadFailed")}</StatusText>
    if (!data) return <StatusText>{t("common.loading")}</StatusText>
    if (data.events.length === 0)
      return <EmptyState title={t("landing.calendar.emptyTitle")}>{t("landing.calendar.emptyText")}</EmptyState>
    if (filtered.length === 0)
      return (
        <EmptyState
          title={t("landing.calendar.noMatch")}
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch("")
                setDistance("")
              }}
            >
              {t("landing.calendar.clearFilters")}
            </Button>
          }
        />
      )

    return (
      <div className="space-y-3">
        <ul className="space-y-2.5">
          {filtered.slice(0, limit).map((ev) => {
            const location = [ev.city, label("countries", ev.country)].filter(Boolean).join(", ")
            const codes = eventCategories(ev)
            const count = data.counts ? data.counts[ev.id] ?? 0 : null
            return (
              <li key={ev.id}>
                <Link
                  to="/login"
                  className="block rounded-card border border-line bg-page p-4 transition hover:-translate-y-0.5 hover:border-link"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-extrabold uppercase tracking-widest text-link">
                      {formatDate(ev.event_date)}
                    </p>
                    {ev.status === "cancelled" && (
                      <Badge className="bg-danger/10 text-danger">{t("events.cancelled")}</Badge>
                    )}
                  </div>
                  <h3 className="mt-1 font-bold">{ev.name}</h3>
                  <p className="mt-0.5 text-sm text-muted">
                    {[location, count !== null && participantsText(count)].filter(Boolean).join(" · ")}
                  </p>
                  {codes.length > 0 && (
                    <ul className="mt-2.5 flex flex-wrap gap-1.5">
                      {codes.map((code) => (
                        <li key={code} className="rounded-control bg-link-soft px-2 py-0.5 text-xs font-bold text-link">
                          {label("distanceCategories", code)}
                        </li>
                      ))}
                    </ul>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted">{t("landing.calendar.loginHint")}</p>
          {filtered.length > limit && (
            <Button variant="outline" size="sm" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
              {t("landing.calendar.showMore", { shown: limit, total: filtered.length })}
            </Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <section id="kalender" className="bg-surface py-[60px] sm:py-[70px] md:py-[88px]">
      <div className="mx-auto max-w-shell px-4 sm:px-6">
        <SectionHead
          eyebrow={t("landing.calendar.eyebrow")}
          title={t("landing.calendar.title")}
          intro={t("landing.calendar.intro")}
        />

        <div className="mx-auto grid max-w-[1020px] overflow-hidden rounded-[18px] border border-line bg-page md:grid-cols-[minmax(0,1fr)_310px]">
          <div className="p-5 sm:p-8">
            <div className="mb-5 flex flex-wrap gap-2">
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("landing.calendar.searchPlaceholder")}
                aria-label={t("landing.calendar.searchPlaceholder")}
                className="min-w-[120px] basis-full sm:flex-1 sm:basis-auto"
              />
              <Select
                value={distance}
                onChange={(e) => setDistance(e.target.value)}
                aria-label={t("events.filterDistance")}
                className="flex-1 sm:w-[165px] sm:flex-none"
              >
                <option value="">{t("landing.calendar.allDistances")}</option>
                {distanceGroups.map((group) => (
                  <optgroup key={group.code} label={label("distanceGroups", group.code)}>
                    {group.categories.map((code) => (
                      <option key={code} value={code}>{label("distanceCategories", code)}</option>
                    ))}
                  </optgroup>
                ))}
              </Select>
            </div>
            {renderList()}
          </div>

          <aside className="flex flex-col items-start justify-center bg-navy p-6 text-on-dark sm:p-8">
            <p className="mb-3 text-[10px] font-extrabold uppercase tracking-[.13em] text-on-dark-link">
              {t("landing.calendar.missingLabel")}
            </p>
            <h3 className="mb-2.5 text-[21px] font-bold leading-tight">
              {t("landing.calendar.missingTitle")}
            </h3>
            <p className="mb-5 text-[13px] leading-[1.65] text-on-dark-muted">
              {t("landing.calendar.missingText")}
            </p>
            <Button variant="outline-dark" size="sm" onClick={() => setModalOpen(true)}>
              {t("landing.calendar.suggest")} →
            </Button>
          </aside>
        </div>
      </div>

      {/* Venster "Wedstrijd doorgeven" — nog zonder formulier */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-navy/70 p-5"
          onClick={(e) => e.target === e.currentTarget && setModalOpen(false)}
        >
          <div role="dialog" aria-modal="true" className="w-full max-w-[440px] rounded-card bg-page p-7">
            <div className="mb-3 flex items-start justify-between gap-4">
              <h2 className="text-2xl font-extrabold tracking-tight">{t("landing.calendar.suggest")}</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label={t("landing.calendar.close")}
                className="text-2xl leading-none text-muted hover:text-ink"
              >
                ×
              </button>
            </div>
            <p className="mb-6 text-sm text-muted">{t("landing.calendar.comingSoon")}</p>
            <Button onClick={() => setModalOpen(false)}>{t("landing.calendar.modalOk")}</Button>
          </div>
        </div>
      )}
    </section>
  )
}
