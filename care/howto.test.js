import test from 'node:test'
import assert from 'node:assert/strict'
import { HOWTO } from './howto.js'
import { fold } from './index.js'

const screens = HOWTO.find(h => h.id === 'screens')

test('screen help starts with model and surface, then stops if guidance is missing', () => {
  const [first, second] = screens.steps
  assert.match(first, /точную модель.*покрыти/i)
  assert.match(second, /инструкци.*производителя.*отложите/i)
  // This preset has no device or material input. Even saved tasks can be renamed.
  assert.doesNotMatch([...screens.steps, screens.why].join(' '), /смочи|влажн|водой|спирт|раствор/i)
})

test('saved screen tasks still resolve to a scoped Apple example after renaming', () => {
  const task = { id: 's1', kind: 'care.task', task: 's', at: '2026-01-01T12:00:00Z', label: screens.label, howto: 'screens', days: 14, minutes: 10 }
  const edit = { id: 's2', kind: 'care.edit', task: 's', at: '2026-01-02T12:00:00Z', label: 'Monitor' }
  const saved = fold([task, edit]).tasks.get('s')
  assert.equal(saved.label, 'Monitor')
  const help = HOWTO.find(h => h.id === saved.howto)
  assert.deepEqual([saved.days, saved.minutes], [help.days, help.minutes])
  assert.deepEqual(help.src, ['Apple', 'https://support.apple.com/103258'])
  assert.match(help.why, /Apple.*нанотекстур/i)
})
