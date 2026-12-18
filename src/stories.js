import { supabase } from "./supabaseClient"

// Verhalen (punt 54). Tabel stories, opslagmap story-covers; zie From_Claude/stories.sql.
// De inhoud is TipTap-JSON (nooit HTML); tonen gaat via StoryContent.jsx.

export const STORY_STATUSES = ["draft", "submitted", "published", "rejected"]
export const COVER_BUCKET = "story-covers"
export const TITLE_MAX = 150
export const INTRO_MAX = 300
export const EMPTY_DOC = { type: "doc", content: [] }

export const STORY_STATUS_STYLE = {
  draft: "bg-surface text-ink",
  submitted: "bg-link-soft text-link",
  published: "bg-success/10 text-success",
  rejected: "bg-danger/10 text-danger",
}

const URL_SECONDS = 3600

// Tijdelijke links voor omslagfoto's: Map pad → url
export async function coverUrls(paths) {
  const unique = Array.from(new Set((paths || []).filter(Boolean)))
  if (unique.length === 0) return new Map()
  const { data, error } = await supabase.storage.from(COVER_BUCKET).createSignedUrls(unique, URL_SECONDS)
  if (error) {
    console.error("[STORIES] cover urls failed", error)
    return new Map()
  }
  return new Map((data || []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]))
}

// Namen van de auteurs: Map storyId → naam
export async function authorNames(storyIds) {
  const ids = Array.from(new Set((storyIds || []).filter(Boolean)))
  if (ids.length === 0) return new Map()
  const { data, error } = await supabase.rpc("story_author_names", { story_ids: ids })
  if (error) {
    console.error("[STORIES] author names failed", error)
    return new Map()
  }
  return new Map((data || []).map((r) => [r.story_id, r.author_name]))
}

// Foto in de browser verkleinen tot max. 1600 px breed, JPEG (zo blijven er geen EXIF-gegevens achter)
export async function resizeCover(file, maxWidth = 1600, maxHeight = 1600) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = reject
      image.src = url
    })
    const scale = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight)
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    const ctx = canvas.getContext("2d")
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85))
  } finally {
    URL.revokeObjectURL(url)
  }
}

// Omslagfoto uploaden in de map van de auteur; geeft { path } of { error }
export async function uploadCover(authorId, blob) {
  const path = `${authorId}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage
    .from(COVER_BUCKET)
    .upload(path, blob, { contentType: "image/jpeg", upsert: false })
  return error ? { error } : { path }
}

export async function removeCover(path) {
  if (!path) return
  const { error } = await supabase.storage.from(COVER_BUCKET).remove([path])
  if (error) console.error("[STORIES] cover cleanup failed", error)
}

// Heeft de inhoud tekst? (lege editor = { type: "doc", content: [{ type: "paragraph" }] })
export function hasText(doc) {
  const walk = (node) => (node?.type === "text" && node.text?.trim()) || (node?.content || []).some(walk)
  return !!walk(doc)
}
