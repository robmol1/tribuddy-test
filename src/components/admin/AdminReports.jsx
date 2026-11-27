import { useCallback, useEffect, useMemo, useState } from "react"
import { supabase } from "../../supabaseClient"
import {
  Badge, Button, ConfirmDialog, Dialog, Field, Input, ListCard, Select, StatusText, Textarea,
} from "../ui"
import { useT } from "../../i18n/LanguageProvider"
import { useMasterData } from "../../masterData"
import { UserDialog } from "./AdminUsers"

// Tab Meldingen (punt 11e). Gegevens en acties via admin_*-functies (admin-reports.sql), die zelf
// is_admin() controleren. Van een chat ziet de beheerder alleen het gemelde bericht met context.
const STATUSES = ["open", "in_progress", "resolved", "dismissed"]
const FILTERS = ["todo", "all", ...STATUSES]
const OPEN_MATCH = ["pending", "accepted"]

const STATUS_STYLE = {
  open: "bg-danger/10 text-danger",
  in_progress: "bg-link-soft text-link",
  resolved: "bg-success/10 text-success",
  dismissed: "bg-surface text-muted",
}

export default function AdminReports({ session }) {
  const { t, formatDate } = useT()
  const { label } = useMasterData()
  const currentUserId = session?.user?.id

  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState("todo")
  const [openId, setOpenId] = useState(null)
  const [openUser, setOpenUser] = useState(null)
  const [userFailed, setUserFailed] = useState(false)

  // Alleen de eerste keer "Laden" tonen; daarna op de achtergrond verversen, zodat een open popup blijft staan
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_reports")
    if (error) {
      console.error("[ADMIN] list reports failed", error)
      setLoadFailed(true)
    } else {
      setReports(data || [])
      setLoadFailed(false)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const fetchUser = async (userId) => {
    const { data, error } = await supabase.rpc("admin_list_users")
    if (error) throw error
    return (data || []).find((u) => u.id === userId) ?? null
  }

  const showUser = async (userId) => {
    if (!userId) return
    setUserFailed(false)
    try {
      const user = await fetchUser(userId)
      if (!user) throw new Error("user not found")
      setOpenUser(user)
    } catch (error) {
      console.error("[ADMIN] open user failed", error)
      setUserFailed(true)
    }
  }

  const visibleReports = useMemo(() => {
    const q = search.trim().toLowerCase()
    return reports.filter((r) => {
      if (filter === "todo" && !["open", "in_progress"].includes(r.status)) return false
      if (STATUSES.includes(filter) && r.status !== filter) return false
      if (q && !`${r.reporter_name ?? ""} ${r.reported_name ?? ""}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [reports, search, filter])

  const openReport = reports.find((r) => r.id === openId) ?? null

  // Eerst actuele gegevens ophalen (de match kan intussen buiten deze tab zijn verbroken), dan openen
  const showReport = async (id) => {
    await load()
    setOpenId(id)
  }

  // Andere meldingen over dezelfde verbinding (match)
  const related = openReport?.match_id
    ? reports.filter((r) => r.match_id === openReport.match_id && r.id !== openReport.id)
    : []
  const relatedTodo = related.filter((r) => ["open", "in_progress"].includes(r.status)).length

  if (loading) return <StatusText>{t("common.loading")}</StatusText>
  if (loadFailed) return <StatusText tone="danger">{t("admin.reports.loadFailed")}</StatusText>

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{t("admin.reports.intro")}</p>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <Field label={t("admin.reports.search")}>
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("admin.reports.searchPlaceholder")}
          />
        </Field>
        <Field label={t("admin.reports.status")}>
          <Select value={filter} onChange={(e) => setFilter(e.target.value)}>
            {FILTERS.map((f) => (
              <option key={f} value={f}>{t(`admin.reports.filter.${f}`)}</option>
            ))}
          </Select>
        </Field>
      </div>

      <p className="text-xs text-muted">
        {t("admin.reports.count", { shown: visibleReports.length, total: reports.length })}
      </p>

      {userFailed && <StatusText tone="danger">{t("admin.matches.openFailed")}</StatusText>}
      {visibleReports.length === 0 && <StatusText>{t("admin.reports.empty")}</StatusText>}

      {visibleReports.map((r) => (
        <ListCard
          key={r.id}
          title={
            <button
              type="button"
              onClick={() => showReport(r.id)}
              className="text-left hover:text-link hover:underline"
            >
              {t("admin.reports.titleLine", {
                reported: r.reported_name || t("safety.unknownUser"),
                reason: label("reportReasons", r.reason_code),
              })}
            </button>
          }
          meta={t("admin.reports.metaLine", {
            reporter: r.reporter_name || t("safety.unknownUser"),
            date: formatDate(r.created_at),
          })}
        >
          <Badge>{t(r.chat_message_id ? "admin.reports.typeMessage" : "admin.reports.typeProfile")}</Badge>
          <Badge className={STATUS_STYLE[r.status]}>{t(`admin.reports.filter.${r.status}`)}</Badge>
        </ListCard>
      ))}

      <ReportDetailDialog
        report={openReport}
        relatedCount={related.length}
        relatedTodo={relatedTodo}
        onClose={() => setOpenId(null)}
        onChanged={load}
        onShowUser={showUser}
      />

      <UserDialog
        user={openUser}
        isSelf={openUser?.id === currentUserId}
        onClose={() => setOpenUser(null)}
        onChanged={async () => {
          if (openUser) setOpenUser(await fetchUser(openUser.id).catch(() => openUser))
          await load()
        }}
      />
    </div>
  )
}

// Popup van één melding: gegevens, chatcontext, afhandelen en verbinding verbreken
function ReportDetailDialog({ report, relatedCount, relatedTodo, onClose, onChanged, onShowUser }) {
  const { t, formatDate } = useT()
  const { label } = useMasterData()

  const [context, setContext] = useState([])
  const [contextLoading, setContextLoading] = useState(false)
  const [status, setStatus] = useState("open")
  const [note, setNote] = useState("")
  const [endReason, setEndReason] = useState("")
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null) // { tone, text }

  const reportId = report?.id
  const hasMessage = !!report?.chat_message_id

  // Bij openen van een andere melding: formulier vullen en context laden
  useEffect(() => {
    setMessage(null)
    setConfirmEnd(false)
    setEndReason("")
    setContext([])
    if (!reportId) return
    setStatus(report.status)
    setNote(report.admin_note ?? "")
    if (!hasMessage) return

    let cancelled = false
    setContextLoading(true)
    supabase.rpc("admin_report_context", { target: reportId }).then(({ data, error }) => {
      if (cancelled) return
      if (error) console.error("[ADMIN] report context failed", error)
      setContext(data || [])
      setContextLoading(false)
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- alleen bij een andere melding opnieuw vullen
  }, [reportId])

  if (!report) return <Dialog open={false} title="" closeLabel="" onClose={onClose} />

  const run = async (fn, params, successKey) => {
    setBusy(true)
    setMessage(null)
    const { error } = await supabase.rpc(fn, params)
    setBusy(false)
    if (error) {
      console.error(`[ADMIN] ${fn} failed`, error)
      setMessage({ tone: "danger", text: t("admin.users.actionFailed") })
      return false
    }
    setMessage({ tone: "success", text: t(successKey) })
    await onChanged()
    return true
  }

  const save = () =>
    run("admin_set_report_status", { target: report.id, new_status: status, note }, "admin.reports.saved")

  const endMatch = async () => {
    setConfirmEnd(false)
    const ok = await run("admin_end_match", { target: report.match_id, reason: endReason }, "admin.reports.matchEnded")
    if (ok) setEndReason("")
  }

  const nameButton = (userId, name) => (
    <button type="button" className="text-left text-link hover:underline" onClick={() => onShowUser(userId)}>
      {name || t("safety.unknownUser")}
    </button>
  )

  const rows = [
    [t("admin.reports.reported"), (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        {nameButton(report.reported_user_id, report.reported_name)}
        {report.reported_deleted && <Badge className="bg-danger/10 text-danger">{t("admin.users.filter.deleted")}</Badge>}
        {report.reported_suspended && <Badge className="bg-danger/10 text-danger">{t("admin.users.filter.suspended")}</Badge>}
      </span>
    )],
    [t("admin.reports.reporter"), nameButton(report.reporter_id, report.reporter_name)],
    [t("admin.reports.reason"), label("reportReasons", report.reason_code)],
    [t("admin.reports.date"), formatDate(report.created_at, { dateStyle: "medium", timeStyle: "short" })],
    [t("admin.reports.type"), t(hasMessage ? "admin.reports.typeMessage" : "admin.reports.typeProfile")],
    report.event_name && [t("admin.matches.event"), report.event_name],
    report.handled_at && [
      t("admin.reports.handled"),
      t("admin.reports.handledBy", {
        name: report.handled_by_name || t("safety.unknownUser"),
        date: formatDate(report.handled_at, { dateStyle: "medium", timeStyle: "short" }),
      }),
    ],
  ].filter(Boolean)

  const canEndMatch = report.match_id && OPEN_MATCH.includes(report.match_status)

  return (
    <Dialog
      open={!!report}
      title={t("admin.reports.dialogTitle")}
      closeLabel={t("report.close")}
      onClose={onClose}
      actions={
        <Button size="sm" onClick={save} disabled={busy}>
          {t("admin.md.save")}
        </Button>
      }
      notice={message && <StatusText tone={message.tone}>{message.text}</StatusText>}
    >
      <div className="space-y-5">
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {rows.map(([rowLabel, value]) => (
            <div key={rowLabel}>
              <dt className="text-muted">{rowLabel}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>

        {relatedCount > 0 && (
          <StatusText>
            {t(relatedCount === 1 ? "admin.reports.relatedOne" : "admin.reports.relatedMany", {
              count: relatedCount,
              todo: relatedTodo,
            })}
          </StatusText>
        )}

        {report.comment && (
          <section className="space-y-1">
            <h3 className="text-xs font-extrabold uppercase tracking-widest text-muted">{t("admin.reports.comment")}</h3>
            <p className="whitespace-pre-wrap rounded-control bg-surface px-3 py-2 text-sm">{report.comment}</p>
          </section>
        )}

        {/* Chatcontext: 5 berichten ervoor, het gemelde bericht, 2 erna */}
        {hasMessage && (
          <section className="space-y-2 border-t border-line pt-4">
            <h3 className="text-xs font-extrabold uppercase tracking-widest text-muted">{t("admin.reports.context")}</h3>
            {contextLoading && <StatusText>{t("common.loading")}</StatusText>}
            {!contextLoading && context.length === 0 && <StatusText>{t("admin.reports.contextEmpty")}</StatusText>}
            <ul className="space-y-2 text-sm">
              {context.map((c) => (
                <li
                  key={c.id}
                  className={
                    "rounded-control px-3 py-2 " +
                    (c.is_reported ? "border-2 border-danger bg-danger/5" : "bg-surface")
                  }
                >
                  <p className="text-xs text-muted">
                    <span className="font-semibold text-ink">{c.sender_name || t("safety.unknownUser")}</span>
                    {" · "}
                    {formatDate(c.sent_at, { dateStyle: "short", timeStyle: "short" })}
                    {c.is_reported && <span className="font-bold text-danger"> · {t("admin.reports.reportedMessage")}</span>}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap">{c.message_text}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Afhandelen */}
        <section className="space-y-3 border-t border-line pt-4">
          <h3 className="text-xs font-extrabold uppercase tracking-widest text-muted">{t("admin.reports.handle")}</h3>
          <Field label={t("admin.reports.status")}>
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{t(`admin.reports.filter.${s}`)}</option>
              ))}
            </Select>
          </Field>
          <Field label={t("admin.reports.note")} hint={t("admin.reports.noteHint")}>
            <Textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <p className="text-xs text-muted">{t("admin.reports.saveHint")}</p>
        </section>

        {/* Verbinding verbreken (alleen bij een gemeld bericht in een lopende match) */}
        {canEndMatch && (
          <section className="space-y-3 border-t border-line pt-4">
            <h3 className="text-xs font-extrabold uppercase tracking-widest text-muted">{t("admin.reports.endMatchTitle")}</h3>
            <p className="text-sm text-muted">{t("admin.reports.endMatchText")}</p>
            <Field label={t("admin.users.reason")} hint={t("admin.users.reasonOptional")}>
              <Textarea rows={2} maxLength={500} value={endReason} onChange={(e) => setEndReason(e.target.value)} />
            </Field>
            <div className="flex justify-end">
              <Button size="sm" variant="danger" onClick={() => setConfirmEnd(true)} disabled={busy}>
                {t("admin.reports.endMatch")}
              </Button>
            </div>
          </section>
        )}
        {report.match_id && !canEndMatch && (
          <p className="text-xs text-muted">
            {t("admin.reports.matchClosed", { status: t(`admin.matches.statusLabel.${report.match_status}`) })}
          </p>
        )}
      </div>

      <ConfirmDialog
        open={confirmEnd}
        title={t("admin.reports.endMatchConfirmTitle")}
        confirmLabel={t("admin.reports.endMatch")}
        cancelLabel={t("match.cancel")}
        onConfirm={endMatch}
        onCancel={() => setConfirmEnd(false)}
        busy={busy}
      >
        {t("admin.reports.endMatchConfirmText")}
      </ConfirmDialog>
    </Dialog>
  )
}
