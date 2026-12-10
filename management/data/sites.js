/* =========================================================
   СНК · Управление продуктами — демо-данные разделов, добавленных позже:
   «СНК-Личный кабинет» (копии ЛК), «Сайты» (Администрирование)
   и вкладки карточки организации «Обновления», «Офисное ПО», «Внешние ТО».
   Отдельный файл, чтобы не сдвигать генератор случайных чисел в data/demo.js.
   Все значения вымышлены. TODO: API — /pa/copies, /admin/sites/*, /admin/organizations/*.
   ========================================================= */
(function (root) {
  /* ---------- СНК-Личный кабинет: копии ЛК организации ----------
     status: active | none | revoked; online: true | false | null (брокер не ответил);
     admin: копия поддерживает вход в админку из management; probeFailed: не ответила на проверку версии */
  const paCopies = [
    { guid: 'a1f3-0001', org: 1, placeKey: 101, comment: 'ЛК водителей «Демо-Ойл»', computerId: '7F3A-91C2-44DE-0B18-6A2F', status: 'active', online: true, admin: true, version: '3.4.2', lastSeenAt: '20.10.2026 13:52' },
    { guid: 'a1f3-0002', org: 1, placeKey: 102, comment: 'ЛК корпоративных клиентов', computerId: '2B90-11AF-7C33-D401-E95B', status: 'active', online: true, admin: false, version: '3.1.0', lastSeenAt: '20.10.2026 12:10' },
    { guid: 'a1f3-0003', org: 1, placeKey: 103, comment: 'Резервная копия', computerId: '90CD-5E12-0A7B-338F-1C64', status: 'active', online: false, admin: true, version: '3.4.2', lastSeenAt: '17.10.2026 09:41' },
    { guid: 'a1f3-0004', org: 2, placeKey: 201, comment: 'ЛК «Пример-Трейд»', computerId: '4C1E-A082-6B5D-7E90-23F1', status: 'active', online: true, admin: true, version: '3.4.1', lastSeenAt: '20.10.2026 13:58', probeFailed: true },
    { guid: 'a1f3-0005', org: 3, placeKey: 301, comment: 'ЛК «Тестовая сеть»', computerId: 'D7E2-3390-B1A4-5C06-8F2D', status: 'active', online: null, admin: true, version: '3.4.2', lastSeenAt: '20.10.2026 11:03' },
    { guid: 'a1f3-0006', org: 3, placeKey: 302, comment: '', computerId: null, status: 'none', online: null, admin: false, version: '', lastSeenAt: '' },
    { guid: 'a1f3-0007', org: 4, placeKey: 401, comment: 'ЛК ИП Образцов', computerId: 'E013-77B2-9D4C-A6F0-51B8', status: 'revoked', online: false, admin: false, version: '2.9.7', lastSeenAt: '02.09.2026 16:20' }
  ];
  const paHistory = {
    operations: [
      ['20.10.2026 13:40', 'Обновление ЛК до 3.4.2', 'Петров И. С.', 'Выполнено'],
      ['14.10.2026 10:05', 'Перезапуск копии', 'Смирнова А. В.', 'Выполнено'],
      ['02.10.2026 17:22', 'Обновление ЛК до 3.4.1', 'Петров И. С.', 'Копия не ответила']
    ],
    connections: [
      ['20.10.2026 13:52', 'Подключение копии', '10.20.4.17'],
      ['20.10.2026 08:01', 'Отключение: перезапуск службы', '10.20.4.17'],
      ['19.10.2026 21:14', 'Подключение копии', '10.20.4.17'],
      ['17.10.2026 09:41', 'Код подключения выдан', '—']
    ],
    admin: [
      ['20.10.2026 13:44', 'Открыл админку', 'Петров И. С.', '—'],
      ['20.10.2026 13:46', 'Карта: статус (вкл./выкл.)', 'Петров И. С.', 'Выполнено'],
      ['20.10.2026 13:47', 'SmartCaptcha: видимость для авторизации', 'Петров И. С.', 'Неверные данные'],
      ['20.10.2026 13:51', 'Сессия закрыта: закрыта вкладка админки', 'Петров И. С.', '—']
    ]
  };

  /* ---------- Карточка организации ---------- */
  // Управление обновлениями: доступные версии (вкладки по типу) и распределение по рабочим местам
  const orgAvailable = [
    { id: 101, feature: 'СНК-АЗС', version: '4.12.1', vtype: 'Стабильные', date: '31.12.2026', desc: 'Исправлена печать отчёта смены, ускорена синхронизация цен.' },
    { id: 102, feature: 'СНК-Офис', version: '3.8.2', vtype: 'Стабильные', date: '15.01.2027', desc: '' },
    { id: 103, feature: 'СНК-ЛК-Офис', version: '2.6.1', vtype: 'Исправленные', date: '20.12.2026', desc: 'Правка отображения истории транзакций в личном кабинете.' }
  ];
  const orgUpdates = [
    { id: 1, group: 'all', feature: 'СНК-АЗС', version: '4.12.0', name: 'Плановый релиз', number: '4120', date: '31.12.2026' },
    { id: 2, group: 'all', feature: 'СНК-Офис', version: '3.8.1', name: 'Плановый релиз', number: '3081', date: '31.12.2026' },
    { id: 4, group: 'one', feature: 'СНК-АЗС', version: '4.13.0-beta.2', name: 'Предварительная версия', number: '4132', date: '01.11.2026', place: 'АЗС № 3 · ТО-0003' },
    { id: 5, group: 'one', feature: 'СНК-АЗС', version: '4.11.3', name: 'Точечные исправления', number: '4113', date: '30.11.2026', place: 'АЗС № 12 · ТО-0012' }
  ];
  const updateOps = [
    ['20.10.2026 10:12', 'Разрешение обновления', 'СНК-АЗС 4.12.0', 'Организация', 'Петров И. С.', 'Плановое обновление сети'],
    ['14.10.2026 15:40', 'Пропуск версии', 'СНК-АЗС 4.11.4', 'Рабочие места: ТО-0100 • ТО-0107', 'Смирнова А. В.', '—'],
    ['01.10.2026 09:03', 'Отмена разрешения', 'СНК-Офис 3.8.0', 'Организация', 'Петров И. С.', 'Ошибка печати отчётов']
  ];
  // Лицензии организации: партии (spec_data). «Менеджмент» — собственные квоты СНК,
  // «partner» — квоты, выделенные организациями-партнёрами (у них нет реквизитов договора).
  const orgLicensePartitions = [
    { id: 301, org: 1, source: 'own', feature: 'СНК-АЗС', spec: 'Спецификация № 3', contract: 'Договор № 1042-МН', valid: '31.12.2026', support: '30.06.2026', total: 30, used: 28 },
    { id: 302, org: 1, source: 'own', feature: 'СНК-АЗС', spec: 'Спецификация № 7', contract: 'Договор № 1042-МН', valid: '31.03.2027', support: '31.12.2026', total: 20, used: 6 },
    { id: 303, org: 1, source: 'own', feature: 'СНК-Офис', spec: 'Спецификация № 5', contract: 'Договор № 1150-МН', valid: '30.06.2027', support: '31.12.2026', total: 3, used: 1 },
    { id: 304, org: 1, source: 'own', feature: 'Мобильные сервисы', spec: 'Спецификация № 5', contract: 'Договор № 1150-МН', valid: '30.06.2027', support: '31.12.2026', total: 10, used: 10 },
    { id: 305, org: 1, source: 'partner', partner: 'ООО «Демо-Заправка»', feature: 'СНК-АЗС', spec: 'Партия № 2103', valid: '15.11.2026', support: '', total: 12, used: 9 },
    { id: 306, org: 1, source: 'partner', partner: 'ООО «Пример-Pay»', feature: 'Мобильные сервисы', spec: 'Партия № 2117', valid: '01.12.2026', support: '', total: 6, used: 2 },
    { id: 307, org: 2, source: 'own', feature: 'СНК-АЗС', spec: 'Спецификация № 9', contract: 'Договор № 1187-МН', valid: '28.02.2027', support: '30.09.2026', total: 14, used: 11 },
    { id: 308, org: 2, source: 'partner', partner: 'ООО «Демо-Заправка»', feature: 'СНК-АЗС', spec: 'Партия № 2103', valid: '15.11.2026', support: '', total: 8, used: 5 },
    { id: 309, org: 3, source: 'own', feature: 'СНК-АЗС', spec: 'Спецификация № 2', contract: 'Договор № 0971-МН', valid: '30.09.2026', support: '31.03.2026', total: 9, used: 7 },
    { id: 310, org: 3, source: 'own', feature: 'СНК-Офис', spec: 'Спецификация № 2', contract: 'Договор № 0971-МН', valid: '30.09.2026', support: '31.03.2026', total: 2, used: 0 },
    { id: 311, org: 4, source: 'own', feature: 'СНК-АЗС', spec: 'Спецификация № 11', contract: 'Договор № 1213-МН', valid: '31.05.2027', support: '30.11.2026', total: 5, used: 4 }
  ];
  // Офисное ПО: основные рабочие места и дополнительные под ними
  const SOFT_TYPES = { 200: 'СНК-Офис', 6900: 'СНК-ЛК-Офис', 1800: 'СНК-ПЦ', 700: 'СНК-АСН', 9905: 'СНК-Личный кабинет' };
  const officeSoft = [
    { id: 1, type: 200, computerId: '6A10-22F3-90BC-1D47-E0A5', hasp: '1203 4410', comment: 'Бухгалтерия, центральный офис', children: [
      { id: 11, type: 200, computerId: '6A10-22F3-90BC-1D47-E0A6', hasp: '1203 4411', comment: 'Рабочее место оператора' },
      { id: 12, type: 200, computerId: null, hasp: '1203 4412', comment: 'Ноутбук руководителя' }
    ] },
    { id: 2, type: 1800, computerId: '0F55-AB12-34CD-90EE-7710', hasp: '1203 5501', comment: 'Процессинговый центр', children: [] },
    { id: 3, type: 700, computerId: 'C3B0-7E41-5A92-0D16-2F88', hasp: '1203 6602', comment: 'Учёт нефтепродуктов', children: [] },
    { id: 4, type: 9905, computerId: '7F3A-91C2-44DE-0B18-6A2F', hasp: '1203 7701', comment: 'ЛК водителей', paLink: 'active', children: [] },
    { id: 5, type: 6900, computerId: '2B90-11AF-7C33-D401-E95B', hasp: '1203 7702', comment: 'ЛК корпоративных клиентов', children: [] }
  ];
  // Внешние ТО: рабочие места СНК-ВС ПЦ и СНК-ВС ЕБС
  const externalServices = [
    { id: 1, type: 'СНК-ВС ПЦ', name: 'Шлюз процессинга «Демо-Карт»', hasp: '1203 8801', shopKey: '000417' },
    { id: 2, type: 'СНК-ВС ЕБС', name: 'Единая бонусная система', hasp: '1203 8802', shopKey: '000418' },
    { id: 3, type: 'СНК-ВС ПЦ', name: 'Шлюз «Тест-Флот»', hasp: '—', shopKey: '000512' }
  ];

  /* ---------- Сайты ----------
     build: success | running | queued | failed | never; stale — правки новее последней сборки */
  const sites = [
    { id: 1, domain: 'sncard.ru', legalName: 'ООО «Сибнефтекарт»', enabled: true, build: 'success', builtAt: '20.10.2026 11:42', took: 72, stale: false, subscribers: 214, releaseNews: true, locale: 'ru' },
    { id: 2, domain: 'snc-service.ru', legalName: 'ООО «СНК-Сервис»', enabled: true, build: 'success', builtAt: '19.10.2026 18:05', took: 64, stale: true, subscribers: 38, releaseNews: false, locale: 'ru' },
    { id: 3, domain: 'zao-sncard.ru', legalName: 'АО «НПФ «Сибнефтекарт»', enabled: true, build: 'failed', builtAt: '20.10.2026 09:17', took: 21, stale: true, subscribers: 0, releaseNews: false, locale: 'ru' },
    { id: 4, domain: 'demo-oil.example', legalName: 'ООО «Демо-Ойл»', enabled: false, build: 'never', builtAt: '', took: 0, stale: false, subscribers: 0, releaseNews: false, locale: 'ru' }
  ];
  const contract = { version: 'v14', commit: '8f2c1ad', source: 'от builder-worker' };

  /* Перекодировка топлива: по каждому подключённому сервису партнёра — мнемоники кодов
     топлива у сервиса и ресурсы СНК (группа = collectionKey из справочника shortName:
     2 АИ-80 · 3 АИ-92 · 4 АИ-95 · 5 АИ-98 · 6 ДТ · 7 Масло · 8 Газ). */
  const orgFuelMap = [
    { org: 1, services: [
      { partnerId: 5, name: 'Демо-Заправка',
        mnemonics: ['1', '2', '5', '92', '95', 'DT'],
        fuels: [
          { key: 'F-1024', name: 'АИ-80', group: 2, code: '80', mnemonic: '1' },
          { key: 'F-1025', name: 'АИ-92', group: 3, code: '92', mnemonic: '92' },
          { key: 'F-1026', name: 'АИ-95', group: 4, code: '95', mnemonic: '95' },
          { key: 'F-1027', name: 'АИ-98', group: 5, code: '98', mnemonic: '' },
          { key: 'F-1028', name: 'ДТ', group: 6, code: 'DT', mnemonic: 'DT' },
          { key: 'F-1029', name: 'Масло', group: 7, code: 'OIL', mnemonic: '' }
        ] },
      { partnerId: 6, name: 'Пример-Pay',
        mnemonics: ['A92', 'A95', 'DT'],
        fuels: [
          { key: 'F-2041', name: 'АИ-92', group: 3, code: '92', mnemonic: 'A92' },
          { key: 'F-2042', name: 'АИ-95', group: 4, code: '95', mnemonic: '' },
          { key: 'F-2043', name: 'ДТ', group: 6, code: 'DT', mnemonic: 'DT' }
        ] }
    ] },
    { org: 3, services: [
      { partnerId: 5, name: 'Демо-Заправка',
        mnemonics: ['1', '92', 'DT'],
        fuels: [
          { key: 'F-1024', name: 'АИ-80', group: 2, code: '80', mnemonic: '1' },
          { key: 'F-1025', name: 'АИ-92', group: 3, code: '92', mnemonic: '92' },
          { key: 'F-1028', name: 'ДТ', group: 6, code: 'DT', mnemonic: '' }
        ] }
    ] }
  ];

  // Меню сайта: type page | external | section | anchor | catalog
  const siteMenu = [
    { id: 1, label: 'О компании', type: 'page', target: 'o-kompanii', children: [
      { id: 11, label: 'История', type: 'anchor', target: 'history' },
      { id: 12, label: 'Реквизиты', type: 'page', target: 'rekvizity' }
    ] },
    { id: 2, label: 'Оборудование', type: 'catalog', target: 'equipment', children: [] },
    { id: 3, label: 'Программное обеспечение', type: 'section', target: 'software', children: [
      { id: 31, label: 'СНК-АЗС', type: 'page', target: 'software/snk-azs' },
      { id: 32, label: 'СНК-Офис', type: 'page', target: 'software/snk-ofis' }
    ] },
    { id: 4, label: 'Новости', type: 'page', target: 'news', children: [] },
    { id: 5, label: 'Карта АЗС', type: 'anchor', target: 'map', children: [] },
    { id: 6, label: 'Личный кабинет', type: 'external', target: 'https://lk.sncard.ru', children: [] }
  ];
  // neededFor — закреплённое использование: адрес такой страницы менять нельзя
  const sitePages = [
    { id: 1, slug: '', title: 'Главная', status: 'published', blocks: 6, updated: '20.10.2026 11:30', kind: 'landing', neededFor: ['Главная', 'Метрика', 'Подписка'] },
    { id: 2, slug: 'o-kompanii', title: 'О компании', status: 'published', blocks: 4, updated: '12.10.2026 16:02', kind: 'regular', neededFor: [] },
    { id: 3, slug: 'rekvizity', title: 'Реквизиты', status: 'published', blocks: 1, updated: '01.09.2026 10:15', kind: 'regular', neededFor: ['Подвал'] },
    { id: 4, slug: 'equipment', title: 'Оборудование', status: 'published', blocks: 2, updated: '15.10.2026 09:48', kind: 'landing', neededFor: ['Каталог', 'Корзина'] },
    { id: 5, slug: 'software', title: 'Программное обеспечение', status: 'published', blocks: 2, updated: '15.10.2026 09:50', kind: 'landing', neededFor: ['Программное обеспечение'] },
    { id: 6, slug: 'news', title: 'Новости', status: 'published', blocks: 1, updated: '03.08.2026 12:00', kind: 'regular', neededFor: ['Новости', 'Подписка'] },
    { id: 7, slug: 'contacts', title: 'Контакты', status: 'published', blocks: 2, updated: '18.10.2026 14:21', kind: 'landing', neededFor: ['Контакты'] },
    { id: 8, slug: 'cart', title: 'Корзина', status: 'draft', blocks: 1, updated: '19.10.2026 17:40', kind: 'regular', neededFor: ['Корзина'] },
    { id: 9, slug: 'vakansii', title: 'Вакансии', status: 'draft', blocks: 0, updated: '20.10.2026 10:02', kind: 'regular', neededFor: [] }
  ];
  // Типы блоков из контракта builder-worker и пример содержимого главной
  const blockTypes = [
    { type: 'hero', title: 'Первый экран', text: 'Заголовок, подзаголовок и кнопка' },
    { type: 'rich_text', title: 'Текстовый блок', text: 'Свободный текст с заголовками и ссылками' },
    { type: 'metrics', title: 'Метрики', text: 'Цифры компании с подписями' },
    { type: 'history', title: 'История', text: 'Ключевые годы на шкале' },
    { type: 'news_list', title: 'Список новостей', text: 'Последние новости выбранной темы' },
    { type: 'station_network', title: 'Сеть АЗС', text: 'Карта станций из справочника' },
    { type: 'catalog', title: 'Каталог оборудования', text: 'Категории и товары справочника' },
    { type: 'software_catalog', title: 'Каталог ПО', text: 'Продукты ПО раздела' },
    { type: 'documents', title: 'Библиотека документов', text: 'Документы по разделам' },
    { type: 'contacts', title: 'Контакты', text: 'Отделы, телефоны и почта' },
    { type: 'cart_checkout', title: 'Оформление заказа', text: 'Состав корзины и реквизиты' }
  ];
  const pageBlocks = [
    { id: 1, type: 'hero', summary: 'Топливные карты и автоматизация АЗС · кнопка «Стать клиентом»' },
    { id: 2, type: 'metrics', summary: '4 метрики: 30 лет на рынке, 180+ АЗС в сети…' },
    { id: 3, type: 'rich_text', summary: '«Сибнефтекарт» — разработчик систем для топливного рынка…' },
    { id: 4, type: 'station_network', summary: 'Станции из справочника · легенда: офис, АЗС, связь' },
    { id: 5, type: 'news_list', summary: 'Тема: все · 3 новости · ссылка «Все новости»' },
    { id: 6, type: 'contacts', summary: '3 отдела · телефон и почта приёмной' }
  ];
  const newsCategories = ['Компания', 'Обновления', 'Партнёрам'];
  // mail: on — Рассылается | sent — Разослана | failed — Не дослана | onpublish — При публикации | off — Выключена | none — Не рассылалась
  const MAIL_TAGS = { on: ['Рассылается', 'info'], sent: ['Разослана', 'ok'], failed: ['Не дослана', 'err'], onpublish: ['При публикации', 'info'], off: ['Выключена', 'off'], none: ['Не рассылалась', 'off'] };
  const siteNews = [
    { id: 1, publishedAt: '20.10.2026', title: 'Вышла версия СНК-АЗС 4.12', category: 'Обновления', slug: 'snk-azs-4-12', status: 'published', notified: true, mail: 'sent', mailAt: '20.10.2026 11:45' },
    { id: 2, publishedAt: '14.10.2026', title: 'Новый офис в Северске', category: 'Компания', slug: 'novyj-ofis-v-severske', status: 'published', notified: true, mail: 'sent', mailAt: '14.10.2026 16:02' },
    { id: 3, publishedAt: '02.10.2026', title: 'Условия партнёрской программы на 2027 год', category: 'Партнёрам', slug: 'partnerskaya-programma-2027', status: 'published', notified: false, mail: 'failed', mailAt: '02.10.2026 09:30' },
    { id: 4, publishedAt: '', title: 'График работы в ноябрьские праздники', category: '', slug: 'grafik-noyabr', status: 'draft', notified: false, mail: 'off', mailAt: '' },
    { id: 5, publishedAt: '', title: 'СНК-Офис 3.9: отчёт по инкассации', category: 'Обновления', slug: 'snk-ofis-3-9', status: 'draft', notified: false, mail: 'onpublish', mailAt: '' }
  ];
  // Отчёты о рассылке (в боевом DialogNewsMailing): попытки и адресаты со статусами писем
  const newsMail = {
    1: { attempts: 2, recipients: [
      { email: 'ivanov@example.ru', status: 'ok', tries: 1 }, { email: 'autopark@sibnet.example', status: 'ok', tries: 1 },
      { email: 'shop24@example.ru', status: 'ok', tries: 2 }, { email: 'azs.tomsk@example.ru', status: 'err', tries: 2 },
      { email: 'zakaz@flot.example', status: 'wait', tries: 0 } ] },
    2: { attempts: 1, recipients: [
      { email: 'ivanov@example.ru', status: 'ok', tries: 1 }, { email: 'partners@demo-kart.example', status: 'ok', tries: 1 },
      { email: 'info@test-flot.example', status: 'err', tries: 1 } ] },
    3: { attempts: 3, recipients: [
      { email: 'partners@demo-kart.example', status: 'err', tries: 3 }, { email: 'info@test-flot.example', status: 'err', tries: 3 },
      { email: 'dealer@primer.example', status: 'ok', tries: 2 } ] }
  };
  // Общие справочники организации. shownOn — сайты, где запись выводится; подгруппы — необязательная группировка
  const catalog = {
    categories: [
      { id: 1, slug: 'trk', title: 'Топливораздаточные колонки', summary: 'ТРК и комплектующие', shownOn: [1] },
      { id: 2, slug: 'terminaly', title: 'Платёжные терминалы', summary: 'Терминалы самообслуживания и POS', shownOn: [1, 2] },
      { id: 3, slug: 'urovnemery', title: 'Уровнемеры', summary: 'Системы измерения в резервуарах', shownOn: [1] }
    ],
    products: [
      { id: 1, category: 'Платёжные терминалы', sub: 'Терминалы самообслуживания', name: 'Терминал самообслуживания ТС-4', description: 'Приём карт и наличных, уличное исполнение', price: 389000, shownOn: [1, 2] },
      { id: 2, category: 'Платёжные терминалы', sub: 'POS-оборудование', name: 'POS-терминал оператора', description: 'Для кассы АЗС, печать чеков', price: 48500, shownOn: [1, 2] },
      { id: 3, category: 'Уровнемеры', sub: '', name: 'Уровнемер магнитострикционный', description: 'Точность ±1 мм, датчик воды', price: 126000, shownOn: [1] },
      { id: 4, category: 'Топливораздаточные колонки', sub: '', name: 'Контроллер ТРК КУ-2', description: 'Управление 2 сторонами колонки', price: null, shownOn: [1] },
      { id: 5, category: 'Топливораздаточные колонки', sub: '', name: 'Кран сливной КС-25', description: 'Верхний слив цистерн, Ду 25', price: 15700, shownOn: [] }
    ],
    documents: [
      { id: 1, group: 'СНК-АЗС', title: 'Руководство оператора СНК-АЗС', description: 'Работа со сменой и продажами', fileUrl: '/uploads/docs/operator-azs.pdf', shownOn: [1] },
      { id: 2, group: 'Оборудование', title: 'Требования к оборудованию АЗС', description: 'Минимальные характеристики ПК и сети', fileUrl: '/uploads/docs/hw-requirements.pdf', shownOn: [1, 2] },
      { id: 3, group: '', title: 'Договор-оферта на обслуживание', description: 'Редакция от 01.09.2026', fileUrl: '/uploads/docs/oferta.pdf', shownOn: [1, 2] },
      { id: 4, group: 'Оборудование', title: 'Паспорт ТРК КУ-2', description: 'Заводской паспорт изделия', fileUrl: '/uploads/docs/pasport-ku2.pdf', shownOn: [] }
    ],
    partners: [
      { id: 1, group: 'Процессинг', name: 'Демо-Карт', logoUrl: 'demo-kart.svg', url: 'https://demo-kart.example', shownOn: [1] },
      { id: 2, group: 'Процессинг', name: 'Пример-Процессинг', logoUrl: 'primer-processing.svg', url: 'https://primer.example', shownOn: [1, 2] },
      { id: 3, group: '', name: 'Тест-Флот', logoUrl: '', url: 'https://test-flot.example', shownOn: [] }
    ],
    stations: [
      { id: 1, slug: 'tomsk-01', place: 'Томск', address: 'ул. Демонстрационная, 12', lat: '56.47', lng: '84.95', shownOn: [1] },
      { id: 2, slug: 'tomsk-02', place: 'Томск', address: 'пр. Образцовый, 44', lat: '56.51', lng: '85.02', shownOn: [1] },
      { id: 3, slug: 'seversk-01', place: 'Северск', address: 'ул. Примерная, 3', lat: '56.39', lng: '84.88', shownOn: [1] },
      { id: 4, slug: 'asino-01', place: 'Асино', address: 'тракт Проектный, 1', lat: '57.02', lng: '86.15', shownOn: [1, 2] }
    ],
    software: [
      { id: 1, group: 'Автоматизация АЗС', section: 'software', name: 'СНК-АЗС', slug: 'snk-azs', price: null, shownOn: [1] },
      { id: 2, group: 'Офис и учёт', section: 'software', name: 'СНК-Офис', slug: 'snk-ofis', price: 54000, shownOn: [1, 2] },
      { id: 3, group: '', section: 'software', name: 'СНК-Личный кабинет', slug: 'snk-lk', price: null, shownOn: [1] }
    ]
  };
  const redirects = [
    { id: 1, fromPath: '/index.php?Itemid=42', toPath: '/o-kompanii', code: 301 },
    { id: 2, fromPath: '/about', toPath: '/o-kompanii', code: 301 },
    { id: 3, fromPath: '/price', toPath: '/equipment', code: 302 },
    { id: 4, fromPath: '/kontakty', toPath: '/contacts', code: 301 }
  ];

  /* ---------- История операций сайта (в боевом SiteOperationChanges) ----------
     section: general | seo | modules | pages | news | menu | redirects; changes — пары «было → стало» */
  const OPS_SECTIONS = { general: 'Основное', seo: 'Поиск и превью', modules: 'Модули', pages: 'Страницы', news: 'Новости', menu: 'Меню', redirects: 'Редиректы' };
  const OPS_KINDS = { create: 'Создание', change: 'Изменение', publish: 'Публикация', unpublish: 'Снятие с публикации', delete: 'Удаление', enable: 'Включение', disable: 'Выключение', rebuild: 'Пересборка', move: 'Перемещение', replace: 'Замена', mailing: 'Рассылка' };
  const siteOps = [
    { at: '20.10.2026 11:30', section: 'pages', object: 'Главная', op: 'change', changes: [['Блок «Метрики»', '30 — лет на рынке', '30 лет на рынке']], user: 'Петров И. С.', comment: 'Убрал лишний дефис' },
    { at: '20.10.2026 11:42', section: 'general', object: 'sncard.ru', op: 'rebuild', changes: [['Сборка', '19.10.2026 18:05', '20.10.2026 11:42']], user: 'Система', comment: '' },
    { at: '18.10.2026 14:21', section: 'pages', object: 'Контакты', op: 'change', changes: [['Блоков', '1', '2']], user: 'Смирнова А. В.', comment: '' },
    { at: '18.10.2026 14:05', section: 'seo', object: 'Контакты', op: 'change', changes: [['Заголовок для поиска', '', 'Как нас найти']], user: 'Смирнова А. В.', comment: 'Для выдачи Яндекса' },
    { at: '17.10.2026 16:40', section: 'modules', object: 'Горячая линия', op: 'change', changes: [['Номер', '', '8 800 000-00-00']], user: 'Петров И. С.', comment: '' },
    { at: '15.10.2026 10:12', section: 'menu', object: 'Карта АЗС', op: 'move', changes: [['Позиция', '6', '5']], user: 'Петров И. С.', comment: '' },
    { at: '14.10.2026 16:02', section: 'news', object: 'Новый офис в Северске', op: 'publish', changes: [['Статус', 'Черновик', 'Опубликована'], ['Письмо подписчикам', '', 'Разослана 14.10.2026 16:02']], user: 'Смирнова А. В.', comment: '' },
    { at: '12.10.2026 16:02', section: 'pages', object: 'О компании', op: 'change', changes: [['Заголовок', 'О нас', 'О компании']], user: 'Петров И. С.', comment: '' },
    { at: '10.10.2026 09:55', section: 'redirects', object: '/about', op: 'create', changes: [['Новое правило', '', '/about → /o-kompanii (301)']], user: 'Петров И. С.', comment: 'Старые ссылки из рекламы' },
    { at: '08.10.2026 17:20', section: 'news', object: 'Условия партнёрской программы', op: 'mailing', changes: [['Рассылка', '', 'Не удалась: 2 из 3 писем не отправлены']], user: 'Система', comment: 'Смотреть отчёт в новостях' },
    { at: '05.10.2026 12:31', section: 'menu', object: 'Реквизиты', op: 'create', changes: [['Пункт меню', '', 'Реквизиты · Страница сайта /rekvizity']], user: 'Смирнова А. В.', comment: '' },
    { at: '01.09.2026 10:15', section: 'pages', object: 'Реквизиты', op: 'create', changes: [['Страница', '', 'Черновик, 1 блок']], user: 'Петров И. С.', comment: '' }
  ];

  /* ---------- Юрлица справочника сайтов (вкладка «Организации») ----------
     departments: отделы с сотрудниками; телефоны — с видом номера. Превью — «Так в подвале», «Так во вставке Контакты». */
  const dirOrgs = [
    { id: 1, name: 'ООО «Сибнефтекарт»', ogrn: '1027000000000', inn: '7017000000',
      address: '634009, г. Томск, ул. Демонстрационная, 10', lat: '56.4846', lng: '84.9476',
      phones: [ { num: '+7 (3822) 00-00-00', kind: 'Приёмная' }, { num: '+7 (3822) 00-00-01', kind: 'Отдел продаж' }, { num: '8 800 000-00-00', kind: 'Горячая линия' } ],
      emails: ['info@sncard.ru', 'sales@sncard.ru'],
      departments: [
        { id: 1, name: 'Руководство', staff: [ { name: 'Петров И. С.', role: 'Директор', phone: '+7 (3822) 00-00-02', email: 'petrov@sncard.ru' } ] },
        { id: 2, name: 'Отдел продаж', staff: [ { name: 'Смирнова А. В.', role: 'Руководитель отдела', phone: '+7 (3822) 00-00-03', email: 'smirnova@sncard.ru' }, { name: 'Кузнецов Д. А.', role: 'Менеджер', phone: '+7 (3822) 00-00-04', email: 'kuznetsov@sncard.ru' } ] },
        { id: 3, name: 'Поддержка', staff: [ { name: 'Орлова Е. М.', role: 'Инженер', phone: '+7 (3822) 00-00-05', email: 'support@sncard.ru' } ] }
      ] },
    { id: 2, name: 'ООО «СНК-Сервис»', ogrn: '1157000000000', inn: '7017000001',
      address: '634021, г. Северск, ул. Примерная, 3', lat: '56.3900', lng: '84.8800',
      phones: [ { num: '+7 (3823) 00-00-00', kind: 'Приёмная' } ], emails: ['info@snc-service.ru'],
      departments: [ { id: 4, name: 'Сервисная служба', staff: [ { name: 'Волков П. Н.', role: 'Начальник службы', phone: '+7 (3823) 00-00-01', email: 'volkov@snc-service.ru' } ] } ] }
  ];
  const siteSettings = {
    brand: { name: 'Сибнефтекарт', sub: 'Системы для топливного рынка', short: 'СНК' },
    contacts: { address: '634009, г. Томск, ул. Демонстрационная, 10', phones: ['+7 (3822) 00-00-00', '+7 (3822) 00-00-01'], emails: ['info@sncard.ru', 'sales@sncard.ru'], schedule: 'Пн–Пт 9:00–18:00', lat: '56.4846', lng: '84.9476' },
    seo: { titleSuffix: 'Сибнефтекарт', description: 'Топливные карты, автоматизация АЗС и программное обеспечение для топливного рынка Сибири.', ogImage: '/uploads/og/sncard-1200x630.png' },
    footer: {
      legal: [['Политика конфиденциальности', 'privacy'], ['Пользовательское соглашение', 'terms']],
      cookie: ['Правила использования cookies', 'cookie-policy'],
      subscribe: { title: 'Новости компании на почту', consent: 'Я согласен получать письма и принимаю', consentLink: 'условия рассылки', consentPage: 'newsletter-terms' },
      phoneNote: 'Звонок по России бесплатный',
      requisites: [['ОГРН', '1027000000000'], ['ИНН', '7017000000']]
    },
    modules: { cart: true, newsletter: true, release_news: true, metrika: false, metrikaId: '', hotline: true, hotlinePhone: '8 800 000-00-00', hotlineNote: 'Звонок по России бесплатный', vmenu: false }
  };

  const SITES = { paCopies, paHistory, orgAvailable, orgUpdates, updateOps, orgLicensePartitions, SOFT_TYPES, officeSoft, externalServices, orgFuelMap, sites, contract, siteMenu, sitePages, blockTypes, pageBlocks, newsCategories, siteNews, MAIL_TAGS, newsMail, siteOps, OPS_SECTIONS, OPS_KINDS, dirOrgs, catalog, redirects, siteSettings };
  if (typeof module === 'object' && module.exports) module.exports = SITES;
  else root.SNC_SITES = SITES;
})(this);
