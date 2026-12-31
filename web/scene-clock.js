// Display time only. Inventory events, reminders and weather observations keep wall time.
export function localClock(now, offset = 0) {
  const local = new Date(now + offset * 3600000).toISOString()
  return {date:local.slice(0,10), time:local.slice(11,16), hour:+local.slice(11,13) + +local.slice(14,16)/60}
}

export function validTime(value) {
  return value === 'day' || value === 'now' || (Number.isInteger(value) && value >= 0 && value < 1440)
}

export function sceneClock(now, offset, value = 'day') {
  const local = localClock(now,offset)
  const mode = validTime(value) ? value : 'day'
  const minutes = mode === 'now' ? Math.round(local.hour*60) : mode === 'day' ? 720 : mode
  const time = [Math.floor(minutes/60), minutes%60].map(n=>String(n).padStart(2,'0')).join(':')
  return {date:local.date, hour:minutes/60, time, minutes, mode}
}

export function flightParams(clock, weather, now) {
  const current = weather?.live && Math.abs(now-weather.time*1000)<3600000
  const source = current ? weather : {live:0}
  return {...source, date:clock.date,hour:clock.hour,mode:clock.mode,
    cloud:clock.mode==='now' ? source.cloud??25 : 18,
    realCloud:source.cloud??25,realPrecip:source.precip??'none',
    precip:clock.mode==='now' ? source.precip??'none' : 'none'}
}
