import { useEffect, useState } from "react"
import { supabase } from "./supabaseClient"

// Profielfoto's (punt 2). Bestanden staan in de privé opslagmap 'avatars'; welke foto bij wie hoort
// staat in profile_photos. Lezen volgt de profielzichtbaarheid (zie From_Claude/profile-photos.sql).
// De app vraagt per scherm in één keer tijdelijke links op en onthoudt ze (in het geheugen van de browser).

export const PHOTO_BUCKET = "avatars"
const URL_SECONDS = 3600                 // geldigheid van een tijdelijke link
const CACHE_MS = 50 * 60 * 1000          // iets korter dan de link, zodat hij niet verloopt in beeld
const NO_PHOTO_CACHE_MS = 5 * 60 * 1000  // "geen foto" korter onthouden

const cache = new Map() // userId → { url: string|null, path: string|null, until: number }

const fresh = (entry) => entry && entry.until > Date.now()

// Map userId → url (of null als er geen foto is of je hem niet mag zien)
export async function fetchPhotoUrls(userIds) {
  const ids = Array.from(new Set((userIds || []).filter(Boolean)))
  const missing = ids.filter((id) => !fresh(cache.get(id)))

  if (missing.length > 0) {
    const { data: rows, error } = await supabase
      .from("profile_photos")
      .select("user_id, path")
      .in("user_id", missing)

    if (error) {
      // Zonder foto's verder; de rest van het scherm werkt gewoon
      console.error("[PHOTOS] load failed", error)
    } else {
      const paths = (rows || []).map((r) => r.path)
      let signed = []
      if (paths.length > 0) {
        const res = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, URL_SECONDS)
        if (res.error) console.error("[PHOTOS] signed urls failed", res.error)
        signed = res.data || []
      }
      const urlByPath = new Map(signed.filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl]))
      const byUser = new Map((rows || []).map((r) => [r.user_id, r.path]))

      for (const id of missing) {
        const path = byUser.get(id) ?? null
        const url = path ? urlByPath.get(path) ?? null : null
        cache.set(id, { url, path, until: Date.now() + (url ? CACHE_MS : NO_PHOTO_CACHE_MS) })
      }
    }
  }

  return new Map(ids.map((id) => [id, cache.get(id)?.url ?? null]))
}

// Na een wijziging (eigen upload, verwijderen, beheerder) opnieuw ophalen
export function forgetPhoto(userId) {
  cache.delete(userId)
}

// Hook: const photos = usePhotoUrls([id1, id2]); photos.get(id1) → url of undefined (nog aan het laden)
export function usePhotoUrls(userIds, version = 0) {
  const key = Array.from(new Set((userIds || []).filter(Boolean))).sort().join(",")
  const [photos, setPhotos] = useState(new Map())

  useEffect(() => {
    if (!key) {
      setPhotos(new Map())
      return
    }
    let cancelled = false
    fetchPhotoUrls(key.split(",")).then((map) => {
      if (!cancelled) setPhotos(map)
    })
    return () => {
      cancelled = true
    }
  }, [key, version])

  return photos
}

// Eigen foto: pad (voor opruimen) + url
export async function fetchOwnPhoto(userId) {
  forgetPhoto(userId)
  await fetchPhotoUrls([userId])
  const entry = cache.get(userId)
  return { path: entry?.path ?? null, url: entry?.url ?? null }
}

// Nieuwe eigen foto opslaan (blob = JPEG). Geeft { ok, error } terug.
export async function saveOwnPhoto(userId, blob, oldPath) {
  const path = `${userId}/${crypto.randomUUID()}.jpg`

  const upload = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, blob, { contentType: "image/jpeg", upsert: false })
  if (upload.error) return { ok: false, error: upload.error }

  const { error } = await supabase
    .from("profile_photos")
    .upsert({ user_id: userId, path }, { onConflict: "user_id" })
  if (error) {
    // Opruimen: het bestand hoort dan bij niemand
    await supabase.storage.from(PHOTO_BUCKET).remove([path])
    return { ok: false, error }
  }

  if (oldPath && oldPath !== path) {
    const removed = await supabase.storage.from(PHOTO_BUCKET).remove([oldPath])
    if (removed.error) console.error("[PHOTOS] old photo cleanup failed", removed.error)
  }
  forgetPhoto(userId)
  return { ok: true }
}

// Eigen foto verwijderen
export async function removeOwnPhoto(userId, path) {
  const { error } = await supabase.from("profile_photos").delete().eq("user_id", userId)
  if (error) return { ok: false, error }
  if (path) {
    const removed = await supabase.storage.from(PHOTO_BUCKET).remove([path])
    if (removed.error) console.error("[PHOTOS] photo file cleanup failed", removed.error)
  }
  forgetPhoto(userId)
  return { ok: true }
}

// Beheerder haalt een foto weg (met reden, komt in het logboek)
export async function adminRemovePhoto(userId, reason) {
  const { data: path, error } = await supabase.rpc("admin_remove_photo", { target: userId, reason })
  if (error) return { ok: false, error }
  if (path) {
    const removed = await supabase.storage.from(PHOTO_BUCKET).remove([path])
    if (removed.error) console.error("[PHOTOS] admin photo file cleanup failed", removed.error)
  }
  forgetPhoto(userId)
  return { ok: true }
}
