import { useCallback, useEffect, useMemo, useState } from "react"
import { supabase } from "../../supabaseClient"
import { Badge, Button, Dialog, Field, Input, ListCard, Select, StatusText, Textarea } from "../ui"
import { useT } from "../../i18n/LanguageProvider"
import { useMasterData } from "../../masterData"

// Tab Contact (punt 12). Berichten via het contactformulier op /help, ook van mensen zonder account.
// Gegevens via admin_list_contact_messages(), behandelen via admin_set_contact_status() (help-contact.sql).
const STATUSES = ["open", "in_progress", "resolved"]
const FILTERS = ["todo", "all", ...STATUSES]

const STATUS_STYLE = {
  open: "bg-danger/10 text-danger",
  in_progress: "bg-link-soft text-link",
  resolved: "bg-success/10 text-success",
}

export default function AdminContact() {
  const { t, formatDate } = useT()
  const { label } = useMasterData()

  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState("todo")
  const [openId, setOpenId] = useState(null)

  // Alleen de eerste keer "Laden"; daarna op de achtergrond verversen, zodat een open popup blijft staan
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_contact_messages")
    if (error) {
      console.error("[ADMIN] list contact messages failed", error)
      setLoadFailed(true)
    } else {
      setMessages(data || [])
      setLoadFailed(false)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return messages.filter((m) => {
      if (filter === "todo" && !["open", "in_progress"].includes(m.status)) return false
      if (STATUSES.includes(filter) && m.status !== filter) return false
      if (q && !`${m.name ?? ""} ${m.user_name ?? ""} ${m.email ?? ""} ${m.message ?? ""}`.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [messages, search, filter])

  const openMessage = messages.find((m) => m.id === openId) ?? null

  if (loading) return <StatusText>{t("common.loading")}</StatusText>
  if (loadFailed) return <StatusText tone="danger">{t("admin.contact.loadFailed")}</StatusText>

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <Field label={t("admin.contact.search")}>
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("admin.contact.searchPlaceholder")}
          />
        </Field>
        <Field label={t("admin.contact.status")}>
          <Select value={filter} onChange={(e) => setFilter(e.target.value)}>
            {FILTERS.map((f) => (
              <option key={f} value={f}>{t(`admin.contact.filter.${f}`)}</option>
            ))}
          </Select>
        </Field>
      </div>

      <p className="text-xs text-muted">
        {t("admin.contact.count", { shown: visible.length, total: messages.length })}
      </p>

      {visible.length === 0 && <StatusText>{t("admin.contact.empty")}</StatusText>}

      {visible.map((m) => (
        <ListCard
          key={m.id}
          title={
            <button
              type="button"
              onClick={async () => {
                await load()
                setOpenId(m.id)
              }}
              className="text-left hover:text-link hover:underline"
            >
              {label("contactTopics", m.topic_code)} — {m.name || m.user_name || m.email}
            </button>
          }
          meta={`${m.email} · ${formatDate(m.created_at)}`}
        >
          {!m.user_id && <Badge>{t("admin.contact.noAccount")}</Badge>}
          <Badge className={STATUS_STYLE[m.status]}>{t(`admin.contact.filter.${m.status}`)}</Badge>
        </ListCard>
      ))}

      <ContactDialog message={openMessage} onClose={() => setOpenId(null)} onChanged={load} />
    </div>
  )
}

// Popup van één bericht: inhoud, antwoorden per e-mail, status en notitie
function ContactDialog({ message, onClose, onChanged }) {
  const { t, formatDate } = useT()
  const { label } = useMasterData()
  const [status, setStatus] = useState("open")
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null) // { tone, text }

  const messageId = message?.id
  useEffect(() => {
    setNotice(null)
    if (!messageId) return
    setStatus(message.status)
    setNote(message.admin_note ?? "")
    // eslint-disable-next-line react-hooks/exhaustive-deps -- alleen bij een ander bericht opnieuw vullen
  }, [messageId])

  if (!message) return <Dialog open={false} title="" closeLabel="" onClose={onClose} />

  const save = async () => {
    setBusy(true)
    setNotice(null)
    const { error } = await supabase.rpc("admin_set_contact_status", { target: message.id, new_status: status, note })
    setBusy(false)
    if (error) {
      console.error("[ADMIN] contact status failed", error)
      setNotice({ tone: "danger", text: t("admin.users.actionFailed") })
      return
    }
    setNotice({ tone: "success", text: t("admin.reports.saved") })
    await onChanged()
  }

  const subject = `TriBuddy: ${label("contactTopics", message.topic_code)}`
  const mailto = `mailto:${message.email}?subject=${encodeURIComponent(subject)}`

  const rows = [
    [t("help.topic"), label("contactTopics", message.topic_code)],
    [t("admin.reports.date"), formatDate(message.created_at, { dateStyle: "medium", timeStyle: "short" })],
    [t("help.name"), message.name || "—"],
    [t("help.email"), <a key="mail" href={mailto} className="text-link hover:underline">{message.email}</a>],
    [t("admin.contact.account"), message.user_id ? (message.user_name || t("safety.unknownUser")) : t("admin.contact.noAccount")],
    [t("admin.contact.lang"), message.lang ? message.lang.toUpperCase() : "—"],
    message.handled_at && [
      t("admin.reports.handled"),
      t("admin.reports.handledBy", {
        name: message.handled_by_name || t("safety.unknownUser"),
        date: formatDate(message.handled_at, { dateStyle: "medium", timeStyle: "short" }),
      }),
    ],
  ].filter(Boolean)

  return (
    <Dialog
      open={!!message}
      title={t("admin.contact.dialogTitle")}
      closeLabel={t("report.close")}
      onClose={onClose}
      actions={
        <Button size="sm" onClick={save} disabled={busy}>
          {t("admin.md.save")}
        </Button>
      }
      notice={notice && <StatusText tone={notice.tone}>{notice.text}</StatusText>}
    >
      <div className="space-y-5">
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {rows.map(([rowLabel, value]) => (
            <div key={rowLabel}>
              <dt className="text-muted">{rowLabel}</dt>
              <dd className="break-words font-semibold">{value}</dd>
            </div>
          ))}
        </dl>

        <section className="space-y-1">
          <h3 className="text-xs font-extrabold uppercase tracking-widest text-muted">{t("help.message")}</h3>
          <p className="whitespace-pre-wrap rounded-control bg-surface px-3 py-2 text-sm">{message.message}</p>
        </section>

        <Button as="a" href={mailto} variant="outline" size="sm">
          {t("admin.contact.reply")} →
        </Button>

        <section className="space-y-3 border-t border-line pt-4">
          <h3 className="text-xs font-extrabold uppercase tracking-widest text-muted">{t("admin.reports.handle")}</h3>
          <Field label={t("admin.contact.status")}>
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{t(`admin.contact.filter.${s}`)}</option>
              ))}
            </Select>
          </Field>
          <Field label={t("admin.reports.note")} hint={t("admin.reports.noteHint")}>
            <Textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <p className="text-xs text-muted">{t("admin.reports.saveHint")}</p>
        </section>
      </div>
    </Dialog>
  )
}
