// What a name alone suggests about a new thing: its picture, its section and whether it is cloth. Everything can be changed in its form.
// The last column is a similar thing in the sample catalogue of the bag. Its size stands in until the real one is written down.
import { saidColor } from './colors.js'

const ROWS = [
  ['pants', /шорты|юбк/, 'Одежда', 1, 'shorts'], ['pants', /джинс|брюк|штаны|леггинс|треники/, 'Одежда', 1, 'jeans'],
  ['hat', /^шапк|^кепк|панам|^берет/, 'Одежда', 1], ['jacket', /худи|свитер|толстовк|свитшот|кофт/, 'Одежда', 1, 'hoodie'], ['jacket', /куртк|пальто|пуховик|ветровк|пиджак/, 'Одежда', 1, 'jacket'],
  ['socks', /носк|носок/, 'Одежда', 1, 'sock1'], ['socks', /трус|бель[её]$|бель[её] /, 'Одежда', 1, 'und1'], ['shirt', /футболк|рубашк|майк|поло$|лонгслив|плать/, 'Одежда', 1, 'tee1'],
  ['towel', /полотен/, 'Дом', 1, 'towel'], ['shoes', /кроссов|ботин|туфл|обувь|тапк|сапог|кеды/, 'Обувь'],
  ['bank', /павербанк|повербанк|пауэрбанк/, 'Питание', 0, 'bank'], ['charger', /заряд|блок питания/, 'Питание', 0, 'charger'], ['cable', /кабел|провод|шнур|удлинит/, 'Кабели'], ['battery', /аккум|батаре/, 'Питание'],
  ['camera', /^камер|фотоаппарат/, 'Съёмка', 0, 'cam'], ['lens', /объектив/, 'Съёмка', 0, 'lens'], ['case', /петличк/, 'Звук', 0, 'mic'], ['light', /^свет|ламп|фонар/, 'Свет', 0, 'light'], ['stand', /стойк|штатив/, 'Свет', 0, 'stand'], ['head', /головк/, 'Свет', 0, 'head'],
  ['laptop', /ноутбук|макбук/, 'Компьютер', 0, 'lap'], ['tablet', /планшет|айпад/, 'Компьютер'], ['hub', /хаб|адаптер|переходник/, 'Компьютер'], ['phones', /наушник/, 'Звук', 0, 'phones'],
  ['tool', /отв[её]ртк|молот|ключ на|плоскогуб|дрель|инструмент/, 'Инструменты'], ['keys', /ключ/, 'Важное', 0, 'keys'], ['passport', /паспорт|документ|права|снилс|полис/, 'Важное', 0, 'pass'],
  ['book', /книг|блокнот|тетрад/, 'Дом'], ['bottle', /бутыл|термос/, 'Дом', 0, 'bottle'], ['bottle', /кружк|стакан/, 'Дом'], ['umbrella', /зонт/, 'Дом'],
  ['brush', /щ[её]тк/, 'Уход'], ['pouch', /косметич/, 'Уход', 0, 'wash'], ['pouch', /мешоч/, 'Дом'], ['case', /чехол|кейс/, 'Разное'], ['suitcase', /чемодан/, 'Сумки'], ['backpack', /рюкзак|сумк/, 'Сумки']
]
const row = name => ROWS.find(([, re]) => re.test(String(name).toLowerCase()))
export const lookOf = name => row(name)?.[0] || 'box'
export const guess = name => { const r = row(name), color = saidColor(String(name)); return { category: r?.[2] || 'Разное', look: r?.[0] || 'box', ...(r?.[3] ? { soft: true } : {}), ...(r?.[2] === 'Важное' ? { critical: true } : {}), ...(color ? { color } : {}) } }
export const similar = name => row(name)?.[4] || null
