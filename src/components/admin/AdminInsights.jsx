import { useEffect, useMemo, useState } from "react"
import { supabase } from "../../supabaseClient"
import { Card, Field, Input, Select, StatusText } from "../ui"
import { useT } from "../../i18n/LanguageProvider"
import { todayKey } from "../../events"

// Tab Inzicht (punt 13). Cijfers via admin_usage_totals / _series / _events (usage-stats.sql), alleen voor beheerders.
// Grafieken: vier kleine staafgrafieken (één reeks per grafiek, één as), omdat de reeksen sterk in grootte verschillen.

const PRESETS = ["4w", "12w", "12m", "year", "custom"]
const BUCKETS = ["auto", "day", "week", "month"]

// "YYYY-MM-DD" ± dagen/maanden, in lokale tijd
function shiftKey(key, { days = 0, months = 0 }) {
  const [y, m, d] = key.split("-").map(Number)
  const date = new Date(y, m - 1 + months, d + days)
  const pad = (n) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function presetRange(preset) {
  const today = todayKey()
  switch (preset) {
    case "4w": return { from: shiftKey(today, { days: -27 }), to: today }
    case "12w": return { from: shiftKey(today, { days: -83 }), to: today }
    case "12m": return { from: shiftKey(shiftKey(today, { months: -12 }), { days: 1 }), to: today }
    case "year": return { from: `${today.slice(0, 4)}-01-01`, to: today }
    default: return null
  }
}

// Automatische indeling: kort → per dag, middel → per week, lang → per maand
function autoBucket(from, to) {
  const days = (new Date(to) - new Date(from)) / 86400000 + 1
  if (days <= 31) return "day"
  if (days <= 190) return "week"
  return "month"
}

export default function AdminInsights() {
  const { t, formatDate } = useT()
  const [preset, setPreset] = useState("12w")
  const [range, setRange] = useState(presetRange("12w"))
  const [bucketChoice, setBucketChoice] = useState("auto")

  const [totals, setTotals] = useState(null)
  const [series, setSeries] = useState([])
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  const validRange = range.from && range.to && range.from <= range.to
  const bucket = bucketChoice === "auto" && validRange ? autoBucket(range.from, range.to) : bucketChoice

  useEffect(() => {
    if (!validRange || bucket === "auto") return
    let cancelled = false
    setLoading(true)
    const params = { p_from: range.from, p_to: range.to }
    Promise.all([
      supabase.rpc("admin_usage_totals", params),
      supabase.rpc("admin_usage_series", { ...params, p_bucket: bucket }),
      supabase.rpc("admin_usage_events", params),
    ]).then(([totalsRes, seriesRes, eventsRes]) => {
      if (cancelled) return
      const error = totalsRes.error || seriesRes.error || eventsRes.error
      if (error) {
        console.error("[ADMIN] usage stats failed", error)
        setFailed(true)
      } else {
        setFailed(false)
        setTotals(totalsRes.data?.[0] ?? null)
        setSeries(seriesRes.data || [])
        setEvents(eventsRes.data || [])
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [range.from, range.to, bucket, validRange])

  const choosePreset = (value) => {
    setPreset(value)
    const r = presetRange(value)
    if (r) setRange(r)
  }

  const setDate = (key) => (e) => {
    setPreset("custom")
    setRange((prev) => ({ ...prev, [key]: e.target.value }))
  }

  // Label van een periode-vak in de grafiek
  const bucketLabel = (start) => {
    if (bucket === "month") return formatDate(start, { month: "short", year: "numeric" })
    if (bucket === "week") return t("admin.insights.weekOf", { date: formatDate(start, { day: "numeric", month: "short" }) })
    return formatDate(start, { day: "numeric", month: "short" })
  }

  const charts = useMemo(
    () =>
      ["users", "requests", "accepted", "messages"].map((key) => ({
        key,
        data: series.map((row) => ({ label: bucketLabel(row.bucket_start), value: Number(row[key]) || 0 })),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- bucketLabel hangt alleen af van bucket en taal
    [series, bucket, t]
  )

  const n = (v) => Number(v ?? 0).toLocaleString()

  const tiles = totals && [
    ["users", totals.users_new, totals.users_total],
    ["participations", totals.participations_new, totals.participations_total],
    ["requests", totals.requests_new, totals.requests_total],
    ["accepted", totals.accepted_new, totals.accepted_total],
    ["messages", totals.messages_new, totals.messages_total],
    ["reports", totals.reports_new, totals.reports_total, totals.reports_open],
    ["contact", totals.contact_new, totals.contact_total, totals.contact_open],
  ]

  return (
    <div className="space-y-6">
      {/* Filters in één rij boven de cijfers */}
      <Card variant="muted" className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t("admin.insights.period")}>
          <Select value={preset} onChange={(e) => choosePreset(e.target.value)}>
            {PRESETS.map((p) => (
              <option key={p} value={p}>{t(`admin.insights.preset.${p}`)}</option>
            ))}
          </Select>
        </Field>
        <Field label={t("events.filterFrom")}>
          <Input type="date" value={range.from} max={range.to || undefined} onChange={setDate("from")} />
        </Field>
        <Field label={t("events.filterTo")}>
          <Input type="date" value={range.to} min={range.from || undefined} onChange={setDate("to")} />
        </Field>
        <Field label={t("admin.insights.bucket")}>
          <Select value={bucketChoice} onChange={(e) => setBucketChoice(e.target.value)}>
            {BUCKETS.map((b) => (
              <option key={b} value={b}>
                {b === "auto"
                  ? t("admin.insights.bucketAuto", { bucket: t(`admin.insights.bucketName.${validRange ? autoBucket(range.from, range.to) : "week"}`) })
                  : t(`admin.insights.bucketName.${b}`)}
              </option>
            ))}
          </Select>
        </Field>
      </Card>

      {!validRange && <StatusText tone="danger">{t("admin.insights.invalidRange")}</StatusText>}
      {validRange && loading && !totals && <StatusText>{t("common.loading")}</StatusText>}
      {failed && <StatusText tone="danger">{t("admin.insights.loadFailed")}</StatusText>}

      {validRange && totals && !failed && (
        <div className={loading ? "space-y-8 opacity-60 transition" : "space-y-8 transition"}>
          {/* Kerncijfers in de periode, met totaal aller tijden */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold">{t("admin.insights.tilesTitle")}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {tiles.map(([key, inPeriod, total, open]) => (
                <Card key={key} className="space-y-1 p-4">
                  <p className="text-xs font-semibold text-muted">{t(`admin.insights.tile.${key}`)}</p>
                  <p className="text-3xl font-extrabold tracking-tight text-ink">{n(inPeriod)}</p>
                  <p className="text-xs text-muted">
                    {t("admin.insights.allTime", { n: n(total) })}
                    {open !== undefined && ` · ${t("admin.insights.openNow", { n: n(open) })}`}
                  </p>
                </Card>
              ))}
            </div>
          </section>

          {/* Verloop: kleine grafieken, elk één reeks */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold">{t("admin.insights.trendTitle")}</h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {charts.map((c) => (
                <BarChart key={c.key} title={t(`admin.insights.series.${c.key}`)} data={c.data} />
              ))}
            </div>
          </section>

          {/* Uitval (stand van nu) */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold">{t("admin.insights.dropoutTitle")}</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                ["deleted", totals.users_deleted],
                ["suspended", totals.users_suspended],
                ["neverJoined", totals.users_never_joined],
              ].map(([key, value]) => (
                <Card key={key} className="space-y-1 p-4">
                  <p className="text-xs font-semibold text-muted">{t(`admin.insights.dropout.${key}`)}</p>
                  <p className="text-3xl font-extrabold tracking-tight text-ink">{n(value)}</p>
                </Card>
              ))}
            </div>
            <p className="text-xs text-muted">{t("admin.insights.dropoutNote")}</p>
          </section>

          {/* Per wedstrijd */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold">{t("admin.insights.eventsTitle")}</h2>
            {events.length === 0 ? (
              <StatusText>{t("admin.insights.eventsEmpty")}</StatusText>
            ) : (
              <div className="overflow-x-auto rounded-card border border-line">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="bg-surface text-xs text-muted">
                    <tr>
                      <th className="px-3 py-2 font-semibold">{t("admin.insights.col.event")}</th>
                      <th className="px-3 py-2 font-semibold">{t("event.date")}</th>
                      {["participants", "buddySeekers", "requests", "accepted"].map((k) => (
                        <th key={k} className="px-3 py-2 text-right font-semibold">{t(`admin.insights.col.${k}`)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {events.map((ev) => (
                      <tr key={ev.event_id} className="border-t border-line">
                        <td className="px-3 py-2 font-semibold">
                          {ev.name}
                          {ev.status !== "published" && (
                            <span className="ml-2 text-xs font-normal text-muted">({t(`admin.events.filter.${ev.status}`)})</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">{formatDate(ev.event_date)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{n(ev.participants)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{n(ev.buddy_seekers)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{n(ev.requests)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{n(ev.accepted)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <p className="text-xs text-muted">{t("admin.insights.acceptedNote")}</p>
        </div>
      )}
    </div>
  )
}

// Kleine staafgrafiek met één reeks: dunne staven, afgeronde bovenkant, 2px tussenruimte,
// rustige as, tooltip bij hover/focus en een verborgen tabel voor schermlezers.
function BarChart({ title, data }) {
  const { t } = useT()
  const [active, setActive] = useState(null)

  const W = 480
  const H = 140
  const PAD_L = 28
  const PAD_B = 18
  const PAD_T = 8
  const plotW = W - PAD_L
  const plotH = H - PAD_B - PAD_T
  const max = Math.max(1, ...data.map((d) => d.value))
  const slot = data.length > 0 ? plotW / data.length : plotW
  const barW = Math.max(2, Math.min(28, slot - 2))
  const total = data.reduce((sum, d) => sum + d.value, 0)

  const y = (v) => PAD_T + plotH - (v / max) * plotH
  const hovered = active !== null ? data[active] : null

  return (
    <Card className="space-y-2 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-bold">{title}</h3>
        <span className="text-xs text-muted">{t("admin.insights.chartTotal", { n: total.toLocaleString() })}</span>
      </div>

      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={title}>
          {/* Rustige hulplijnen: 0 en max */}
          <line x1={PAD_L} x2={W} y1={y(0)} y2={y(0)} className="stroke-line" strokeWidth="1" />
          <line x1={PAD_L} x2={W} y1={y(max)} y2={y(max)} className="stroke-line" strokeWidth="1" strokeDasharray="2 4" />
          <text x={PAD_L - 6} y={y(max) + 4} textAnchor="end" className="fill-muted text-[10px]">{max}</text>
          <text x={PAD_L - 6} y={y(0) + 4} textAnchor="end" className="fill-muted text-[10px]">0</text>

          {data.map((d, i) => {
            const x = PAD_L + i * slot + (slot - barW) / 2
            const h = Math.max(0, y(0) - y(d.value))
            const r = Math.min(4, barW / 2, h)
            return (
              <g key={i}>
                {/* Staaf met afgeronde bovenkant, vast op de basislijn */}
                {d.value > 0 && (
                  <path
                    d={`M${x},${y(0)} V${y(d.value) + r} Q${x},${y(d.value)} ${x + r},${y(d.value)} H${x + barW - r} Q${x + barW},${y(d.value)} ${x + barW},${y(d.value) + r} V${y(0)} Z`}
                    className={active === i ? "fill-navy" : "fill-link"}
                  />
                )}
                {/* Raakvlak groter dan de staaf */}
                <rect
                  x={PAD_L + i * slot}
                  y={PAD_T}
                  width={slot}
                  height={plotH}
                  fill="transparent"
                  tabIndex={0}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  aria-label={`${d.label}: ${d.value}`}
                />
              </g>
            )
          })}

          {/* Alleen eerste en laatste label op de x-as */}
          {data.length > 0 && (
            <>
              <text x={PAD_L} y={H - 4} className="fill-muted text-[10px]">{data[0].label}</text>
              {data.length > 1 && (
                <text x={W} y={H - 4} textAnchor="end" className="fill-muted text-[10px]">{data[data.length - 1].label}</text>
              )}
            </>
          )}
        </svg>

        {hovered && (
          <div
            className="pointer-events-none absolute top-0 rounded-control border border-line bg-page px-2 py-1 text-xs shadow"
            style={{
              left: `${((PAD_L + active * slot + slot / 2) / W) * 100}%`,
              transform: active > data.length / 2 ? "translateX(-100%)" : "none",
            }}
          >
            <span className="text-muted">{hovered.label}</span>{" "}
            <span className="font-bold text-ink">{hovered.value.toLocaleString()}</span>
          </div>
        )}
      </div>

      {/* Tabelweergave voor schermlezers */}
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {data.map((d, i) => (
            <tr key={i}><th scope="row">{d.label}</th><td>{d.value}</td></tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}
