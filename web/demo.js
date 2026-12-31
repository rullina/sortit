// The example home. Everything here is invented: places, belongings, times and measurements.
const shelf = (id, n) => ({ id, label: 'Полка ' + n, type: 'shelf' })
export default {
  places: [{ id: 'home', label: 'Квартира', type: 'home', in: [
    { id: 'studio', label: 'Студия', type: 'room', in: [
      { id: 'cab', label: 'Шкаф 01', type: 'cabinet', in: [shelf('s01', '01'), shelf('s02', '02'), shelf('s03', '03'), shelf('s04', '04'), shelf('s05', '05')] },
      { id: 'desk', label: 'Рабочий стол', type: 'surface' }, { id: 'chest', label: 'Комод', type: 'surface' }, { id: 'dock', label: 'Зарядная станция', type: 'surface', aliases: ['зарядка'] }, { id: 'coffee', label: 'Журнальный столик', type: 'surface' }, { id: 'sofa', label: 'Диван', type: 'surface' }] },
    { id: 'kitchen', label: 'Кухня', type: 'room', in: [{ id: 'counter', label: 'Столешница', type: 'surface' }, { id: 'ktable', label: 'Кухонный стол', type: 'surface' }] },
    { id: 'store', label: 'Кладовка', type: 'room', in: [
      { id: 'rack', label: 'Стеллаж 02', type: 'cabinet', in: [shelf('r01', '01'), { ...shelf('r02', '02'), in: [{ id: 'k07', label: 'Коробка 07', type: 'box', look: 'crate' }] }, shelf('r03', '03'), { ...shelf('r04', '04'), in: [{ id: 'suitcase', label: 'Чемодан', type: 'bag', look: 'suitcase' }] }] },
      { id: 'boxes', label: 'Коробки', type: 'surface' }, { id: 'corner', label: 'Угол у стеллажа', type: 'surface' }] },
    { id: 'bedroom', label: 'Спальня', type: 'room', in: [{ id: 'wardrobe', label: 'Гардероб', type: 'cabinet', in: [shelf('w01', '01'), shelf('w02', '02'), shelf('w03', '03'), shelf('w04', '04'), { id: 'rail', label: 'Под штангой', type: 'shelf' }] }, { id: 'nightstand', label: 'Тумбочка', type: 'surface' }, { id: 'bed', label: 'Кровать', type: 'surface' }] },
    { id: 'hall', label: 'Прихожая', type: 'room', in: [
      { id: 'bench', label: 'Скамья', type: 'surface', in: [{ id: 'bag', label: 'Рюкзак', type: 'bag', look: 'backpack', in: [{ id: 'front', label: 'Передний карман', type: 'pocket' }, { id: 'sleeve', label: 'Отсек у спины', type: 'pocket' }] }] },
      { id: 'hooks', label: 'Вешалка', type: 'surface' }, { id: 'shoes', label: 'Обувница', type: 'surface' }, { id: 'keyrail', label: 'Полка для ключей', type: 'surface' }] },
    { id: 'bath', label: 'Ванная', type: 'room', in: [{ id: 'basin', label: 'Раковина', type: 'surface' }, { id: 'washer', label: 'Стиральная машина', type: 'surface' }] }
  ] }],
  items: [
    { id: 'cam', label: 'Камера А', category: 'Съёмка', look: 'camera', home: 's02', pack: 'cam', critical: true, fragile: true, power: { hours: 1.5 }, seen: [['s02', 24 * 9], ['desk', 28], ['s02', 14, 'Камеру вернул на вторую полку']] },
    { id: 'lens', label: 'Второй объектив', category: 'Съёмка', look: 'lens', home: 's02', pack: 'lens', fragile: true, seen: [['s02', 24 * 9]] },
    { id: 'mic', label: 'Петлички', aliases: ['микрофоны', 'петличка'], category: 'Звук', look: 'case', home: 's02', pack: 'mic', seen: [['s02', 14]] },
    { id: 'recv', label: 'Приёмник петличек', category: 'Звук', look: 'hub', home: 's02', fits: 'mic', critical: true, sizeMm: [55, 40, 18], massG: 32, seen: [['s02', 14]] },
    { id: 'stand', label: 'Стойка С01', aliases: ['штатив'], category: 'Свет', look: 'stand', home: 'corner', pack: 'stand', seen: [['corner', 24 * 3]] },
    { id: 'head', label: 'Головка Г01', aliases: ['шаровая головка', 'головка от стойки'], category: 'Свет', look: 'head', home: 's03', fits: 'stand', critical: true, pack: 'head', seen: [['s03', 24 * 9], ['s03', 24 * 3]] },
    { id: 'light1', label: 'Свет Ф01', aliases: ['лампа ф01'], category: 'Свет', look: 'light', home: 's04', pack: 'light', fragile: true, power: { hours: 2 }, seen: [['s04', 24 * 3]] },
    { id: 'light2', label: 'Свет Ф02', aliases: ['лампа ф02'], category: 'Свет', look: 'light', home: 's04', fragile: true, sizeMm: [190, 130, 32], massG: 620, power: { hours: 2 }, seen: [['s04', 24 * 3], ['dock', 3]] },
    { id: 'batt', label: 'Аккумуляторы, 4 шт.', aliases: ['батарейки камеры', 'аккумуляторы'], category: 'Питание', look: 'battery', home: 'dock', pack: 'batt', critical: true, count: 4, power: { hours: 3 }, seen: [['dock', 3]] },
    { id: 'charger', label: 'Зарядка 65 Вт', aliases: ['зарядка', 'блок питания'], category: 'Питание', look: 'charger', home: 'dock', pack: 'charger', seen: [['dock', 24]] },
    { id: 'bank', label: 'Павербанк', category: 'Питание', look: 'bank', home: 'keyrail', pack: 'bank', power: { hours: 4 }, seen: [['keyrail', 30]] },
    { id: 'c01', label: 'Кабель К01', aliases: ['чёрный кабель', 'кабель камеры'], category: 'Кабели', look: 'cable', color: 'ink', home: 'desk', ends: ['HDMI', 'HDMI'], lengthM: 1.5, carries: 'видео', note: 'Камера → захват.', sizeMm: [150, 150, 35], massG: 90, seen: [['desk', 24 * 6]] },
    { id: 'c02', label: 'Кабель К02', aliases: ['чёрный кабель', 'кабель захвата'], category: 'Кабели', look: 'cable', color: 'ink', home: 'desk', ends: ['USB-C', 'USB-C'], lengthM: 1, carries: 'видео и данные', note: 'Захват → ноутбук.', sizeMm: [150, 150, 30], massG: 60, seen: [['desk', 24 * 6]] },
    { id: 'c04', label: 'Кабель К04', aliases: ['жёлтый кабель', 'запасной usb-c', 'запасной кабель'], category: 'Кабели', look: 'cable', color: 'yellow', home: 'k07', ends: ['USB-C', 'USB-C'], lengthM: 2, note: 'Видео не проверено.', sizeMm: [150, 150, 40], massG: 80, seen: [['k07', 24 * 20]] },
    { id: 'capture', label: 'Карта захвата', aliases: ['захват'], category: 'Съёмка', look: 'hub', home: 'desk', sizeMm: [110, 60, 24], massG: 120, seen: [['desk', 24 * 6]] },
    { id: 'router', label: 'Роутер', aliases: ['вайфай', 'wi-fi'], category: 'Компьютер', look: 'hub', color: 'linen', home: 'chest', sizeMm: [220, 150, 40], massG: 350, seen: [['chest', 24 * 44]] },
    { id: 'c05', label: 'Кабель К05', aliases: ['сетевой кабель', 'интернет кабель'], category: 'Кабели', look: 'cable', color: 'teal', home: 'desk', ends: ['Ethernet', 'Ethernet'], lengthM: 8, carries: 'интернет', note: 'Роутер → ноутбук.', sizeMm: [180, 180, 40], massG: 220, seen: [['desk', 24 * 44]] },
    { id: 'lap', label: 'Ноутбук', category: 'Компьютер', look: 'laptop', home: 'desk', pack: 'lap', critical: true, power: { hours: 2 }, seen: [['ktable', 40], ['desk', 6]] },
    { id: 'phones', label: 'Наушники', category: 'Звук', look: 'phones', home: 'chest', pack: 'phones', seen: [['chest', 20]] },
    { id: 'keys', label: 'Ключи', category: 'Важное', look: 'keys', home: 'keyrail', pack: 'keys', critical: true, seen: [['keyrail', 5]] },
    { id: 'pass', label: 'Паспорт', category: 'Важное', look: 'passport', home: 'chest', pack: 'pass', critical: true, seen: [['chest', 24 * 30]] },
    { id: 'tee', label: 'Футболка белая', category: 'Одежда', look: 'shirt', color: 'linen', home: 'w02', pack: 'tee1', soft: true, seen: [['w02', 24 * 2]] },
    { id: 'tee2', label: 'Футболка синяя', category: 'Одежда', look: 'shirt', color: 'royal', home: 'w02', pack: 'tee3', soft: true, seen: [['w02', 24 * 2]] },
    { id: 'jacket', label: 'Лёгкий пуховик', category: 'Одежда', look: 'jacket', home: 'w01', pack: 'jacket', soft: true, seen: [['w01', 24 * 12]] },
    { id: 'jeans', label: 'Джинсы', category: 'Одежда', look: 'pants', color: 'navy', home: 'w03', soft: true, sizeMm: [300, 250, 45], massG: 620, seen: [['w03', 24 * 2]] },
    { id: 'chinos', label: 'Бежевые брюки', category: 'Одежда', look: 'pants', color: '#dccaa8', home: 'w03', soft: true, sizeMm: [300, 250, 40], massG: 450, seen: [['w03', 24 * 9]] },
    { id: 'hat', label: 'Шапка', category: 'Одежда', look: 'hat', color: 'orange', home: 'w01', soft: true, sizeMm: [200, 180, 60], massG: 90, seen: [['w01', 24 * 12]] },
    { id: 'socks', label: 'Носки', category: 'Одежда', look: 'socks', home: 'w03', pack: 'sock1', soft: true, count: 6, perNight: 1, seen: [['w03', 24 * 2]] },
    { id: 'towel', label: 'Полотенце', category: 'Одежда', look: 'towel', home: 'w04', pack: 'towel', soft: true, seen: [['w04', 24 * 7]] },
    { id: 'wash', label: 'Косметичка', category: 'Уход', look: 'pouch', home: 'basin', pack: 'wash', seen: [['basin', 9]] },
    { id: 'brush', label: 'Зубная щётка', aliases: ['щётка'], category: 'Уход', look: 'brush', home: 'basin', sizeMm: [30, 30, 190], massG: 40, last: true, seen: [['basin', 9]] },
    { id: 'bottle', label: 'Бутылка воды', category: 'Важное', look: 'bottle', home: 'counter', pack: 'bottle', seen: [['counter', 11]] },
    { id: 'sneakers', label: 'Кроссовки', category: 'Обувь', look: 'shoes', home: 'shoes', seen: [['shoes', 24]] },
    { id: 'tools', label: 'Инструменты', aliases: ['отвёртки'], category: 'Дом', look: 'tool', home: 'r03', seen: [['r03', 24 * 40]] },
    { id: 'screws', label: 'Винты 1/4 дюйма', aliases: ['винты'], category: 'Свет', look: 'small', color: 'steel', home: 'k07', count: 8, seen: [['k07', 24 * 20]] },
    { id: 'tablet', label: 'Планшет', category: 'Компьютер', look: 'tablet', home: 'chest', power: { hours: 2.5 }, seen: [['coffee', 24 * 4], ['coffee', 24 * 2], ['coffee', 26]] },
    { id: 'wipes', label: 'Салфетки для экранов', category: 'Дом', look: 'pouch', color: 'royal', home: 'chest', count: 14, supply: { min: 5 }, sizeMm: [180, 100, 60], massG: 210, seen: [['chest', 24 * 6]] },
    { id: 'aa', label: 'Батарейки AA', aliases: ['пальчиковые батарейки'], category: 'Дом', look: 'small', color: 'green', home: 'k07', count: 2, supply: { min: 4 }, sizeMm: [60, 50, 30], massG: 50, seen: [['k07', 24 * 9]] },
    { id: 'tape', label: 'Изолента', category: 'Дом', look: 'small', color: 'ink', home: 'r03', count: 2, supply: { min: 0 }, sizeMm: [65, 65, 20], massG: 60, seen: [['r03', 24 * 40]] },
    { id: 'umbrella', label: 'Зонт', category: 'Дом', look: 'umbrella', home: 'shoes', seen: [['shoes', 24 * 17]] },
    { id: 'book', label: 'Книга о свете', category: 'Дом', look: 'book', home: 'chest', seen: [['nightstand', 34]] }
  ],
  links: [
    { link: 'c01', from: 'cam.HDMI', to: 'capture.HDMI', carries: 'видео', lengthM: 1.5 }, { link: 'c02', from: 'capture.USB-C', to: 'lap.USB-C слева', carries: 'видео и данные', lengthM: 1 },
    { link: 'c05', from: 'router.порт 1', to: 'lap.Ethernet', carries: 'интернет', lengthM: 8 }
  ],
  readings: [{ item: 'batt', level: 0.35, ago: 3 }, { item: 'cam', level: 0.9, ago: 14 }, { item: 'light2', level: 0.2, ago: 3 }, { item: 'lap', level: 0.7, ago: 6 }],
  charging: [{ item: 'batt', channel: 1, ago: 3 }, { item: 'light2', channel: 2, ago: 3 }],
  clothes: [{ item: 'tee2', state: 'worn', ago: 26 }, { item: 'socks', state: 'worn', n: 2, ago: 26 }],
  chargers: [{ id: 'dock', label: 'Зарядная станция', channels: 3 }],
  care: [
    { task: 'reset', label: 'Вернуть вещи со столов', zone: 'studio', days: 1, minutes: 2, how: 'Только то, что лежит не дома.', done: 30 },
    { task: 'touch', label: 'Протереть ручки и выключатели', zone: 'hall', days: 3, minutes: 5, how: 'Чуть влажной салфеткой.', howto: 'touch', done: 24 * 5 },
    { task: 'floor', label: 'Пол в студии и прихожей', zone: 'studio', days: 7, minutes: 20, how: 'Сначала сухая уборка, потом влажная.', done: 24 * 6 },
    { task: 'cables', label: 'Проверить провода у стола', zone: 'desk', days: 28, minutes: 10, how: 'Перегибы, натяжение, пыль на разъёмах.', howto: 'gear', done: 24 * 31 }
  ],
  devices: [{ id: 'treadmill', label: 'Беговая дорожка', furniture: 'treadmill', model: null, manual: null }],
  zones: [{ zone: 'cab', ago: 14 }],
  kits: [
    { kit: 'daily', label: 'Каждый день', items: ['keys', 'phones', 'bank', 'bottle'] },
    { kit: 'shoot', label: 'Съёмка на выезде', words: ['интервью'], items: ['cam', 'lens', 'mic', 'recv', 'stand', 'head', 'light2', 'batt', 'charger', 'lap', 'keys', 'bottle'] },
    { kit: 'night', label: 'Ночёвка', items: ['tee', 'socks', 'wash', 'brush', 'charger', 'keys', 'pass'] }
  ],
  outfits: [{ outfit: 'day', label: 'На каждый день', items: ['tee', 'jeans', 'socks', 'sneakers'] }, { outfit: 'set', label: 'На съёмку', items: ['tee2', 'chinos', 'socks', 'sneakers'] }, { outfit: 'cold', label: 'Когда холодно', items: ['hat', 'jacket', 'tee', 'jeans', 'socks', 'sneakers'] }],
  trip: { trip: 'demo-trip', title: 'Съёмка интервью', bag: 'bag', leave: '18:00', need: ['cam', 'mic', 'recv', 'stand', 'head', 'light2', 'batt', 'lap', 'tee', 'brush', 'keys', 'bank'] }
}
