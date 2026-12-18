import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { supabase } from "../../supabaseClient"
import { Button, PageContainer, StatusText } from "../ui"
import { useT } from "../../i18n/LanguageProvider"
import { authorNames, coverUrls } from "../../stories"
import StoryContent from "./StoryContent"

// Openbare leespagina (punt 54, stap 3) voor bezoekers zonder account. Alleen gepubliceerde, uitgelichte
// verhalen zijn zo te lezen (toegangsregel in stories.sql); andere verhalen geven "log in om te lezen".
// Geen profielfoto: die is alleen voor ingelogde leden.
export default function PublicStoryPage() {
  const { t, formatDate } = useT()
  const { id } = useParams()
  const [story, setStory] = useState(null)
  const [author, setAuthor] = useState(null)
  const [coverUrl, setCoverUrl] = useState(null)
  const [state, setState] = useState("loading") // loading | ready | notFound | failed

  useEffect(() => {
    let cancelled = false
    setState("loading")
    const load = async () => {
      const { data, error } = await supabase
        .from("stories")
        .select("id, title, intro, content, cover_path, published_at")
        .eq("id", id)
        .maybeSingle()
      if (cancelled) return
      if (error) {
        console.error("[STORIES] load public story failed", error)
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
    <Link to="/#verhalen" className="text-sm font-semibold text-link hover:underline">← {t("stories.public.back")}</Link>
  )

  if (state === "loading") return <PageContainer><StatusText>{t("common.loading")}</StatusText></PageContainer>
  if (state !== "ready")
    return (
      <PageContainer className="space-y-4">
        {back}
        <StatusText tone={state === "failed" ? "danger" : "info"}>
          {t(state === "failed" ? "stories.loadFailed" : "stories.public.loginToRead")}
        </StatusText>
        {state === "notFound" && <Button as={Link} to="/login" size="sm">{t("landing.nav.login")}</Button>}
      </PageContainer>
    )

  return (
    <PageContainer className="space-y-6">
      {back}
      <article className="mx-auto max-w-2xl space-y-6">
        {coverUrl && <img src={coverUrl} alt="" className="aspect-video w-full rounded-card object-cover" />}
        <header className="space-y-3">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{story.title}</h1>
          {story.intro && <p className="text-lg text-muted">{story.intro}</p>}
          <p className="text-sm">
            {author && <span className="font-semibold">{author}</span>}
            {author && story.published_at && <span className="text-muted"> · </span>}
            {story.published_at && <span className="text-muted">{formatDate(story.published_at)}</span>}
          </p>
        </header>
        <StoryContent doc={story.content} />

        {/* Uitnodiging om lid te worden */}
        <aside className="rounded-card bg-navy p-6 text-on-dark">
          <h2 className="text-xl font-bold">{t("stories.public.ctaTitle")}</h2>
          <p className="mt-2 text-sm text-on-dark-muted">{t("stories.public.ctaText")}</p>
          <Button as={Link} to="/login" size="sm" className="mt-4">{t("landing.finish.cta")} →</Button>
        </aside>
      </article>
    </PageContainer>
  )
}
