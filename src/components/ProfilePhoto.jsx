import { useEffect, useRef, useState } from "react"
import { Avatar, Button, ConfirmDialog, Dialog, StatusText } from "./ui"
import { useT } from "../i18n/LanguageProvider"
import { fetchOwnPhoto, removeOwnPhoto, saveOwnPhoto } from "../photos"

// Eigen profielfoto in het profiel (punt 2): kiezen, zelf uitsnijden (slepen + zoomen), opslaan of verwijderen.
// De uitsnede wordt in de browser verkleind tot 512×512 JPEG; zo blijven er geen EXIF-gegevens achter.
const ACCEPT = "image/jpeg,image/png,image/webp"
const MAX_INPUT_BYTES = 10 * 1024 * 1024
const OUTPUT = 512   // pixels
const VIEW = 256     // grootte van het uitsnedevak op het scherm (css-pixels)
const MAX_ZOOM = 4

export default function ProfilePhoto({ userId }) {
  const { t } = useT()
  const [photo, setPhoto] = useState({ path: null, url: null })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null) // { tone, text }
  const [cropSource, setCropSource] = useState(null) // object-URL van de gekozen foto
  const [confirmRemove, setConfirmRemove] = useState(false)
  const inputRef = useRef(null)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    fetchOwnPhoto(userId).then((p) => {
      if (cancelled) return
      setPhoto(p)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  const chooseFile = (e) => {
    const file = e.target.files?.[0]
    e.target.value = "" // dezelfde foto opnieuw kiezen moet ook werken
    if (!file) return
    setMessage(null)
    if (!ACCEPT.split(",").includes(file.type)) {
      setMessage({ tone: "danger", text: t("photo.wrongType") })
      return
    }
    if (file.size > MAX_INPUT_BYTES) {
      setMessage({ tone: "danger", text: t("photo.tooLarge") })
      return
    }
    setCropSource(URL.createObjectURL(file))
  }

  const closeCrop = () => {
    if (cropSource) URL.revokeObjectURL(cropSource)
    setCropSource(null)
  }

  const save = async (blob) => {
    setBusy(true)
    setMessage(null)
    const result = await saveOwnPhoto(userId, blob, photo.path)
    if (!result.ok) {
      console.error("[PHOTO] save failed", result.error)
      // 23503 = er is nog geen profiel (users-rij) om de foto aan te koppelen
      setMessage({ tone: "danger", text: t(result.error?.code === "23503" ? "photo.profileFirst" : "photo.saveFailed") })
      setBusy(false)
      return false
    }
    setPhoto(await fetchOwnPhoto(userId))
    setMessage({ tone: "success", text: t("photo.saved") })
    setBusy(false)
    return true
  }

  const remove = async () => {
    setConfirmRemove(false)
    setBusy(true)
    setMessage(null)
    const result = await removeOwnPhoto(userId, photo.path)
    setBusy(false)
    if (!result.ok) {
      console.error("[PHOTO] remove failed", result.error)
      setMessage({ tone: "danger", text: t("photo.removeFailed") })
      return
    }
    setPhoto({ path: null, url: null })
    setMessage({ tone: "success", text: t("photo.removed") })
  }

  return (
    <div className="space-y-3 sm:col-span-2">
      <span className="block text-sm font-semibold text-ink">{t("profile.photo")}</span>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar url={loading ? null : photo.url} size="lg" alt={t("profile.photo")} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={busy || loading}>
            {photo.url ? t("photo.change") : t("photo.choose")}
          </Button>
          {photo.url && (
            <Button type="button" variant="link" onClick={() => setConfirmRemove(true)} disabled={busy}>
              {t("photo.remove")}
            </Button>
          )}
        </div>
        <input ref={inputRef} type="file" accept={ACCEPT} className="hidden" onChange={chooseFile} />
      </div>
      <p className="text-xs text-muted">{t("photo.hint")}</p>
      {message && <StatusText tone={message.tone}>{message.text}</StatusText>}

      <CropDialog source={cropSource} onClose={closeCrop} onSave={save} busy={busy} />

      <ConfirmDialog
        open={confirmRemove}
        title={t("photo.removeTitle")}
        confirmLabel={t("photo.remove")}
        cancelLabel={t("match.cancel")}
        onConfirm={remove}
        onCancel={() => setConfirmRemove(false)}
        busy={busy}
      >
        {t("photo.removeText")}
      </ConfirmDialog>
    </div>
  )
}

// Popup om een vierkant uit te snijden: slepen om te verschuiven, schuifje om te zoomen.
function CropDialog({ source, onClose, onSave, busy }) {
  const { t } = useT()
  const [img, setImg] = useState(null)
  const [zoom, setZoom] = useState(1)          // 1 = foto vult precies het vak
  const [offset, setOffset] = useState({ x: 0, y: 0 }) // linkerbovenhoek van de foto in het vak (px)
  const [failed, setFailed] = useState(false)
  const drag = useRef(null)

  // Foto laden en centreren
  useEffect(() => {
    setImg(null)
    setFailed(false)
    setZoom(1)
    if (!source) return
    const image = new Image()
    image.onload = () => {
      setImg(image)
      const s = Math.max(VIEW / image.naturalWidth, VIEW / image.naturalHeight)
      setOffset({ x: (VIEW - image.naturalWidth * s) / 2, y: (VIEW - image.naturalHeight * s) / 2 })
    }
    image.onerror = () => setFailed(true)
    image.src = source
  }, [source])

  const baseScale = img ? Math.max(VIEW / img.naturalWidth, VIEW / img.naturalHeight) : 1
  const scale = baseScale * zoom
  const w = img ? img.naturalWidth * scale : VIEW
  const h = img ? img.naturalHeight * scale : VIEW

  // De foto moet het vak altijd helemaal bedekken
  const clamp = (x, y, width = w, height = h) => ({
    x: Math.min(0, Math.max(VIEW - width, x)),
    y: Math.min(0, Math.max(VIEW - height, y)),
  })

  const changeZoom = (next) => {
    if (!img) return
    const nextScale = baseScale * next
    const nw = img.naturalWidth * nextScale
    const nh = img.naturalHeight * nextScale
    // Zoomen rond het midden van het vak
    const cx = (VIEW / 2 - offset.x) / w
    const cy = (VIEW / 2 - offset.y) / h
    setZoom(next)
    setOffset(clamp(VIEW / 2 - cx * nw, VIEW / 2 - cy * nh, nw, nh))
  }

  const onPointerDown = (e) => {
    if (!img) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { startX: e.clientX, startY: e.clientY, from: offset }
  }
  const onPointerMove = (e) => {
    if (!drag.current) return
    const { startX, startY, from } = drag.current
    setOffset(clamp(from.x + e.clientX - startX, from.y + e.clientY - startY))
  }
  const onPointerUp = () => {
    drag.current = null
  }

  // Pijltjestoetsen verschuiven ook (toegankelijkheid)
  const onKeyDown = (e) => {
    const step = e.shiftKey ? 20 : 5
    const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
    const move = moves[e.key]
    if (!move) return
    e.preventDefault()
    setOffset(clamp(offset.x + move[0], offset.y + move[1]))
  }

  const save = async () => {
    if (!img) return
    const canvas = document.createElement("canvas")
    canvas.width = OUTPUT
    canvas.height = OUTPUT
    const ctx = canvas.getContext("2d")
    const f = OUTPUT / VIEW
    ctx.fillStyle = "#FFFFFF" // achtergrond voor transparante png's
    ctx.fillRect(0, 0, OUTPUT, OUTPUT)
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(img, offset.x * f, offset.y * f, w * f, h * f)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85))
    if (!blob) {
      setFailed(true)
      return
    }
    const ok = await onSave(blob)
    if (ok) onClose()
  }

  return (
    <Dialog
      open={!!source}
      title={t("photo.cropTitle")}
      closeLabel={t("report.close")}
      onClose={onClose}
      actions={
        <Button type="button" size="sm" onClick={save} disabled={busy || !img}>
          {busy ? t("photo.saving") : t("admin.md.save")}
        </Button>
      }
      notice={failed && <StatusText tone="danger">{t("photo.readFailed")}</StatusText>}
    >
      <div className="space-y-4">
        <p className="text-sm text-muted">{t("photo.cropHint")}</p>
        <div
          className="relative mx-auto touch-none select-none overflow-hidden rounded-card bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-link/40"
          style={{ width: VIEW, height: VIEW, cursor: img ? "grab" : "default" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
          tabIndex={0}
          role="application"
          aria-label={t("photo.cropArea")}
        >
          {img && (
            <img
              src={source}
              alt=""
              draggable={false}
              className="pointer-events-none absolute max-w-none"
              style={{ left: offset.x, top: offset.y, width: w, height: h }}
            />
          )}
          {/* Rond kader: zo verschijnt de foto in de app */}
          <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_9999px_rgba(20,40,59,0.45)]" />
        </div>
        <label className="mx-auto block max-w-xs text-sm">
          <span className="mb-1 block font-semibold">{t("photo.zoom")}</span>
          <input
            type="range"
            min="1"
            max={MAX_ZOOM}
            step="0.01"
            value={zoom}
            onChange={(e) => changeZoom(Number(e.target.value))}
            className="w-full accent-link"
            disabled={!img}
          />
        </label>
      </div>
    </Dialog>
  )
}
