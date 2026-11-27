import { useCallback, useEffect, useId, useState } from "react"
import { supabase } from "../../supabaseClient"
import { Badge, Button, Checkbox, ConfirmDialog, Dialog, Field, Input, ListCard, StatusText, Textarea } from "../ui"
import { useT } from "../../i18n/LanguageProvider"

// Tab FAQ (punt 12): vragen en antwoorden (NL/EN) voor de pagina /help. Tabel faq_items (help-contact.sql).
const EMPTY_ITEM = {
  question_nl: "", question_en: "", answer_nl: "", answer_en: "", sort_order: 0, is_active: true,
}

const questionOf = (item, lang) => item[`question_${lang}`] || item.question_nl || item.question_en || "—"

export default function AdminFaq() {
  const { t, lang } = useT()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [editing, setEditing] = useState(null) // null = dicht, {} = nieuw, item = bewerken

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("faq_items").select("*").order("sort_order")
    if (error) {
      console.error("[ADMIN] load faq failed", error)
      setLoadFailed(true)
    } else {
      setItems(data || [])
      setLoadFailed(false)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (loading) return <StatusText>{t("common.loading")}</StatusText>
  if (loadFailed) return <StatusText tone="danger">{t("admin.faq.loadFailed")}</StatusText>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{t("admin.faq.intro")}</p>
        <Button onClick={() => setEditing({})}>{t("admin.faq.new")}</Button>
      </div>

      {items.length === 0 && <StatusText>{t("admin.faq.empty")}</StatusText>}

      {items.map((item) => (
        <ListCard
          key={item.id}
          className={item.is_active ? "" : "opacity-60"}
          title={
            <button
              type="button"
              onClick={() => setEditing(item)}
              className="text-left hover:text-link hover:underline"
            >
              {questionOf(item, lang)}
            </button>
          }
          meta={t("admin.faq.meta", { order: item.sort_order })}
        >
          {!item.is_active && <Badge>{t("admin.faq.inactive")}</Badge>}
          {(!item.question_nl || !item.question_en || !item.answer_nl || !item.answer_en) && (
            <Badge className="bg-danger/10 text-danger">{t("admin.faq.incomplete")}</Badge>
          )}
        </ListCard>
      ))}

      <FaqDialog item={editing} onClose={() => setEditing(null)} onChanged={load} />
    </div>
  )
}

// Popup voor nieuw of bewerken (popup-standaard: Opslaan in de kopregel, Verwijderen onderaan)
function FaqDialog({ item, onClose, onChanged }) {
  const { t } = useT()
  const formId = useId()
  const isNew = !item?.id
  const [form, setForm] = useState(EMPTY_ITEM)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    setNotice(null)
    setConfirmDelete(false)
    if (!item) return
    setForm(
      item.id
        ? Object.fromEntries(Object.keys(EMPTY_ITEM).map((k) => [k, item[k] ?? EMPTY_ITEM[k]]))
        : EMPTY_ITEM
    )
  }, [item])

  if (!item) return <Dialog open={false} title="" closeLabel="" onClose={onClose} />

  const set = (key) => (e) =>
    setForm((prev) => ({ ...prev, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }))

  const fail = (error) => {
    console.error("[ADMIN] faq change failed", error)
    setNotice({ tone: "danger", text: t(error?.code === "42501" ? "admin.md.errorNoRights" : "admin.events.saveFailed") })
    setBusy(false)
  }

  const save = async (e) => {
    e.preventDefault()
    if (!form.question_nl.trim() && !form.question_en.trim()) {
      setNotice({ tone: "danger", text: t("admin.faq.questionRequired") })
      return
    }
    setBusy(true)
    setNotice(null)
    const payload = {
      question_nl: form.question_nl.trim() || null,
      question_en: form.question_en.trim() || null,
      answer_nl: form.answer_nl.trim() || null,
      answer_en: form.answer_en.trim() || null,
      sort_order: Number(form.sort_order) || 0,
      is_active: !!form.is_active,
    }
    const { error } = isNew
      ? await supabase.from("faq_items").insert(payload)
      : await supabase.from("faq_items").update(payload).eq("id", item.id)
    if (error) return fail(error)
    setBusy(false)
    await onChanged()
    onClose()
  }

  const remove = async () => {
    setConfirmDelete(false)
    setBusy(true)
    const { error } = await supabase.from("faq_items").delete().eq("id", item.id)
    if (error) return fail(error)
    setBusy(false)
    await onChanged()
    onClose()
  }

  return (
    <Dialog
      open={!!item}
      title={isNew ? t("admin.faq.newTitle") : t("admin.faq.editTitle")}
      closeLabel={t("report.close")}
      onClose={onClose}
      actions={
        <Button type="submit" form={formId} size="sm" disabled={busy}>
          {t("admin.md.save")}
        </Button>
      }
      notice={notice && <StatusText tone={notice.tone}>{notice.text}</StatusText>}
    >
      <form id={formId} onSubmit={save} className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <Field label={t("admin.md.sortOrder")}>
            <Input type="number" className="w-24" value={form.sort_order} onChange={set("sort_order")} />
          </Field>
          <Checkbox label={t("admin.md.active")} checked={!!form.is_active} onChange={set("is_active")} className="min-h-11" />
        </div>

        <Field label={t("admin.faq.questionNl")}>
          <Input value={form.question_nl} onChange={set("question_nl")} maxLength={300} />
        </Field>
        <Field label={t("admin.faq.answerNl")}>
          <Textarea rows={5} value={form.answer_nl} onChange={set("answer_nl")} maxLength={4000} />
        </Field>
        <Field label={t("admin.faq.questionEn")}>
          <Input value={form.question_en} onChange={set("question_en")} maxLength={300} />
        </Field>
        <Field label={t("admin.faq.answerEn")}>
          <Textarea rows={5} value={form.answer_en} onChange={set("answer_en")} maxLength={4000} />
        </Field>

        {!isNew && (
          <div className="border-t border-line pt-4">
            <Button type="button" variant="link" onClick={() => setConfirmDelete(true)} disabled={busy}>
              {t("admin.md.delete")}
            </Button>
          </div>
        )}
      </form>

      <ConfirmDialog
        open={confirmDelete}
        title={t("admin.faq.deleteTitle")}
        confirmLabel={t("admin.md.delete")}
        cancelLabel={t("match.cancel")}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
        busy={busy}
      >
        {t("admin.faq.deleteText")}
      </ConfirmDialog>
    </Dialog>
  )
}
