import { useCallback, useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { supabase } from "../../supabaseClient"
import {
  Badge, Button, ConfirmDialog, Dialog, Field, Input, ListCard, Select, StatusText, Textarea,
} from "../ui"
import { useT } from "../../i18n/LanguageProvider"
import { STORY_STATUSES, STORY_STATUS_STYLE, authorNames, coverUrls, removeCover } from "../../stories"
import StoryContent from "../stories/StoryContent"

// Tab Verhalen (punt 54, stap 2). Beheerders lezen en wijzigen verhalen rechtstreeks in de tabel stories
// (toegangsregels en trigger in stories.sql). De auteur krijgt een melding bij publiceren of afwijzen
// (trigger in stories-admin.sql).
const FILTERS = ["todo", "all", ...STORY_STATUSES, "featured"]
const NOTE_MAX = 1000

export default function AdminStories() {
  const { t, formatDate } = useT()
  const [stories, setStories] = useState([])
  const [names, setNames] = useState(new Map())
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState("todo")
  const [openId, setOpenId] = useState(null)

  // Alleen de eerste keer "Laden" tonen; daarna op de achtergrond verversen, zodat een open popup blijft staan
  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("stories")
      .select("*")
      .order("updated_at", { ascending: false })
    if (error) {
      console.error("[ADMIN] list stories failed", error)
      setLoadFailed(true)
    } else {
      setStories(data || [])
      setNames(await authorNames((data || []).map((s) => s.id)))
      setLoadFailed(false)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return stories.filter((s) => {
      if (filter === "todo" && s.status !== "submitted") return false
      if (STORY_STATUSES.includes(filter) && s.status !== filter) return false
      if (filter === "featured" && !s.is_featured) return false
      if (q && !`${s.title ?? ""} ${names.get(s.id) ?? ""}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [stories, names, search, filter])

  if (loading) return <StatusText>{t("common.loading")}</StatusText>
  if (loadFailed) return <StatusText tone="danger">{t("admin.stories.loadFailed")}</StatusText>

  const submittedCount = stories.filter((s) => s.status === "submitted").length
  const open = stories.find((s) => s.id === openId) ?? null

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{t("admin.stories.intro")}</p>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <Field label={t("admin.stories.search")}>
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("admin.stories.searchPlaceholder")}
          />
        </Field>
        <Field label={t("admin.stories.status")}>
          <Select value={filter} onChange={(e) => setFilter(e.target.value)}>
            {FILTERS.map((f) => (
              <option key={f} value={f}>
                {f === "todo"
                  ? t("admin.stories.filterTodo", { count: submittedCount })
                  : STORY_STATUSES.includes(f)
                    ? t(`stories.status.${f}`)
                    : t(`admin.stories.filter.${f}`)}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <p className="text-xs text-muted">{t("admin.stories.count", { shown: visible.length, total: stories.length })}</p>
      {visible.length === 0 && <StatusText>{t("admin.stories.empty")}</StatusText>}

      {visible.map((s) => (
        <ListCard
          key={s.id}
          title={
            <button type="button" onClick={() => setOpenId(s.id)} className="text-left hover:text-link hover:underline">
              {s.title}
            </button>
          }
          meta={[
            names.get(s.id),
            s.status === "submitted" && s.submitted_at
              ? t("admin.stories.submittedOn", { date: formatDate(s.submitted_at) })
              : t("stories.mine.updated", { date: formatDate(s.updated_at) }),
          ].filter(Boolean).join(" · ")}
        >
          <Badge className={STORY_STATUS_STYLE[s.status]}>{t(`stories.status.${s.status}`)}</Badge>
          {s.is_featured && <Badge className="bg-action/20 text-ink">{t("admin.stories.featured")}</Badge>}
        </ListCard>
      ))}

      <StoryDialog
        story={open}
        authorName={open ? names.get(open.id) : null}
        onClose={() => setOpenId(null)}
        onChanged={load}
      />
    </div>
  )
}

// Popup: verhaal bekijken en beoordelen (popup-standaard: hoofdactie in de kopregel, Verwijderen onderaan)
function StoryDialog({ story, authorName, onClose, onChanged }) {
  const { t, formatDate } = useT()
  const [coverUrl, setCoverUrl] = useState(null)
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null) // { tone, text }
  const [confirmDelete, setConfirmDelete] = useState(false)

  const storyId = story?.id
  const coverPath = story?.cover_path
  useEffect(() => {
    setMessage(null)
    setConfirmDelete(false)
    setNote("")
    setCoverUrl(null)
    if (!coverPath) return
    let cancelled = false
    coverUrls([coverPath]).then((m) => {
      if (!cancelled) setCoverUrl(m.get(coverPath) ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [storyId, coverPath])

  if (!story) return <Dialog open={false} title="" closeLabel="" onClose={onClose} />

  const update = async (changes, successKey) => {
    setBusy(true)
    setMessage(null)
    const { error } = await supabase.from("stories").update(changes).eq("id", story.id)
    setBusy(false)
    if (error) {
      console.error("[ADMIN] story change failed", error)
      setMessage({ tone: "danger", text: t(error.code === "42501" ? "admin.md.errorNoRights" : "admin.stories.saveFailed") })
      return
    }
    setMessage({ tone: "success", text: t(successKey) })
    setNote("")
    await onChanged()
  }

  const publish = () => update({ status: "published", admin_note: null }, "admin.stories.published")
  const reject = () => {
    if (!note.trim()) {
      setMessage({ tone: "danger", text: t("admin.stories.noteRequired") })
      return
    }
    update({ status: "rejected", admin_note: note.trim() }, "admin.stories.rejected")
  }
  const toggleFeatured = () =>
    update({ is_featured: !story.is_featured }, story.is_featured ? "admin.stories.unfeaturedDone" : "admin.stories.featuredDone")

  const remove = async () => {
    setConfirmDelete(false)
    setBusy(true)
    setMessage(null)
    const { error } = await supabase.from("stories").delete().eq("id", story.id)
    if (error) {
      console.error("[ADMIN] story delete failed", error)
      setMessage({ tone: "danger", text: t("admin.stories.deleteFailed") })
      setBusy(false)
      return
    }
    await removeCover(story.cover_path)
    setBusy(false)
    onClose()
    await onChanged()
  }

  const canPublish = story.status === "submitted"
  const canReject = story.status === "submitted" || story.status === "published"

  return (
    <Dialog
      open={!!story}
      title={story.title}
      closeLabel={t("report.close")}
      onClose={onClose}
      actions={
        canPublish ? (
          <Button type="button" size="sm" onClick={publish} disabled={busy}>{t("admin.stories.publish")}</Button>
        ) : story.status === "published" ? (
          <Button type="button" size="sm" variant="outline" onClick={toggleFeatured} disabled={busy}>
            {story.is_featured ? t("admin.stories.unfeature") : t("admin.stories.feature")}
          </Button>
        ) : null
      }
      notice={message && <StatusText tone={message.tone}>{message.text}</StatusText>}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <Badge className={STORY_STATUS_STYLE[story.status]}>{t(`stories.status.${story.status}`)}</Badge>
          {story.is_featured && <Badge className="bg-action/20 text-ink">{t("admin.stories.featured")}</Badge>}
          <span>
            {[
              authorName,
              story.submitted_at && t("admin.stories.submittedOn", { date: formatDate(story.submitted_at) }),
              story.published_at && t("admin.stories.publishedOn", { date: formatDate(story.published_at) }),
            ].filter(Boolean).join(" · ")}
          </span>
        </div>

        {story.status === "rejected" && story.admin_note && (
          <div className="rounded-card border border-line bg-surface p-3 text-sm">
            <p className="text-xs font-semibold text-muted">{t("stories.editor.rejectedNote")}</p>
            <p className="mt-1 whitespace-pre-line">{story.admin_note}</p>
          </div>
        )}

        {/* Voorbeeld zoals lezers het zien */}
        <div className="space-y-3 rounded-card border border-line p-4">
          {coverUrl && <img src={coverUrl} alt="" className="aspect-video w-full rounded-card object-cover" />}
          {story.intro && <p className="text-muted">{story.intro}</p>}
          <StoryContent doc={story.content} />
        </div>

        <Button as={Link} to={`/stories/${story.id}/edit`} variant="outline" size="sm">
          {t("admin.stories.edit")}
        </Button>

        {/* Afwijzen (of een gepubliceerd verhaal offline halen) met verplichte toelichting voor de auteur */}
        {canReject && (
          <div className="space-y-2 rounded-card border border-line bg-surface p-3">
            <Field
              label={story.status === "published" ? t("admin.stories.takeDownTitle") : t("admin.stories.rejectTitle")}
              hint={t("admin.stories.noteHint")}
            >
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={NOTE_MAX} rows={3} />
            </Field>
            <Button type="button" variant="outline" size="sm" onClick={reject} disabled={busy}>
              {story.status === "published" ? t("admin.stories.takeDown") : t("admin.stories.reject")}
            </Button>
          </div>
        )}

        <div className="border-t border-line pt-4">
          <Button type="button" variant="link" onClick={() => setConfirmDelete(true)} disabled={busy}>
            {t("stories.editor.delete")}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={t("stories.editor.deleteTitle")}
        confirmLabel={t("stories.editor.delete")}
        cancelLabel={t("match.cancel")}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
        busy={busy}
      >
        {t("admin.stories.deleteText")}
      </ConfirmDialog>
    </Dialog>
  )
}
