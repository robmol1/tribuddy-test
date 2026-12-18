import { useEffect, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { supabase } from "../../supabaseClient"
import { Badge, Button, EmptyState, ListCard, PageContainer, StatusText } from "../ui"
import { useT } from "../../i18n/LanguageProvider"
import { STORY_STATUS_STYLE } from "../../stories"

// Mijn verhalen (punt 54): eigen verhalen met hun status, nieuwste wijziging eerst
export default function MyStories({ session }) {
  const { t, formatDate } = useT()
  const location = useLocation()
  const notice = location.state?.notice // "submitted" of "deleted" (na de editor)
  const userId = session?.user?.id
  const [stories, setStories] = useState(null)
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    supabase
      .from("stories")
      .select("id, title, status, updated_at, published_at, admin_note")
      .eq("author_id", userId)
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          console.error("[STORIES] load own failed", error)
          setLoadFailed(true)
          return
        }
        setStories(data || [])
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  return (
    <PageContainer className="space-y-6">
      <Link to="/stories" className="text-sm font-semibold text-link hover:underline">← {t("stories.title")}</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">{t("stories.mine.title")}</h1>
        <Button as={Link} to="/stories/new" size="sm">{t("stories.mine.new")}</Button>
      </div>
      <p className="text-sm text-muted">{t("stories.mine.intro")}</p>

      {notice && <StatusText tone="success">{t(`stories.mine.notice.${notice}`)}</StatusText>}
      {loadFailed && <StatusText tone="danger">{t("stories.loadFailed")}</StatusText>}
      {!loadFailed && !stories && <StatusText>{t("common.loading")}</StatusText>}
      {stories && stories.length === 0 && (
        <EmptyState title={t("stories.mine.empty")}>{t("stories.mine.emptyText")}</EmptyState>
      )}

      {stories?.map((s) => (
        <ListCard
          key={s.id}
          title={
            <Link to={`/stories/${s.id}/edit`} className="text-left hover:text-link hover:underline">
              {s.title}
            </Link>
          }
          meta={t("stories.mine.updated", { date: formatDate(s.updated_at) })}
        >
          <Badge className={STORY_STATUS_STYLE[s.status]}>{t(`stories.status.${s.status}`)}</Badge>
          <Link to={`/stories/${s.id}`} className="text-xs font-semibold text-link hover:underline">
            {t("stories.mine.view")}
          </Link>
        </ListCard>
      ))}
    </PageContainer>
  )
}
