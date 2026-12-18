import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useLocation, useNavigate, useParams } from "react-router-dom"
import { EditorContent, useEditor, useEditorState } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import { supabase } from "../../supabaseClient"
import { Badge, Button, ConfirmDialog, Field, Input, PageContainer, StatusText, Textarea } from "../ui"
import { useT } from "../../i18n/LanguageProvider"
import { safeWebsite } from "../../events"
import {
  EMPTY_DOC, INTRO_MAX, STORY_STATUS_STYLE, TITLE_MAX,
  coverUrls, hasText, removeCover, resizeCover, uploadCover,
} from "../../stories"

// Verhaal schrijven of bewerken (punt 54). Wordt pas geladen als iemand gaat schrijven (lazy in Dashboard),
// zodat TipTap niet in de rest van de app zit. Opslaan als concept of indienen ter beoordeling.
// De database bewaakt de status (een auteur kan niet zelf publiceren).
const ACCEPT = "image/jpeg,image/png,image/webp"
const MAX_INPUT_BYTES = 10 * 1024 * 1024
const isAllowedLink = (url) => !!safeWebsite(url) || /^mailto:[^\s]+$/i.test(url)

// Eén keer gemaakt (buiten de component): nieuwe instellingen bij elke render laten TipTap de editor
// steeds opnieuw instellen, wat in Firefox de selectie kan verstoren.
const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    code: false,
    codeBlock: false,
    link: {
      openOnClick: false,
      autolink: true,
      defaultProtocol: "https",
      isAllowedUri: isAllowedLink,
    },
  }),
]

// isAdmin: een beheerder die het verhaal van iemand anders bewerkt, slaat op zonder de status te veranderen
export default function StoryEditor({ session, isAdmin = false }) {
  const { t } = useT()
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const userId = session?.user?.id
  const isNew = !id

  const [story, setStory] = useState(null) // opgeslagen versie (null bij nieuw)
  const [title, setTitle] = useState("")
  const [intro, setIntro] = useState("")
  const [cover, setCover] = useState({ path: null, url: null, blob: null }) // blob = nieuw gekozen, nog niet geüpload
  const [loading, setLoading] = useState(!isNew)
  const [loadFailed, setLoadFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  // Na het eerste opslaan van een nieuw verhaal komt de melding mee via de navigatie
  const [message, setMessage] = useState(
    location.state?.notice === "saved" ? { tone: "success", text: t("stories.editor.saved") } : null
  ) // { tone, text }
  const [confirmDelete, setConfirmDelete] = useState(false)
  const fileRef = useRef(null)
  const moderating = isAdmin && !!story && story.author_id !== userId
  const backTo = moderating ? "/admin" : "/stories/mine"
  const backLabel = moderating ? t("nav.admin") : t("stories.mine.title")

  const editorProps = useMemo(
    () => ({ attributes: { "aria-label": t("stories.editor.content"), class: "focus:outline-none" } }),
    [t]
  )
  const editor = useEditor({ extensions: EXTENSIONS, content: EMPTY_DOC, editorProps })

  // Bestaand verhaal laden
  useEffect(() => {
    if (isNew || !editor) return
    let cancelled = false
    const load = async () => {
      const { data, error } = await supabase.from("stories").select("*").eq("id", id).maybeSingle()
      if (cancelled) return
      if (error || !data) {
        if (error) console.error("[STORIES] load for edit failed", error)
        setLoadFailed(true)
        setLoading(false)
        return
      }
      setStory(data)
      setTitle(data.title ?? "")
      setIntro(data.intro ?? "")
      editor.commands.setContent(data.content || EMPTY_DOC)
      const urls = await coverUrls([data.cover_path])
      if (!cancelled) setCover({ path: data.cover_path, url: urls.get(data.cover_path) ?? null, blob: null })
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [id, isNew, editor])

  // Object-URL van een nieuw gekozen foto opruimen
  useEffect(() => {
    return () => {
      if (cover.blob && cover.url) URL.revokeObjectURL(cover.url)
    }
  }, [cover])

  const chooseCover = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    setMessage(null)
    if (!ACCEPT.split(",").includes(file.type)) {
      setMessage({ tone: "danger", text: t("photo.wrongType") })
      return
    }
    if (file.size > MAX_INPUT_BYTES) {
      setMessage({ tone: "danger", text: t("photo.tooLarge") })
      return
    }
    try {
      const blob = await resizeCover(file)
      setCover((prev) => ({ path: prev.path, url: URL.createObjectURL(blob), blob }))
    } catch (error) {
      console.error("[STORIES] resize cover failed", error)
      setMessage({ tone: "danger", text: t("stories.editor.coverFailed") })
    }
  }

  const removeChosenCover = () => setCover({ path: null, url: null, blob: null })

  const save = async (status) => {
    if (!editor) return
    const content = editor.getJSON()
    if (!title.trim()) {
      setMessage({ tone: "danger", text: t("stories.editor.titleRequired") })
      return
    }
    if (status === "submitted" && !hasText(content)) {
      setMessage({ tone: "danger", text: t("stories.editor.textRequired") })
      return
    }
    setBusy(true)
    setMessage(null)

    // 1. Nieuwe omslagfoto uploaden (in de map van de auteur, ook als een beheerder bewerkt)
    const authorId = story?.author_id ?? userId
    let coverPath = cover.path
    let uploaded = null
    if (cover.blob) {
      const result = await uploadCover(authorId, cover.blob)
      if (result.error) {
        console.error("[STORIES] cover upload failed", result.error)
        setMessage({ tone: "danger", text: t("stories.editor.coverFailed") })
        setBusy(false)
        return
      }
      coverPath = result.path
      uploaded = result.path
    }

    // 2. Het verhaal
    const payload = { title: title.trim(), intro: intro.trim() || null, content, cover_path: coverPath, status }
    const { data, error } = isNew
      ? await supabase.from("stories").insert(payload).select("*").single()
      : await supabase.from("stories").update(payload).eq("id", id).select("*").single()
    if (error) {
      console.error("[STORIES] save failed", error)
      if (uploaded) await removeCover(uploaded)
      // 23503 = er is nog geen profiel (users-rij)
      setMessage({ tone: "danger", text: t(error.code === "23503" ? "photo.profileFirst" : "stories.editor.saveFailed") })
      setBusy(false)
      return
    }

    // 3. Oude omslagfoto opruimen als die vervangen of weggehaald is
    if (story?.cover_path && story.cover_path !== data.cover_path) await removeCover(story.cover_path)

    setBusy(false)
    if (moderating) {
      setStory(data)
      setCover((prev) => ({ path: data.cover_path, url: prev.url, blob: null }))
      setMessage({ tone: "success", text: t("admin.stories.savedKeep") })
      return
    }
    if (status === "submitted") {
      navigate("/stories/mine", { state: { notice: "submitted" } })
      return
    }
    if (isNew) {
      navigate(`/stories/${data.id}/edit`, { replace: true, state: { notice: "saved" } })
      return
    }
    setStory(data)
    setCover((prev) => ({ path: data.cover_path, url: prev.url, blob: null }))
    setMessage({ tone: "success", text: t("stories.editor.saved") })
  }

  const remove = async () => {
    setConfirmDelete(false)
    setBusy(true)
    const { error } = await supabase.from("stories").delete().eq("id", id)
    if (error) {
      console.error("[STORIES] delete failed", error)
      setMessage({ tone: "danger", text: t("stories.editor.deleteFailed") })
      setBusy(false)
      return
    }
    await removeCover(story?.cover_path)
    navigate(moderating ? "/admin" : "/stories/mine", { state: moderating ? { tab: "stories" } : { notice: "deleted" } })
  }

  if (loading) return <PageContainer><StatusText>{t("common.loading")}</StatusText></PageContainer>
  if (loadFailed)
    return (
      <PageContainer className="space-y-4">
        <StatusText tone="danger">{t("stories.notFound")}</StatusText>
        <Link to="/stories/mine" className="text-sm font-semibold text-link hover:underline">← {t("stories.mine.title")}</Link>
      </PageContainer>
    )

  const status = story?.status ?? "draft"

  return (
    <PageContainer className="space-y-6">
      <Link to={backTo} state={moderating ? { tab: "stories" } : undefined} className="text-sm font-semibold text-link hover:underline">← {backLabel}</Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">
          {isNew ? t("stories.editor.newTitle") : t("stories.editor.editTitle")}
        </h1>
        {!isNew && <Badge className={STORY_STATUS_STYLE[status]}>{t(`stories.status.${status}`)}</Badge>}
      </div>

      {status === "rejected" && story?.admin_note && (
        <div className="rounded-card border border-danger/30 bg-danger/5 p-4 text-sm">
          <p className="font-semibold text-danger">{t("stories.editor.rejectedNote")}</p>
          <p className="mt-1 whitespace-pre-line">{story.admin_note}</p>
        </div>
      )}
      {moderating && <StatusText>{t("admin.stories.editorInfo")}</StatusText>}
      {!moderating && status === "published" && <StatusText>{t("stories.editor.publishedWarning")}</StatusText>}
      {!moderating && status === "submitted" && <StatusText>{t("stories.editor.submittedInfo")}</StatusText>}

      <Field label={t("stories.editor.title")}>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TITLE_MAX} required />
      </Field>

      <Field label={t("stories.editor.intro")} hint={t("stories.editor.introHint", { max: INTRO_MAX })}>
        <Textarea value={intro} onChange={(e) => setIntro(e.target.value)} maxLength={INTRO_MAX} rows={3} />
      </Field>

      {/* Omslagfoto */}
      <div className="space-y-2">
        <span className="block text-sm font-semibold text-ink">{t("stories.editor.cover")}</span>
        {cover.url && (
          <img src={cover.url} alt="" className="aspect-video w-full max-w-xl rounded-card border border-line object-cover" />
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={busy}>
            {cover.url ? t("photo.change") : t("photo.choose")}
          </Button>
          {cover.url && (
            <Button type="button" variant="link" onClick={removeChosenCover} disabled={busy}>
              {t("photo.remove")}
            </Button>
          )}
        </div>
        <input ref={fileRef} type="file" accept={ACCEPT} className="hidden" onChange={chooseCover} />
        <p className="text-xs text-muted">{t("stories.editor.coverHint")}</p>
      </div>

      {/* Tekst */}
      <div className="space-y-2">
        <span className="block text-sm font-semibold text-ink">{t("stories.editor.content")}</span>
        <div className="overflow-hidden rounded-card border border-line bg-page">
          <Toolbar editor={editor} />
          <EditorContent editor={editor} className="story-content px-4 py-3" />
        </div>
      </div>

      {message && <StatusText tone={message.tone}>{message.text}</StatusText>}

      {moderating ? (
        <Button type="button" onClick={() => save(status)} disabled={busy}>
          {t("admin.stories.saveKeep")}
        </Button>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => save("submitted")} disabled={busy}>
              {t("stories.editor.submit")}
            </Button>
            <Button type="button" variant="outline" onClick={() => save("draft")} disabled={busy}>
              {t("stories.editor.saveDraft")}
            </Button>
          </div>
          <p className="text-xs text-muted">{t("stories.editor.reviewHint")}</p>
        </>
      )}

      {/* Onderaan, ver van Opslaan: verwijderen */}
      {!isNew && (
        <div className="border-t border-line pt-4">
          <Button type="button" variant="link" onClick={() => setConfirmDelete(true)} disabled={busy}>
            {t("stories.editor.delete")}
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title={t("stories.editor.deleteTitle")}
        confirmLabel={t("stories.editor.delete")}
        cancelLabel={t("match.cancel")}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
        busy={busy}
      >
        {t("stories.editor.deleteText")}
      </ConfirmDialog>
    </PageContainer>
  )
}

// Knoppenbalk van de editor
function Toolbar({ editor }) {
  const { t } = useT()
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkValue, setLinkValue] = useState("")
  const [linkError, setLinkError] = useState(false)
  const linkRange = useRef(null) // selectie op het moment van klikken op 🔗 ({ from, to })

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            h2: e.isActive("heading", { level: 2 }),
            h3: e.isActive("heading", { level: 3 }),
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            underline: e.isActive("underline"),
            bulletList: e.isActive("bulletList"),
            orderedList: e.isActive("orderedList"),
            blockquote: e.isActive("blockquote"),
            link: e.isActive("link"),
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
          }
        : {},
  })

  if (!editor) return null
  const chain = () => editor.chain().focus()

  const openLink = () => {
    const { from, to } = editor.state.selection
    linkRange.current = { from, to }
    setLinkValue(editor.getAttributes("link").href ?? "")
    setLinkError(false)
    setLinkOpen(true)
  }

  // Link zetten op precies de selectie van toen (het invoerveld had intussen de focus).
  // Geen selectie: in een bestaande link → die link aanpassen; anders het adres als link invoegen.
  const applyLink = (e) => {
    e.preventDefault()
    const value = linkValue.trim()
    const size = editor.state.doc.content.size
    const from = Math.min(linkRange.current?.from ?? 0, size)
    const to = Math.min(linkRange.current?.to ?? 0, size)
    const base = () => editor.chain().focus().setTextSelection({ from, to })

    if (!value) {
      base().extendMarkRange("link").unsetLink().run()
      setLinkOpen(false)
      return
    }
    const href = /^mailto:/i.test(value) ? value : safeWebsite(/^[a-z]+:/i.test(value) ? value : `https://${value}`)
    if (!href || !isAllowedLink(href)) {
      setLinkError(true)
      return
    }
    if (from !== to) {
      base().setLink({ href }).run()
    } else {
      editor.commands.setTextSelection({ from, to })
      if (editor.isActive("link")) {
        base().extendMarkRange("link").setLink({ href }).run()
      } else {
        base()
          .insertContent({ type: "text", text: value, marks: [{ type: "link", attrs: { href } }] })
          .unsetMark("link")
          .run()
      }
    }
    setLinkOpen(false)
  }

  const buttons = [
    { key: "h2", label: "H2", title: t("stories.editor.tools.h2"), run: () => chain().toggleHeading({ level: 2 }).run() },
    { key: "h3", label: "H3", title: t("stories.editor.tools.h3"), run: () => chain().toggleHeading({ level: 3 }).run() },
    { key: "bold", label: <strong>B</strong>, title: t("stories.editor.tools.bold"), run: () => chain().toggleBold().run() },
    { key: "italic", label: <em>I</em>, title: t("stories.editor.tools.italic"), run: () => chain().toggleItalic().run() },
    { key: "underline", label: <u>U</u>, title: t("stories.editor.tools.underline"), run: () => chain().toggleUnderline().run() },
    { key: "bulletList", label: "•", title: t("stories.editor.tools.bulletList"), run: () => chain().toggleBulletList().run() },
    { key: "orderedList", label: "1.", title: t("stories.editor.tools.orderedList"), run: () => chain().toggleOrderedList().run() },
    { key: "blockquote", label: "❝", title: t("stories.editor.tools.blockquote"), run: () => chain().toggleBlockquote().run() },
    { key: "link", label: "🔗", title: t("stories.editor.tools.link"), run: openLink },
    { key: "hr", label: "―", title: t("stories.editor.tools.hr"), run: () => chain().setHorizontalRule().run() },
    { key: "undo", label: "↶", title: t("stories.editor.tools.undo"), run: () => chain().undo().run(), disabled: !state.canUndo },
    { key: "redo", label: "↷", title: t("stories.editor.tools.redo"), run: () => chain().redo().run(), disabled: !state.canRedo },
  ]

  return (
    <div className="border-b border-line bg-surface">
      <div role="toolbar" aria-label={t("stories.editor.toolbar")} className="flex flex-wrap gap-1 p-2">
        {buttons.map((b) => (
          <button
            key={b.key}
            type="button"
            title={b.title}
            aria-label={b.title}
            aria-pressed={state[b.key] ?? undefined}
            onMouseDown={(e) => e.preventDefault()} // focus en selectie blijven in de tekst
            onClick={b.run}
            disabled={b.disabled}
            className={
              "grid h-9 min-w-9 place-items-center rounded-control px-2 text-sm transition disabled:opacity-40 " +
              (state[b.key] ? "bg-link text-on-dark" : "text-ink hover:bg-line")
            }
          >
            {b.label}
          </button>
        ))}
      </div>
      {linkOpen && (
        <form onSubmit={applyLink} className="flex flex-wrap items-center gap-2 border-t border-line p-2">
          <Input
            value={linkValue}
            onChange={(e) => setLinkValue(e.target.value)}
            placeholder="https://"
            aria-label={t("stories.editor.tools.link")}
            className="min-h-9 flex-1"
            autoFocus
          />
          <Button type="submit" size="sm">{t("stories.editor.linkApply")}</Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setLinkOpen(false)}>
            {t("match.cancel")}
          </Button>
          {linkError && <p className="basis-full text-xs text-danger">{t("stories.editor.linkInvalid")}</p>}
          <p className="basis-full text-xs text-muted">{t("stories.editor.linkHint")}</p>
        </form>
      )}
    </div>
  )
}
