import { useEffect, useState } from "react"
import { useLocation } from "react-router-dom"
import { supabase } from "../supabaseClient"
import { Button, Card, EmptyState, Field, Input, PageContainer, Select, StatusText, Textarea } from "./ui"
import { useT } from "../i18n/LanguageProvider"

// Hulp (punt 12): korte uitleg, FAQ en contactformulier. Ook bereikbaar zonder inloggen.
// FAQ en onderwerpen komen uit de database (help-contact.sql); daarom hier zelf geladen
// (MasterDataProvider is er alleen voor ingelogde gebruikers).

// Tekst in de huidige taal, anders de andere taal
const pick = (row, field, lang) => row?.[`${field}_${lang}`] || row?.[`${field}_nl`] || row?.[`${field}_en`] || ""

const EMPTY_FORM = { topic: "", name: "", email: "", message: "", website: "" } // website = honeypot

export default function HelpPage({ session }) {
  const { t, lang } = useT()
  const location = useLocation()
  const sessionEmail = session?.user?.email ?? ""

  const [faq, setFaq] = useState([])
  const [topics, setTopics] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)

  const [form, setForm] = useState({ ...EMPTY_FORM, email: sessionEmail })
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null) // "sent" | "rateLimited" | "failed"

  useEffect(() => {
    let cancelled = false
    Promise.all([
      supabase.from("faq_items").select("*").eq("is_active", true).order("sort_order"),
      supabase.from("contact_topics").select("*").eq("is_active", true).order("sort_order"),
    ]).then(([faqRes, topicsRes]) => {
      if (cancelled) return
      if (faqRes.error || topicsRes.error) {
        console.error("[HELP] load failed", faqRes.error || topicsRes.error)
        setLoadFailed(true)
      }
      setFaq(faqRes.data || [])
      setTopics(topicsRes.data || [])
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // /help#contact → naar het formulier scrollen zodra de pagina geladen is
  useEffect(() => {
    if (!loading && location.hash) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "smooth" })
    }
  }, [loading, location.hash])

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setResult(null)

    // Honeypot ingevuld → waarschijnlijk een bot: doen alsof het gelukt is, niets versturen
    if (form.website) {
      setResult("sent")
      return
    }

    setBusy(true)
    const { error } = await supabase.from("contact_messages").insert({
      topic_code: form.topic,
      name: form.name.trim() || null,
      email: form.email.trim(),
      message: form.message.trim(),
      lang,
    })
    setBusy(false)

    if (error) {
      console.error("[HELP] contact failed", error)
      setResult(error.code === "P0429" ? "rateLimited" : "failed")
      return
    }
    setResult("sent")
    setForm({ ...EMPTY_FORM, email: sessionEmail })
  }

  return (
    <PageContainer className="space-y-10 py-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight">{t("help.title")}</h1>
        <p className="text-sm text-muted">{t("help.intro")}</p>
      </header>

      {/* Hoe werkt het */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold">{t("help.howTitle")}</h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <li key={n}>
              <Card className="h-full space-y-1 p-5">
                <p className="text-xs font-extrabold uppercase tracking-widest text-link">{t("help.step", { n })}</p>
                <h3 className="font-bold">{t(`help.step${n}Title`)}</h3>
                <p className="text-sm text-muted">{t(`help.step${n}Text`)}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* FAQ */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold">{t("help.faqTitle")}</h2>
        {loading && <StatusText>{t("common.loading")}</StatusText>}
        {!loading && loadFailed && <StatusText tone="danger">{t("help.loadFailed")}</StatusText>}
        {!loading && !loadFailed && faq.length === 0 && <EmptyState title={t("help.faqEmpty")} />}
        <div className="space-y-2">
          {faq.map((item) => (
            <details key={item.id} className="group rounded-card border border-line bg-page">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 font-semibold">
                {pick(item, "question", lang)}
                <span className="text-muted transition group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="whitespace-pre-wrap px-4 pb-4 text-sm text-muted">{pick(item, "answer", lang)}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="scroll-mt-24 space-y-4">
        <h2 className="text-xl font-bold">{t("help.contactTitle")}</h2>
        <p className="text-sm text-muted">{t("help.contactIntro")}</p>

        {result === "sent" ? (
          <Card className="space-y-3">
            <StatusText tone="success">{t("help.sent")}</StatusText>
            <Button variant="outline" size="sm" onClick={() => setResult(null)}>{t("help.sendAnother")}</Button>
          </Card>
        ) : (
          <Card>
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
              <Field label={t("help.topic")}>
                <Select value={form.topic} onChange={set("topic")} required>
                  <option value="">{t("help.chooseTopic")}</option>
                  {topics.map((tp) => (
                    <option key={tp.code} value={tp.code}>{pick(tp, "label", lang) || tp.code}</option>
                  ))}
                </Select>
              </Field>
              <Field label={t("help.name")} hint={t("help.optional")}>
                <Input value={form.name} onChange={set("name")} maxLength={100} autoComplete="name" />
              </Field>
              <Field label={t("help.email")} hint={t("help.emailHint")} className="sm:col-span-2">
                <Input type="email" value={form.email} onChange={set("email")} required maxLength={254} autoComplete="email" />
              </Field>
              <Field label={t("help.message")} className="sm:col-span-2">
                <Textarea rows={6} value={form.message} onChange={set("message")} required maxLength={4000} />
              </Field>

              {/* Honeypot: onzichtbaar voor mensen, bots vullen het in */}
              <div className="hidden" aria-hidden="true">
                <label>
                  Website
                  <input tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
                </label>
              </div>

              <div className="space-y-2 sm:col-span-2">
                {result === "rateLimited" && <StatusText tone="danger">{t("help.rateLimited")}</StatusText>}
                {result === "failed" && <StatusText tone="danger">{t("help.failed")}</StatusText>}
                <Button type="submit" disabled={busy}>{busy ? t("help.sending") : t("help.send")}</Button>
              </div>
            </form>
          </Card>
        )}
      </section>
    </PageContainer>
  )
}
