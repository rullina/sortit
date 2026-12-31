import { check } from './valuation.js'

function bounds(size, start, span) {
  const end = start + span
  check(Number.isFinite(end), 'Проверь границы выделения.')
  const first = Math.ceil(Math.max(0, Math.min(start, end)) * size)
  const last = Math.floor(Math.min(1, Math.max(start, end)) * size)
  check(last - first >= 16, 'Выдели область не меньше 16 × 16 пикселей.')
  return [first, last - first]
}

export function pixelRect(width, height, rect) {
  check([width, height].every(n => Number.isSafeInteger(n) && n > 0), 'Не удалось определить размер фото.')
  check(rect && [rect.x, rect.y, rect.w, rect.h].every(Number.isFinite), 'Проверь границы выделения.')
  const [x, w] = bounds(width, rect.x, rect.w)
  const [y, h] = bounds(height, rect.y, rect.h)
  return { x, y, w, h }
}

const failed = 'Не удалось подготовить фрагмент. Попробуй другой кадр.'

function surface(canvas, width, height) {
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: false })
  check(ctx, failed)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  return ctx
}

export async function prepareCrop(file, rect) {
  check(file instanceof File, 'Выбери одну фотографию.')
  check(file.size > 0 && file.size <= 24 * 1024 * 1024, 'Нужна фотография до 24 МБ.')
  check(['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type),
    'Подойдёт снимок JPEG, PNG, WebP или AVIF.')
  let image
  try {
    image = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('Не удалось открыть фото. Попробуй JPEG или PNG.')
  }

  let crop, output
  try {
    const { x, y, w, h } = pixelRect(image.width, image.height, rect)
    // Isolate source pixels at 1:1. A resize filter on the original could sample outside the selection.
    crop = document.createElement('canvas')
    const source = surface(crop, w, h)
    source.imageSmoothingEnabled = false
    source.drawImage(image, x, y, w, h, 0, 0, w, h)
    check(!source.isContextLost?.(), failed)

    const scale = Math.min(1, 1024 / Math.max(w, h))
    const width = Math.max(1, Math.round(w * scale))
    const height = Math.max(1, Math.round(h * scale))
    if (scale < 1) {
      output = document.createElement('canvas')
      const target = surface(output, width, height)
      target.imageSmoothingQuality = 'high'
      target.drawImage(crop, 0, 0, width, height)
      check(!target.isContextLost?.(), failed)
    }
    const url = (output || crop).toDataURL('image/jpeg', 0.8)
    const prefix = 'data:image/jpeg;base64,'
    const body = url.slice(prefix.length)
    check(url.startsWith(prefix) && body && body.length < 2097152, failed)
    const bytes = Math.floor(body.replace(/=+$/, '').length * 3 / 4)
    return { url, body, width, height, frames: 1, bytes }
  } finally {
    image.close()
    if (crop) crop.width = 0
    if (output) output.width = 0
  }
}
