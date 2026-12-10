/* =========================================================
   СНК · Управление продуктами — шаблон «Аналитика».
   Две страницы на одном скрипте (body[data-analytics]):
     requests — «Статистика заявок» (СНК-АЗС)
     sales    — «Динамика реализации» (СНК-Офис)
   Период переключается сегментом; ряды по дням строятся детерминированно
   от демо-данных, чтобы цифры не прыгали между перезагрузками.
   TODO: данные — из API отчётов.
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const D = window.SNC_DEMO, SNC = window.SNC, C = SNC.charts;
  const mode = document.body.dataset.analytics;
  const nf = new Intl.NumberFormat('ru-RU'), money = n => Math.round(n).toLocaleString('ru-RU');
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // детерминированный шум по дню
  const noise = (d, k) => { const x = Math.sin(d * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  const dayLabel = back => { const d = new Date(2026, 8, 30 - back); return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }); };
  const periodName = n => n === 1 ? 'сегодня' : `${n} дней`;
  const tiles = list => { $('#an-kpis').innerHTML = list.map(t => `<div class="kpi"><span class="kpi__label">${t.label}</span><span class="kpi__value">${t.value}</span><span class="kpi__foot">${t.foot || ''}</span></div>`).join(''); };
  const delta = (cur, prev, goodUp = true) => { if (!prev) return ''; const p = Math.round((cur - prev) / prev * 100); const good = goodUp ? p >= 0 : p <= 0; return `<span class="delta delta--${good ? 'good' : 'bad'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p)}%</span> к прошлому периоду`; };

  /* ================= Статистика заявок ================= */
  function requests(days) {
    // заявки точек выбранной организации (переключатель в верхней панели)
    const today = D.requests.filter(r => !SNC.org.id || D.stations.find(s => s.id === r.station)?.org === Number(SNC.org.id));
    const share = today.length / D.requests.length; // доля организации — для прошлых дней
    const perDay = back => back === 0 ? today.length : Math.round((58 + noise(back, 1) * 30 + (back % 7 === 5 ? 18 : 0)) * share);
    const series = Array.from({ length: days }, (_, i) => perDay(days - 1 - i));
    const prev = Array.from({ length: days }, (_, i) => perDay(days + days - 1 - i));
    const total = series.reduce((a, b) => a + b, 0), totalPrev = prev.reduce((a, b) => a + b, 0);
    const litres = days === 1 ? today.reduce((a, r) => a + r.litres, 0) : total * 31.4;
    const problems = days === 1 ? today.filter(r => r.kind === 'problem').length : Math.round(total * 0.034);
    tiles([
      { label: 'Заявок', value: nf.format(total), foot: delta(total, totalPrev) },
      { label: 'Отпущено', value: `${nf.format(Math.round(litres))}<small>л</small>`, foot: `${(litres / total).toFixed(1).replace('.', ',')} л на заявку` },
      { label: 'Выручка', value: `${money(litres * 63.5 / 1000)}<small>тыс ₽</small>`, foot: 'по средней цене' },
      { label: '<span class="st st--err">Проблемные</span>', value: problems, foot: `${(problems / total * 100).toFixed(1).replace('.', ',')}% заявок` }
    ]);
    // главный график: по часам за день или по дням за период
    if (days === 1) {
      $('[data-title="main"]').textContent = 'Заявки по часам';
      const hours = Array.from({ length: 24 }, (_, h) => today.filter(r => r.hour === h).length);
      C.bar($('#ch-main'), { title: 'Заявки по часам, сегодня', labels: hours.map((_, h) => String(h).padStart(2, '0')), labelTitle: 'Час', values: hours, name: 'Заявки', unit: 'шт' });
    } else {
      $('[data-title="main"]').textContent = 'Заявки по дням';
      C.bar($('#ch-main'), { title: `Заявки по дням за ${days} дней`, labels: series.map((_, i) => dayLabel(days - 1 - i)), labelTitle: 'Дата', values: series, name: 'Заявки', unit: 'шт' });
    }
    // по состоянию — статусные цвета и знаки
    const k = days === 1 ? { done: 0, empty: 0, problem: 0, pour: 0 } : null;
    if (k) today.forEach(r => { k[r.kind]++; });
    const items = k
      ? [['Завершены', k.done, 'ok'], ['Без пролива', k.empty, 'off'], ['Проблемные', k.problem, 'err'], ['Идёт налив', k.pour, 'info']]
      : [['Завершены', Math.round(total * 0.86), 'ok'], ['Без пролива', Math.round(total * 0.106), 'off'], ['Проблемные', problems, 'err']];
    C.donut($('#ch-donut'), { title: 'Заявки по состоянию', unit: 'шт', centerLabel: 'заявок', items: items.map(([label, value, st]) => ({ label, value, status: st, color: `var(--st-${st})` })) });
    // по сервисам за 30 дней — линии
    const svc = D.services.slice(0, 3);
    C.line($('#ch-line'), { title: 'Заявки по сервисам за 30 дней', unit: 'шт', labelTitle: 'Дата', labels: Array.from({ length: 30 }, (_, i) => dayLabel(29 - i)),
      series: svc.map((s, j) => ({ name: s.name, values: Array.from({ length: 30 }, (_, i) => Math.round(perDay(29 - i) * [0.48, 0.34, 0.18][j] * (0.85 + noise(i, j + 3) * 0.3))) })) });
    // топ точек
    const by = new Map();
    today.forEach(r => { const o = by.get(r.station) || { name: r.stationName, code: r.code, id: r.station, n: 0, l: 0, s: 0, p: 0 }; o.n++; o.l += r.litres; o.s += r.amount; if (r.kind === 'problem') o.p++; by.set(r.station, o); });
    const mul = days === 1 ? 1 : days * 0.93;
    $('#an-top tbody').innerHTML = [...by.values()].sort((a, b) => b.n - a.n).slice(0, 8).map(o => `<tr><td class="cell-main"><a href="information.html?to=${o.id}">${esc(o.name)}</a><span class="cell-sub mono">${o.code}</span></td><td class="num-cell">${nf.format(Math.round(o.n * mul))}</td><td class="num-cell">${nf.format(Math.round(o.l * mul))}</td><td class="num-cell">${money(o.s * mul)}</td><td class="num-cell">${Math.round(o.p * mul)}</td></tr>`).join('');
  }

  /* ================= Динамика реализации =================
     Перенос боевой страницы «Динамика реализации» (СНК-Офис): дерево ТО,
     разрез линий «По товарам / По типам оплаты», перекрёстный мультифильтр,
     разбивка ДТ по типу топлива, группировка день/месяц (период ≥ 90 дней),
     панель итогов, интерактивная легенда. Данные — детерминированная
     демо-выборка строк {day, back, volume, shopCost, paymentTypeKey,
     collectionKey, resource, resourceKeyGroup}. */
  let measure = 'litres';

  const PAY_NAMES = { 0: 'Наличные', 1: 'Топливные карты', 2: 'Ведомости', 5: 'Банковские карты' };
  const PAY_ORDER = [0, 8, 5, 7, 1, 2, 3, 6, 4, 99]; // боевой paymentTypeOrder
  const PAY_COLORS = { 0: '#00C853', 1: '#2962FF', 2: '#FF6D00', 5: '#D50000' };
  const FUELS = D.FUELS.map((name, i) => ({ name, collectionKey: i + 1, price: D.PRICE[name] }));
  const FUEL_COLORS = { 'АИ-92': 'var(--series-1)', 'АИ-95': 'var(--series-2)', 'АИ-100': 'var(--series-3)', 'ДТ': 'var(--series-4)', 'ДТ летнее': 'var(--series-4)', 'ДТ зимнее': '#B7A9E3', 'СУГ': '#5B6B7A' };
  const DAY_BASE = { 'АИ-92': 190, 'АИ-95': 135, 'ДТ': 100, 'АИ-100': 20, 'СУГ': 45 };
  const PAY_MIX = [[0, .36], [1, .30], [5, .22], [2, .12]];
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const S = {
    days: 30, split: 'fuel', splitFuel: false, grouping: 'day',
    pay: new Set(Object.keys(PAY_NAMES).map(Number)),
    fuel: new Set(FUELS.map(f => f.collectionKey)),
    checked: new Set(D.stations.map(s => s.id)),
    chosen: null, // выбор после «Показать»; null — все ТО
    rows: [], prev: [],
    hidden: new Set(),
    expanded: new Set([...new Set(D.stations.map(s => s.city))]),
    sort: null
  };

  const el = mode === 'sales' ? { // префикс data-dyn-*: [data-tree] занят деревом привилегий в app.js
    tree: $('[data-dyn-tree]'), search: $('[data-dyn-search]'), treeAll: $('[data-dyn-all]'),
    count: $('[data-dyn-count]'), show: $('[data-show]'),
    splitRow: $('[data-split-fuel-row]'), splitFuel: $('[data-split-fuel]'),
    grpFld: $('[data-grouping-fld]'),
    multiBtn: $('[data-multi-btn]'), multiPop: $('[data-multi-pop]'),
    multiList: $('[data-multi-list]'), multiLabel: $('[data-multi-label]'), multiLbl: $('#dyn-lbl-multi'),
    legend: $('[data-legend]'), empty: $('[data-empty]'), chart: $('#ch-line'),
    totals: $('[data-totals]'), totTable: $('[data-totals-table]'), totToggle: $('[data-totals-toggle]'),
    filtersToggle: $('[data-filters-toggle]'), filtersBody: $('[data-filters-body]'),
    daysTable: $('#an-days')
  } : null;

  function sample(ids, days, offset) { // offset — сдвиг вглубь прошлого (для «к прошлому периоду»)
    const rows = [];
    const list = ids == null ? D.stations : D.stations.filter(s => ids.has(s.id));
    list.forEach(s => {
      const scale = 0.55 + noise(s.id % 997, 11) * 1.9;
      for (let i = 0; i < days; i++) {
        const back = offset + days - 1 - i;
        const d = new Date(2026, 8, 30 - back);
        const weekK = back % 7 === 5 ? 1.22 : back % 7 === 6 ? 1.05 : 0.93;
        const dayK = weekK * (0.8 + noise(back, 3) * 0.4);
        FUELS.forEach((f, fi) => {
          const vol0 = DAY_BASE[f.name] * scale * dayK * (0.85 + noise(back, fi + 5) * 0.3);
          PAY_MIX.forEach(([pk, w], pi) => {
            const vol = vol0 * w * (0.9 + noise(back, fi * 7 + pi + 40) * 0.2);
            rows.push({ day: iso(d), back, volume: vol, shopCost: vol * f.price * (0.97 + noise(back, fi * 3 + pi + 80) * 0.06), paymentTypeKey: pk, collectionKey: f.collectionKey, resource: f.name, resourceKeyGroup: f.name });
          });
        });
      }
    });
    return rows;
  }

  function buildView(rows, offset = 0) { // offset — окно периода вглубь прошлого (S.days для «к прошлому периоду»)
    // перекрёстный фильтр: «по товарам» — строки режутся типами оплаты, «по типам оплаты» — товарами
    const src = rows.filter(r => S.split === 'fuel' ? S.pay.has(r.paymentTypeKey) : S.fuel.has(r.collectionKey));
    const labels = [], idx = new Map();
    for (let i = 0; i < S.days; i++) {
      const back = offset + S.days - 1 - i;
      const d = new Date(2026, 8, 30 - back);
      if (S.grouping === 'day') {
        idx.set(iso(d), labels.length);
        labels.push(d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }));
      } else {
        const mo = iso(d).slice(0, 7);
        if (!idx.has(mo)) { idx.set(mo, labels.length); labels.push(d.toLocaleDateString('ru-RU', { month: '2-digit', year: '2-digit' })); }
      }
    }
    const acc = new Map();
    const put = (key, bi, vol, cost) => {
      let a = acc.get(key);
      if (!a) { a = { key, name: S.split === 'fuel' ? key : PAY_NAMES[Number(key.slice(1))], vol: Array(labels.length).fill(0), cost: Array(labels.length).fill(0) }; acc.set(key, a); }
      a.vol[bi] += vol; a.cost[bi] += cost;
    };
    src.forEach(r => {
      const bi = idx.get(S.grouping === 'month' ? r.day.slice(0, 7) : r.day);
      if (bi === undefined) return;
      if (S.split === 'fuel' && S.splitFuel && r.resource === 'ДТ') {
        const s = 0.52 + (noise(r.back, 21) - 0.5) * 0.12;
        put('ДТ летнее', bi, r.volume * s, r.shopCost * s);
        put('ДТ зимнее', bi, r.volume * (1 - s), r.shopCost * (1 - s));
      } else put(S.split === 'fuel' ? r.resourceKeyGroup : `p${r.paymentTypeKey}`, bi, r.volume, r.shopCost);
    });
    const fuelRank = name => (S.splitFuel ? ['АИ-92', 'АИ-95', 'АИ-100', 'ДТ летнее', 'ДТ зимнее', 'СУГ'] : FUELS.map(f => f.name)).indexOf(name);
    const series = [...acc.values()].sort((a, b) => S.split === 'fuel'
      ? fuelRank(a.key) - fuelRank(b.key)
      : PAY_ORDER.indexOf(Number(a.key.slice(1))) - PAY_ORDER.indexOf(Number(b.key.slice(1))));
    series.forEach(s => {
      s.color = S.split === 'fuel' ? FUEL_COLORS[s.key] : PAY_COLORS[Number(s.key.slice(1))];
      s.totalVol = s.vol.reduce((x, y) => x + y, 0);
      s.totalCost = s.cost.reduce((x, y) => x + y, 0);
    });
    return { labels, series, totalVol: series.reduce((a, s) => a + s.totalVol, 0), totalCost: series.reduce((a, s) => a + s.totalCost, 0) };
  }

  const fmtVal = v => measure === 'sum' ? `${money(v / 1000)}<small>тыс ₽</small>` : `${nf.format(Math.round(v))}<small>л</small>`;

  function renderTiles(view, prev) {
    const byKey = new Map(prev.series.map(s => [s.key, s]));
    tiles(view.series.map(s => {
      const cur = measure === 'sum' ? s.totalCost : s.totalVol;
      const p = byKey.get(s.key);
      return { label: esc(s.name), value: fmtVal(cur), foot: p ? delta(cur, measure === 'sum' ? p.totalCost : p.totalVol) : '' };
    }));
  }

  function renderChart(view) {
    $('[data-title="main"]').textContent = `Реализация по ${S.grouping === 'day' ? 'дням' : 'месяцам'}, ${measure === 'sum' ? 'рубли' : 'литры'}`;
    const vis = view.series.filter(s => !S.hidden.has(s.key));
    if (!vis.length) { el.chart.innerHTML = ''; el.empty.hidden = false; return; }
    el.empty.hidden = true;
    C.line(el.chart, {
      title: `Реализация по ${S.grouping === 'day' ? 'дням' : 'месяцам'}`,
      unit: measure === 'sum' ? 'руб.' : 'л',
      labelTitle: S.grouping === 'day' ? 'Дата' : 'Месяц',
      labels: view.labels, height: 300, legend: false,
      series: vis.map(s => ({ name: s.name, color: s.color, values: (measure === 'sum' ? s.cost : s.vol).map(Math.round) }))
    });
  }

  function renderLegend(view) {
    const allOff = view.series.length > 0 && view.series.every(s => S.hidden.has(s.key));
    el.legend.innerHTML = view.series.map(s =>
      `<button type="button" class="dyn-chip${S.hidden.has(s.key) ? ' is-off' : ''}" data-leg="${esc(s.key)}" aria-pressed="${String(!S.hidden.has(s.key))}"><i style="background:${s.color}"></i>${esc(s.name)}</button>`
    ).join('') + (view.series.length ? `<button type="button" class="dyn-chip dyn-chip--all" data-leg-all>${allOff ? 'Показать все' : 'Скрыть все'}</button>` : '');
  }

  function renderDaysTable(view) {
    $('[data-title="days"]').textContent = S.grouping === 'day' ? 'По дням' : 'По месяцам';
    const vis = view.series.filter(s => !S.hidden.has(s.key));
    const unit = measure === 'sum' ? 'руб.' : 'л';
    const cell = v => `<td class="num-cell">${nf.format(Math.round(v))}</td>`;
    el.daysTable.tHead.innerHTML = `<tr><th scope="col">${S.grouping === 'day' ? 'Дата' : 'Месяц'}</th>${vis.map(s => `<th scope="col" class="num-cell">${esc(s.name)}, ${unit}</th>`).join('')}<th scope="col" class="num-cell">Итого, ${unit}</th></tr>`;
    el.daysTable.tBodies[0].innerHTML = view.labels.map((l, i) => ({ l, i })).reverse().map(({ l, i }) => {
      const vs = vis.map(s => measure === 'sum' ? s.cost[i] : s.vol[i]);
      return `<tr><td class="mono">${l}</td>${vs.map(cell).join('')}<td class="num-cell"><b>${nf.format(Math.round(vs.reduce((a, b) => a + b, 0)))}</b></td></tr>`;
    }).join('');
    const tot = vis.map(s => measure === 'sum' ? s.totalCost : s.totalVol);
    el.daysTable.tFoot.innerHTML = vis.length ? `<tr><th scope="row">Итого</th>${tot.map(v => `<td class="num-cell"><b>${nf.format(Math.round(v))}</b></td>`).join('')}<td class="num-cell"><b>${nf.format(Math.round(tot.reduce((a, b) => a + b, 0)))}</b></td></tr>` : '';
  }

  const TOT_COLS = [
    { key: 'line', label: () => S.split === 'fuel' ? 'Тип товара' : 'Тип оплаты' },
    { key: 'vol', label: () => 'Объем, л' },
    { key: 'cost', label: () => 'Стоимость, руб.' },
    { key: 'share', label: () => 'Доля' }
  ];
  function renderTotals(view) {
    const metric = s => measure === 'sum' ? s.totalCost : s.totalVol;
    const grand = measure === 'sum' ? view.totalCost : view.totalVol;
    const rows = view.series.map(s => ({ s, vol: s.totalVol, cost: s.totalCost, share: grand ? metric(s) / grand * 100 : 0 }));
    if (S.sort) {
      const { col, dir } = S.sort;
      rows.sort((a, b) => dir * (col === 'line' ? a.s.name.localeCompare(b.s.name, 'ru') : col === 'vol' ? a.vol - b.vol : col === 'cost' ? a.cost - b.cost : a.share - b.share));
    }
    el.totTable.tHead.innerHTML = `<tr>${TOT_COLS.map(c => {
      const on = S.sort && S.sort.col === c.key;
      const attr = on ? ` aria-sort="${S.sort.dir > 0 ? 'ascending' : 'descending'}"` : ' aria-sort="none"';
      return `<th scope="col"${c.key === 'line' ? '' : ' class="num-cell"'}${attr} data-tot-col="${c.key}"><button type="button" class="th-sort" data-tot-sort="${c.key}">${c.label()}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2v8M3 7l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button></th>`;
    }).join('')}</tr>`;
    el.totTable.tBodies[0].innerHTML = rows.map(({ s, vol, cost, share }) =>
      `<tr><td><span class="dyn-tot-line"><i style="background:${s.color}"></i><span>${esc(s.name)}</span></span></td><td class="num-cell">${nf.format(Math.round(vol))}</td><td class="num-cell">${money(cost)}</td><td class="num-cell">${share.toFixed(1).replace('.', ',')}%</td></tr>`
    ).join('');
  }

  function renderMulti() {
    const isFuel = S.split === 'fuel';
    el.multiLbl.textContent = isFuel ? 'Тип оплаты' : 'Тип товара';
    const opts = isFuel
      ? Object.keys(PAY_NAMES).map(Number).map(k => ({ v: k, label: PAY_NAMES[k], color: PAY_COLORS[k] }))
      : FUELS.map(f => ({ v: f.collectionKey, label: f.name, color: FUEL_COLORS[f.name] }));
    const sel = isFuel ? S.pay : S.fuel;
    el.multiList.innerHTML = opts.map(o =>
      `<div class="opt" role="option" aria-selected="${sel.has(o.v)}" data-multi-v="${o.v}"><i class="opt__dot" style="background:${o.color}"></i><span class="opt__text">${o.label}</span><svg class="opt__check" aria-hidden="true"><use href="#i-check"/></svg></div>`
    ).join('');
    el.multiLabel.textContent = sel.size === 0 ? 'Не выбрано' : sel.size === opts.length ? 'Все' : `Выбрано: ${sel.size}`;
    el.multiLabel.classList.toggle('is-placeholder', sel.size === 0);
  }

  function renderTree() {
    const q = el.search.value.trim().toLowerCase();
    const groups = new Map();
    D.stations.forEach(s => { if (!groups.has(s.city)) groups.set(s.city, []); groups.get(s.city).push(s); });
    let shown = 0;
    el.tree.innerHTML = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0], 'ru')).map(([city, list]) => {
      const leaves = list.filter(s => !q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q));
      if (!leaves.length) return '';
      shown += leaves.length;
      const open = q ? true : S.expanded.has(city);
      const box = `<span class="cb__box"><svg viewBox="0 0 12 12" aria-hidden="true"><path class="cb__tick" d="M2.5 6.2l2.3 2.3L9.5 3.5"/><path class="cb__dash" d="M3 6h6"/></svg></span>`;
      return `<div class="tree__grp">
        <div class="tree__group">
          <label class="cb" title="Выбрать все ТО группы"><input type="checkbox" data-dyn-city="${esc(city)}" aria-label="Выбрать все ТО: ${esc(city)}">${box}</label>
          <button type="button" class="tree__toggle" data-dyn-toggle="${esc(city)}" aria-expanded="${open}"><svg class="ico tree__caret" aria-hidden="true"><use href="#i-chevron"/></svg><span>${esc(city)}</span></button>
          <small class="muted mono">${leaves.length}</small>
        </div>
        <div class="tree__leaves"${open ? '' : ' hidden'}>${leaves.map(s => {
          const t = D.STATE[s.state];
          return `<label class="tree__leaf" title="${esc(t.label)}"><span class="cb"><input type="checkbox" data-dyn-item="${s.id}"${S.checked.has(s.id) ? ' checked' : ''} aria-label="${esc(s.name)}">${box}</span><span class="tree__name">${esc(s.name)}</span><span class="st st--${t.st}">${esc(t.short || t.label)}</span></label>`;
        }).join('')}</div>
      </div>`;
    }).join('');
    el.count.textContent = `Выбрано ${S.checked.size} из ${D.stations.length}`;
    const all = S.checked.size === D.stations.length;
    el.treeAll.textContent = all ? 'Отменить выбор' : 'Выделить всё';
    el.show.disabled = S.checked.size === 0;
    $$('[data-dyn-city]', el.tree).forEach(cb => {
      const ids = D.stations.filter(s => s.city === cb.dataset.dynCity).map(s => s.id);
      const n = ids.filter(id => S.checked.has(id)).length;
      cb.checked = n === ids.length;
      cb.indeterminate = n > 0 && n < ids.length;
    });
  }

  function clampFilters() { // боевой keepSelection: сохранённые ключи ∩ доступные; пусто → все
    [[S.pay, 'paymentTypeKey'], [S.fuel, 'collectionKey']].forEach(([sel, field]) => {
      const avail = new Set(S.rows.map(r => r[field]));
      const kept = [...sel].filter(k => avail.has(k));
      sel.clear();
      (kept.length ? kept : [...avail]).forEach(k => sel.add(k));
    });
    S.hidden.clear();
  }

  const loadData = () => { S.rows = sample(S.chosen, S.days, 0); S.prev = sample(S.chosen, S.days, S.days); };

  function renderAll() {
    const view = buildView(S.rows), prev = buildView(S.prev, S.days);
    renderTiles(view, prev);
    renderChart(view);
    renderLegend(view);
    renderDaysTable(view);
    renderTotals(view);
    renderMulti();
  }

  function sales(days) {
    S.days = days;
    const long = days >= 90; // боевой isLongPeriod: «Группировка» видна только на длинном периоде
    el.grpFld.hidden = !long;
    S.grouping = long ? 'month' : 'day';
    $$('[data-grouping] .seg__btn').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.g === S.grouping)));
    loadData();
    clampFilters();
    renderAll();
  }

  /* ---------- Слушатели страницы «Динамика реализации» ---------- */
  if (mode === 'sales') {
    el.search.addEventListener('input', renderTree);
    el.tree.addEventListener('change', e => {
      if (e.target.matches('[data-dyn-item]')) {
        const id = Number(e.target.dataset.dynItem);
        e.target.checked ? S.checked.add(id) : S.checked.delete(id);
      } else if (e.target.matches('[data-dyn-city]')) {
        D.stations.filter(s => s.city === e.target.dataset.dynCity).forEach(s => e.target.checked ? S.checked.add(s.id) : S.checked.delete(s.id));
      } else return;
      renderTree();
    });
    el.tree.addEventListener('click', e => {
      const t = e.target.closest('[data-dyn-toggle]');
      if (!t) return;
      const city = t.dataset.dynToggle;
      S.expanded.has(city) ? S.expanded.delete(city) : S.expanded.add(city);
      t.setAttribute('aria-expanded', String(S.expanded.has(city)));
      t.closest('.tree__grp').querySelector('.tree__leaves').hidden = !S.expanded.has(city);
    });
    el.treeAll.addEventListener('click', () => {
      const all = S.checked.size === D.stations.length;
      if (all) S.checked.clear(); else D.stations.forEach(s => S.checked.add(s.id));
      renderTree();
    });
    el.show.addEventListener('click', () => {
      S.chosen = new Set(S.checked);
      loadData();
      clampFilters();
      renderAll();
    });
    $$('[data-split] .seg__btn').forEach(b => b.addEventListener('click', () => {
      if (b.getAttribute('aria-pressed') === 'true') return;
      $$('[data-split] .seg__btn').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      S.split = b.dataset.g;
      el.splitRow.hidden = S.split !== 'fuel';
      renderAll();
    }));
    $$('[data-grouping] .seg__btn').forEach(b => b.addEventListener('click', () => {
      $$('[data-grouping] .seg__btn').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      S.grouping = b.dataset.g;
      renderAll();
    }));
    el.splitFuel.addEventListener('change', () => { S.splitFuel = el.splitFuel.checked; renderAll(); });
    el.filtersToggle.addEventListener('click', () => {
      const collapse = !el.filtersBody.hidden;
      el.filtersBody.hidden = collapse;
      el.filtersToggle.setAttribute('aria-expanded', String(!collapse));
      el.filtersToggle.setAttribute('aria-label', collapse ? 'Развернуть фильтры отображения' : 'Свернуть фильтры отображения');
    });
    el.totToggle.addEventListener('click', () => {
      const collapse = !el.totals.hidden;
      el.totals.hidden = collapse;
      el.totToggle.setAttribute('aria-expanded', String(!collapse));
      el.totToggle.setAttribute('aria-label', collapse ? 'Развернуть итоги' : 'Свернуть итоги');
    });
    el.multiBtn.addEventListener('click', () => {
      const open = el.multiPop.classList.toggle('is-open');
      el.multiBtn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', e => {
      if (el.multiPop.classList.contains('is-open') && !e.target.closest('.multidown')) {
        el.multiPop.classList.remove('is-open');
        el.multiBtn.setAttribute('aria-expanded', 'false');
      }
    });
    el.multiList.addEventListener('click', e => {
      const o = e.target.closest('[data-multi-v]');
      if (!o) return;
      e.stopPropagation(); // renderMulti пересоздаёт опции: отсоединённая цель клика сломает closest в closer'е ниже
      const sel = S.split === 'fuel' ? S.pay : S.fuel;
      const v = Number(o.dataset.multiV);
      sel.has(v) ? sel.delete(v) : sel.add(v);
      renderMulti();
      renderAll();
    });
    el.legend.addEventListener('click', e => {
      const chip = e.target.closest('[data-leg]');
      const all = e.target.closest('[data-leg-all]');
      if (!chip && !all) return;
      const view = buildView(S.rows);
      if (chip) {
        const k = chip.dataset.leg;
        S.hidden.has(k) ? S.hidden.delete(k) : S.hidden.add(k);
      } else {
        const allOff = view.series.length && view.series.every(s => S.hidden.has(s.key));
        S.hidden.clear();
        if (!allOff) view.series.forEach(s => S.hidden.add(s.key));
      }
      renderChart(view);
      renderLegend(view);
      renderDaysTable(view);
    });
    el.totTable.tHead.parentElement.addEventListener('click', e => {
      const b = e.target.closest('[data-tot-sort]');
      if (!b) return;
      const col = b.dataset.totSort;
      S.sort = S.sort && S.sort.col === col ? { col, dir: -S.sort.dir } : { col, dir: 1 };
      renderTotals(buildView(S.rows));
    });
    el.splitRow.hidden = S.split !== 'fuel';
    renderTree();
    renderMulti();
  }

  /* ---------- Период и показатель ---------- */
  const run = days => { $('[data-period-label]').textContent = periodName(days); (mode === 'sales' ? sales : requests)(days); };
  let days = Number($('[data-period] [aria-pressed="true"]').dataset.days);
  $$('[data-period] .seg__btn').forEach(b => b.addEventListener('click', () => {
    $$('[data-period] .seg__btn').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    days = Number(b.dataset.days); run(days);
  }));
  $$('[data-measure] .seg__btn').forEach(b => b.addEventListener('click', () => {
    $$('[data-measure] .seg__btn').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    measure = b.dataset.m; run(days);
  }));
  $('[data-export]')?.addEventListener('click', () => SNC.toast({ type: 'info', title: 'Выгрузка готовится', text: `Данные за ${periodName(days)}. Файл скачается автоматически.` }));
  run(days);
})();
