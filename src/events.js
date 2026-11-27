// Hulpjes voor wedstrijden (events), gedeeld door de lijst, de detailpagina, Mijn events en het beheer.

// Status van een wedstrijd (zie From_Claude/oud/admin-events.sql)
export const EVENT_STATUSES = ["draft", "published", "cancelled"]

// Vandaag als "YYYY-MM-DD" in lokale tijd (vandaag telt als komend)
export function todayKey() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function isPast(eventDate) {
  return String(eventDate ?? "").slice(0, 10) < todayKey()
}

// "Plaats, Land" met de landnaam uit de stamtabel; lege delen vallen weg
// label = useMasterData().label
export function eventLocation(event, label) {
  return [event?.city, label("countries", event?.country)].filter(Boolean).join(", ")
}

// Alleen http(s)-links toestaan; bijvoorbeeld javascript: wordt geweigerd.
export function safeWebsite(value) {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null
  } catch {
    return null
  }
}
