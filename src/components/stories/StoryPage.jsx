import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { supabase } from "../../supabaseClient"
import { Avatar, Badge, Button, PageContainer, StatusText } from "../ui"
import { useT } from "../../i18n/LanguageProvider"
import { usePhotoUrls } from "../../photos"
import { STORY_STATUS_STYLE, authorNames, coverUrls } from "../../stories"
import StoryContent from "./StoryContent"

// Eén verhaal lezen (punt 54). Je eigen niet-gepubliceerde verhaal zie je ook, met de status en Bewerken.
export default function StoryPage({ session }) {
  const { t, formatDate } = useT()
  const { id } = useParams()
  const [story, setStory] = useState(null)
  const [author, setAuthor] = useState(null)
  const [coverUrl, setCoverUrl] = useState(null)
  const [state, setState] = useState("loading") // loading | ready | notFound | failed
  const photos = usePhotoUrls(story ? [story.author_id] : [])

  useEffect(() => {
    let cancelled = false
    setState("loading")
    const load = async () => {
      const { data, error } = await supabase.from("stories").select("*").eq("id", id).maybeSingle()
      if (cancelled) return
      if (error) {
        console.error("[STORIES] load story failed", error)
        setState("failed")
        return
      }
      if (!data) {
        setState("notFound")
        return
      }
      setStory(data)
      setState("ready")
      const [names, covers] = await Promise.all([authorNames([data.id]), coverUrls([data.cover_path])])
      if (!cancelled) {
        setAuthor(names.get(data.id) ?? null)
        setCoverUrl(covers.get(data.cover_path) ?? null)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [id])

  const back = (
    <Link to="/stories" className="text-sm font-semibold text-link hover:underline">← {t("stories.title")}</Link>
  )

  if (state === "loading") return <PageContainer><StatusText>{t("common.loading")}</StatusText></PageContainer>
  if (state !== "ready")
    return (
      <PageContainer className="space-y-4">
        {back}
        <StatusText tone="danger">{t(state === "notFound" ? "stories.notFound" : "stories.loadFailed")}</StatusText>
      </PageContainer>
    )

  const own = story.author_id === session?.user?.id

  return (
    <PageContainer className="space-y-6">
      {back}

      {own && (
        <div className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface p-3 text-sm">
          <Badge className={STORY_STATUS_STYLE[story.status]}>{t(`stories.status.${story.status}`)}</Badge>
          <span className="text-muted">{t("stories.ownStory")}</span>
          <Button as={Link} to={`/stories/${story.id}/edit`} variant="outline" size="sm" className="ml-auto">
            {t("stories.edit")}
          </Button>
        </div>
      )}

      <article className="mx-auto max-w-2xl space-y-6">
        {coverUrl && <img src={coverUrl} alt="" className="aspect-video w-full rounded-card object-cover" />}
        <header className="space-y-3">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{story.title}</h1>
          {story.intro && <p className="text-lg text-muted">{story.intro}</p>}
          <div className="flex items-center gap-3">
            <Avatar url={photos.get(story.author_id) ?? null} size="sm" alt="" />
            <div className="text-sm">
              {author && <p className="font-semibold">{author}</p>}
              {story.published_at && <p className="text-muted">{formatDate(story.published_at)}</p>}
            </div>
          </div>
        </header>
        <StoryContent doc={story.content} />
      </article>
    </PageContainer>
  )
}
