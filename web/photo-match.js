const GRID = 16
const PIXELS = GRID * GRID
const CACHE_LIMIT = 256
const WORKERS = 3
const descriptors = new Map()

// Samples are taken on a fixed grid. Keep detail and color in their original positions.
export function describePixels(rgba, width, height) {
  const rgb = new Uint8Array(PIXELS * 3)
  const luma = new Float32Array(PIXELS)
  const edges = new Uint8Array(PIXELS)
  let sum = 0
  let squares = 0
  for (let pixel = 0; pixel < PIXELS; pixel++) {
    const input = pixel * 4
    const output = pixel * 3
    const red = rgb[output] = rgba[input]
    const green = rgb[output + 1] = rgba[input + 1]
    const blue = rgb[output + 2] = rgba[input + 2]
    const gray = 0.2126 * red + 0.7152 * green + 0.0722 * blue
    luma[pixel] = gray
    sum += gray
    squares += gray * gray
  }

  let edgeCount = 0
  for (let y = 1; y < GRID - 1; y++) {
    for (let x = 1; x < GRID - 1; x++) {
      const pixel = y * GRID + x
      const center = 2 * luma[pixel]
      const horizontal = Math.abs(center - luma[pixel - 1] - luma[pixel + 1])
      const vertical = Math.abs(center - luma[pixel - GRID] - luma[pixel + GRID])
      if (Math.max(horizontal, vertical) >= 22) {
        edges[pixel] = 1
        edgeCount++
      }
    }
  }

  const variance = squares / PIXELS - (sum / PIXELS) ** 2
  return { aspect: width / height, rgb, edges, detailed: variance >= 14 ** 2 && edgeCount >= 20 }
}

// Return a distance for close, detailed scenes. Null means there is too little evidence.
export function photoDistance(a, b) {
  if (!a.detailed || !b.detailed || Math.abs(Math.log(a.aspect / b.aspect)) > 0.07) return null

  let total = 0
  let edgeTotal = 0
  let edgeCount = 0
  let outliers = 0
  for (let pixel = 0; pixel < PIXELS; pixel++) {
    const offset = pixel * 3
    const red = Math.abs(a.rgb[offset] - b.rgb[offset])
    const green = Math.abs(a.rgb[offset + 1] - b.rgb[offset + 1])
    const blue = Math.abs(a.rgb[offset + 2] - b.rgb[offset + 2])
    const difference = (red + green + blue) / 3
    total += difference
    if (a.edges[pixel] || b.edges[pixel]) {
      edgeTotal += difference
      edgeCount++
    }
    if (Math.max(red, green, blue) >= 36) outliers++
  }

  const average = total / PIXELS
  const edgeAverage = edgeTotal / edgeCount
  if (average > 10 || edgeAverage > 13 || outliers > 15) return null
  return average + edgeAverage + outliers / PIXELS
}

async function describeBlob(blob, digest) {
  if (digest && descriptors.has(digest)) {
    const cached = descriptors.get(digest)
    descriptors.delete(digest)
    descriptors.set(digest, cached)
    return cached
  }

  const image = await createImageBitmap(blob, { imageOrientation: 'from-image' })
  let descriptor
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = GRID
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.fillStyle = '#fff'
    context.fillRect(0, 0, GRID, GRID)
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, GRID, GRID)
    descriptor = describePixels(context.getImageData(0, 0, GRID, GRID).data, image.width, image.height)
  } finally {
    image.close()
  }
  if (digest) {
    descriptors.set(digest, descriptor)
    if (descriptors.size > CACHE_LIMIT) descriptors.delete(descriptors.keys().next().value)
  }
  return descriptor
}

async function digestOf(blob) {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) return null
  const digest = await subtle.digest('SHA-256', await blob.arrayBuffer())
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

async function loadPhoto(url) {
  const address = new URL(url, document.baseURI)
  const local = address.origin === new URL(document.baseURI).origin
  if (!local && address.protocol !== 'data:') throw new Error('Photo URL is outside the site')
  const response = await fetch(address.href, {
    mode: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout?.(5000),
  })
  if (!response.ok) throw new Error('Photo is unavailable')
  return response.blob()
}

async function identicalBytes(file, blob) {
  if (file.size !== blob.size) return false
  const left = new Uint8Array(await file.arrayBuffer())
  const right = new Uint8Array(await blob.arrayBuffer())
  return left.every((byte, index) => byte === right[index])
}

export async function photoTwins(file, entries) {
  let digest
  let query
  try {
    if (!(file instanceof Blob) || !file.size) throw new Error('Empty or invalid file')
    digest = await digestOf(file)
    query = await describeBlob(file, digest)
  } catch {
    throw new Error('Не удалось открыть фото.')
  }

  const best = new Map()
  let skipped = 0
  let next = 0
  async function compareEntries() {
    while (next < entries.length) {
      const index = next++
      try {
        const { id, url } = entries[index]
        if (id == null || typeof url !== 'string' || !url.trim()) throw new Error('Invalid photo entry')
        const blob = await loadPhoto(url)
        const existingDigest = await digestOf(blob)
        const exact = digest ? digest === existingDigest : await identicalBytes(file, blob)
        const distance = exact ? 0 : photoDistance(query, await describeBlob(blob, existingDigest))
        if (distance === null) continue
        const score = exact ? 0 : 1 + distance
        const previous = best.get(id)
        if (!previous || score < previous.score || (score === previous.score && index < previous.index)) {
          const reason = exact ? 'То же фото' : 'Похожее фото'
          best.set(id, { id, reason, score, index })
        }
      } catch {
        skipped++
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(WORKERS, entries.length) }, compareEntries))
  const matches = [...best.values()]
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .slice(0, 3)
    .map(({ id, reason }) => ({ id, reason }))
  return { matches, skipped }
}
