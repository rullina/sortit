export const MAX_SIGNAL_TTL = 525600
export const DEFAULT_SIGNAL_TTL = 60
const MINUTE = 60000

export const signalLegend = {
  normal: { color: '#80e2af', label: 'Свежая отметка «Норма»' },
  stale: { color: '#ffd07c', label: 'Просрочено или нет связи' },
  alarm: { color: '#ff8a85', label: 'Тревога' },
  unknown: { color: '#b6bece', label: 'Нет данных или статус неизвестен' },
}

const offline = { ...signalLegend.stale, label: 'Нет связи' }
const stale = { ...signalLegend.stale, label: 'Отметка просрочена' }
const invalid = { ...signalLegend.unknown, label: 'Некорректная отметка' }
const future = { ...signalLegend.unknown, label: 'Отметка из будущего' }
const absent = { ...signalLegend.unknown, label: 'Нет данных' }
const unknown = { ...signalLegend.unknown, label: 'Статус неизвестен' }

export const isSensor = ({ kind }) => kind === 'water' || kind === 'smoke'
export const validTtl = ttl => Number.isInteger(ttl) && ttl >= 1 && ttl <= MAX_SIGNAL_TTL

export function signalTime(at) {
  if (typeof at !== 'string') return NaN
  const parts = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,3}))?(?:Z|\+00:00)$/.exec(at)
  if (!parts) return NaN
  const canonical = parts[1] + '.' + (parts[2] || '').padEnd(3, '0') + 'Z'
  const time = new Date(canonical)
  return Number.isFinite(+time) && time.toISOString() === canonical ? +time : NaN
}

export function describeSignal(signal, now = Date.now()) {
  switch (signal?.state) {
    // The server retains the alarm until it accepts an explicit normal.
    case 'alarm': return signalLegend.alarm
    case 'offline': return offline
    case 'unknown': return unknown
    case 'normal': {
      const at = signalTime(signal.at)
      if (!Number.isFinite(at) || !validTtl(signal.ttl)) return invalid
      if (at > now) return future
      const expires = at + signal.ttl * MINUTE
      return now >= expires ? stale : { ...signalLegend.normal, expires }
    }
    default: return absent
  }
}

export function localSignalTime(time) {
  if (!Number.isFinite(time)) return ''
  const date = new Date(time)
  return new Date(time - date.getTimezoneOffset() * MINUTE).toISOString().slice(0, 19)
}

export function manualSignalTime(local, previousAt, now = Date.now()) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(local)) return null
  const seconds = local.length === 16 ? local + ':00' : local
  const previous = signalTime(previousAt)
  // Preserve the instant when editing only TTL, including milliseconds and DST folds.
  const time = localSignalTime(previous) === seconds ? previous : Date.parse(seconds)
  if (time > now || localSignalTime(time) !== seconds) return null
  return new Date(time).toISOString()
}
