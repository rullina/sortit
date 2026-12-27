// Russian wording: plurals, times, distances between dates.
export const plural = (n, one, few, many) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? many : k === 1 ? one : k > 1 && k < 5 ? few : many }
export const count = (n, one, few, many) => `${n} ${plural(n, one, few, many)}`
export const things = n => count(n, 'вещь', 'вещи', 'вещей')
export const num = (v, d = 1) => v.toLocaleString('ru-RU', { maximumFractionDigits: d })
const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
export const clock = t => new Date(t).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
export function when(t, now = Date.now()) { // "сегодня, 14:05", "вчера, 21:40", "12 марта"
  if (!t) return 'время неизвестно'
  const d = new Date(t), days = Math.round((day(new Date(now)) - day(d)) / 864e5), min = Math.round((now - d) / 6e4)
  if (min >= 0 && min < 1) return 'только что'
  if (min >= 0 && min < 60) return count(min, 'минуту', 'минуты', 'минут') + ' назад'
  if (days === 0) return 'сегодня, ' + clock(t); if (days === 1) return 'вчера, ' + clock(t); if (days === -1) return 'завтра, ' + clock(t)
  if (days > 1 && days < 7) return count(days, 'день', 'дня', 'дней') + ' назад'
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date(now).getFullYear() ? { year: 'numeric' } : {}) })
}
export function left(t, now = Date.now()) { // "через 2 ч 10 мин"
  const m = Math.round((new Date(t) - now) / 6e4), a = Math.abs(m), h = Math.floor(a / 60), text = a < 60 ? `${a} мин` : h < 48 ? `${h} ч${a % 60 && h < 10 ? ` ${a % 60} мин` : ''}` : count(Math.round(h / 24), 'день', 'дня', 'дней')
  return m >= 0 ? 'через ' + text : text + ' назад'
}
export const hours = h => { const m = Math.round(h * 60); return m < 60 ? `${m} мин` : `${Math.floor(m / 60)} ч${m % 60 ? ` ${m % 60} мин` : ''}` }
export const localInput = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}` }
export const lower = s => s ? s[0].toLowerCase() + s.slice(1) : s
