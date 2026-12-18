import { useEffect, useMemo, useState } from "react"
import { supabase } from "../../supabaseClient"
import { Button, Dialog, Field, Input, StatusText } from "../ui"
import { useT } from "../../i18n/LanguageProvider"
import { useMasterData } from "../../masterData"
import { safeWebsite } from "../../events"

// Punt 53: wedstrijden importeren uit een CSV-bestand (in Excel: Opslaan als → CSV UTF-8).
// Kolommen op naam: name, type, event_date, distance, organizer, country, city, website.
// type wordt genegeerd (de sport volgt uit de afstandscategorie).
// Nieuwe wedstrijden krijgen status draft, zichtbaar, source 'import'.
// Al aanwezig = zelfde naam + datum in de database → overgeslagen.
// Zelfde naam + datum eerder in het bestand met een andere afstand → samengevoegd tot één event met meerdere
// afstandscategorieën (velden van de eerste regel); met dezelfde afstand → overgeslagen als dubbel.

const REQUIRED_COLUMNS = ["name", "event_date", "distance"]

// Afstand in het bestand → afstandscategorie. Sleutel = waarde in kleine letters, zonder spaties,
// ¼ als 1/4 (zie distanceKey). tri_eighth, tri_quarter en tri_100: distance-categories-extra.sql.
const DISTANCE_MAP = {
  supersprint: "tri_supersprint",
  sprint: "tri_sprint",
  "1/8": "tri_eighth",
  "1/4": "tri_quarter",
  kwart: "tri_quarter",
  od: "tri_olympic",
  olympic: "tri_olympic",
  "100distance": "tri_100",
  half: "tri_middle",
  middle: "tri_middle",
  full: "tri_full",
  "140.6": "tri_full",
}

const distanceKey = (value) => value.toLowerCase().replace(/\s+/g, "").replace(/¼/g, "1/4")

const MAX_LENGTH = { name: 200, city: 100, organizer: 200, website: 500, distance: 200 }

const dupKey = (name, date) => `${String(name ?? "").trim().toLowerCase()}|${String(date ?? "").slice(0, 10)}`

// Bytes → tekst: eerst UTF-8 (CSV UTF-8), anders Windows-1252 (gewone CSV uit Excel)
function decode(buffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer)
  } catch {
    return new TextDecoder("windows-1252").decode(buffer)
  }
}

// Eenvoudige CSV-lezer: scheidingsteken ; of , (wat in de kopregel het meest voorkomt),
// velden tussen "…" met "" als aanhalingsteken, regeleinden \n of \r\n.
export function parseCsv(text) {
  const firstLine = text.split(/\r?\n/, 1)[0] || ""
  const sep = (firstLine.match(/;/g) || []).length >= (firstLine.match(/,/g) || []).length ? ";" : ","

  const rows = []
  let row = []
  let field = ""
  let inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === sep) {
      row.push(field)
      field = ""
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++
      row.push(field)
      rows.push(row)
      row = []
      field = ""
    } else {
      field += ch
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  // Helemaal lege regels weglaten
  return rows.filter((r) => r.some((v) => v.trim() !== ""))
}

// "2027-01-10" of "10-1-2027" / "10/1/2027" → "2027-01-10"; ongeldig → null
function parseDate(value) {
  const v = value.trim()
  let y, m, d
  let match = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (match) [, y, m, d] = match
  else if ((match = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) [, d, m, y] = match
  else return null
  const date = new Date(Date.UTC(+y, +m - 1, +d))
  if (date.getUTCFullYear() !== +y || date.getUTCMonth() !== +m - 1 || date.getUTCDate() !== +d) return null
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
}

// Rijen controleren → { fileError } of { ready, merged, duplicates, errors }
function analyse(rows, { countryLookup, existingKeys }) {
  if (rows.length < 2) return { fileError: "empty" }
  const header = rows[0].map((h) => h.trim().toLowerCase())
  const missing = REQUIRED_COLUMNS.filter((c) => !header.includes(c))
  if (missing.length > 0) return { fileError: "columns", missing }

  const col = (cells, name) => {
    const i = header.indexOf(name)
    return i === -1 ? "" : (cells[i] ?? "").trim()
  }

  const existing = new Set(existingKeys)
  const readyByKey = new Map() // naam + datum → item in ready (om regels samen te voegen)
  const ready = []
  const merged = []
  const duplicates = []
  const errors = []

  rows.slice(1).forEach((cells, index) => {
    const line = index + 2 // regelnummer in het bestand (kopregel = 1)
    const raw = {
      name: col(cells, "name"),
      event_date: col(cells, "event_date"),
      distance: col(cells, "distance"),
      organizer: col(cells, "organizer"),
      country: col(cells, "country"),
      city: col(cells, "city"),
      website: col(cells, "website"),
    }
    const problems = []

    if (!raw.name) problems.push({ key: "name" })
    const date = parseDate(raw.event_date)
    if (!date) problems.push({ key: "date", value: raw.event_date })
    const category = DISTANCE_MAP[distanceKey(raw.distance)]
    if (!category) problems.push({ key: "distance", value: raw.distance })
    let country = null
    if (raw.country) {
      country = countryLookup.get(raw.country.toLowerCase()) || null
      if (!country) problems.push({ key: "country", value: raw.country })
    }
    let website = null
    if (raw.website) {
      website = safeWebsite(raw.website)
      if (!website) problems.push({ key: "website", value: raw.website })
    }
    for (const [field, max] of Object.entries(MAX_LENGTH)) {
      if (raw[field].length > max) problems.push({ key: "tooLong", value: field })
    }

    if (problems.length > 0) {
      errors.push({ line, name: raw.name, problems })
      return
    }

    const key = dupKey(raw.name, date)
    if (existing.has(key)) {
      duplicates.push({ line, name: raw.name, date })
      return
    }
    const earlier = readyByKey.get(key)
    if (earlier) {
      if (earlier.categories.includes(category)) {
        duplicates.push({ line, name: raw.name, date })
      } else {
        earlier.categories.push(category)
        earlier.payload.distance = [earlier.payload.distance, raw.distance].filter(Boolean).join(", ")
        merged.push({ line, name: raw.name, date, distance: raw.distance, intoLine: earlier.line })
      }
      return
    }

    const item = {
      line,
      categories: [category],
      payload: {
        name: raw.name,
        event_date: date,
        city: raw.city || null,
        country,
        organizer: raw.organizer || null,
        website,
        distance: raw.distance || null,
        status: "draft",
        is_visible: true,
        source: "import",
      },
    }
    readyByKey.set(key, item)
    ready.push(item)
  })

  return { ready, merged, duplicates, errors }
}

export default function AdminEventsImport({ open, events, onClose, onChanged }) {
  const { t, formatDate } = useT()
  const { all, reload } = useMasterData()

  const [fileName, setFileName] = useState("")
  const [rows, setRows] = useState(null) // geparste CSV-regels
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null) // { tone, text }

  // Bij openen: alles leeg en de stamtabellen opnieuw laden (bijv. na het toevoegen van landen)
  useEffect(() => {
    if (!open) return
    setFileName("")
    setRows(null)
    setMessage(null)
    setBusy(false)
    reload()
  }, [open, reload])

  // Land herkennen op code, Engelse of Nederlandse naam
  const countryLookup = useMemo(() => {
    const map = new Map()
    for (const c of all("countries")) {
      map.set(c.code.toLowerCase(), c.code)
      if (c.label_en) map.set(c.label_en.toLowerCase(), c.code)
      if (c.label_nl) map.set(c.label_nl.toLowerCase(), c.code)
    }
    return map
  }, [all])

  const result = useMemo(() => {
    if (!rows) return null
    const existingKeys = events.map((ev) => dupKey(ev.name, ev.event_date))
    return analyse(rows, { countryLookup, existingKeys })
  }, [rows, events, countryLookup])

  const pickFile = async (e) => {
    const file = e.target.files?.[0]
    setMessage(null)
    setRows(null)
    setFileName(file?.name ?? "")
    if (!file) return
    try {
      setRows(parseCsv(decode(await file.arrayBuffer())))
    } catch (error) {
      console.error("[ADMIN] read import file failed", error)
      setMessage({ tone: "danger", text: t("admin.events.import.readFailed") })
    }
  }

  const runImport = async () => {
    const ready = result?.ready || []
    if (ready.length === 0) return
    setBusy(true)
    setMessage(null)

    // 1. De events zelf
    const { data, error } = await supabase
      .from("events")
      .insert(ready.map((r) => r.payload))
      .select("id, name, event_date")
    if (error) {
      console.error("[ADMIN] import events failed", error)
      setMessage({
        tone: "danger",
        text: t(error.code === "42501" ? "admin.md.errorNoRights" : "admin.events.import.failed"),
      })
      setBusy(false)
      return
    }

    // 2. Afstandscategorieën koppelen (op naam + datum, niet op volgorde)
    const idByKey = new Map(data.map((ev) => [dupKey(ev.name, ev.event_date), ev.id]))
    const links = ready.flatMap((r) => {
      const event_id = idByKey.get(dupKey(r.payload.name, r.payload.event_date))
      return event_id ? r.categories.map((category_code) => ({ event_id, category_code })) : []
    })
    const { error: linkError } = await supabase.from("event_distance_categories").insert(links)

    setBusy(false)
    await onChanged()
    setRows(null)
    setFileName("")
    if (linkError) {
      console.error("[ADMIN] import categories failed", linkError)
      setMessage({ tone: "danger", text: t("admin.events.import.categoriesFailed", { count: data.length }) })
    } else {
      setMessage({ tone: "success", text: t("admin.events.import.done", { count: data.length }) })
    }
  }

  const problemText = (p) => t(`admin.events.import.problem.${p.key}`, { value: p.value ?? "" })
  const readyCount = result?.ready?.length ?? 0

  return (
    <Dialog
      open={open}
      title={t("admin.events.import.title")}
      closeLabel={t("report.close")}
      onClose={onClose}
      actions={
        readyCount > 0 && (
          <Button type="button" size="sm" onClick={runImport} disabled={busy}>
            {t("admin.events.import.run", { count: readyCount })}
          </Button>
        )
      }
      notice={message && <StatusText tone={message.tone}>{message.text}</StatusText>}
    >
      <div className="space-y-4">
        <p className="text-sm text-muted">{t("admin.events.import.intro")}</p>

        <Field label={t("admin.events.import.file")} hint={fileName || null}>
          <Input type="file" accept=".csv,text/csv" onChange={pickFile} disabled={busy} className="py-2" />
        </Field>

        {result?.fileError === "empty" && (
          <StatusText tone="danger">{t("admin.events.import.fileEmpty")}</StatusText>
        )}
        {result?.fileError === "columns" && (
          <StatusText tone="danger">
            {t("admin.events.import.fileColumns", { columns: result.missing.join(", ") })}
          </StatusText>
        )}

        {result && !result.fileError && (
          <div className="space-y-3">
            <ul className="space-y-1 text-sm">
              <li className="font-semibold">{t("admin.events.import.countReady", { count: readyCount })}</li>
              {result.merged.length > 0 && (
                <li>{t("admin.events.import.countMerged", { count: result.merged.length })}</li>
              )}
              <li>{t("admin.events.import.countDuplicates", { count: result.duplicates.length })}</li>
              <li className={result.errors.length > 0 ? "text-danger" : ""}>
                {t("admin.events.import.countErrors", { count: result.errors.length })}
              </li>
            </ul>

            {result.errors.length > 0 && (
              <details open className="rounded-card border border-line bg-surface p-3 text-sm">
                <summary className="cursor-pointer font-semibold">{t("admin.events.import.errorsTitle")}</summary>
                <ul className="mt-2 space-y-1">
                  {result.errors.map((e) => (
                    <li key={e.line}>
                      <span className="font-semibold">{t("admin.events.import.line", { line: e.line })}</span>
                      {e.name ? ` · ${e.name}` : ""}: {e.problems.map(problemText).join("; ")}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {result.merged.length > 0 && (
              <details className="rounded-card border border-line bg-surface p-3 text-sm">
                <summary className="cursor-pointer font-semibold">{t("admin.events.import.mergedTitle")}</summary>
                <ul className="mt-2 space-y-1">
                  {result.merged.map((m) => (
                    <li key={m.line}>
                      {t("admin.events.import.line", { line: m.line })} · {m.name} · {m.distance}:{" "}
                      {t("admin.events.import.mergedInto", { line: m.intoLine })}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {result.duplicates.length > 0 && (
              <details className="rounded-card border border-line bg-surface p-3 text-sm">
                <summary className="cursor-pointer font-semibold">{t("admin.events.import.duplicatesTitle")}</summary>
                <ul className="mt-2 space-y-1">
                  {result.duplicates.map((d) => (
                    <li key={d.line}>
                      {t("admin.events.import.line", { line: d.line })} · {d.name} · {formatDate(d.date)}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {readyCount > 0 && (
              <details className="rounded-card border border-line bg-surface p-3 text-sm">
                <summary className="cursor-pointer font-semibold">{t("admin.events.import.readyTitle")}</summary>
                <ul className="mt-2 space-y-1">
                  {result.ready.map((r) => (
                    <li key={r.line}>
                      {r.payload.name} · {formatDate(r.payload.event_date)} · {r.payload.distance}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </div>
    </Dialog>
  )
}
