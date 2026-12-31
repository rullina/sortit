// Handing a file to the person: through Claude when the page is opened there, as an ordinary download elsewhere.
export async function saveFile(name, data, type) { // true = handed over, false = this view cannot, throws when declined or failed
  if (self.claude?.use) { const d = await self.claude.use('downloads'); if (!d) return false; await d.save({ filename: name, data }); return true }
  const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return true
}
export async function savePicture(app, name) {
  app.say('Готовлю картинку'); try { const blob = await app.viewer.picture(), ok = await saveFile(name.replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.png', blob); app.say(ok ? 'Картинка готова' : 'Здесь файлы не скачиваются.', ok ? 'ok' : 'bad') } catch (e) { app.say(e?.code === 'declined' ? 'Картинка не сохранена' : 'Сохранить картинку не вышло.', e?.code === 'declined' ? 'ok' : 'bad') }
}
