import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { supabase } from "../../supabaseClient"
import { Button, EmptyState, PageContainer, StatusText } from "../ui"
import { useT } from "../../i18n/LanguageProvider"
import { authorNames, coverUrls } from "../../stories"

// Alle gepubliceerde verhalen (punt 54), nieuwste eerst
export default function StoriesList() {
  const { t, formatDate } = useT()
  const [stories, setStories] = useState(null)
  const [names, setNames] = useState(new Map())
  const [covers, setCovers] = useState(new Map())
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const { data, error } = await supabase
        .from("stories")
        .select("id, title, intro, cover_path, published_at, is_featured")
        .eq("status", "published")
        .order("published_at", { ascending: false })
      if (cancelled) return
      if (error) {
        console.error("[STORIES] load list failed", error)
        setLoadFailed(true)
        return
      }
      setStories(data || [])
      const [n, c] = await Promise.all([
        authorNames((data || []).map((s) => s.id)),
        coverUrls((data || []).map((s) => s.cover_path)),
      ])
      if (!cancelled) {
        setNames(n)
        setCovers(c)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <PageContainer className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">{t("stories.title")}</h1>
        <Button as={Link} to="/stories/mine" variant="outline" size="sm">{t("stories.mine.title")}</Button>
      </div>
      <p className="text-sm text-muted">{t("stories.intro")}</p>

      {loadFailed && <StatusText tone="danger">{t("stories.loadFailed")}</StatusText>}
      {!loadFailed && !stories && <StatusText>{t("common.loading")}</StatusText>}
      {stories && stories.length === 0 && (
        <EmptyState
          title={t("stories.empty")}
          action={<Button as={Link} to="/stories/new" size="sm">{t("stories.mine.new")}</Button>}
        >
          {t("stories.emptyText")}
        </EmptyState>
      )}

      {stories && stories.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {stories.map((s) => (
            <li key={s.id}>
              <Link
                to={`/stories/${s.id}`}
                className="flex h-full flex-col overflow-hidden rounded-card border border-line bg-page transition hover:-translate-y-0.5 hover:border-link"
              >
                {covers.get(s.cover_path) ? (
                  <img src={covers.get(s.cover_path)} alt="" className="aspect-video w-full object-cover" loading="lazy" />
                ) : (
                  <div className="aspect-video w-full bg-feature" aria-hidden="true" />
                )}
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs font-extrabold uppercase tracking-widest text-link">
                    {[formatDate(s.published_at), names.get(s.id)].filter(Boolean).join(" · ")}
                  </p>
                  <h2 className="mt-1 text-lg font-bold">{s.title}</h2>
                  {s.intro && <p className="mt-1 text-sm text-muted">{s.intro}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  )
}
