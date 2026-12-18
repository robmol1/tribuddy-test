import { useCallback, useEffect, useId, useMemo, useState } from "react"
import { supabase } from "../../supabaseClient"
import {
  Badge, Button, Checkbox, ConfirmDialog, Dialog, Field, Input, ListCard, Select, StatusText,
} from "../ui"
import { useT } from "../../i18n/LanguageProvider"
import { useMasterData } from "../../masterData"
import { distanceGroups as buildDistanceGroups } from "../../distanceCategories"
import { EVENT_STATUSES, eventLocation, isPast, safeWebsite } from "../../events"
import AdminEventsImport from "./AdminEventsImport"

// Tab Wedstrijden (punt 11c). Lezen, toevoegen en wijzigen via de toegangsregels voor beheerders
// (admin-events.sql); verwijderen via admin_delete_event(); aantallen via admin_event_counts() (events-source.sql).
const STATUS_FILTERS = ["all", ...EVENT_STATUSES, "hidden"]

const STATUS_STYLE = {
  draft: "bg-surface text-ink",
  published: "bg-success/10 text-success",
  cancelled: "bg-danger/10 text-danger",
}

const EMPTY_EVENT = {
  name: "",
  event_date: "",
  city: "",
  country: "NL",
  organizer: "",
  website: "",
  distance: "",
  status: "draft",
  is_visible: true,
  categories: [],
}

const categoriesOf = (ev) => (ev.event_distance_categories || []).map((l) => l.category_code)

export default function AdminEvents() {
  const { t, formatDate } = useT()
  const { label } = useMasterData()

  const [events, setEvents] = useState([])
  const [counts, setCounts] = useState({}) // event_id → { participants, matches }
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [showPast, setShowPast] = useState(false)
  const [editing, setEditing] = useState(null) // null = dicht, {} = nieuw, event = bewerken
  const [importing, setImporting] = useState(false)

  // silent = zonder laadtekst, zodat een open popup (bijv. de import) blijft staan
  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    const [eventsRes, countsRes] = await Promise.all([
      supabase
        .from("events")
        .select("*, event_distance_categories(category_code)")
        .order("event_date", { ascending: true }),
      supabase.rpc("admin_event_counts"),
    ])
    if (eventsRes.error || countsRes.error) {
      console.error("[ADMIN] load events failed", eventsRes.error || countsRes.error)
      setLoadFailed(true)
    } else {
      setEvents(eventsRes.data || [])
      setCounts(Object.fromEntries((countsRes.data || []).map((c) => [c.event_id, c])))
      setLoadFailed(false)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const visibleEvents = useMemo(() => {
    const q = search.trim().toLowerCase()
    return events.filter((ev) => {
      if (!showPast && isPast(ev.event_date)) return false
      if (statusFilter === "hidden" && ev.is_visible) return false
      if (EVENT_STATUSES.includes(statusFilter) && ev.status !== statusFilter) return false
      if (q && !`${ev.name ?? ""} ${ev.city ?? ""} ${ev.organizer ?? ""}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [events, search, statusFilter, showPast])

  if (loading) return <StatusText>{t("common.loading")}</StatusText>
  if (loadFailed) return <StatusText tone="danger">{t("admin.events.loadFailed")}</StatusText>

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => setImporting(true)}>{t("admin.events.import.button")}</Button>
        <Button onClick={() => setEditing({})}>{t("admin.events.new")}</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <Field label={t("admin.events.search")}>
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("admin.events.searchPlaceholder")}
          />
        </Field>
        <Field label={t("admin.events.status")}>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            {STATUS_FILTERS.map((s) => (
              <option key={s} value={s}>{t(`admin.events.filter.${s}`)}</option>
            ))}
          </Select>
        </Field>
      </div>
      <Checkbox label={t("events.filterShowPast")} checked={showPast} onChange={(e) => setShowPast(e.target.checked)} />

      <p className="text-xs text-muted">
        {t("admin.events.count", { shown: visibleEvents.length, total: events.length })}
      </p>

      {visibleEvents.length === 0 && <StatusText>{t("admin.events.empty")}</StatusText>}

      {visibleEvents.map((ev) => {
        const c = counts[ev.id] || { participants: 0, matches: 0 }
        const meta = [
          formatDate(ev.event_date),
          eventLocation(ev, label),
          ev.source !== "admin" && t("admin.events.sourceShort", { source: ev.source }),
        ].filter(Boolean).join(" · ")
        return (
          <ListCard
            key={ev.id}
            title={
              <button
                type="button"
                onClick={() => setEditing(ev)}
                className="text-left hover:text-link hover:underline"
              >
                {ev.name}
              </button>
            }
            meta={meta}
          >
            <span className="text-xs text-muted">
              {t("admin.events.counts", { participants: c.participants, matches: c.matches })}
            </span>
            <Badge className={STATUS_STYLE[ev.status]}>{t(`admin.events.filter.${ev.status}`)}</Badge>
            {!ev.is_visible && <Badge>{t("admin.events.filter.hidden")}</Badge>}
          </ListCard>
        )
      })}

      <EventDialog
        event={editing}
        counts={editing?.id ? counts[editing.id] : null}
        onClose={() => setEditing(null)}
        onChanged={load}
      />

      <AdminEventsImport
        open={importing}
        events={events}
        onClose={() => setImporting(false)}
        onChanged={() => load(true)}
      />
    </div>
  )
}

// Popup voor nieuw of bewerken, met afstandscategorieën en verwijderen (ook gebruikt in de tab Matches)
export function EventDialog({ event, counts, onClose, onChanged }) {
  const { t, formatDate } = useT()
  const { all, active, label } = useMasterData()
  const isNew = !event?.id
  const formId = useId() // de Opslaan-knop in de kopregel hoort bij dit formulier

  const [form, setForm] = useState(EMPTY_EVENT)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null) // { tone, text }
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    setMessage(null)
    setConfirmDelete(false)
    if (!event) return
    setForm(
      event.id
        ? {
            ...EMPTY_EVENT,
            ...Object.fromEntries(Object.keys(EMPTY_EVENT).map((k) => [k, event[k] ?? EMPTY_EVENT[k]])),
            categories: categoriesOf(event),
          }
        : EMPTY_EVENT
    )
  }, [event])

  if (!event) return <Dialog open={false} title="" closeLabel="" onClose={onClose} />

  const set = (key) => (e) =>
    setForm((prev) => ({ ...prev, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }))

  const toggleCategory = (code) =>
    setForm((prev) => ({
      ...prev,
      categories: prev.categories.includes(code)
        ? prev.categories.filter((c) => c !== code)
        : [...prev.categories, code],
    }))

  // Alle groepen en categorieën, ook inactieve (een al gekoppelde inactieve blijft zo zichtbaar)
  const groups = buildDistanceGroups(all)
  const activeCategories = new Set(active("distanceCategories").map((c) => c.code))
  const countries = active("countries")
  const hasLinks = !!counts && (counts.participants > 0 || counts.matches > 0)

  const fail = (error, key = "admin.events.saveFailed") => {
    console.error("[ADMIN] event change failed", error)
    setMessage({ tone: "danger", text: t(error?.code === "42501" ? "admin.md.errorNoRights" : key) })
    setBusy(false)
  }

  const save = async (e) => {
    e.preventDefault()
    if (form.website.trim() && !safeWebsite(form.website.trim())) {
      setMessage({ tone: "danger", text: t("admin.events.websiteInvalid") })
      return
    }
    setBusy(true)
    setMessage(null)

    const payload = {
      name: form.name.trim(),
      event_date: form.event_date,
      city: form.city.trim() || null,
      country: form.country || null,
      organizer: form.organizer.trim() || null,
      website: form.website.trim() || null,
      distance: form.distance.trim() || null,
      status: form.status,
      is_visible: !!form.is_visible,
    }

    // 1. Het event zelf
    let id = event.id
    if (isNew) {
      const { data, error } = await supabase.from("events").insert(payload).select("id").single()
      if (error) return fail(error)
      id = data.id
    } else {
      const { error } = await supabase.from("events").update(payload).eq("id", id)
      if (error) return fail(error)
    }

    // 2. Afstandscategorieën: weghalen wat uitgevinkt is, toevoegen wat nieuw is
    const before = isNew ? [] : categoriesOf(event)
    const removed = before.filter((c) => !form.categories.includes(c))
    const added = form.categories.filter((c) => !before.includes(c))
    if (removed.length > 0) {
      const { error } = await supabase
        .from("event_distance_categories")
        .delete()
        .eq("event_id", id)
        .in("category_code", removed)
      if (error) return fail(error, "admin.events.categoriesFailed")
    }
    if (added.length > 0) {
      const { error } = await supabase
        .from("event_distance_categories")
        .insert(added.map((category_code) => ({ event_id: id, category_code })))
      if (error) return fail(error, "admin.events.categoriesFailed")
    }

    setBusy(false)
    await onChanged()
    onClose()
  }

  const remove = async () => {
    setConfirmDelete(false)
    setBusy(true)
    setMessage(null)
    const { error } = await supabase.rpc("admin_delete_event", { target: event.id })
    if (error) return fail(error, "admin.events.deleteFailed")
    setBusy(false)
    await onChanged()
    onClose()
  }

  return (
    <Dialog
      open={!!event}
      title={isNew ? t("admin.events.newTitle") : event.name}
      closeLabel={t("report.close")}
      onClose={onClose}
      actions={
        <Button type="submit" form={formId} size="sm" disabled={busy}>
          {t("admin.md.save")}
        </Button>
      }
      notice={message && <StatusText tone={message.tone}>{message.text}</StatusText>}
    >
      <form id={formId} onSubmit={save} className="space-y-4">
        <Field label={t("admin.events.name")}>
          <Input value={form.name} onChange={set("name")} required maxLength={200} />
        </Field>

        {/* Aangevinkt = verborgen (is_visible = false) */}
        <Checkbox
          label={t("admin.events.hide")}
          checked={!form.is_visible}
          onChange={(e) => setForm((prev) => ({ ...prev, is_visible: !e.target.checked }))}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("event.date")}>
            <Input type="date" value={form.event_date} onChange={set("event_date")} required />
          </Field>
          <Field label={t("admin.events.status")}>
            <Select value={form.status} onChange={set("status")}>
              {EVENT_STATUSES.map((s) => (
                <option key={s} value={s}>{t(`admin.events.filter.${s}`)}</option>
              ))}
            </Select>
          </Field>
          <Field label={t("admin.events.city")}>
            <Input value={form.city} onChange={set("city")} maxLength={100} />
          </Field>
          <Field label={t("profile.country")}>
            <Select value={form.country ?? ""} onChange={set("country")}>
              <option value="">{t("profile.chooseCountry")}</option>
              {form.country && !countries.some((c) => c.code === form.country) && (
                <option value={form.country}>{label("countries", form.country)}</option>
              )}
              {countries.map((c) => (
                <option key={c.code} value={c.code}>{label("countries", c.code)}</option>
              ))}
            </Select>
          </Field>
          <Field label={t("event.organizer")}>
            <Input value={form.organizer} onChange={set("organizer")} maxLength={200} />
          </Field>
          <Field label={t("admin.events.website")} hint={t("admin.events.websiteHint")}>
            <Input type="url" value={form.website} onChange={set("website")} maxLength={500} />
          </Field>
        </div>

        <Field label={t("admin.events.distanceText")} hint={t("admin.events.distanceTextHint")}>
          <Input value={form.distance} onChange={set("distance")} maxLength={200} />
        </Field>

        {/* Afstandscategorieën per groep (de sport volgt hieruit) */}
        <fieldset className="space-y-3 rounded-card border border-line bg-surface p-3">
          <legend className="px-1 text-sm font-semibold">{t("admin.events.categories")}</legend>
          {groups.map((group) => (
            <div key={group.code}>
              <p className="mb-1 text-xs font-extrabold uppercase tracking-widest text-muted">
                {label("distanceGroups", group.code)}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {group.categories.map((code) => (
                  <Checkbox
                    key={code}
                    label={
                      label("distanceCategories", code) +
                      (activeCategories.has(code) ? "" : ` (${t("admin.events.inactive")})`)
                    }
                    checked={form.categories.includes(code)}
                    onChange={() => toggleCategory(code)}
                  />
                ))}
              </div>
            </div>
          ))}
        </fieldset>

        {/* Alleen-lezen gegevens bij bewerken */}
        {!isNew && (
          <dl className="grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-muted">{t("admin.events.source")}</dt>
              <dd className="font-semibold">
                {event.source}{event.external_id ? ` · ${event.external_id}` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t("admin.events.updated")}</dt>
              <dd className="font-semibold">
                {event.updated_at ? formatDate(event.updated_at, { dateStyle: "medium", timeStyle: "short" }) : "—"}
              </dd>
            </div>
            {counts && (
              <div>
                <dt className="text-muted">{t("admin.events.participants")}</dt>
                <dd className="font-semibold">
                  {t("admin.events.counts", { participants: counts.participants, matches: counts.matches })}
                </dd>
              </div>
            )}
          </dl>
        )}

        {/* Onderaan alleen Verwijderen, ver van Opslaan (dat staat in de kopregel) */}
        {!isNew && (
          <div className="space-y-1 border-t border-line pt-4">
            <Button type="button" variant="link" onClick={() => setConfirmDelete(true)} disabled={busy || hasLinks}>
              {t("admin.md.delete")}
            </Button>
            {hasLinks && <p className="text-xs text-muted">{t("admin.events.deleteBlocked")}</p>}
          </div>
        )}
      </form>

      <ConfirmDialog
        open={confirmDelete}
        title={t("admin.events.deleteTitle", { name: event.name ?? "" })}
        confirmLabel={t("admin.md.delete")}
        cancelLabel={t("match.cancel")}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
        busy={busy}
      >
        {t("admin.events.deleteText")}
      </ConfirmDialog>
    </Dialog>
  )
}
