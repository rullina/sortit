// Labels to print and cut out: a flag for each end of a cable, a tag for a cabinet, a shelf or a box. Sizes in millimetres.
import { portName } from '../equipment/index.js'

const PAGE = [210, 297], EDGE = 10, SIZE = { cable: [62, 14], place: [94, 30] }, WRAP = 8 // the middle of a flag goes around the cable
// 'Кабель К05' is called К05 on a small label, 'Полка 02' becomes 02
export const short = label => { const m = /(?:^|\s)([A-ZА-ЯЁ]{0,3}-?\d{1,4})$/.exec(label.trim()); return m ? m[1] : label.trim() }
const end = (inv, port) => { const n = inv.items.get(port.split('.')[0])?.label || '', p = portName(port); return p ? `${n}, ${p}` : n }
export function cableTags(inv, links, ids) { // both ends, each says where it goes
  return ids.flatMap(id => { const i = inv.items.get(id), l = links.find(x => x.id === id), plain = [i.ends?.join(' и '), i.lengthM && `${String(i.lengthM).replace('.', ',')} м`].filter(Boolean).join(', '); return [0, 1].map(k => ({ kind: 'cable', big: short(i.label), small: l ? end(inv, k ? l.to : l.from) : plain })) })
}
const clean = text => (text || '').trim().replace(/\s+/g, ' ')
export function placeTags(inv, ids, path) {
  // Check every eligible place before filtering the sheet. Picking just one cannot resolve identical labels.
  const seen = new Map()
  return [...new Set(ids)].map(id => {
    const place = inv.places.get(id), name = clean(place?.label), where = place?.parent ? clean(path(place.parent)) : ''
    const big = /(?:^|\s)([A-ZА-ЯЁ]{0,3}-?\d+)$/u.exec(name)?.[1] || name
    const tag = { kind: 'place', big, small: name.slice(0, -big.length).trim(), where }
    const key = JSON.stringify([name, where]).normalize().toLowerCase()
    if (seen.has(key)) seen.get(key).blocked = tag.blocked = true
    seen.set(key, tag)
    // Reject extreme text instead of printing an unreadably condensed identifier on a 94 mm tag.
    if (!name || name.length > 64 || where.length > 96 || (place.parent && !where)) tag.blocked = true
    return tag
  })
}
export function sheet(tags) { // where each label lies: [{ page, x, y, w, h, tag }]
  const out = []; let page = 0, x = EDGE, y = EDGE, row = 0
  for (const tag of tags) { const [w, h] = SIZE[tag.kind]; if (x + w > PAGE[0] - EDGE + 0.01) { x = EDGE; y += row; row = 0 } if (y + h > PAGE[1] - EDGE) { page++; x = EDGE; y = EDGE; row = 0 } out.push({ page, x, y, w, h, tag }); x += w; row = Math.max(row, h) }
  return out
}
const lines = (c, text, width, most) => { // whole words, the last line is cut when there is too much
  const out = []; let line = ''; for (const w of text.split(/\s+/).filter(Boolean)) { const next = line ? line + ' ' + w : w; if (!line || c.measureText(next).width <= width) line = next; else { out.push(line); line = w } } if (line) out.push(line)
  return out.slice(0, most).map((s, i) => { let t = i === most - 1 && out.length > most ? s + '…' : s; while (c.measureText(t).width > width && t.length > 2) t = t.replace(/…$/, '').slice(0, -1) + '…'; return t })
}
export function drawPage(places, page, k = 10) { // k = pixels in a millimetre
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d'); canvas.width = PAGE[0] * k; canvas.height = PAGE[1] * k; c.scale(k, k); c.fillStyle = '#fff'; c.fillRect(0, 0, ...PAGE); c.textBaseline = 'middle'
  const font = (w, mm) => { c.font = `${w} ${mm}px Manrope, sans-serif` }, fit = (w, text, mm, width) => { font(w, mm); const m = c.measureText(text).width; if (m > width) font(w, mm = Math.max(2.2, mm * width / m)); return mm }
  for (const { x, y, w, h, tag } of places.filter(p => p.page === page)) {
    c.strokeStyle = '#9a9a9a'; c.lineWidth = 0.15; c.setLineDash([1, 1]); c.strokeRect(x, y, w, h); c.fillStyle = '#111'
    if (tag.kind === 'cable') { const half = (w - WRAP) / 2; c.beginPath(); for (const q of [x + half, x + half + WRAP]) { c.moveTo(q, y); c.lineTo(q, y + h) } c.stroke()
      for (const q of [x, x + half + WRAP]) { const mm = fit(800, tag.big, 4.6, half - 3); c.fillText(tag.big, q + 1.5, y + 3.6); font(600, 2.35); lines(c, tag.small, half - 3, 2).forEach((t, i) => c.fillText(t, q + 1.5, y + 7.9 + i * 2.9)) } } else {
      const side = tag.small && tag.big.length < 6 && tag.small.length <= 24 && tag.where.length <= 48
      const width = side ? 30 : w - 8, tx = x + 4 + (side ? 33 : 0), tw = x + w - 4 - tx
      fit(800, tag.big, side || !tag.small ? 15 : 10, width)
      c.fillText(tag.big, x + 4, y + (side ? 15.6 : tag.small ? 7 : 11), width)
      // Keep both ends of a long path, especially the immediate parent's number.
      const detail = (text, weight, size, top) => {
        if (!text) return
        font(weight, size)
        const parts = [text]
        if (c.measureText(text).width > tw) {
          const chars = Array.from(text), mid = Math.ceil(chars.length / 2)
          let cut = mid
          for (let i = 0; i < mid / 2; i++) {
            if (chars[mid + i] === ' ') { cut = mid + i; break }
            if (chars[mid - i] === ' ') { cut = mid - i; break }
          }
          parts.splice(0, 1, chars.slice(0, cut).join(''), chars.slice(cut).join(''))
        }
        for (const [i, part] of parts.entries()) {
          fit(weight, part, size, tw)
          c.fillText(part, tx, y + top + i * (size + 0.6), tw)
        }
      }
      detail(tag.small, 750, side ? 4.6 : 3.5, side ? 8 : 14)
      detail(tag.where, 500, 3.2, side ? 19.5 : 23)
    }
  }
  return canvas
}
// The smallest PDF that holds a JPEG on each page, so that a printer keeps the real size
export function pdf(images) { // [{ bytes, w, h }] in pixels
  const out = [], at = [], text = s => new TextEncoder().encode(s), [W, H] = PAGE.map(v => (v * 72 / 25.4).toFixed(2)); let size = 0; const put = b => { out.push(b); size += b.length }, obj = (n, ...parts) => { at[n] = size; put(text(`${n} 0 obj\n`)); parts.forEach(p => put(typeof p === 'string' ? text(p) : p)); put(text('\nendobj\n')) }
  put(text('%PDF-1.4\n')); obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Count ${images.length} /Kids [${images.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`)
  images.forEach((im, i) => { const n = 3 + i * 3, draw = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`; obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${n + 1} 0 R /Resources << /XObject << /I ${n + 2} 0 R >> >> >>`); obj(n + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`); obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>\nstream\n`, im.bytes, '\nendstream') })
  const n = 3 + images.length * 3, start = size; put(text(`xref\n0 ${n}\n0000000000 65535 f \n${at.slice(1).map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`))
  const all = new Uint8Array(size); let p = 0; for (const b of out) { all.set(b, p); p += b.length } return all
}
export async function labelsFile(tags) {
  if (!tags.length || tags.some(tag => tag.blocked)) throw new RangeError('Select printable labels')
  const places = sheet(tags), pages = []; for (let i = 0; i <= places.at(-1).page; i++) { const c = drawPage(places, i), blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)); pages.push({ bytes: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height }) }
  return new Blob([pdf(pages)], { type: 'application/pdf' })
}
