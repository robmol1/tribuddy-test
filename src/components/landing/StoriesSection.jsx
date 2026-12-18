import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { supabase } from "../../supabaseClient"
import { useT } from "../../i18n/LanguageProvider"
import { coverUrls } from "../../stories"
import SectionHead from "./SectionHead"

// imageUrl: omslagfoto van het uitgelichte verhaal als achtergrond (met donkere laag voor leesbaarheid)
function StoryCard({ variant = "default", label, title, text, link, imageUrl = null }) {
  const feature = variant === "feature"
  const locked = variant === "locked"

  return (
    <article
      className={
        "relative flex min-h-[210px] flex-col items-start justify-end overflow-hidden rounded-card border border-line p-6 sm:min-h-[265px] " +
        (feature ? "bg-feature text-on-dark sm:col-span-2 md:col-span-1" : "bg-surface")
      }
    >
      {feature && imageUrl && (
        <>
          <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-navy via-navy/80 to-navy/30" />
        </>
      )}
      {/* Decoratieve cirkels op de uitgelichte kaart (zonder foto) */}
      {feature && !imageUrl && (
        <div
          aria-hidden="true"
          className="absolute -right-[60px] -top-[95px] h-[230px] w-[230px] rounded-full border border-on-dark/20 shadow-[0_0_0_18px_rgb(var(--color-on-dark)/0.07),0_0_0_38px_rgb(var(--color-on-dark)/0.04)]"
        />
      )}
      {locked && (
        <span aria-hidden="true" className="absolute right-5 top-4 text-[15px]">🔒</span>
      )}

      <span
        className={
          "absolute left-[22px] top-[19px] text-[10px] font-extrabold uppercase tracking-[.13em] " +
          (feature ? "text-on-dark-accent" : "text-link")
        }
      >
        {label}
      </span>

      <h3 className="relative mb-2 text-[21px] font-bold leading-[1.2] tracking-[-.04em]">{title}</h3>
      <p className={`relative mb-[18px] text-[13px] leading-[1.6] ${feature ? "text-on-dark-muted" : "text-muted"}`}>
        {text}
      </p>
      {link}
    </article>
  )
}

const LINK_CLASS = "relative inline-flex items-center gap-2 text-xs font-extrabold"

// Uitgelicht = het nieuwste gepubliceerde, uitgelichte verhaal (punt 54). Zonder inloggen mag alleen dat
// gelezen worden (toegangsregel in stories.sql). Is er geen, dan blijft de vaste tekst staan.
export default function StoriesSection() {
  const { t } = useT()
  const [featured, setFeatured] = useState(null) // { id, title, intro, imageUrl }

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const { data, error } = await supabase
        .from("stories")
        .select("id, title, intro, cover_path")
        .eq("status", "published")
        .eq("is_featured", true)
        .order("published_at", { ascending: false })
        .limit(1)
      if (cancelled) return
      if (error) {
        console.error("[LANDING] load featured story failed", error)
        return
      }
      const story = data?.[0]
      if (!story) return
      const urls = await coverUrls([story.cover_path])
      if (!cancelled) setFeatured({ ...story, imageUrl: urls.get(story.cover_path) ?? null })
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  const loginLink = (
    <Link to="/login" className={`${LINK_CLASS} text-muted hover:text-ink`}>
      {t("landing.stories.loginLink")} →
    </Link>
  )

  return (
    <section id="verhalen" className="bg-page py-[60px] sm:py-[70px] md:py-[88px]">
      <div className="mx-auto max-w-shell px-4 sm:px-6">
        <SectionHead
          eyebrow={t("landing.stories.eyebrow")}
          title={t("landing.stories.title")}
          intro={t("landing.stories.intro")}
        />

        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-[1.4fr_1fr_1fr]">
          <StoryCard
            variant="feature"
            label={t("landing.stories.featuredLabel")}
            title={featured ? featured.title : t("landing.stories.featuredTitle")}
            text={featured ? featured.intro || t("landing.stories.featuredText") : t("landing.stories.featuredText")}
            imageUrl={featured?.imageUrl}
            link={
              featured ? (
                <Link to={`/stories/${featured.id}`} className={`${LINK_CLASS} text-on-dark hover:underline`}>
                  {t("landing.stories.featuredLink")} →
                </Link>
              ) : (
                <Link to="/login" className={`${LINK_CLASS} text-on-dark hover:underline`}>
                  {t("landing.stories.loginLink")} →
                </Link>
              )
            }
          />
          <StoryCard
            variant="locked"
            label={t("landing.stories.membersLabel")}
            title={t("landing.stories.members1Title")}
            text={t("landing.stories.members1Text")}
            link={loginLink}
          />
          <StoryCard
            variant="locked"
            label={t("landing.stories.membersLabel")}
            title={t("landing.stories.members2Title")}
            text={t("landing.stories.members2Text")}
            link={loginLink}
          />
        </div>
      </div>
    </section>
  )
}
