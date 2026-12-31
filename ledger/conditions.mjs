// Use a city centre only. No address, inventory or browser data leaves the service.
export function weatherReader(city, request = fetch, now = Date.now) {
  const valid = (n, min, max) => Number.isFinite(n) && n >= min && n <= max
  if (!city || !valid(city.latitude,-90,90) || !valid(city.longitude,-180,180)) return null
  let cached, pending, expires = 0
  async function update() {
    try {
      const url = new URL('https://api.open-meteo.com/v1/forecast')
      url.search = new URLSearchParams({
        latitude:city.latitude.toFixed(2), longitude:city.longitude.toFixed(2),
        current:'temperature_2m,cloud_cover,rain,showers,snowfall', timeformat:'unixtime'
      })
      const response = await request(url,{signal:AbortSignal.timeout(4000),redirect:'error'})
      if (!response.ok) throw Error()
      const c = (await response.json()).current
      if (!valid(c.time,now()/1000-3600,now()/1000+900) || !valid(c.temperature_2m,-100,70) ||
          !valid(c.cloud_cover,0,100) || ![c.rain,c.showers,c.snowfall].every(n=>valid(n,0,1000))) throw Error()
      cached = {live:1, time:c.time, temp:c.temperature_2m, cloud:c.cloud_cover,
        precip:c.snowfall>0?'snow':c.rain+c.showers>0?'rain':'none'}
      expires = Math.min(now()+600000, c.time*1000+3600000)
    } catch { cached = {live:0}; expires = now()+60000 }
    return cached
  }
  return () => now() < expires ? Promise.resolve(cached) : (pending ??= update().finally(()=>{pending=null}))
}
