import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { supabase } from "../supabaseClient"
import { fetchPublicProfiles } from "../publicProfiles"
import { Avatar, BellIcon, Button, Dialog, StatusText } from "./ui"
import { useT } from "../i18n/LanguageProvider"
import { notificationTarget, useNotifications } from "../notifications"
import { usePhotoUrls } from "../photos"

// Belletje in de topbar met het aantal ongelezen meldingen; klik opent de lijst (popup-standaard).
export default function NotificationBell() {
  const { t } = useT()
  const notifications = useNotifications()
  const [open, setOpen] = useState(false)

  if (!notifications) return null
  const { unread } = notifications
  const badge = unread > 99 ? "99+" : String(unread)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative grid h-10 w-10 place-items-center rounded-control text-muted transition hover:bg-surface hover:text-ink"
        aria-label={unread > 0 ? t("notify.bellUnread", { n: unread }) : t("notify.bell")}
      >
        <BellIcon className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 min-w-[1.25rem] rounded-full bg-action px-1 text-center text-[11px] font-extrabold leading-5 text-ink">
            {badge}
          </span>
        )}
      </button>
      <NotificationList open={open} onClose={() => setOpen(false)} />
    </>
  )
}

function NotificationList({ open, onClose }) {
  const { t, formatDate } = useT()
  const navigate = useNavigate()
  const { items, unread, failed, markRead, markAll, reload } = useNotifications()
  const [names, setNames] = useState(new Map())  // actor_id → naam
  const [events, setEvents] = useState(new Map()) // event_id → naam
  const [stories, setStories] = useState(new Map()) // story_id → titel
  const photos = usePhotoUrls(open ? items.map((n) => n.actor_id) : [])

  // Bij openen: verversen en namen van personen en events ophalen
  useEffect(() => {
    if (open) reload()
  }, [open, reload])

  useEffect(() => {
    if (!open || items.length === 0) return
    let cancelled = false
    const actorIds = items.map((n) => n.actor_id).filter(Boolean)
    const eventIds = Array.from(new Set(items.map((n) => n.event_id).filter(Boolean)))
    const storyIds = Array.from(new Set(items.map((n) => n.story_id).filter(Boolean)))
    Promise.all([
      fetchPublicProfiles(actorIds, "first_name,last_name"),
      eventIds.length > 0
        ? supabase.from("events").select("id, name").in("id", eventIds)
        : Promise.resolve({ data: [] }),
      storyIds.length > 0
        ? supabase.from("stories").select("id, title").in("id", storyIds)
        : Promise.resolve({ data: [] }),
    ]).then(([profiles, eventsRes, storiesRes]) => {
      if (cancelled) return
      setNames(
        new Map(
          [...(profiles || new Map()).entries()].map(([id, p]) => [id, `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim()])
        )
      )
      setEvents(new Map((eventsRes.data || []).map((e) => [e.id, e.name])))
      setStories(new Map((storiesRes.data || []).map((s) => [s.id, s.title])))
    })
    return () => {
      cancelled = true
    }
  }, [open, items])

  const textOf = (n) => {
    const name = names.get(n.actor_id) || (n.actor_id ? t("notify.someone") : t("notify.admin"))
    const event = events.get(n.event_id) || t("notify.anEvent")
    if (n.type === "story_published" || n.type === "story_rejected") {
      return t(`notify.${n.type}`, { story: stories.get(n.story_id) || t("notify.aStory") })
    }
    if (n.type === "message") {
      return n.count > 1
        ? t("notify.messages", { name, count: n.count, event })
        : t("notify.message", { name, event })
    }
    return t(`notify.${n.type}`, { name, event })
  }

  const go = async (n) => {
    if (!n.is_read) await markRead([n.id])
    const target = notificationTarget(n)
    onClose()
    if (target) navigate(target)
  }

  return (
    <Dialog
      open={open}
      title={t("notify.title")}
      closeLabel={t("report.close")}
      onClose={onClose}
      actions={
        unread > 0 && (
          <Button type="button" size="sm" variant="outline" onClick={markAll}>
            {t("notify.markAll")}
          </Button>
        )
      }
      notice={failed && <StatusText tone="danger">{t("notify.loadFailed")}</StatusText>}
    >
      {items.length === 0 ? (
        <StatusText>{t("notify.empty")}</StatusText>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => go(n)}
                className={
                  "flex w-full items-start gap-3 rounded-card border px-3 py-2 text-left text-sm transition hover:border-link " +
                  (n.is_read ? "border-line bg-page text-muted" : "border-link/30 bg-link-soft text-ink")
                }
              >
                <Avatar url={photos.get(n.actor_id)} size="xs" alt="" />
                <span className="min-w-0 flex-1">
                  <span className={n.is_read ? "" : "font-semibold"}>{textOf(n)}</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {formatDate(n.updated_at, { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                </span>
                {!n.is_read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-action" aria-label={t("notify.unread")} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}
