import { supabase } from "./supabaseClient"
import { fetchPublicProfiles } from "./publicProfiles"
import { buddyIdOf } from "./matches"

// Mijn buddy's over alle wedstrijden heen (Home en Racebuddy, dashboard-voorstel H1).
// Alleen openstaande en geaccepteerde matches. Matches met iemand wiens profiel je niet (meer) mag zien
// (verborgen, verwijderd, geschorst) vallen weg, net als in de buddylijst per wedstrijd.
// Geeft { incoming, outgoing, buddies } terug (elk [{ match, buddyId, name, event }]) of null bij een fout.
export async function loadMyBuddies(userId) {
  const { data: matches, error } = await supabase
    .from("matches")
    .select("id, user1_id, user2_id, event_id, status")
    .or(`user1_id.eq.${userId},user2_id.eq.${userId}`)
    .in("status", ["pending", "accepted"])
  if (error) {
    console.error("[BUDDIES] load matches failed", error)
    return null
  }
  if (!matches || matches.length === 0) return { incoming: [], outgoing: [], buddies: [] }

  const buddyIds = matches.map((m) => buddyIdOf(m, userId))
  const eventIds = Array.from(new Set(matches.map((m) => m.event_id).filter(Boolean)))
  const [profiles, eventsRes] = await Promise.all([
    fetchPublicProfiles(buddyIds, "first_name,last_name"),
    supabase.from("events").select("id, name, event_date").in("id", eventIds),
  ])
  if (!profiles || eventsRes.error) {
    if (eventsRes.error) console.error("[BUDDIES] load events failed", eventsRes.error)
    return null
  }
  const events = new Map((eventsRes.data || []).map((e) => [e.id, e]))

  const rows = matches
    .map((match) => {
      const buddyId = buddyIdOf(match, userId)
      const p = profiles.get(buddyId)
      if (!p) return null
      return {
        match,
        buddyId,
        name: `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim(),
        event: events.get(match.event_id) ?? null,
      }
    })
    .filter(Boolean)
    .sort((a, b) => String(a.event?.event_date ?? "").localeCompare(String(b.event?.event_date ?? "")))

  return {
    incoming: rows.filter((r) => r.match.status === "pending" && r.match.user2_id === userId),
    outgoing: rows.filter((r) => r.match.status === "pending" && r.match.user1_id === userId),
    buddies: rows.filter((r) => r.match.status === "accepted"),
  }
}

// Link naar de buddy (tab Buddy's van de wedstrijd, met de match geopend)
export const buddyLink = (row) => `/events/${row.match.event_id}?tab=buddies&match=${row.match.id}`
