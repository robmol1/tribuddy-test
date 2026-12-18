import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { supabase } from "./supabaseClient"

// Meldingen in de app (eigen aanvulling op de basic). De database maakt ze aan via triggers
// (From_Claude/notifications.sql); de app ververst elke minuut en bij terugkeren naar het tabblad.
const POLL_MS = 60 * 1000
const LIST_LIMIT = 30
const FIELDS = "id, type, actor_id, match_id, event_id, count, is_read, created_at, updated_at"

const NotificationsContext = createContext(null)

export function NotificationsProvider({ userId, children }) {
  const [items, setItems] = useState([])
  const [unread, setUnread] = useState(0)
  const [failed, setFailed] = useState(false)

  const reload = useCallback(async () => {
    if (!userId) return
    const list = (fields) =>
      supabase
        .from("notifications")
        .select(fields)
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .limit(LIST_LIMIT)
    const [firstListRes, countRes] = await Promise.all([
      list(`${FIELDS}, story_id`),
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("is_read", false),
    ])
    // Kolom story_id bestaat pas na stories-admin.sql (42703 = onbekende kolom): dan zonder
    const listRes = firstListRes.error?.code === "42703" ? await list(FIELDS) : firstListRes
    if (listRes.error || countRes.error) {
      console.error("[NOTIFY] load failed", listRes.error || countRes.error)
      setFailed(true)
      return
    }
    setFailed(false)
    setItems(listRes.data || [])
    setUnread(countRes.count ?? 0)
  }, [userId])

  // Elke minuut, en direct als je terugkomt naar het tabblad
  useEffect(() => {
    reload()
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") reload()
    }, POLL_MS)
    const onVisible = () => {
      if (document.visibilityState === "visible") reload()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [reload])

  const markRead = useCallback(
    async (ids) => {
      const { error } = await supabase.rpc("mark_notifications_read", { p_ids: ids })
      if (error) console.error("[NOTIFY] mark read failed", error)
      await reload()
    },
    [reload]
  )

  const markAll = useCallback(() => markRead(null), [markRead])

  // Alle meldingen van één gesprek (bij het openen van die chat)
  const markMatch = useCallback(
    async (matchId) => {
      if (!matchId) return
      // Alleen als er iets ongelezen is voor dit gesprek (scheelt een aanroep)
      if (!items.some((n) => n.match_id === matchId && !n.is_read)) return
      const { error } = await supabase.rpc("mark_match_notifications_read", { p_match: matchId })
      if (error) console.error("[NOTIFY] mark match read failed", error)
      await reload()
    },
    [items, reload]
  )

  const value = useMemo(
    () => ({ items, unread, failed, reload, markRead, markAll, markMatch }),
    [items, unread, failed, reload, markRead, markAll, markMatch]
  )

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

// Buiten de provider (bijv. niet ingelogd) geeft dit null terug
export function useNotifications() {
  return useContext(NotificationsContext)
}

// Waar een melding naartoe leidt: het verhaal (afgewezen: de editor), of de tab Buddy's of Chat van het event
export function notificationTarget(n) {
  if (n.story_id) return n.type === "story_rejected" ? `/stories/${n.story_id}/edit` : `/stories/${n.story_id}`
  if (!n.event_id) return null
  const tab = n.type === "message" ? "chat" : "buddies"
  const match = n.match_id ? `&match=${n.match_id}` : ""
  return `/events/${n.event_id}?tab=${tab}${match}`
}
