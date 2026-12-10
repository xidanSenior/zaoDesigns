/* =========================================================
   СНК · Управление продуктами — «Контроль заявок» (боевой формат).
   Фильтры как в бою: период дат (по умолчанию последние 7 дней,
   из карточки точки ?to= — 1 день), «Список ТО», «Партнеры»,
   «Группы заявок» (дефолт — «Проблемные»), поиск «Идентификатор
   заявки», кнопка «Показать». Строки: эмитент, код АЗС, дата
   создания, партнёр, идентификаторы СНК/партнёра, статус (словарь
   статусов мобильных сервисов), «Пролив / Заявка». Чек — поповер
   с бумажной формой (теги ФФД), JSON и QR; карточка — 8 секций,
   вкладка «Протокол изменений», «Быстрый переход» и команда
   «Протоколы». «Связь с поддержкой» недоступна, если обращение
   уже создано, заявка старше 15 дней или завершена успешно
   (статус 4 / код 0) — как в бою.
   Боевые поля заявок генерируются детерминированно из id (демо).
   ?kind= — группа заявок (ссылки главной и уведомлений);
   ?id= — открыть карточку заявки.
   TODO: API и живые данные по NATS.
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const D = window.SNC_DEMO, SNC = window.SNC, AZS = window.SNC_AZS;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = n => Number(n).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money3 = n => Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 3 });
  const NOW = new Date(2026, 8, 30, 14, 5, 0); // демо-время совпадает с часами в шапке
  const two = n => String(n).padStart(2, '0');
  const fmtDT = d => d ? `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}` : '-';
  const iso = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

  /* ---------- Боевые словари мобильных сервисов ---------- */
  const STATUS = {
    '0': { '0': 'МП подтвердило предзаказ. Сервис СНК создал заявку для АЗС' },
    '1': { '0': 'АЗС приняла заявку, идет проверка' },
    '2': { '0': 'АЗС проверила заявку, идет подготовка ТРК' },
    '3': { '0': 'АЗС запустила отпуск топлива' },
    '4': {
      '0': 'Сервис СНК завершил заявку',
      '701': 'МП изменило статус заявки на отменен. Сервис СНК завершил заявку',
      '702': 'МП прислало запрос завершить заявку. Сервис СНК завершил заявку',
      '703': 'Сервис СНК завершил заявку по истечению времени ожидания обработки на АЗС',
      '704': 'Истекло время ожидания изменений от АЗС по заявке. Сервис СНК завершил заявку автоматически',
      '705': 'Заявка завершена технической поддержкой',
      '706': 'АЗС прислала итог заявки. Сервис СНК завершил заявку. МП не акцептовало итог',
      '707': 'Заявка завершена по истечению срока обращения в техническую поддержку',
      '709': 'Техническая поддержка изменила статус заявки на завершен. Сервис СНК завершил заявку',
      '711': 'АЗС завизировала завершение заявки',
      '993': 'Сервис СНК завершил заявку (итог значительно меньше последнего текущего счетчика отпуска)',
      '994': 'Сервис СНК завершил заявку (последнее значение текущего счетчика превысило изначальную заявку)',
      '997': 'АЗС прислала итог. Итог не принимается МП. Сервис СНК делает повторные попытки доставить итог',
      '999': 'В МП закончилось время ожидания исполнения заявки. Сервис СНК завершил заявку'
    },
    '5': { '0': 'Сервис СНК завершил заявку' },
    '6': {
      '0': 'АЗС отклонила заявку (подробности в протоколе событий СНК-АЗС). Сервис СНК завершил заявку',
      '1': 'АЗС отклонила заявку (подробности в протоколе событий СНК-АЗС). Сервис СНК завершил заявку',
      '2': 'АЗС отклонила заявку (ТРК не найдена). Сервис СНК завершил заявку',
      '3': 'АЗС отклонила заявку (ТРК не работает). Сервис СНК завершил заявку',
      '7': 'АЗС отклонила заявку (недостаточно топлива в резервуаре). Сервис СНК завершил заявку',
      '19': 'АЗС отклонила заявку (лимит превышен). Сервис СНК завершил заявку',
      '20': 'АЗС отклонила заявку (смена закрыта). Сервис СНК завершил заявку',
      '21': 'АЗС отклонила заявку (отмена от оператора). Сервис СНК завершил заявку',
      '701': 'Отмена от терминала или оператора АЗС. Сервис СНК завершил заявку',
      '704': 'Истекло время ожидания изменений от АЗС по заявке. Сервис СНК завершил заявку автоматически',
      '705': 'Заявка завершена технической поддержкой',
      '709': 'Техническая поддержка изменила статус заявки на отменен. Сервис СНК завершил заявку'
    },
    '7': { '0': 'Сервис СНК выставил запрос к АЗС завершить заявку и ожидает ответ от АЗС' },
    '8': { '0': 'Выставлен запрос на предварительный расчет' },
    '9': { '0': 'Предварительный расчет завершен' },
    '10': { '0': 'Сервис СНК получил предзаказ от МП' }
  };
  const STAGE = { '0': 'Сервис СНК', '1': 'АЗС', '2': 'АЗС', '3': 'АЗС', '4': 'Сервис СНК', '5': 'Сервис СНК', '6': 'Сервис СНК', '7': 'АЗС', '8': 'Сервис СНК', '9': 'Сервис СНК', '10': 'Сервис СНК' };
  const PUMP_STATES = { '-1': '-', '0': 'Отключена', '1': 'Свободна', '2': 'Занята', '3': 'Работает', '4': 'Не используется', '5': 'Остановлена', '6': 'Пистолет снят', '7': 'Нет ответа', '100': 'Заблокирована', '101': 'Авто заявка', '102': 'До полного бака' };
  const CARD_TYPES = ['Без карты', 'Топливная', 'Дисконтная'];
  const FLAGS = ['-', 'Физическое лицо', 'Юридическое лицо'];
  const OPER = ['', 'Приход', 'Возврат прихода', 'Расход', 'Возврат расхода'];
  // группа заявки (боевой state): 0 Завершены, 2 Идет налив, 3 Проблемные
  const KIND = { done: 0, empty: 0, cancel: 0, checked: 0, pour: 2, problem: 3 };
  const SEV = { 0: 'ok', 2: 'info', 3: 'err' };

  /* ---------- Боевые поля заявки — детерминированно из id ---------- */
  const seeded = n => { let t = n >>> 0; return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), t | 1); r ^= r + Math.imul(r ^ (r >>> 7), r | 61); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; };
  const num = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
  const enrich = (r, i) => {
    const rnd = seeded(r.id);
    const [hh, mm, ss] = String(r.time).split(':').map(Number);
    // одна старая проблемная заявка — для правила «старше 15 дней»; остальные — свежие
    const age = i === 65 ? 18 : rnd() < 0.6 ? 0 : 1 + Math.floor(rnd() * 6);
    const createdAt = new Date(2026, 8, 30 - age, hh || 0, mm || 0, ss || 0);
    let status = 4, rc = 0;
    if (r.kind === 'pour') { status = 3; rc = 0; }
    else if (r.kind === 'empty') { status = 4; rc = 704; }
    else if (r.kind === 'problem') { status = 6; rc = [0, 3, 7][Math.floor(rnd() * 3)]; }
    else if (r.kind === 'cancel') { status = 4; rc = 701; }
    else { const k = rnd(); rc = k < 0.75 ? 0 : k < 0.85 ? 711 : k < 0.95 ? 704 : 701; }
    const finished = status !== 3 && status !== 0;
    const price = D.PRICE[r.fuel];
    // заказанные литры: «35 л» / «500 ₽» / «полный бак» — считаем из суммы или пролива
    const orderedNum = parseInt(r.ordered, 10) || 0;
    const initial = String(r.ordered).includes('₽') ? Math.round(orderedNum / price)
      : String(r.ordered).includes(' л') ? orderedNum
      : r.litres > 0 ? Math.round(r.litres / (r.kind === 'pour' ? 0.4 : 1))
      : 30 + Math.floor(rnd() * 30);
    const support = r.id % 19 === 3 ? 45210 + (r.id % 97) : 0;
    const cardType = r.card === 'Без карты' ? 0 : r.card === 'Топливная' ? 1 : 2;
    const rndTok = seeded(r.id + 11);
    r.b = {
      status, rc,
      group: KIND[r.kind] ?? 0,
      createdAt,
      updatedAt: finished ? new Date(createdAt.getTime() + 120000 + Math.floor(rnd() * 300000)) : null,
      // время АЗС — местное (в демо смещение +4 ч к МСК), как times.azs в azs.js
      posCreatedAt: rnd() < 0.3 ? null : (() => { const [ah, am] = String(r.ex?.times?.azs ?? '').split(':').map(Number); return new Date(createdAt.getFullYear(), createdAt.getMonth(), createdAt.getDate(), ah || 0, am || 0); })(),
      posUpdatedAt: null,
      shiftKey: D.stations.find(s => s.id === r.station)?.shift?.n ?? 385,
      fuelCode: String(2700 + (r.id % 30)),
      globalCode: String(51000 + (r.id % 120)),
      collectionKey: r.fuel,
      partnerMnemonic: `MP_${String(r.service).split('-')[0].toUpperCase()}`,
      initial, initialCost: Math.round(initial * price * 100) / 100, initialPrice: price,
      complete: r.litres, completeCost: r.amount, completePrice: price,
      cardType,
      cardToken: cardType === 0 ? '' : Array.from({ length: 2 }, () => Math.floor(rndTok() * 0xffffffff).toString(16).padStart(8, '0')).join(''),
      contractorId: rnd() < 0.5 ? '' : String(100000 + ((r.id * 7) % 900000)),
      requestFlags: cardType === 0 ? 1 : rnd() < 0.5 ? 1 : 2,
      support, ticketId: null,
      userKey: null, userName: ''
    };
    if (r.b.posCreatedAt && finished) r.b.posUpdatedAt = new Date(r.b.posCreatedAt.getTime() + 60000 + Math.floor(rnd() * 240000));
    if (rnd() < 0.4) { r.b.userKey = 'IPV'; r.b.userName = 'И. Петров'; }
  };
  const protocolOf = r => {
    const b = r.b, rows = [];
    let t = b.createdAt.getTime();
    const at = min => { t += min * 60000; return new Date(t); };
    rows.push({ status: 0, rc: 0, pump: 101, litres: 0, at: b.createdAt });
    rows.push({ status: 1, rc: 0, pump: 1, litres: 0, at: at(0.5) });
    rows.push({ status: 2, rc: 0, pump: 2, litres: 0, at: at(0.5) });
    if (r.kind === 'problem') rows.push({ status: b.status, rc: b.rc, pump: 7, litres: 0, at: at(1) });
    else if (r.kind === 'empty') rows.push({ status: b.status, rc: b.rc, pump: 7, litres: 0, at: at(2) });
    else if (r.kind === 'pour') rows.push({ status: 3, rc: 0, pump: 6, litres: r.litres, at: at(1) });
    else {
      rows.push({ status: 3, rc: 0, pump: 3, litres: Math.round(r.litres * 0.4 * 1000) / 1000, at: at(1) });
      rows.push({ status: b.status, rc: b.rc, pump: -1, litres: r.litres, at: at(1) });
    }
    return rows;
  };

  /* ---------- Кассовый чек: теги ФФД + разбор (как в бою) ---------- */
  const receiptOf = r => {
    const st0 = r.ex?.receipt?.st;
    const finishedOk = r.b.status === 4 && r.litres > 0;
    if (st0 === 'none' && !finishedOk) return { rcSt: 'none' };
    if (st0 === 'invalid' && !finishedOk) return { rcSt: 'invalid', rcBody: { error: 'INVALID_RECEIPT', received: null } };
    const station = D.stations.find(s => s.id === r.station);
    const ex = r.ex;
    const dt = r.b.posCreatedAt || r.b.createdAt;
    const crnd = seeded(r.id + 7);
    const qr = `t=${dt.getFullYear()}${two(dt.getMonth() + 1)}${two(dt.getDate())}T${two(dt.getHours())}${two(dt.getMinutes())}&s=${Number(r.amount).toFixed(2)}&fn=${ex?.receipt?.fn ?? '99867'}&i=${ex?.receipt?.fd ?? r.id}&fp=${ex?.receipt?.fp ?? (r.id % 999999)}&n=1`;
    const body = {
      '1054': 1,
      '1012': Math.floor(dt.getTime() / 1000),
      '1018': ex?.requisites?.inn ?? '700000000001',
      '1009': station ? `${station.address}, ${station.name}` : 'Демонстрационная АЗС',
      '1187': station ? station.name : 'АЗС',
      '1021': ['И. Иванов', 'А. Смирнова', 'Д. Кузнецов'][Math.floor(crnd() * 3)],
      '1059': [{ '1030': r.fuel, '1079': Number(r.b.completePrice.toFixed(2)), '1023': r.litres, '1197': 'л', '1043': Number(r.amount.toFixed(2)) }],
      '1020': Number(r.amount.toFixed(2)),
      '1037': String(ex?.receipt?.fn ?? '99867').slice(0, 10) + String(r.id % 100),
      '1041': ex?.receipt?.fn ?? '99867',
      '1040': ex?.receipt?.fd ?? r.id,
      '1077': ex?.receipt?.fp ?? String(r.id % 999999),
      '1060': 'www.nalog.gov.ru',
      '1196': qr
    };
    return { rcSt: 'valid', rcBody: body };
  };
  const parseReceipt = body => {
    const raw = body && Array.isArray(body['1059']) ? body['1059'] : [];
    const items = raw.map(it => ({ name: String(it?.['1030'] ?? ''), price: num(it?.['1079']), quantity: num(it?.['1023']), unit: String(it?.['1197'] ?? ''), sum: num(it?.['1043']) })).filter(it => it.name);
    const total = num(body?.['1020']);
    if (!items.length && total === null) return null;
    const d = body?.['1012'] ? new Date(num(body['1012']) * 1000) : null;
    return {
      operation: num(body?.['1054']) ?? 0,
      dateTime: d ? fmtDT(d) : '',
      user: String(body?.['1048'] ?? ''), inn: String(body?.['1018'] ?? ''),
      address: String(body?.['1009'] ?? ''), place: String(body?.['1187'] ?? ''),
      cashier: String(body?.['1021'] ?? ''), items, total,
      kktRegNumber: String(body?.['1037'] ?? ''), fnNumber: String(body?.['1041'] ?? ''),
      fdNumber: String(body?.['1040'] ?? ''), fiscalSign: String(body?.['1077'] ?? ''),
      fnsSite: String(body?.['1060'] ?? ''), qr: String(body?.['1196'] ?? '')
    };
  };

  /* ---------- Данные ---------- */
  const orgOf = id => D.stations.find(s => s.id === id)?.org;
  const orgName = id => D.ORGS.find(o => o.id === id)?.name ?? '—';
  const inOrg = s => !SNC.org.id || s.org === Number(SNC.org.id);
  // фильтр по организации делает SNC.orgMatch в initTable (data-org у строки) — как во всех реестрах
  const reqs = D.requests.map((r, i) => {
    const r2 = { ...r, ex: AZS.extraFor(r.id) };
    enrich(r2, i);
    r2.proto = protocolOf(r2);
    Object.assign(r2, receiptOf(r2));
    r2.rcParsed = r2.rcSt === 'valid' ? parseReceipt(r2.rcBody) : null;
    return r2;
  });
  const byId = id => reqs.find(r => r.id === Number(id));
  const dt = $('#req-table');
  const tbody = $('tbody', dt);
  const statusText = r => STATUS[String(r.b.status)]?.[String(r.b.rc)] ?? '—';
  const statusHtml = r => {
    const sev = SEV[r.b.group] ?? 'off';
    const text = statusText(r);
    return `<span class="st st--${sev} rq-st" title="${esc(text)}">${esc(text)}</span>`;
  };
  const rcBtn = r => r.rcSt === 'none'
    ? '<span class="icon-btn icon-btn--sm" aria-disabled="true" data-tip="По заявке нет чека" title="По заявке нет чека"><svg class="ico" aria-hidden="true"><use href="#i-file"/></svg></span>'
    : `<button class="icon-btn icon-btn--sm${r.rcSt === 'invalid' ? ' rc-btn--warn' : ''}" type="button" data-rc data-rid="${r.id}" data-tip="${r.rcSt === 'invalid' ? 'Касса прислала некорректный чек' : 'Показать чек'}" title="${r.rcSt === 'invalid' ? 'Касса прислала некорректный чек' : 'Показать чек'}" aria-label="${r.rcSt === 'invalid' ? 'Некорректный чек по заявке ' + r.id : 'Показать чек по заявке ' + r.id}"><svg class="ico" aria-hidden="true"><use href="#${r.rcSt === 'invalid' ? 'i-warn' : 'i-report'}"/></svg></button>`;
  const rowHtml = r => `<tr data-id="${r.id}" data-org="${orgOf(r.station)}" data-kind="${r.kind}" data-service="${esc(r.service)}">
    <td class="mono">${esc(r.ex?.issuer ?? '—')}</td>
    <td data-v="${esc(r.code)}"><a href="information.html?to=${r.station}" title="Открыть информацию по ТО">${esc(r.code)}</a><span class="cell-sub">${esc(r.stationName)}</span></td>
    <td class="mono">${fmtDT(r.b.createdAt)}</td>
    <td>${esc(r.service)}</td>
    <td class="mono">${esc(r.ex?.snk ?? '—')}</td>
    <td class="mono" title="Идентификатор заявки в системе партнёра">${esc(r.ex?.partner ?? '—')}</td>
    <td data-c="state">${statusHtml(r)}</td>
    <td class="rq-vol num-cell" data-c="vol">${money3(r.litres)} <small>/ ${money3(r.b.initial)}</small></td>
    <td class="col-actions" data-c="act">${rcBtn(r)}<button class="icon-btn icon-btn--sm" type="button" data-row-menu aria-haspopup="menu" aria-label="Действия с заявкой ${r.id}"><svg class="ico" aria-hidden="true"><use href="#i-more"/></svg></button></td>
  </tr>`;
  tbody.innerHTML = reqs.map(rowHtml).join('');
  SNC.initTable(dt);

  /* ---------- Фильтры (как в бою) ---------- */
  const qs = new URLSearchParams(location.search);
  const fromShop = qs.get('to');
  const todayIso = iso(NOW);
  const defFrom = new Date(NOW); defFrom.setDate(defFrom.getDate() - 7); // боевой lastDays(7)
  const F = { partner: '', groups: ['3'], shops: new Set() };
  $('#f-from').value = fromShop ? todayIso : iso(defFrom);
  $('#f-to').value = todayIso;
  $('#lb-partner .opts').innerHTML = [...new Set(reqs.map(r => r.service))].sort().map(v => `<div class="opt" role="option" data-value="${esc(v)}" aria-selected="false"><span class="opt__text">${esc(v)}</span></div>`).join('');
  SNC.initSelect($('#f-partner'));
  SNC.initSelect($('#f-groups'));
  const readSelects = () => {
    const p = $('#lb-partner .opt[aria-selected="true"]');
    F.partner = p ? p.dataset.value : '';
    F.groups = $$('#lb-groups .opt[aria-selected="true"]').map(o => o.dataset.value);
  };
  $('#f-partner').addEventListener('change', readSelects);
  $('#f-groups').addEventListener('change', readSelects);
  const parseDt = (s, end) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1, end ? 23 : 0, end ? 59 : 0, end ? 59 : 0); };
  const apply = () => {
    const from = parseDt($('#f-from').value || todayIso), to = parseDt($('#f-to').value || todayIso, true);
    dt.snc.setFilter(tr => {
      const r = byId(tr.dataset.id);
      if (!r) return false;
      if (fromShop && String(r.station) !== fromShop) return false;
      if (r.b.createdAt < from || r.b.createdAt > to) return false;
      if (!F.groups.includes(String(r.b.group))) return false;
      if (F.partner && r.service !== F.partner) return false;
      if (F.shops.size && !F.shops.has(r.station)) return false;
      return true;
    });
    $('[data-total]').textContent = dt.snc.visible.length;
  };
  $('#btn-apply').addEventListener('click', apply);
  dt.addEventListener('dt:reset-filters', () => {
    $('#f-from').value = fromShop ? todayIso : iso(defFrom);
    $('#f-to').value = todayIso;
    $('#lb-partner [data-clear]').click();
    $('#lb-groups [data-clear]').click();
    // боевой дефолт — группа «Проблемные»
    $$('#lb-groups .opt').find(o => o.dataset.value === '3')?.click();
    F.shops.clear(); shopsLabel();
    readSelects(); apply();
  });
  // боевой дефолт — группа «Проблемные»
  $$('#lb-groups .opt').find(o => o.dataset.value === '3')?.click();
  apply();

  /* ---------- Список ТО ---------- */
  let draftShops = new Set();
  const shopsInOrg = D.stations.filter(inOrg);
  const shopsPaint = q => {
    const list = shopsInOrg.filter(s => !q || `${s.name} ${s.code}`.toLowerCase().includes(q));
    $('#shops-list').innerHTML = list.map(s => `<label class="rq-shop-item"><input type="checkbox" data-shop="${s.id}"${draftShops.has(s.id) ? ' checked' : ''}><span>${esc(s.name)}</span><small class="mono muted">${esc(s.code)}</small></label>`).join('') || '<p class="muted" style="padding:10px">Ничего не найдено</p>';
  };
  const shopsLabel = () => { $('#btn-shops span').textContent = F.shops.size ? `Список ТО (${F.shops.size})` : 'Список ТО'; };
  $('#btn-shops').addEventListener('click', () => { draftShops = new Set(F.shops); $('#shops-search').value = ''; shopsPaint(''); SNC.dialog.open('dlg-shops'); });
  $('#shops-search').addEventListener('input', e => shopsPaint(e.target.value.trim().toLowerCase()));
  $('#shops-list').addEventListener('change', e => { const c = e.target.closest('[data-shop]'); if (!c) return; c.checked ? draftShops.add(Number(c.dataset.shop)) : draftShops.delete(Number(c.dataset.shop)); });
  $('#shops-clear').addEventListener('click', () => { draftShops.clear(); shopsPaint($('#shops-search').value.trim().toLowerCase()); });
  $('#shops-apply').addEventListener('click', () => { F.shops = new Set(draftShops); shopsLabel(); apply(); SNC.dialog.close('dlg-shops'); });
  if (fromShop) $('#btn-shops').hidden = true; // из карточки точки фильтр ТО не нужен (боевое поведение)

  /* ---------- Чек: поповер с бумажной формой, JSON и QR ---------- */
  const drawQr = canvas => {
    const ctx = canvas.getContext('2d'), n = 25, s = canvas.width / n;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#111';
    let t = 0; for (const ch of canvas.dataset.qr) t = (t * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = seeded(t || 1);
    const inFinder = (x, y) => (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!inFinder(x, y) && rnd() < 0.45) ctx.fillRect(x * s, y * s, s, s);
    const finder = (x, y) => { ctx.fillRect(x * s, y * s, 7 * s, 7 * s); ctx.fillStyle = '#fff'; ctx.fillRect((x + 1) * s, (y + 1) * s, 5 * s, 5 * s); ctx.fillStyle = '#111'; ctx.fillRect((x + 2) * s, (y + 2) * s, 3 * s, 3 * s); };
    finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
  };
  const paperHtml = (rc, forPrint = false) => {
    const r = (k, v) => v ? `<div class="rc-paper__r"><span>${esc(k)}</span><span style="text-align:right">${esc(v)}</span></div>` : '';
    let h = '<div class="rc-paper"><div class="rc-paper__c">';
    if (rc.user) h += `<b>${esc(rc.user)}</b>`;
    if (rc.inn) h += `<div>ИНН ${esc(rc.inn)}</div>`;
    if (rc.address) h += `<div>${esc(rc.address)}</div>`;
    if (rc.place) h += `<div>${esc(rc.place)}</div>`;
    h += `</div><div class="rc-paper__t">Кассовый чек${rc.operation ? ' / ' + OPER[rc.operation] : ''}</div>`;
    h += r('Дата и время', rc.dateTime) + r('Кассир', rc.cashier);
    if (rc.items.length) {
      h += '<hr>';
      rc.items.forEach((it, i) => {
        h += `<div>${i + 1}. ${esc(it.name)}</div>`;
        const left = it.price !== null && it.quantity !== null ? `${money(it.price)} × ${it.quantity} ${esc(it.unit)}` : '';
        const right = it.sum !== null ? `= ${money(it.sum)}` : '';
        h += `<div class="rc-paper__r"><span>${left}</span><span>${right}</span></div>`;
      });
    }
    if (rc.total !== null) h += `<hr><div class="rc-paper__r" style="font-size:15px"><b>ИТОГ</b><b>${money(rc.total)}</b></div>`;
    const fis = [['РН ККТ', rc.kktRegNumber], ['ФН', rc.fnNumber], ['ФД', rc.fdNumber], ['ФП', rc.fiscalSign], ['Сайт ФНС', rc.fnsSite]].filter(([, v]) => v);
    if (fis.length) { h += '<hr>' + fis.map(([k, v]) => r(k, v)).join(''); }
    if (rc.qr) h += forPrint
      ? `<div style="margin-top:10px;word-break:break-all">QR: ${esc(rc.qr)}</div>`
      : `<canvas class="rc-qr" width="130" height="130" data-qr="${esc(rc.qr)}" style="display:block;margin:10px auto 2px" aria-label="QR-код чека"></canvas>`;
    return h + '</div>';
  };
  const rcPop = document.createElement('div');
  rcPop.className = 'pop rc-pop'; rcPop.id = 'rc-pop';
  rcPop.setAttribute('role', 'dialog'); rcPop.setAttribute('aria-label', 'Кассовый чек');
  document.body.append(rcPop);
  let rcR = null;
  const rcRender = () => {
    if (!rcR) return;
    if (rcR.rcSt === 'invalid') {
      rcPop.innerHTML = '<div class="rc-bad"><span class="st st--warn" title="Предупреждение"><svg class="ico" aria-hidden="true"><use href="#i-warn"/></svg></span><b>Касса прислала некорректный чек</b></div>' +
        `<pre class="rc-json">${esc(JSON.stringify(rcR.rcBody, null, 2))}</pre>`;
      return;
    }
    const mode = ['qr', 'json'].includes(rcPop.dataset.mode) ? rcPop.dataset.mode : 'paper';
    const seg = '<div class="seg" role="tablist" aria-label="Вид чека">' +
      [['paper', 'Чек'], ['qr', 'QR-код'], ['json', 'JSON']].map(([m, t]) => `<button class="seg__btn" type="button" role="tab" data-mode="${m}" aria-selected="${mode === m}">${t}</button>`).join('') +
      '</div>';
    let body;
    if (mode === 'json') body = `<pre class="rc-json">${esc(JSON.stringify(rcR.rcBody, null, 2))}</pre>`;
    else if (mode === 'qr') body = `<div style="text-align:center"><canvas class="rc-qr" width="180" height="180" data-qr="${esc(rcR.rcParsed.qr)}" style="display:block;margin:6px auto" aria-label="QR-код чека"></canvas><div class="mono muted" style="font-size:11px;word-break:break-all">${esc(rcR.rcParsed.qr)}</div></div>`;
    else body = paperHtml(rcR.rcParsed) + '<div class="rc-pop__foot"><button class="btn btn--outline btn--xs" type="button" data-print><svg class="ico" aria-hidden="true"><use href="#i-copies"/></svg><span>Печатная форма</span></button></div>';
    rcPop.innerHTML = seg + body;
    rcPop.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { rcPop.dataset.mode = b.dataset.mode; rcRender(); }));
    rcPop.querySelector('[data-print]')?.addEventListener('click', () => {
      const rc = rcR.rcParsed;
      const w = window.open('', '_blank', 'width=440,height=680');
      if (!w) return;
      w.document.write(`<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Кассовый чек ${rc.fdNumber}</title></head><body style="margin:0;padding:16px">${paperHtml(rc, true)}<script>window.print()<\/script></body></html>`);
      w.document.close();
    });
    rcPop.querySelectorAll('canvas[data-qr]').forEach(drawQr);
  };
  const openReceipt = (r, anchor) => {
    rcR = r;
    rcPop.dataset.mode = r.rcSt === 'invalid' ? 'json' : 'paper';
    rcRender();
    // При открытии изнутри модального окна переносим поповер в него, чтобы остаться в Top Layer
    const host = anchor.closest('dialog[open]') || document.body;
    if (rcPop.parentElement !== host) host.append(rcPop);
    SNC.pop.open(anchor, rcPop);
    if (SNC.pop.current?.panel !== rcPop) return;
    const rect = anchor.getBoundingClientRect();
    const w = rcPop.offsetWidth || Math.min(390, window.innerWidth * 0.94);
    const h = rcPop.offsetHeight;
    // кнопка может оказаться вне видимой области скролла таблицы — держим поповер в пределах экрана
    const left = Math.min(Math.max(8, rect.right - w), window.innerWidth - w - 8);
    const spaceBelow = window.innerHeight - rect.bottom - 16;
    const spaceAbove = rect.top - 16;
    const up = h > spaceBelow && spaceAbove > spaceBelow;
    let top = up ? rect.top - 8 - h : rect.bottom + 8;
    if (top < 8) top = 8;
    if (top + h > window.innerHeight - 8) top = Math.max(8, window.innerHeight - h - 8);
    rcPop.style.left = `${Math.round(left)}px`;
    rcPop.style.top = `${Math.round(top)}px`;
    rcPop.style.transformOrigin = up ? 'bottom right' : 'top right';
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-rc]');
    if (!b || b.tagName !== 'BUTTON') return;
    const r = b.dataset.rid ? byId(b.dataset.rid) : byId(b.closest('tr')?.dataset.id);
    if (!r || r.rcSt === 'none') return;
    openReceipt(r, b);
  });

  /* ---------- Карточка заявки (8 секций + протокол) ---------- */
  const card = (title, inner) => `<div class="rq-card"><div class="rq-card__t">${title}</div>${inner}</div>`;
  const kv = items => `<dl class="rq-card__b">${items.map(([k, v, mono]) => `<div class="rq-row"><dt>${k}</dt><dd class="${mono ? 'mono' : ''}">${v}</dd></div>`).join('')}</dl>`;
  const cardHtml = r => {
    const b = r.b;
    const base = card('Общая информация', kv([
      ['Идентификатор заявки партнера', esc(r.ex?.partner ?? '—'), 1],
      ['Идентификатор заявки СНК', esc(r.ex?.snk ?? '—'), 1],
      ['Статус заявки', esc(statusText(r))]
    ]));
    const receiptCard = card('Кассовый чек', kv([
      ['Чек', r.rcSt === 'none' ? 'Нет чека' : `${rcBtn(r)}${r.rcSt === 'invalid' ? '<span> Некорректный чек</span>' : ''}`]
    ]));
    const req = card('Реквизиты', kv([
      ['Организация', esc(orgName(orgOf(r.station)))],
      ['Код АЗС', esc(r.code)],
      ['Номер смены', esc(b.shiftKey)],
      ['Сторона', esc(r.pump)],
      ['Пистолет', esc(r.nozzle)],
      ['Товар', esc(r.fuel)],
      ['Набор товаров', esc(b.collectionKey)],
      ['Код товара (ПЦ)', esc(b.fuelCode), 1],
      ['Код товара (Офис)', esc(b.globalCode), 1],
      ['Мнемоника партнера', esc(b.partnerMnemonic), 1]
    ]));
    const order = card('Заявка клиента', kv([
      ['Заявка', esc(r.ordered)],
      ['Тип заявки', esc(r.type)]
    ]));
    const tot = card('Итоги отпуска', `<dl class="rq-card__b">
      <div class="rq-tot"><dt></dt><dd class="rq-tot__h">Начальная</dd><dd class="rq-tot__h">Итог</dd></div>
      <div class="rq-tot"><dt>Литры</dt><dd class="mono">${money3(b.initial)}</dd><dd class="mono">${money3(b.complete)}</dd></div>
      <div class="rq-tot"><dt>Сумма</dt><dd class="mono">${money(b.initialCost)}</dd><dd class="mono">${money(b.completeCost)}</dd></div>
      <div class="rq-tot"><dt>Цена</dt><dd class="mono">${money(b.initialPrice)}</dd><dd class="mono">${money(b.completePrice)}</dd></div>
    </dl>`);
    const snc = card('Сервис СНК (время по МСК)', kv([
      ['Дата создания', `<span class="mono">${fmtDT(b.createdAt)}</span>`],
      ['Дата завершения', `<span class="mono">${fmtDT(b.updatedAt)}</span>`]
    ]));
    const azs = card('АЗС (время местное)', kv([
      ['Дата создания', `<span class="mono">${fmtDT(b.posCreatedAt)}</span>`],
      ['Дата завершения', `<span class="mono">${fmtDT(b.posUpdatedAt)}</span>`]
    ]));
    const cl = card('Прикрепленная карта клиента', kv([
      ['Карта', esc(CARD_TYPES[b.cardType])],
      ['Токен', `<span class="mono">${b.cardToken ? esc(b.cardToken) : 'Не задан'}</span>`]
    ]));
    const other = card('Прочее', kv([
      ['Идентификатор контрагента', `<span class="mono">${b.contractorId ? esc(b.contractorId) : '-'}</span>`],
      ['Клиент', esc(FLAGS[b.requestFlags])],
      ['Поддержка СНК', b.support ? `<span class="mono">#${b.support}</span>` : 'Нет обращений'],
      ...(b.userKey ? [['Последнее действие', esc(b.userName)]] : [])
    ]));
    return base + receiptCard + req + order + tot + snc + azs + cl + other;
  };
  const protoPaint = r => {
    $('#rq-proto tbody').innerHTML = r.proto.map(p => `<tr>
      <td><span class="rq-dot" style="background:var(--${STAGE[p.status] === 'АЗС' ? 'st-ok' : 'st-info'})" aria-hidden="true"></span>${STAGE[p.status]}</td>
      <td>${esc(STATUS[String(p.status)]?.[String(p.rc)] ?? '-')}</td>
      <td class="mono">${esc(PUMP_STATES[String(p.pump)] ?? '-')}</td>
      <td class="num-cell">${money3(p.litres)}</td>
      <td class="mono">${fmtDT(p.at)}</td>
    </tr>`).join('');
  };
  const setTab = t => {
    $$('#drw-req [data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
    $('#rq-info').hidden = t !== 'info';
    $('#rq-proto').hidden = t !== 'proto';
  };
  let cur = null;
  const open = id => {
    const r = byId(id); if (!r) return;
    cur = r;
    $('#drw-req-t').textContent = `Данные по заявке от мобильного приложения (МП) партнера ${r.service}`;
    $('[data-d="sub"]').innerHTML = `№ <span class="mono">${r.id}</span> · ${esc(r.code)} · ${esc(r.stationName)}`;
    $('#rq-info').innerHTML = cardHtml(r);
    protoPaint(r);
    setTab('info');
    const links = { information: `information.html?to=${r.station}`, events: `information.html?to=${r.station}`, monitoring: 'monitoring.html', activity: 'services-activity.html', statistic: 'statistic.html' };
    $$('#pop-fast [data-nav]').forEach(a => {
      const key = a.dataset.nav;
      if (key === 'requests') return; // текущая страница — отключена (как в бою)
      a.href = links[key] ?? '#';
      a.removeAttribute('aria-disabled');
    });
    SNC.dialog.open('drw-req');
    history.replaceState(null, '', `?id=${r.id}`);
  };
  dt.addEventListener('click', e => {
    if (e.target.closest('a, button, input, label, [data-row-menu]')) return;
    const tr = e.target.closest('tr[data-id]');
    if (tr) open(tr.dataset.id); // как в бою: карточка открывается кликом по строке
  });
  $('#drw-req').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); });
  $('#pop-fast').addEventListener('click', e => {
    const a = e.target.closest('[data-nav]');
    if (a && a.getAttribute('aria-disabled') === 'true') e.preventDefault();
  });
  $('#drw-req').addEventListener('close', () => history.replaceState(null, '', location.pathname));
  $('#btn-proto').addEventListener('click', () => {
    if (!cur) return;
    SNC.toast({ type: 'info', title: 'Команда «Протоколы» отправлена', text: `Выгрузка протоколов на ${cur.code}: дата ${fmtDT(cur.b.posCreatedAt || cur.b.createdAt)}, смена № ${cur.b.shiftKey}.` });
  });

  /* ---------- Действия: завершить / отменить / поддержка / из проблемных ---------- */
  const setKindOf = (r, kind, litres) => {
    r.kind = kind;
    if (litres !== undefined) {
      r.litres = Math.round(litres * 1000) / 1000;
      r.amount = Math.round(litres * D.PRICE[r.fuel] * 100) / 100;
      r.b.complete = r.litres; r.b.completeCost = r.amount;
    }
    if (kind === 'done') { r.b.status = 4; r.b.rc = 705; }   // «Заявка завершена технической поддержкой»
    if (kind === 'cancel') { r.b.status = 6; r.b.rc = 709; } // «Техническая поддержка изменила статус заявки на отменен…»
    r.b.group = KIND[kind] ?? 0;
    r.b.updatedAt = NOW; r.b.posUpdatedAt = NOW;
    r.proto = protocolOf(r);
    Object.assign(r, receiptOf(r));
    r.rcParsed = r.rcSt === 'valid' ? parseReceipt(r.rcBody) : null;
    const tr = $(`tr[data-id="${r.id}"]`, tbody);
    if (tr) tr.outerHTML = rowHtml(r);
    $('[data-total]').textContent = dt.snc.visible.length;
    dt.snc.paint();
    if ($('#drw-req').open && cur?.id === r.id) open(r.id);
  };
  const openComplete = r => {
    $('[data-complete-who]').textContent = `${r.stationName} · № ${r.id} · ${r.fuel}`;
    const ordered = r.b.initial;
    const inLit = $('#cp-litres');
    inLit.max = ordered; inLit.value = '';
    inLit.dataset.err = `Пролив не может превышать заказ — ${ordered} л`;
    $('#cp-date').value = iso(NOW);
    const msg = () => {
      const l = Number(inLit.value) || 0;
      $('#cp-msg').value = `Заявка завершена технической поддержкой СНК.\nПроверьте ее состояние в личном кабинете ${r.service}.\n\nКод АЗС: ${r.code}\nИдентификатор заявки: ${r.ex?.partner ?? '—'}\nДата создания: ${fmtDT(r.b.createdAt)}\nЗаявка: ${money3(ordered)} л\nУстановленный пролив: ${money3(l)} л\nДата внесения изменений: ${fmtDT(NOW)}`;
    };
    inLit.oninput = msg;
    $('#cp-date').onchange = msg;
    msg();
    $('#form-complete').dataset.rid = r.id;
    SNC.dialog.open('dlg-complete');
  };
  $('#form-complete').addEventListener('submit', e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!SNC.validate(form)) return;
    const r = byId(form.dataset.rid); if (!r) return;
    const l = Number($('#cp-litres').value);
    setKindOf(r, 'done', l);
    SNC.dialog.close('dlg-complete');
    SNC.toast({ type: 'ok', title: `Заявка № ${r.id} завершена`, text: `Пролив ${money3(l)} л, ${money(r.amount)} ₽. Чек отправлен водителю.` });
  });
  const openCancel = r => {
    $('[data-cancel-who]').textContent = `${r.stationName} · № ${r.id} · ${r.fuel}`;
    $('#form-cancel').reset();
    $('#form-cancel').dataset.rid = r.id;
    SNC.dialog.open('dlg-cancel');
  };
  $('#form-cancel').addEventListener('submit', e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!SNC.validate(form)) return;
    const r = byId(form.dataset.rid); if (!r) return;
    setKindOf(r, 'cancel');
    SNC.dialog.close('dlg-cancel');
    SNC.toast({ type: 'warn', title: `Заявка № ${r.id} отменена`, text: 'Блокировка средств снята, партнёр получит уведомление с причиной.' });
  });
  const openSupport = r => {
    $('[data-support-who]').textContent = `${r.stationName} · № ${r.id}`;
    $('#form-support').reset();
    $('#form-support').dataset.rid = r.id;
    SNC.dialog.open('dlg-support');
  };
  $('#form-support').addEventListener('submit', e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!SNC.validate(form)) return;
    const r = byId(form.dataset.rid); if (!r) return;
    // боевое поведение: создаётся обращение, статус заявки не меняется
    r.b.support = 45210 + (r.id % 97);
    r.b.ticketId = `TK-${r.b.support}`;
    if ($('#drw-req').open && cur?.id === r.id) open(r.id);
    SNC.dialog.close('dlg-support');
    SNC.toast({ type: 'ok', title: 'Обращение отправлено', text: `Создано обращение #${r.b.support} по заявке № ${r.id}.` });
  });
  const openRemove = r => {
    $('[data-remove-who]').textContent = `${r.stationName} · № ${r.id}`;
    $('#form-remove').reset();
    $('#form-remove').dataset.rid = r.id;
    SNC.dialog.open('dlg-remove');
  };
  $('#form-remove').addEventListener('submit', e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!SNC.validate(form)) return;
    const r = byId(form.dataset.rid); if (!r) return;
    setKindOf(r, 'done');
    SNC.dialog.close('dlg-remove');
    SNC.toast({ type: 'ok', title: `Заявка № ${r.id} убрана из проблемных`, text: 'Статус изменен на «Проверена технической поддержкой».' });
  });

  /* ---------- Меню строки: disable-правила как в бою ---------- */
  let menuDis = new Set();
  const supportDisabled = r => Number(r.b.support) !== 0 || (NOW - r.b.createdAt > 15 * 24 * 3600 * 1000) || (r.b.status === 4 && r.b.rc === 0);
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-row-menu]');
    if (!btn || !btn.closest('#req-table')) return;
    const tr = btn.closest('tr');
    const r = byId(tr?.dataset.id);
    const panel = $('#row-menu-pop');
    if (!r || !panel) return;
    menuDis = new Set();
    const set = (act, dis) => { const el = panel.querySelector(`[data-action="${act}"]`); if (el) { el.setAttribute('aria-disabled', String(!!dis)); if (dis) menuDis.add(act); } };
    set('view', false);
    set('support', supportDisabled(r));
    set('complete', r.kind === 'done' || r.kind === 'cancel' || r.kind === 'checked');
    set('cancel', r.kind === 'done' || r.kind === 'empty' || r.kind === 'cancel' || r.kind === 'checked');
    set('remove', r.kind !== 'problem');
  }, true);
  dt.addEventListener('rowmenu', e => {
    const { action, row } = e.detail;
    const r = byId(row.dataset.id);
    if (!r || menuDis.has(action)) return;
    if (action === 'view') open(r.id);
    if (action === 'complete') openComplete(r);
    if (action === 'cancel') openCancel(r);
    if (action === 'support') openSupport(r);
    if (action === 'remove') openRemove(r);
  });

  /* ---------- Часы, экспорт, параметры адреса ---------- */
  const clock = $('[data-clock]');
  setInterval(() => { clock.textContent = new Date().toLocaleTimeString('ru-RU'); }, 1000);
  const q = new URLSearchParams(location.search);
  if (q.get('kind')) {
    const map = { all: ['0', '2', '3'], done: ['0'], empty: ['0'], cancel: ['0'], checked: ['0'], pour: ['2'], problem: ['3'] };
    const want = map[q.get('kind')];
    if (want) {
      $('#lb-groups [data-clear]').click();
      want.forEach(v => { const o = $$('#lb-groups .opt').find(x => x.dataset.value === v); if (o && o.getAttribute('aria-selected') !== 'true') o.click(); });
      readSelects(); apply();
    }
  }
  apply();
  if (q.get('id')) open(q.get('id'));
  $('[data-export]').addEventListener('click', () => SNC.toast({ type: 'info', title: 'Выгрузка готовится', text: `${dt.snc.visible.length} заявок с учётом фильтров. Файл скачается автоматически.` }));
})();
