import { BASE_URL } from '../services/api.js'

const API_ORIGIN = BASE_URL.replace(/\/api\/?$/, '')

/**
 * Built-in Photo Studio filters baked directly into uploaded JPEG images.
 */
export const PHOTO_FILTERS = [
  { id: 'original', label: 'Original', css: 'none' },
  { id: 'angkor', label: 'Warm Angkor', css: 'contrast(1.06) saturate(1.18) sepia(0.16) brightness(1.03)' },
  { id: 'mekong', label: 'Mekong Fresh', css: 'contrast(1.08) saturate(1.22) hue-rotate(-6deg) brightness(1.02)' },
  { id: 'vivid', label: 'Vivid', css: 'contrast(1.12) saturate(1.32)' },
  { id: 'bw', label: 'Classic B&W', css: 'grayscale(1) contrast(1.12)' },
]

export function getFilterCss(filterId) {
  return PHOTO_FILTERS.find((f) => f.id === filterId)?.css || 'none'
}

/**
 * Ensures uploaded media URLs always point to the active API origin
 * (fixes missing :8000 port or relative /storage/... URLs).
 */
export function resolveMediaUrl(url) {
  if (!url) return null
  if (url.startsWith('blob:') || url.startsWith('data:')) return url
  if (url.startsWith('/storage/')) return `${API_ORIGIN}${url}`
  // Fix broken default Laravel APP_URL=http://localhost/storage/... (missing port)
  if (/^https?:\/\/localhost\/storage\//i.test(url)) {
    return url.replace(/^https?:\/\/localhost/i, API_ORIGIN)
  }
  return url
}

/**
 * Makes a photo small enough to upload: scales it down to at most `maxSize` px on the
 * longest side, optionally bakes in a Photo Studio filter, and saves it as JPEG.
 */
export async function shrinkImage(file, maxSize = 1400, quality = 0.86, filterId = 'original') {
  if (!file || !file.type?.startsWith('image/')) {
    throw new Error('This file is not a photo. Please choose a JPG, PNG or WebP image.')
  }

  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error(
      'This photo format can’t be opened (for example HEIC from an iPhone). Please choose a JPG or PNG photo.',
    )
  }

  const filterCss = getFilterCss(filterId)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))

  // Keep small unfiltered JPG/PNG/WebP files as-is
  if (
    filterCss === 'none' &&
    scale === 1 &&
    file.size < 1024 * 1024 &&
    ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
  ) {
    bitmap.close?.()
    return file
  }

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  if (filterCss !== 'none' && 'filter' in ctx) {
    ctx.filter = filterCss
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
  if (!blob) throw new Error('Could not prepare this photo. Please try another one.')
  const name = (file.name || 'photo.jpg').replace(/\.[^.]+$/, '') + '.jpg'
  return new File([blob], name, { type: 'image/jpeg' })
}
