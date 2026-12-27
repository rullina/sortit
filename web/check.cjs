// Walks through the whole site in a browser: node web/check.cjs   (needs playwright, starts its own local server)
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert')
const { parseArgs } = require('node:util')
const root = path.join(__dirname, '..'), shots = process.env.SHOTS, TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog']

function fileFor(url, base = root, paths = path) {
  let name
  try { name = decodeURIComponent(url.split('?')[0]) } catch { return null }
  if (!name.startsWith('/') || /[\\:\0]/.test(name) || name.split('/').includes('..')) return null
  return paths.join(base, name.endsWith('/') ? name + 'index.html' : name)
}

function serve(q, r) {
  const f = fileFor(q.url)
  if (!f || !fs.statSync(f, { throwIfNoEntry: false })?.isFile()) { r.writeHead(404); return r.end() }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' })
  fs.createReadStream(f).on('error', e => r.destroy(e)).pipe(r)
}

// Report the active viewer's renderer family without device strings or identifiers.
function renderer() {
  const gl = window.v?.canvas?.getContext('webgl2')
  if (!gl) return 'no WebGL2 viewer'
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  if (!ext) return 'masked'
  const text = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
  const family = /SwiftShader|llvmpipe|WARP|Microsoft Basic Render|NVIDIA|AMD|Intel|Apple/i.exec(text)
  const api = /Direct3D\d+|Vulkan|Metal|OpenGL/i.exec(text)
  return [family?.[0] || 'unknown', api?.[0]].filter(Boolean).join(' ')
}

async function open(job, url) {
  const { browser, step } = job, origin = new URL(url).origin
  const ctx = job.ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, reducedMotion: 'reduce', serviceWorkers: 'block' })
  const errors = []
  await ctx.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue()
    errors.push('Blocked nonlocal request')
    return route.abort()
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(15000)
  p.on('pageerror', e => { step('page error'); errors.push(e.message) })
  p.on('console', m => { if (m.type() === 'error') { step('console error'); errors.push(m.text()) } })
  p.on('requestfailed', r => step('request failed', r.resourceType(), r.failure()?.errorText?.match(/net::ERR_[A-Z_]+/)?.[0] || 'unknown'))
  p.on('response', r => { if (r.status() >= 400 || r.request().resourceType() === 'document') step('HTTP', r.status(), r.request().resourceType()) })
  step('navigate')
  await p.goto(url)
  step('loaded, waiting for tabs')
  await p.waitForSelector('.tabs')
  step('tabs visible')
  if (job.diagnose) job.log('Renderer', job.name, await p.evaluate(renderer))
  const t = {
    p, errors, tab: n => p.click(`[role=tab]:has-text("${n}")`), text: s => p.locator(s).allInnerTexts().then(a => a.join('\n')), shot: n => shots && p.screenshot({ path: path.join(shots, n + '.png') }),
    async tell(s) { await p.fill('#command', s); await p.waitForTimeout(60) }, enter: () => p.press('#command', 'Enter'),
    state: f => p.evaluate(`(async () => { const L = await import('../inventory/index.js'), T = await import('../trips/index.js'), { inv, trips, gear, care, clothes, outfits, supplies } = sortit.view; return (${f})({ L, T, inv, trips, gear, care, clothes, outfits, supplies, trip: [...trips.values()][0] }) })()`), where: id => t.state(`x => { const l = x.L.locate(x.inv, ${JSON.stringify(id)}); return l && { place: l.place, exact: l.exact, kind: l.kind, leg: l.leg, via: l.via } }`).then(o => JSON.parse(JSON.stringify(o)))
  }
  return t
}
const scenarios = assert => ({
  async 'phrases, search and memory'(b, url) {
    const t = await open(b, url), { p } = t
    await t.tell('Головку убрал в шкаф'); assert.match(await t.text('.answers'), /Головка Г01 → Студия · Шкаф 01/); await t.enter()
    assert.deepEqual(await t.where('head'), { place: 'cab', exact: false, kind: 'seen' }) // the older shelf is history now
    assert.equal(await p.evaluate(() => v.at.isExact('head')), false, 'no precise marker when only the cabinet is known'); assert.match(await t.text('.panel.r'), /точная полка не названа/); await t.shot('coarse')
    await t.tell('Убрал чёрный кабель'); assert.match(await t.text('.answers'), /Какая именно вещь/); assert.match(await t.text('.answers'), /Кабель К01[^]*Кабель К02/); const n = await p.evaluate(() => sortit.log.length); await t.enter(); assert.equal(await p.evaluate(() => sortit.log.length), n, 'ambiguity writes nothing'); await p.keyboard.press('Escape')
    await t.tell('Завтра уберу камеру в рюкзак'); assert.match(await t.text('.answers'), /Похоже на план/); await t.enter(); assert.equal((await t.where('cam')).place, 's02')
    await t.tell('Где паспорт?'); assert.match(await t.text('.answers'), /Паспорт[^]*Студия · Комод/); await t.enter(); assert.match(await t.text('.panel.r h2'), /Паспорт/)
    await p.reload(); await p.waitForSelector('.tabs'); assert.equal((await t.where('head')).place, 'cab', 'survives a reload')
    await p.click('.row:has-text("Головка Г01")'); await p.click('text=Там нет'); assert.match(await t.text('.panel.r'), /Там не нашли/); await p.click('.toast >> text=Отменить'); assert.doesNotMatch(await t.text('.panel.r'), /Там не нашли/)
    return t
  },
  async 'one trip there and back'(b, url) {
    const t = await open(b, url), { p } = t; await t.tab('Сборы'); const put = n => p.click(`[aria-label="Уложить: ${n}"]`), miss = () => t.state('x => x.T.check(x.inv, x.trip).missing.map(m => m.item)')
    await t.shot('pack'); await put('Стойка С01'); assert.ok((await miss()).includes('head'), 'the stand does not speak for its head')
    for (const n of ['Камера А', 'Петлички', 'Приёмник петличек', 'Свет Ф02', 'Аккумуляторы, 4 шт.', 'Ноутбук', 'Футболка белая', 'Зубная щётка', 'Ключи', 'Павербанк']) { await put(n); if (await p.locator('.modal').count()) await p.click('text=Лежит в рюкзаке отдельно') }
    assert.deepEqual(await miss(), ['head']); await p.click('text=Выехать раньше'); assert.match(await t.text('.modal'), /Головка Г01[^]*нельзя забыть/); await p.click('text=Вернуться к сборам')
    await t.tell('Головку положил в передний карман'); await t.enter(); assert.deepEqual(await t.where('head'), { place: 'front', exact: true, kind: 'packed', leg: 'out' }); await t.shot('ready')
    await p.click('button:has-text("Выезжаем")'); const back = await miss(); assert.equal(back.length, 12, 'nothing is proven on the way back')
    await p.reload(); await p.waitForSelector('.steps .now:has-text("Обратно")'); assert.equal((await miss()).length, 12)
    await put('Стойка С01'); assert.ok((await miss()).includes('head')); await put('Головка Г01'); await p.click('.modal .btn.main'); assert.ok(!(await miss()).includes('head')); assert.equal((await t.where('head')).via, 'stand')
    await p.click('[aria-label="Не едет обратно: Зубная щётка"]'); await p.click('text=Оставлено на месте')
    await p.click('text=Появилось в поездке'); await p.fill('.modal input', 'Кружка с фестиваля'); await p.click('.modal button[type=submit]'); await put('Кружка с фестиваля')
    for (const n of ['Камера А', 'Петлички', 'Приёмник петличек', 'Свет Ф02', 'Аккумуляторы, 4 шт.', 'Ноутбук', 'Футболка белая', 'Ключи']) { await put(n); if (await p.locator('.modal').count()) await p.click('text=Лежит в рюкзаке отдельно') }
    assert.deepEqual(await miss(), ['bank']); await t.shot('return'); await p.click('text=Уехать без них'); await p.click('.modal button:has-text("Выехать")')
    await p.click('text=Я дома'); await t.shot('unpack'); await p.click('.group .row:has-text("Кружка с фестиваля")'); await p.click('.modal [role=option] >> text=Столешница')
    for (let i = 0; i < 20 && await p.locator('.panel.l .group .row').count(); i++) await p.locator('.panel.l .group .row').first().click()
    assert.equal((await t.where('cam')).place, 's02'); await p.click('text=Закрыть поездку'); await p.waitForSelector('text=Поездок пока нет'); assert.match(await t.text('.panel.l'), /не вернулось: .*(Зубная щётка|Павербанк)/); await t.shot('closed')
    return t
  },
  async 'a new trip from a set'(b, url) {
    const t = await open(b, url), { p } = t; await t.tab('Сборы'); await p.click('[aria-label="Новая поездка"]'); await p.fill('.modal input >> nth=1', 'К друзьям'); await p.click('text=Ночёвка'); assert.match(await t.text('.modal'), /Что берём: 7 вещей/); await t.shot('plan'); await p.click('text=Начать сборы'); await p.waitForSelector('.panel.l h2:has-text("К друзьям")')
    await p.click('[aria-label="Изменить поездку"]'); await p.click('.modal label:has-text("Паспорт")'); await p.click('text=Сохранить >> nth=-1'); assert.equal(await t.state('x => x.trips.get([...x.trips.keys()].at(-1)).need.length'), 6)
    return t
  },
  async 'wires, power, order'(b, url) {
    const t = await open(b, url), { p } = t; await t.tab('Провода'); await p.click('.row:has-text("Кабель К02")'); assert.match(await t.text('.panel.l'), /Ноутбук потеряет сигнал от: камера А/); assert.match(await t.text('.panel.r'), /заряд неизвестен/); await t.shot('wires')
    await p.click('.panel.r .row:has-text("Павербанк") >> text=Указать'); await p.fill('.modal input[type=range]', '50'); await p.click('text=Поставить на зарядку'); assert.match(await t.text('.panel.r'), /примерно 50%[^]*стоит на зарядке/)
    await p.click('text=Записать подключение'); await p.selectOption('.modal select >> nth=0', 'c04'); await p.selectOption('.modal select >> nth=1', 'cam'); await p.selectOption('.modal select >> nth=2', 'lap'); await p.click('.modal button[type=submit]'); await p.click('.group .row:has-text("Кабель К02")'); assert.match(await t.text('.panel.l'), /Ничего не прервётся/)
    await t.tab('Порядок'); await p.click('.panel.r .chips >> text=Техника'); assert.match(await t.text('.panel.r'), /Точная модель неизвестна/); await p.click('.panel.r .chips >> text=Места'); await p.click('[aria-label="Сделано: Вернуть вещи со столов"]'); assert.ok(await t.state('x => x.care.done.has("reset")')); await t.shot('order')
    await p.click('button:has-text("Проверить")'); while (await p.locator('button:text-is("Тут")').count()) await p.locator('button:text-is("Тут")').first().click(); await t.shot('zone'); await p.click('text=Готово')
    return t
  },
  async 'things and places can be added and edited'(b, url) {
    const t = await open(b, url), { p } = t; await t.tab('Вещи'); await p.click('button:has-text("Добавить")'); await p.fill('.modal input >> nth=0', 'Штатив настольный'); await p.selectOption('.modal select >> nth=0', 's05'); await p.click('.modal button[type=submit]'); assert.match(await t.text('.panel.r'), /Штатив настольный[^]*Полка 05/); await t.shot('things')
    await p.click('.panel.r >> text=Изменить'); await p.fill('.modal input >> nth=0', 'Ключи'); await p.click('.modal button[type=submit]'); assert.match(await t.text('.modal'), /уже есть/); await p.keyboard.press('Escape')
    await p.click('button:text-is("Списком")'); await p.fill('.modal textarea', 'Дрель, кладовка\nУдлинитель 2 шт на рабочем столе\nКлей в гараже\nключи - комод'); assert.match(await t.text('.modal'), /уже есть/); await t.shot('list'); await p.click('.modal .btn.main'); assert.equal(await t.state('x => [...x.inv.items.values()].filter(i => ["Дрель", "Удлинитель", "Клей в гараже"].includes(i.label)).length'), 3)
    await t.tab('Квартира'); await p.click('.panel.l .row:has-text("Кладовка")'); await p.click('.panel.r >> text=Новое место'); await p.fill('.modal input', 'Коробка 08'); await p.click('.modal button[type=submit]'); await t.tell('штатив настольный в коробке 08'); await t.enter(); assert.match(await t.text('.panel.r'), /Кладовка · Коробка 08/)
    await p.click('[aria-label="Меню"]'); await p.click('text=Копия и данные'); await p.click('text=Копия текстом'); const copy = await p.inputValue('textarea'); assert.match(copy, /Штатив настольный/); await p.click('text=Назад'); await p.click('text=Начать со своими вещами'); await p.click('text=Начать чисто'); assert.equal(await t.state('x => x.inv.items.size'), 0); assert.match(await t.text('.panel.l'), /Обход квартиры/); await p.click('text=Закончить позже'); await t.tab('Квартира'); assert.match(await t.text('.panel.r'), /Список пуст/); await t.shot('empty')
    await p.click('[aria-label="Меню"]'); await p.click('text=Копия и данные'); await t.shot('data'); await p.click('text=Вернуть прежние записи'); await p.click('.modal >> text=Заменить'); assert.equal(await t.state('x => x.inv.items.size'), JSON.parse(copy).events.filter(e => e.kind === 'item.add').length)
    await p.click('[aria-label="Меню"]'); await p.click('text=Копия и данные'); await p.click('text=Копия текстом'); await p.fill('textarea', copy); await p.click('text=Вернуть из этого текста'); await p.click('text=Заменить'); assert.ok(await t.state('x => x.inv.items.size > 30'))
    return t
  },
  async 'a trip told in one phrase, with stops and a bag to choose'(b, url) {
    const t = await open(b, url), { p } = t; await t.tell('завтра в 9 снимаю ролик, ночую три ночи, сначала к Саше, потом в студию'); assert.match(await t.text('.answers'), /Похоже на поездку/); await t.enter(); await p.waitForSelector('[aria-label="Сколько: Носки"]')
    assert.equal(await p.inputValue('.modal input >> nth=1'), 'Снимаю ролик'); assert.equal(await p.inputValue('[aria-label="Сколько: Носки"]'), '3'); await p.click('.modal .options label:has-text("Кроссовки")'); await p.click('.modal .options label:has-text("Кроссовки") .on-me'); await t.shot('phrase'); await p.click('text=Начать сборы')
    assert.deepEqual(await t.state('x => { const r = [...x.trips.values()].at(-1); return [r.nights, r.qty.socks, r.legs.length, [...r.wear].join()] }'), [3, 3, 3, 'sneakers'])
    await p.click('text=Сравнить с другими сумками'); await p.waitForFunction(() => !/Примеряю:/.test(document.querySelector('.modal')?.innerText || 'Примеряю:'), null, { timeout: 60000 }); await t.shot('compare'); assert.equal(await p.locator('.modal .note').count(), 3); await p.keyboard.press('Escape')
    await p.click('[aria-label^="Уложить: Кроссовки"]'); await p.waitForTimeout(200); assert.equal(await t.state('x => x.L.locate(x.inv, "sneakers").place'), 'me')
    await p.click('text=/Выехать раньше/'); await p.click('.modal button:text-is("Выехать")'); assert.match(await t.text('.panel.l'), /Перед выездом: Саше/); await p.click('[aria-label^="Уложить: Кроссовки"]'); await t.shot('stop'); await p.click('text=Едем дальше'); assert.match(await t.text('.panel.l'), /Перед выездом: студию/)
    return t
  },
  async 'the walk through the home and things lent to others'(b, url) {
    const t = await open(b, url), { p } = t; await t.tab('Порядок'); await p.click('text=Обойти квартиру'); await p.fill('.panel.r textarea', 'зонт, батарейки 4 шт и перчатки'); assert.match(await t.text('.panel.r'), /Зонт[^]*уже в списке[^]*Батарейки 4 шт[^]*новая/); await t.shot('round')
    await p.click('text=Записать и дальше'); assert.equal((await t.where('umbrella')).place, 's01'); assert.match(await t.text('.panel.l'), /1 из \d+ мест/); assert.match(await t.text('.panel.r'), /Полка 02[^]*Камера А/)
    await p.click('.panel.r .group .row:has-text("Камера А") >> text=Нет'); await p.click('text=Записать и дальше'); assert.ok(await t.state('x => !!x.L.locate(x.inv, "cam").doubt')); await p.click('text=Закончить позже')
    await t.tell('Одолжил Саше штатив до пятницы'); assert.match(await t.text('.answers'), /Стойка С01[^]*Саша, вернуть до/); await t.enter(); await p.click('.modal button:text-is("Записать")'); assert.match(await t.text('.panel.r'), /Отдано и чужое[^]*Стойка С01[^]*Саша, до/); await t.shot('loans')
    await p.click('.row.act:has-text("Стойка С01") >> text=Дома'); assert.equal((await t.where('stand')).place, 'corner'); await t.tell('взял у Лены дрель на неделю'); await t.enter(); await p.click('.modal button:text-is("Записать")'); assert.match(await t.text('.panel.r'), /Дрель[^]*владелец: Лена/)
    await p.click('.row.act:has-text("Дрель") >> text=Вернули'); assert.match(await t.text('.panel.r'), /чужих нет/); return t
  },
  async 'the first visit, a quick way out and a replacement'(b, url) {
    const t = await open(b, url), { p } = t; assert.match(await t.text('.start'), /вещи здесь выдуманы/); await p.click('.start >> text=Спросить, где вещь'); await p.waitForFunction(() => document.querySelector('#command').value === 'Где головка от стойки?'); await p.keyboard.press('Escape')
    await p.click('.stats button >> nth=1'); assert.equal(await p.locator('.table button.line').count(), 3); const box = await p.locator('.table button.line >> nth=0').evaluate(e => getComputedStyle(e).display); assert.equal(box, 'grid'); await t.tab('Квартира')
    await p.click('.panel.r >> text=Выхожу'); assert.match(await t.text('.panel.l'), /Выход, [^]*Ключи[^]*Наушники/); await t.tell('отдал Саше наушники'); await t.enter(); await p.click('.modal button:text-is("Записать")'); assert.match(await t.text('.panel.l'), /Не дома[^]*Отдано: Саша/)
    await t.tab('Сборы'); await p.click('.chips >> text=Съёмка интервью'); await t.tell('отдал Ивану свет ф02'); await t.enter(); await p.click('.modal button:text-is("Записать")'); await p.click('.instead >> text=Свет Ф01'); assert.deepEqual(await t.state('x => x.trips.get("demo-trip").need.filter(i => /light/.test(i))'), ['light1']); await t.shot('instead'); return t
  },
  async 'paint, floors, pictures and photos'(b, url) {
    const t = await open(b, url), { p } = t; await p.click('text=Расставить'); await p.click('[aria-label="Синяя"]'); await p.click('[aria-label="Паркет"]'); await t.shot('finish'); await p.click('text=Оставить вариантом'); await p.click('.panel.r >> text=Готово'); assert.equal(await p.evaluate(() => sortit.log.some(e => e.kind === 'finish.set')), false, 'a look to try is not a fact')
    await p.click('button:has-text("Вариант квартиры")'); await p.click('button:text-is("Так и стоит дома")'); assert.deepEqual(await p.evaluate(() => { const e = sortit.log.findLast(e => e.kind === 'finish.set'); return [e.kind, e.room, e.wall, e.floor] }), ['finish.set', 'studio', '#34466b', 'parquet'])
    const [file] = await Promise.all([p.waitForEvent('download'), p.click('[aria-label="Сохранить картинку"]')]); assert.match(file.suggestedFilename(), /Квартира\.png/); const png = await file.path(); assert.ok(fs.statSync(png).size > 20000)
    await t.tell('Где зонт?'); await t.enter(); await p.setInputFiles('.photo input', png); await p.waitForSelector('.photo img'); await p.reload(); await t.tab('Вещи'); await p.waitForSelector('.named img'); await p.click('[aria-label="Меню"]'); await p.click('text=Копия и данные'); const [copy] = await Promise.all([p.waitForEvent('download'), p.click('text=Скачать копию')]), saved = await copy.path(); await p.keyboard.press('Escape'); await p.click('.line:has-text("Зонт")'); await p.click('[aria-label="Убрать фото"]'); await p.waitForSelector('.photo .add')
    await p.click('[aria-label="Меню"]'); await p.click('text=Копия и данные'); await p.setInputFiles('.modal input[type=file] >> nth=0', { name: 'copy.json', mimeType: 'application/json', buffer: fs.readFileSync(saved) }); await p.waitForSelector('.modal >> text=и 1 фото'); await p.click('text=Заменить'); await p.waitForSelector('.named img'); return t
  },
  async 'the plan by the clock, clean clothes and a spare cable'(b, url) {
    const t = await open(b, url), { p } = t; await t.tab('Сборы'); await p.click('.row.next'); assert.match(await t.text('.modal'), /Поставить на зарядку[^]*Отсоединить провода[^]*Собрать по комнатам[^]*Выезд/); await t.shot('schedule'); await p.click('.modal >> text=Поставлено'); assert.equal(/Поставить на зарядку/.test(await t.text('.modal')), false); await p.keyboard.press('Escape')
    await t.tell('белая футболка грязная'); assert.match(await t.text('.answers'), /Футболка белая:[^]*ждёт стирки/); await t.enter(); assert.equal(await t.state('x => x.clothes.get("tee").state'), 'worn'); assert.equal((await t.where('tee')).place, 'w02')
    await p.evaluate(() => sortit.send([{ kind: 'trip.edit', trip: 'demo-trip', leaveAt: new Date(Date.now() + 2 * 36e5).toISOString() }, { kind: 'trip.plan', trip: 'x2', title: 'Ужин', bag: 'bag', need: ['keys'], leaveAt: new Date(Date.now() + 5 * 36e5).toISOString() }, { kind: 'cloth.set', item: 'tee2', state: 'clean' }]))
    assert.match(await t.text('.panel.l'), /В это же время: Ужин[^]*Ключи/); await p.click('.instead >> text=Футболка синяя'); assert.ok(await t.state('x => x.trips.get("demo-trip").need.includes("tee2")'))
    await t.tab('Порядок'); await p.click('.panel.r .chips >> text=Стирка'); await p.click('text=Запустил стирку'); assert.match(await t.text('.panel.r'), /Стирается и сохнет:[^]*Футболка белая/); await p.click('text=Сухое, разложил'); assert.equal(await t.state('x => x.clothes.get("tee").state'), 'clean'); await p.click('text=Как делать >> nth=0'); assert.match(await t.text('.panel.l'), /Источник: CDC/)
    await p.click('text=Новое дело'); await p.click('.modal .chips >> text=Протереть экраны'); await p.click('.modal button[type=submit]'); assert.ok(await t.state('x => [...x.care.tasks.values()].some(t => t.howto === "screens")'))
    await t.tab('Провода'); await p.click('.row:has-text("Кабель К02")'); assert.match(await t.text('.panel.l'), /Запасной[^]*Кабель К04[^]*Что он передаёт, не записано/); await p.click('text=Заменить'); assert.deepEqual(await t.state('x => x.gear.links.map(l => l.id).sort()'), ['c01', 'c04', 'c05']); return t
  },
  async 'cables: how they lie, a setup taken apart for a trip and put together again, labels'(b, url) {
    const t = await open(b, url), { p } = t; await t.tab('Провода'); await p.click('.row:has-text("Кабель К05")'); assert.match(await t.text('.panel.l'), /Напрямую[^]*по проходу[^]*Вдоль стен/); await p.click('.way >> nth=1'); assert.equal(await t.state('x => x.gear.links.find(l => l.id === "c05").route'), 'wall'); await t.shot('cable-wall')
    await p.click('.panel.l >> text=Изменить'); await p.fill('.modal input >> nth=0', 'порт 3'); await p.click('.modal button[type=submit]'); assert.match(await t.text('.panel.l'), /Роутер, порт 3/)
    await t.tab('Сборы'); await p.click('.row.next'); await p.click('.modal >> text=Отсоединено'); assert.deepEqual(await t.state('x => x.gear.links.map(l => l.id)'), ['c01']); await p.keyboard.press('Escape')
    await p.evaluate(() => { const x = sortit.view, trip = 'demo-trip', need = x.trips.get(trip).need; sortit.send(need.map(item => ({ kind: 'packed', item, place: 'bag', leg: 'out', trip }))) }); await p.click('text=Выезжаем'); assert.deepEqual(await t.state('x => x.gear.links.map(l => l.id)'), []); assert.deepEqual(await t.state('x => x.gear.setups[0].links.map(l => l.link).sort()'), ['c01', 'c02', 'c05'])
    await p.evaluate(() => { const x = sortit.view, trip = 'demo-trip', need = x.trips.get(trip).need; sortit.send(need.map(item => ({ kind: 'packed', item, place: 'bag', leg: 'back', trip }))); sortit.send([{ kind: 'trip.depart', trip, leg: 'back', took: need, without: [] }, { kind: 'trip.home', trip }]) })
    await p.click('.row:has-text("3 провода")'); assert.match(await t.text('.panel.l'), /До поездки «Съёмка интервью»[^]*Подключено 0/); await t.shot('assemble'); for (let i = 0; i < 3; i++) await p.click('.step3 .btn.main'); assert.match(await t.text('.panel.l'), /Всё подключено, как было/); assert.equal(await t.state('x => x.gear.links.find(l => l.id === "c05").route'), 'wall')
    await p.click('.panel.l >> text=Готово'); await p.click('text=Напечатать бирки'); await p.waitForSelector('.paper canvas'); await t.shot('labels'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('.modal .btn.main')]); assert.equal(d.suggestedFilename(), 'Бирки, провода.pdf'); assert.equal(require('node:fs').readFileSync(await d.path()).subarray(0, 5).toString(), '%PDF-'); return t
  },
  async 'what to wear: outfits, a clean one instead, the evening, a trip'(b, url) {
    const t = await open(b, url), { p } = t; await t.tell('что мне надеть?'); await t.enter(); assert.match(await t.text('.panel.l'), /На съёмку[^]*Футболка синяя: ждёт стирки/); await p.click('.look:has-text("На съёмку")'); await p.click('.link:has-text("Вместо неё")'); await p.click('text=Надеваю'); await t.shot('outfit')
    assert.equal((await t.where('tee')).place, 'me'); assert.equal((await t.where('socks')).place, 'w03'); assert.equal(await t.state('x => x.clothes.get("socks").n'), 3); assert.equal(await t.state('x => x.outfits.get("set").n'), 1)
    await p.click('.row.worn:has-text("Бежевые брюки") >> text=В стирку'); await p.click('text=Снял всё это'); assert.equal((await t.where('sneakers')).place, 'shoes'); assert.deepEqual(await t.state('x => ["tee", "chinos"].map(i => x.clothes.get(i).state)'), ['worn', 'worn'])
    await p.click('text=Собрать образ'); await p.fill('.modal input', 'Лёгкий'); await p.click('.closet button:has-text("Джинсы")'); await p.click('.closet button:has-text("Кроссовки")'); await p.click('.modal button[type=submit]'); assert.match(await t.text('.panel.r'), /Лёгкий[^]*Джинсы[^]*Кроссовки/)
    await t.tab('Сборы'); await p.click('[aria-label="Новая поездка"]'); await p.fill('.modal label:has-text("Название") input', 'Дача'); await p.click('.modal .chips >> text=Лёгкий'); await p.click('.modal .chips >> text=Когда холодно'); await p.click('.modal button[type=submit]'); const tr = await t.state('x => { const t = [...x.trips.values()].find(t => t.title === "Дача"); return { need: t.need.length, wear: [...t.wear].sort() } }'); assert.deepEqual(tr, { need: 6, wear: ['jeans', 'sneakers'] })
    await t.tab('Вещи'); await p.click('.line:has-text("Шапка")'); await p.click('[aria-label="Изменить"], .panel.r >> text=Изменить'); await p.click('.modal summary'); await p.click('.modal [aria-label="Зелёный"]'); await p.click('.modal button[type=submit]'); assert.equal(await t.state('x => x.inv.items.get("hat").color'), 'green'); return t
  },
  async 'the journal: the home in the past, a record taken back'(b, url) {
    const t = await open(b, url), { p } = t; await t.tell('ключи положил на кухонный стол'); await t.enter(); await t.tab('Квартира'); await p.click('[aria-label="Закрыть карточку"]'); await p.click('text=Журнал:'); assert.match(await t.text('.entry >> nth=0'), /Ключи: Кухня · Кухонный стол[^]*«ключи положил/)
    await p.click('.entry:has-text("Бутылка воды")'); assert.match(await t.text('.panel.r'), /С тех пор изменилось[^]*Ключи[^]*Кухонный стол/); await p.waitForTimeout(1500); const drawn = await p.evaluate(() => v.at.item('lap').toArray()); await p.click('text=Вернуться в сейчас'); await p.waitForTimeout(1200); assert.notDeepEqual(await p.evaluate(() => v.at.item('lap').toArray()), drawn); await t.shot('journal')
    await p.click('.entry >> nth=0'); await p.click('text=Записано по ошибке'); await p.click('text=Да, не считать'); assert.equal((await t.where('keys')).place, 'keyrail'); assert.match(await t.text('.entry.gone'), /отменено/)
    await p.fill('.panel.l input', 'камера'); assert.ok(await p.locator('.entry').count() < 8); await p.keyboard.press('Tab'); await p.click('text=Закрыть'); assert.match(await t.text('.panel.l'), /Комнаты/); return t
  },
  async 'supplies: what runs out, a list to buy, told in words'(b, url) {
    const t = await open(b, url), { p } = t, n = id => t.state(`x => x.inv.items.get(${JSON.stringify(id)}).count`); await t.tab('Порядок'); await p.click('.panel.r .chips >> text=Покупки'); assert.match(await t.text('.panel.r'), /Купить: 1[^]*Батарейки AA[^]*осталось 2/); await p.click('[aria-label="Куплено: Батарейки AA"]'); await p.fill('.modal input', '8'); await p.click('.modal button[type=submit]'); assert.equal(await n('aa'), 10)
    await t.tell('кончились салфетки'); assert.match(await t.text('.answers'), /Салфетки для экранов: кончилось/); await t.enter(); assert.equal(await n('wipes'), 0); await t.tell('купить лампочку, мыло'); await t.enter(); assert.match(await t.text('.panel.r'), /Купить: 3[^]*Салфетки[^]*кончилось[^]*Лампочка[^]*Мыло/); await t.shot('shopping')
    await p.click('[aria-label="Куплено: Мыло"]'); await t.tell('купил салфетки 20 шт'); await t.enter(); assert.equal(await n('wipes'), 20); await t.tell('осталось 3 винта'); await t.enter(); assert.equal(await n('screws'), 3); assert.ok(await t.state('x => x.supplies.list.some(s => s.id === "screws")')); assert.deepEqual(await t.state('x => x.supplies.wants.map(w => w.label)'), ['Лампочка'])
    await p.click('[aria-label="Меньше: Изолента"]'); assert.equal(await n('tape'), 1); await t.tab('Вещи'); await p.click('.line:has-text("Изолента")'); assert.match(await t.text('.panel.r'), /Запас[^]*напомню, когда останется 0/); return t
  },
  async 'a look around before leaving, and coming back after a pause'(b, url) {
    const t = await open(b, url), { p } = t, later = async days => { await p.clock.setFixedTime(new Date(Date.now() + days * 864e5)); await p.reload(); await p.waitForSelector('.stats') }
    await t.tab('Сборы'); await p.evaluate(() => { const x = sortit.view, trip = 'demo-trip', need = x.trips.get(trip).need; sortit.send(need.map(item => ({ kind: 'packed', item, place: 'bag', leg: 'out', trip }))); sortit.send([{ kind: 'trip.depart', trip, leg: 'out', took: need, without: [] }]) })
    const power = p.locator('.panel.l button.row:has-text("Розетки и удлинители")'); assert.match(await power.innerText(), /ещё не видели: .*Павербанк/); await t.shot('sweep'); await power.click(); assert.equal(await power.getAttribute('aria-pressed'), 'true'); assert.match(await t.text('.panel.l'), /1 из \d/)
    await t.tab('Квартира'); await later(12); assert.match(await t.text('.panel.r'), /С возвращением[^]*1[12] дней назад[^]*вы уже дома/); await t.shot('back'); await p.click('text=Да, разобрать')
    const rows = p.locator('.panel.l .group .row.act'), n = await rows.count(); assert.ok(n >= 10, 'the way back was not checked, so all of it is to be found'); await p.click('[aria-label="В сумке нет: Павербанк"]'); await p.click('.modal >> text=Не нашлось'); assert.equal(await rows.count(), n - 1); assert.match(await t.text('.panel.l'), /Не вернулось[^]*Павербанк/)
    for (let i = 0; i < 20 && await rows.count(); i++) await rows.first().locator('button.row').click(); await p.click('text=Закрыть поездку'); return t
  },
  async 'a clean start: new things told in words'(b, url) {
    const t = await open(b, url), { p } = t, all = () => t.state('x => [...x.inv.items.values()].filter(i => !i.retired).map(i => [i.label, i.home])'); await p.click('text=Записать свои вещи'); await p.click('text=Начать чисто'); await t.tab('Порядок'); await p.waitForFunction(() => !document.querySelector('.toast')?.innerText.includes('Не ')); await t.tab('Квартира')
    await t.tell('ключи лежат на столе'); assert.match(await t.text('.answers'), /Новая вещь: Ключи[^]*Где именно/); await p.click('.answers .choice button >> nth=0'); assert.equal((await all()).length, 1)
    await t.tell('камеру положил на рабочий стол'); assert.match(await t.text('.answers'), /Новая вещь: Камера → /); await t.enter(); assert.deepEqual((await all()).map(x => x[0]), ['Ключи', 'Камера']); assert.ok((await t.where('missing')) == null)
    await t.tell('паспорт в сейфе, отвёртку убрал на рабочий стол'); await t.enter(); assert.match(await t.text('.modal'), /Паспорт|Отвёртка/); await p.keyboard.press('Escape'); await t.tell('зонт'); await t.enter(); assert.equal(await p.inputValue('.modal input >> nth=0'), 'Зонт'); await p.waitForSelector('.modal :focus'); await p.keyboard.press('Escape'); await p.waitForSelector('.modal', { state: 'detached' })
    await t.tab('Порядок'); await p.click('text=Обойти квартиру'); await p.fill('.panel.r textarea', '3 батарейки, ноутбук, футболка чёрная, гантель'); await p.click('text=Записать и дальше'); await p.click('text=Закончить позже'); assert.deepEqual(await t.state('x => [...x.inv.items.values()].filter(i => /Бат|Фут/.test(i.label)).map(i => [i.label, i.count, i.category, i.color || null])'), [['Батарейки', 3, 'Питание', null], ['Футболка чёрная', 1, 'Одежда', 'ink']])
    await t.tell('завтра в 9 снимаю интервью'); await t.enter(); for (const n of ['Ноутбук', 'Гантель']) await p.click(`.modal label:has-text("${n}")`); await p.click('text=Начать сборы'); await p.waitForSelector('.panel.r >> text=Размер прикинут по названию', { timeout: 30000 }); assert.match(await t.text('.panel.r'), /прикинут по названию: Ноутбук[^]*Без размеров: Гантель/); return t
  },
  async 'a dictated text becomes checked lines'(b, url) {
    const t = await open(b, url), { p } = t; await t.tell('вчера вечером положил ключи на рабочий стол'); assert.match(await t.text('.answers'), /Ключи вчера, 20:00/); await t.enter(); const hour = await t.state('x => new Date(x.L.locate(x.inv, "keys").at).getHours()'); assert.equal((await t.where('keys')).place === 'desk', hour === 20)
    await p.focus('#command'); await p.evaluate(() => { const d = new DataTransfer(); d.setData('text', 'Сегодня камеру положил на рабочий стол.\nБелую футболку в стирку, отдал Саше второй объектив до пятницы.\nКупил отвёртку, положил в коробку 07.\nЖёлтый кабель лежит на столе.\nЗавтра в 9 снимаю интервью, ночую две ночи.\nНадо зарядить свет.'); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })) })
    await p.waitForSelector('.heard'); assert.equal(await p.locator('.heard .one').count(), 7); assert.equal(await p.locator('.heard .one.on').count(), 5); await t.shot('notes'); await p.selectOption('.heard .two select >> nth=1', 'ktable'); assert.equal(await p.locator('.heard .one.on').count(), 6)
    await p.click('.modal .btn.main'); await p.waitForSelector('[aria-label="Новая поездка"].modal, .modal[aria-label="Новая поездка"]'); assert.equal((await t.where('cam')).place, 'desk'); assert.equal((await t.where('c04')).place, 'ktable'); assert.deepEqual(await t.state('x => [x.clothes.get("tee").state, [...x.inv.items.values()].some(i => i.label === "Отвёртка" && i.home === "k07"), x.inv.places.get(x.L.locate(x.inv, "lens").place).label]'), ['worn', true, 'Саша']); return t
  },
  async 'a shoot planned at home'(b, url) {
    const t = await open(b, url), { p } = t, n = await p.evaluate(() => sortit.log.length), was = await t.where('cam'); await p.click('text=Съёмка дома'); await p.waitForSelector('.shot canvas'); await p.waitForTimeout(1200)
    assert.match(await t.text('.panel.r'), /Кадр чистый/); assert.match(await t.text('.panel.r'), /Камера А[^]*Шкаф 01 · Полка 02/); await t.shot('shoot')
    assert.ok(await p.evaluate(() => { const c = document.querySelector('.shot canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / d.length * 4 / 3 > 25 }), 'the preview shows a picture')
    const at = await p.evaluate(() => { const c = v.rigs().cam; return v.screen({ clone: () => c.clone() }) }), before = await p.evaluate(() => v.rigs().cam.toArray()); await p.mouse.move(at.x, at.y); await p.mouse.down(); await p.mouse.move(at.x + 60, at.y + 25, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(300)
    assert.notDeepEqual(await p.evaluate(() => v.rigs().cam.toArray()), before, 'the camera is dragged'); await p.click('text=85 мм'); assert.match(await t.text('.panel.r'), /85 мм, до героя/)
    await p.click('.shot'); await p.waitForSelector('.finder:not([hidden])'); await t.shot('shoot-frame'); await p.keyboard.press('Escape'); await p.waitForSelector('.shot canvas'); assert.equal(await p.evaluate(() => sortit.log.length), n, 'a plan writes nothing by itself')
    await p.click('text=Сохранить план'); await p.fill('.modal input', 'Говорящая голова'); await p.click('.modal >> text=Сохранить >> nth=-1'); assert.deepEqual(await t.where('cam'), was, 'the real camera stays on its shelf')
    await p.click('.row.act:has-text("Камера А") >> text=Принёс'); assert.equal((await t.where('cam')).place, 'studio'); await p.click('text=Закрыть'); await p.click('.panel.r >> text=Говорящая голова'); assert.match(await t.text('.panel.r h2'), /Говорящая голова/)
    await p.click('text=Удалить план'); assert.doesNotMatch(await t.text('.panel.r'), /Говорящая голова/); await p.click('.toast >> text=Отменить'); assert.match(await t.text('.panel.r'), /Говорящая голова/); return t
  },
  async 'my own bag: its size, weight and limit'(b, url) {
    const t = await open(b, url), { p } = t, ready = () => p.waitForFunction(() => /Около|Тяжелее/.test(document.querySelector('.panel.r')?.innerText || ''), null, { timeout: 60000 }); await t.tab('Сборы'); await ready(); assert.match(await t.text('.panel.r'), /без самой сумки/)
    await p.click('text=Вписать размеры своей'); const n = i => `.modal .three input >> nth=${i}`; await p.fill(n(0), '40'); await p.fill(n(1), '220'); await p.fill(n(2), '55'); await p.click('.modal >> text=Сохранить'); assert.match(await t.text('.modal'), /Толщина: от/)
    await p.fill(n(1), '25'); await p.fill('.modal .two input >> nth=0', '1.4'); await p.fill('.modal .two input >> nth=1', '3'); await p.click('.modal >> text=Сохранить'); assert.deepEqual(await t.state('x => { const b = x.inv.places.get("bag"); return [b.sizeMm, b.massG, b.limitG] }'), [[400, 250, 550], 1400, 3000])
    await t.tab('Сборы'); await ready(); assert.match(await t.text('.panel.r'), /Тяжелее предела/); assert.match(await t.text('.panel.r'), /40 × 25 × 55 см/); await t.shot('mybag'); return t
  },
  async 'several variants of the home side by side'(b, url) {
    const t = await open(b, url), { p } = t, moves = () => p.evaluate(() => Object.keys(v.draftState().changes)), spin = async id => { await p.evaluate(i => v.pick(i), id); await p.click('.panel.r >> text=Повернуть'); await p.click('.panel.r >> text=Повернуть') }
    await p.click('.dock >> text=/Расставить/'); await spin('sofa'); await p.click('text=Оставить вариантом'); await p.click('.chips >> text=Как сейчас'); assert.deepEqual(await moves(), [])
    await p.click('[aria-label="Синяя"]'); await p.click('.chips >> text=Вариант 1'); await p.click('.modal >> text=Сохранить новым вариантом'); assert.deepEqual(await moves(), ['sofa']); await p.click('.chips >> text=Вариант 1'); await p.fill('.modal input', 'Диван иначе'); await p.click('.modal >> text=Сохранить')
    await p.click('text=Рядом'); await p.waitForFunction(() => document.querySelectorAll('.sides img').length === 3 && !document.querySelector('.sides button').disabled, null, { timeout: 60000 }); await t.shot('sides'); assert.deepEqual(await moves(), ['sofa']); assert.match(await t.text('.sides'), /Диван иначе[^]*Стоит иначе[^]*Отделка/)
    await p.click('.sides figure >> nth=2 >> text=Показать'); assert.deepEqual(await moves(), []); await p.click('text=Готово'); await p.reload(); await p.waitForSelector('.dock >> text=/Вариант/'); assert.equal(await t.state('() => sortit.log.some(e => e.kind.startsWith("furn.") || e.kind === "finish.set")'), false); return t
  },
  async 'furniture can be placed, moved and removed'(b, url) {
    const t = await open(b, url), { p } = t, variant = () => p.evaluate(() => { const l = sortit.log, off = new Set(l.filter(e => e.kind === 'variant.drop').map(e => e.variant)); return l.filter(e => e.kind === 'variant.save' && !off.has(e.variant)).length }), at = id => p.evaluate(i => { const s = v.screen(v.at.place(i)); return [s.x, s.y] }, id)
    await p.click('.dock >> text=/Расставить/'); await p.click('text=Добавить мебель'); await p.selectOption('.modal select >> nth=0', 'rack'); await p.fill('.modal input >> nth=0', 'Стеллаж 09'); await p.fill('.modal input[type=number] >> nth=0', '3'); await p.click('.modal button[type=submit]')
    await p.waitForSelector('.panel.r >> text=Стеллаж 09'); assert.equal(await t.state('x => [...x.inv.places.values()].filter(p => x.inv.places.get(p.parent)?.label === "Стеллаж 09").length'), 3); await t.shot('piece')
    await p.click('.panel.r >> text=Повернуть'); assert.equal(await p.evaluate(() => Object.keys(v.draftState().changes).length), 1); await p.click('.panel.r >> text=Как было'); await p.click('.panel.r >> text=Готово')
    await p.click('.dock >> text=/Расставить/'); await p.evaluate(() => v.pick('sofa')); await p.click('.panel.r >> text=Повернуть'); await p.click('.panel.r >> text=Повернуть'); await t.shot('arrange'); await p.click('button:text-is("Оставить вариантом")'); await p.click('.panel.r >> text=Готово'); assert.equal(await variant(), 1); assert.equal(await t.state('() => sortit.log.filter(e => e.furn === "sofa").length'), 0)
    await p.click('.dock >> text=/Вариант/'); await p.click('button:text-is("Так и стоит дома")'); assert.equal(await variant(), 0); assert.equal(await t.state('() => sortit.log.filter(e => e.furn === "sofa").length'), 1)
    await t.tell('клей положил на стеллаж 09'); await p.keyboard.press('Escape'); await p.reload(); await p.waitForSelector('.dock'); assert.ok(await p.evaluate(() => !!v.at.place([...sortit.view.inv.places.values()].find(p => p.label === 'Стеллаж 09').id)))
    await p.click('.dock >> text=/Расставить/'); await p.evaluate(() => v.pick(sortit.log.find(e => e.kind === 'furn.add').furn)); await p.click('.panel.r >> text=Убрать'); assert.equal(await t.state('x => [...x.inv.places.values()].filter(p => p.label === "Стеллаж 09").length'), 0); await p.click('text=Отменить'); assert.equal(await t.state('x => [...x.inv.places.values()].filter(p => p.label === "Стеллаж 09").length'), 1)
    await p.evaluate(() => v.pick('cabinet')); assert.match(await t.text('.panel.r'), /сначала запишите/)
    return t
  },
  async 'without 3D the plan still answers'(b, url) {
    const t = await open(b, url + '&flat'), { p } = t; await t.tell('Где головка?'); await t.enter(); assert.match(await t.text('.panel.r'), /Полка 03/); assert.equal(await p.locator('.plan2d rect[fill="#ffb454"]').count(), 1); await t.shot('flat'); await t.tab('Сборы'); assert.match(await t.text('.panel.l'), /Прихожая/)
    return t
  }
})

function plan(args, tests) {
  const flag = { type: 'boolean' }, value = { type: 'string' }
  const { values: opt, positionals, tokens } = parseArgs({ args, allowPositionals: true, tokens: true,
    options: { channel: value, case: value, progress: flag, gpu: flag, serial: flag } })
  if (tokens.filter(t => t.kind === 'option' && t.name === 'case').length + positionals.length > 1)
    throw Error('Choose one scenario name or substring')
  if (opt.channel !== undefined && !['chrome', 'msedge'].includes(opt.channel)) throw Error('Expected --channel chrome or msedge')
  const filter = opt.case ?? positionals[0], all = Object.entries(tests)
  const queue = all.filter(([name]) => filter === undefined || (opt.case !== undefined ? name === filter : name.includes(filter)))
  if (!queue.length || filter?.trim() === '') throw Error('No matching scenarios')
  return { opt, queue, total: all.length, mode: filter === undefined ? 'FULL' : 'FILTERED' }
}

async function main(args, chromium, log = console.log) {
  let attempted = 0, passed = 0, bad = 0
  const counted = Object.fromEntries(Object.entries(assert).map(([key, fn]) => [key, (...args) => {
    attempted++
    const result = fn(...args)
    passed++
    return result
  }]))
  const { opt, queue, total, mode } = plan(args, scenarios(counted)), selected = queue.length
  const workers = opt.serial ? 1 : 2
  log(mode, selected + '/' + total, 'scenarios', opt.channel || 'chromium', opt.gpu ? 'browser graphics defaults' : 'SwiftShader', 'workers', workers)
  const server = http.createServer(serve)
  let browser
  try {
    await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok))
    const url = 'http://127.0.0.1:' + server.address().port + '/web/?n=0&pr=0.3'
    if (opt.progress) log('Loopback listening, launching browser')
    browser = await (chromium || require('playwright').chromium).launch({
      channel: opt.channel, chromiumSandbox: true, env: { ...process.env, LC_ALL: 'C.UTF-8' }, args: opt.gpu ? [] : GL
    })
    log('Browser', browser.version())
    async function one([name, run]) {
      const start = Date.now()
      const step = (...args) => { if (opt.progress) log(name, Date.now() - start + 'ms', ...args) }
      const job = { browser, name, log, step, diagnose: opt.gpu || opt.progress }
      step('opening context')
      try {
        const t = await run(job, url)
        counted.deepEqual(t.errors, [])
        log('ok  ', name, Math.round((Date.now() - start) / 1000) + ' s')
      } catch (e) {
        bad++
        log('FAIL', name, '\n    ', e.message.split('\n').slice(0, 9).join('\n     '), (e.stack.match(/check\.cjs:\d+:\d+/g) || []).slice(0, 2).join(' '))
        if (shots) await job.ctx?.pages()[0]?.screenshot({ path: path.join(shots, 'fail-' + name.replace(/\W+/g, '-') + '.png') })
          .catch(err => log('Screenshot failed', err.message))
      } finally { await job.ctx?.close() }
    }
    await Promise.all(Array.from({ length: workers }, async () => { while (queue.length) await one(queue.shift()) }))
  } finally {
    try { await browser?.close() } finally { server.close() }
  }
  log(mode, (selected - bad) + '/' + selected, 'scenarios passed,', passed + '/' + attempted, 'assertions passed/attempted')
  return bad ? 1 : 0
}

module.exports = { fileFor, main, plan, scenarios, serve }
if (require.main === module) main(process.argv.slice(2)).then(code => { process.exitCode = code })
  .catch(e => { console.error(e); process.exitCode = 1 })
