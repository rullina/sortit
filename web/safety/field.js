export const field = [
    {
        id:'smoke-cooking', title:'Дым и пар у кухни',
        insight:'В испытаниях NIST расстояние до плиты влияло на ложные тревоги от готовки. МЧС Тюменской области советует учитывать это при выборе места.',
        action:'Уточните тип прибора и допустимые расстояния по паспорту. Для кухни подберите место со специалистом. Не отключайте защиту из-за готовки.',
        sources:[
          {label:'МЧС Тюменской области',url:'https://72.mchs.gov.ru/deyatelnost/press-centr/intervyu/5806904'},
          {label:'Испытания NIST',url:'https://www.nist.gov/publications/smoke-alarm-performance-kitchen-fires-and-nuisance-alarm-scenarios'}
        ]
    },
    {
        id: 'water-bypass',
        title: 'Вода может обойти датчик',
        insight: 'При утечке из бойлера вода растеклась по подвалу, а датчик у приямка остался сухим. Контактный датчик реагирует, когда вода доходит до электродов.',
        action: 'На сухом полу оцените, куда потечёт вода и дойдёт ли она до датчика. Учтите уклон, пороги и цоколь мебели.',
        sources: [
            { label: 'SmartThings Community · случай владельца', url: 'https://community.smartthings.com/t/coulda-shoulda-too-late-now-leak-sensor/76735' },
            { label: 'EPA WaterSense · контактные датчики', url: 'https://www.epa.gov/system/files/documents/2026-02/ws-products-leak-flow-guide.pdf#page=4' },
        ],
    },
    {
        id: 'sensor-loss-delay',
        title: 'Датчик пропал, блок ещё молчит',
        insight: 'В домашнем тесте блок сообщил о пропаже датчика через 19 минут 48 секунд после снятия батарейки. Задержка зависит от модели.',
        action: 'Уточните по инструкции, как проверить потерю связи. Во время проверки засеките время до сигнала и затем восстановите связь.',
        sources: [
            { label: 'Mastergrad · проба владельца', url: 'https://mastergrad.com/forums/t221384-problema-v-rabote-sistemy-ot-protechek-neptun/' },
            { label: 'Яндекс · как система замечает потерю связи', url: 'https://alice.yandex.ru/support/ru/leak-protection/troubleshooting/sensor-lost' },
        ],
    },
    {
        id: 'normal-flow-shutoff',
        title: 'Душ может вызвать автоперекрытие',
        insight: 'У владельца расходомер с автоотсечкой принял душ в непривычное время за утечку и перекрыл воду.',
        action: 'Сверьте время тревоги с расходом и осмотрите помещение. Возобновляйте подачу, когда причина установлена и течь исключена или устранена.',
        sources: [
            { label: 'r/Plumbing · случай владельца', url: 'https://www.reddit.com/r/Plumbing/comments/1b6qpab/comment/o0pnj7y/' },
            { label: 'Moen · тревога при необычном расходе', url: 'https://solutions.moen.com/Moen_Flo_Shutoff/Alerts,_Notifications,_and_Settings/Unusual_Flow_Rate' },
        ],
    },
    {
        id: 'alert-after-restart',
        title: 'Тревога во время перезапуска',
        insight: 'Течь началась во время перезапуска. Датчик затем показал воду, но сценарий, ожидавший перехода из «сухо» в «мокро», не отправил уведомление.',
        action: 'Во время перезапуска хаба вызовите пробную тревогу по инструкции. После запуска проверьте, пришло ли уведомление на телефон.',
        sources: [
            { label: 'r/homeassistant · реальная протечка', url: 'https://www.reddit.com/r/homeassistant/comments/1w8pnfb/bad_luck_with_water_leak/' },
            { label: 'Home Assistant · условия запуска сценария', url: 'https://www.home-assistant.io/triggers/state/' },
        ],
    },
];
