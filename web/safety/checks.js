const gasRulesUrl = 'https://www.vladoblgaz.ru/uslugi/obsluzhivanie-gazovogo-oborudovaniya-dlya-fizicheskikh-lits/prikaz_1614.pdf'
const tripAdviceUrl = 'https://60.mchs.gov.ru/deyatelnost/press-centr/novosti/5532184'

export const checks = [
  {
    id: 'water-hoses',
    title: 'Подводки и соединения',
    detail: 'Ищите капли, вздутия, заломы и ржавчину на оплётке. Для VALTEC VTf проверка герметичности и затяжки нужна не реже раза в 6 месяцев.',
    when: 'По паспорту установленной подводки',
    url: 'https://valtec.ru/document/technical/passport-VTf-1123.pdf#page=3',
  },
  {
    id: 'water-valves',
    title: 'Квартирные краны воды',
    detail: 'Уточните, какие краны перекрывают холодную и горячую воду в квартире. Проверьте доступ к ним. Если кран заедает или непонятно, что он перекрывает, вызовите сантехника.',
    when: 'При заселении, после работ и перед поездкой',
    url: tripAdviceUrl,
  },
  {
    id: 'leak-alarm',
    title: 'Защита от протечек',
    detail: 'Если система установлена, проверьте по паспорту сигнал тревоги и фактическое перекрытие воды. Отдельно проверьте, показывает ли система неисправности.',
    when: 'По паспорту системы и после работ с ней',
    url: 'https://gidrolock-m.ru/download/pasport_gidrolock_universal.pdf#page=9',
  },
  {
    id: 'smoke-alarm',
    title: 'Автономный дымовой извещатель',
    detail: 'Проверьте сигнал штатным способом и убедитесь, что он слышен в спальне. Батарею и прибор меняйте в сроки, указанные изготовителем.',
    when: 'По инструкции изготовителя',
    url: 'https://69.mchs.gov.ru/deyatelnost/press-centr/novosti/5846042',
  },
  {
    id: 'extinguisher',
    title: 'Огнетушитель',
    detail: 'Убедитесь, что огнетушитель доступен. Осмотрите корпус, пломбу и манометр, если он есть. Сроки обслуживания и перезарядки сверяйте с паспортом.',
    when: 'По паспорту огнетушителя',
    url: 'https://60.mchs.gov.ru/deyatelnost/press-centr/novosti/5672360',
  },
  {
    id: 'electrical',
    title: 'Розетки, вилки и шнуры',
    detail: 'Осмотрите их без разборки. При оплавлении, повреждённой изоляции или запахе гари прекратите пользоваться розеткой или прибором и вызовите электрика.',
    when: 'При осмотре дома и при признаках повреждения',
    url: 'https://63.mchs.gov.ru/rekomendacii-naseleniyu/bezopasnost-pri-ispolzovanii-elektropriborov',
  },
  {
    id: 'egress',
    title: 'Путь к лестнице',
    detail: 'Уберите вещи с пути к выходу. Проверьте, что обе входные двери открываются изнутри без задержки и проход к лестнице свободен.',
    when: 'После перестановки и перед отъездом',
    url: 'https://12.mchs.gov.ru/deyatelnost/press-centr/novosti/1705118',
  },
]

const beforeLeaving = {
  power: {
    id: 'power',
    title: 'Плита и электроприборы',
    detail: 'Выключите плиту и нагреватели. Отключите утюг и лишние зарядки. Оставьте питание приборам, которым оно нужно и для которых изготовитель допускает работу без присмотра.',
    url: tripAdviceUrl,
  },
  water: {
    id: 'water',
    title: 'Проверить воду',
    detail: 'Дождитесь окончания стирки и мойки. Проверьте, что у доступных кранов и соединений сухо.',
    url: tripAdviceUrl,
  },
  waterShutoff: {
    id: 'water-shutoff',
    title: 'Перекрыть воду в квартире',
    detail: 'Если оборудование допускает остановку водоснабжения, закройте известные квартирные вводы холодной и горячей воды. Оставьте стояки и отопление в штатном режиме.',
    url: tripAdviceUrl,
  },
  gasUnknown: {
    id: 'gas-unknown',
    title: 'Уточнить, есть ли газ',
    detail: 'Уточните по документам или у управляющей организации, есть ли газовые приборы. Пока данных нет, оставьте статус неизвестным.',
    url: gasRulesUrl,
  },
  gasAfterUse: {
    id: 'gas-after-use',
    title: 'Закрыть газ после пользования',
    detail: 'После пользования газом закройте краны на газовых приборах. Если баллон СУГ находится внутри дома или квартиры, закройте также его вентиль.',
    url: gasRulesUrl,
  },
  gas24: {
    id: 'gas-over-24',
    title: 'Газ, если никого не будет более 24 ч',
    detail: 'В квартире МКД закройте краны на ответвлениях к бытовым газовым приборам. Исключение — отопительные приборы для непрерывной работы с соответствующей автоматикой безопасности.',
    url: gasRulesUrl,
  },
  gas48: {
    id: 'gas-over-48',
    title: 'Газ, если никого не будет более 48 ч',
    detail: 'В квартире МКД закройте также краны на ответвлениях ко всем газовым отопительным приборам, включая рассчитанные на непрерывную работу с автоматикой безопасности.',
    url: gasRulesUrl,
  },
  week: {
    id: 'week-plan',
    title: 'Договориться об осмотрах',
    detail: 'Согласуйте с доверенным человеком, как попасть в квартиру и когда её осмотреть. Оставьте ему номер аварийно-диспетчерской службы дома.',
    url: tripAdviceUrl,
  },
}

export function departure(days, gas) {
  const over48Hours = days === 'long' || days === 'week'
  const over24Hours = days === 'day' || over48Hours
  const rows = [beforeLeaving.power, beforeLeaving.water]

  if (over24Hours) rows.push(beforeLeaving.waterShutoff)

  if (gas === 'unknown') rows.push(beforeLeaving.gasUnknown)
  if (gas === 'yes') {
    rows.push(beforeLeaving.gasAfterUse)
    if (over24Hours) rows.push(beforeLeaving.gas24)
    if (over48Hours) rows.push(beforeLeaving.gas48)
  }

  if (days === 'week') rows.push(beforeLeaving.week)

  return rows.map(row => ({ ...row }))
}
