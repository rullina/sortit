// Existing UI actions depend on a synchronous commit receipt. Only loopback writes block.
export async function personalStorage() {
  let current
  async function refresh() {
    const response = await fetch('/events', {cache:'no-store'})
    if (!response.ok) throw Error('Не удалось прочитать личную базу.')
    const {events} = await response.json()
    if (!Array.isArray(events)) throw Error('Не удалось открыть записи.')
    if (!current || events.length > current.events.length) current = {gen:'personal', events}
  }
  await refresh()
  return {
    refresh,
    read: () => JSON.stringify(current),
    commit(events, revision, {review,photo}={}) {
      const request = new XMLHttpRequest()
      request.open('POST', '/api', false)
      request.setRequestHeader('Content-Type', 'application/json')
      request.send(JSON.stringify({action:'append', revision, events,review,photo}))
      const result = JSON.parse(request.responseText)
      if (request.status !== 200 || result.revision !== revision + events.length)
        throw Error(result.error || 'Запись не подтверждена. Проверьте список.')
      current.events.push(...events)
    }
  }
}
