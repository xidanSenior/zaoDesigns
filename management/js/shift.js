/* =========================================================
   СНК · Управление продуктами — «Информация по смене» (СНК-Офис).
   ?to=<id>[&n=<номер смены>]. Боевая модель: панель смены со статусом
   «Открыта/Закрыта», журнал смен с поиском по номеру и стрелками
   «предыдущая/следующая», вкладки: Остатки по резервуарам, Остатки
   по сортам, Оборот ТНП, Реализация НП, Расход НП по ТРК; для
   резервуаров и сортов — вид «карточки/таблица»; диалоги деталей.
   Резервуары — в разрезе, как чертёж. TODO: API.
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const D = window.SNC_DEMO, SNC = window.SNC;
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nf = new Intl.NumberFormat('ru-RU');
  const fmt = (v, d = 3) => Number(v ?? 0).toLocaleString('ru-RU', { maximumFractionDigits: d });
  const money = v => Number(v ?? 0).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct = v => fmt(v, 1);
  const FUEL_COLOR = { 'АИ-92': 'var(--series-1)', 'АИ-95': 'var(--series-2)', 'ДТ': 'var(--series-3)', 'АИ-100': 'var(--series-4)', 'СУГ': 'var(--blueprint)' };
  const fuelColor = f => FUEL_COLOR[f] || 'var(--series-1)';

  const q = new URLSearchParams(location.search);
  const mine = D.stations.filter(x => !SNC.org.id || x.org === Number(SNC.org.id));
  const s = D.stations.find(x => x.id === Number(q.get('to'))) || mine.find(x => x.state === 1 && x.pumps.length >= 3) || mine[0] || D.stations[0];
  const sh = D.shiftFor(s.id);
  const n = Number(q.get('n')) || sh.number;
  const age = sh.number - n;                       // 0 — текущая смена
  const current = age === 0;
  const isOpen = current && !sh.closed;
  const openShift = isOpen ? 'Открыта' : 'Закрыта';

  /* ---------- Детерминированный ПСЧ для доп. разрезов (оплата, массы, группы ТНП) ---------- */
  const prng = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const r1 = prng(s.id * 13 + n * 7 + 1);          // одна смена — одна выборка

  /* Коэффициент прошлой смены: детерминированные «другие цифры» */
  const k = current ? 1 : Math.max(0.55, 0.92 - age * 0.07);

  const PAYMENTS = ['Наличные, включая ДК', 'Топливные карты', 'Банковские карты, включая ДК', 'Ведомости'];
  const round2 = v => Math.round(v * 100) / 100;
  const round3 = v => Math.round(v * 1000) / 1000;

  /* ---------- Модель: резервуары (объём/масса/плотность) ---------- */
  const tanks = sh.tanks.map(t => {
    const mul = x => Math.round(x * k);
    const start = mul(t.start), inc = mul(t.inc), sold = mul(t.sold), end = mul(t.end);
    const dens = Math.round(t.density * 10000) / 10000;
    return {
      n: t.n, fuel: t.fuel, cap: t.cap, maxVolume: t.cap,
      start, inc, sold, end, level: Math.max(0, Math.round(end / t.cap * 100)),
      temp: t.temp, water: t.water,
      density: t.density, densityEnd: Math.round((dens + (r1() * 0.008 - 0.004)) * 10000) / 10000,
      beginMass: round3(start * dens), supplyMass: round3(inc * dens), sellingMass: round3(sold * dens), endMass: round3(end * dens)
    };
  });
  const freeVol = t => Math.max(0, t.maxVolume - t.end);
  const levelPct = it => it.maxVolume ? (it.end * 100) / it.maxVolume : 0;

  /* ---------- Модель: остатки по сортам (агрегат резервуаров сорта) ---------- */
  const grades = Object.values(tanks.reduce((acc, t) => {
    const g = acc[t.fuel] || (acc[t.fuel] = { fuel: t.fuel, cap: 0, start: 0, inc: 0, sold: 0, end: 0, beginMass: 0, supplyMass: 0, sellingMass: 0, endMass: 0 });
    g.cap += t.cap; g.start += t.start; g.inc += t.inc; g.sold += t.sold; g.end += t.end;
    g.beginMass += t.beginMass; g.supplyMass += t.supplyMass; g.sellingMass += t.sellingMass; g.endMass += t.endMass;
    return acc;
  }, {})).map(g => ({ ...g, maxVolume: g.cap }));

  /* ---------- Модель: оборот ТНП (группы, приход, возврат, суммы) ---------- */
  const GROUPS = ['Товары в упаковке', 'Сопутствующие товары', 'Масла и техжидкости'];
  const goods = sh.goods.map(g => {
    const price = g.sold > 0 ? g.sum / g.sold : Math.round(80 + r1() * 320);
    const supply = Math.round(r1() * 8), ret = Math.round(r1() * 3);
    const end = Math.max(0, g.start + supply - g.sold - ret);
    const r2 = v => Math.round(v * 100) / 100;
    return {
      name: g.name, code: g.code, unit: g.unit, group: GROUPS[g.code.charCodeAt(0) % GROUPS.length],
      start: g.start, supply, sold: g.sold, ret, end, price,
      startSum: r2(g.start * price), supplySum: r2(supply * price), soldSum: r2(g.sold * price), retSum: r2(ret * price), endSum: r2(end * price)
    };
  });

  /* ---------- Модель: реализация НП (виды оплаты, «в т.ч. по ДК», бонусы) ---------- */
  const real = [];
  sh.real.forEach(src => {
    const dens = (tanks.find(t => t.fuel === src.fuel) || {}).density || 0.75;
    const w = PAYMENTS.map(() => r1() + 0.25), total = w.reduce((a, b) => a + b, 0);
    PAYMENTS.forEach((pay, i) => {
      const share = i === PAYMENTS.length - 1 ? 1 - w.slice(0, -1).reduce((a, b) => a + b, 0) / total : w[i] / total;
      const litres = Math.round(src.litres * share), cost = round2(src.sum * share);
      real.push({ pay, fuel: src.fuel, isDiscount: false, litres, mass: round3(litres * dens), cost,
        discountCash: round2(cost * r1() * 0.05), discountBonus: round2(cost * r1() * 0.03),
        bonusIn: round2(cost * r1() * 0.04), bonusOut: round2(cost * r1() * 0.03) });
    });
    const cash = real.find(x => x.pay === PAYMENTS[0] && x.fuel === src.fuel);
    if (cash) real.splice(real.indexOf(cash) + 1, 0, { pay: PAYMENTS[0], fuel: src.fuel, isDiscount: true,
      litres: Math.round(cash.litres * 0.3), mass: round3(cash.litres * 0.3 * dens), cost: round2(cash.cost * 0.3),
      discountCash: round2(cash.discountCash * 0.6), discountBonus: 0, bonusIn: round2(cash.bonusIn * 0.5), bonusOut: round2(cash.bonusOut * 0.5) });
  });

  /* ---------- Модель: расход НП по ТРК (способы оплаты, счётчики, поверка, баланс) ---------- */
  const pumps = sh.byPump.map(p => {
    const mul = x => Math.round(x * k);
    const litres = mul(p.litres);
    const dens = (tanks.find(t => t.fuel === p.fuel) || {}).density || 0.75;
    const price = D.PRICE[p.fuel] || 50;
    const w = PAYMENTS.map(() => r1() + 0.2), total = w.reduce((a, b) => a + b, 0);
    const parts = PAYMENTS.map((pay, i) => {
      const share = i === PAYMENTS.length - 1 ? 1 - w.slice(0, -1).reduce((a, b) => a + b, 0) / total : w[i] / total;
      const v = round3(litres * share);
      return { pay, v, m: round3(v * dens), c: round2(v * price) };
    });
    const by = name => parts.find(x => x.pay === name);
    const totV = round3(parts.reduce((a, x) => a + x.v, 0)), totM = round3(parts.reduce((a, x) => a + x.m, 0)), totC = round2(parts.reduce((a, x) => a + x.c, 0));
    const checking = round3(r1() * 24);
    const result = round3(litres - checking);
    return { n: p.n, fuel: p.fuel, count: mul(p.count), counterStart: p.counterStart, counterEnd: p.counterStart + litres,
      cash: by(PAYMENTS[0]), card: by(PAYMENTS[1]), bank: by(PAYMENTS[2]), statement: by(PAYMENTS[3]),
      totV, totM, totC, checking, result, delta: round3(totV - result) };
  });

  /* ---------- Журнал смен: 6 записей, статусы по датам начала/окончания ---------- */
  const dateStr = daysBack => {
    const [d, m, y] = D.today.split('.').map(Number);
    const dt = new Date(y, m - 1, d - daysBack);
    return `${String(dt.getDate()).padStart(2, '0')}.${String(dt.getMonth() + 1).padStart(2, '0')}.${dt.getFullYear()}`;
  };
  const shifts = [0, 1, 2, 3, 4, 5].map(i => {
    const key = sh.number - i, day = dateStr(i);
    const open = i === 0 && !sh.closed;
    return { key, begin: `${day} 08:00:00`, end: open ? '' : `${day} 20:00:00`, open, operator: sh.operator };
  });
  const curShift = shifts.find(x => x.key === n) || shifts[0];

  /* ---------- Шапка: точка обслуживания, паспорт смены, статус ---------- */
  $('[data-f="sub"]').innerHTML = `<a href="../azs/information.html?to=${s.id}">${esc(s.name)}</a> <span class="mono muted">${s.code}</span> · ${esc(s.address)}`;
  $('[data-f="n"]').textContent = `№ ${n}`;
  $('[data-f="state"]').innerHTML = `<span class="st st--${isOpen ? 'ok' : 'off'}">${openShift}</span>`;
  $('[data-f="opened"]').textContent = curShift.begin;
  $('[data-f="closed"]').textContent = curShift.end || '—';
  $('[data-f="op"]').textContent = sh.operator;

  const sw = $('#sh-to');
  $('.opts', sw).innerHTML = mine.filter(x => x.state !== 0 && x.state !== 6).map(x => `<div class="opt" role="option" data-value="${x.id}" aria-selected="${x.id === s.id}" data-label="${esc(x.name)} · ${x.code}"><span class="opt__text">${esc(x.name)}</span><small>${x.code} · ${esc(x.city)}</small></div>`).join('');
  SNC.initSelect(sw);
  sw.addEventListener('change', e => { const v = e.detail?.values[0]; if (v && Number(v) !== s.id) location.search = `?to=${v}`; });

  const goShift = key => { location.search = `?to=${s.id}&n=${key}`; };
  $('#sh-prev').disabled = n <= sh.number - (shifts.length - 1);
  $('#sh-next').disabled = current;
  $('#sh-prev').addEventListener('click', () => goShift(n - 1));
  $('#sh-next').addEventListener('click', () => goShift(n + 1));

  /* ---------- Журнал смен: таблица + поиск по номеру ---------- */
  const renderShifts = filter => {
    const rows = shifts.filter(x => !filter || String(x.key).includes(filter));
    $('#shift-table tbody').innerHTML = rows.map(x => `<tr data-key="${x.key}" class="${x.key === n ? 'is-active' : ''}" tabindex="0" aria-label="Смена № ${x.key}">
      <td class="mono">№ ${x.key}${x.key === sh.number ? ' · текущая' : ''}</td>
      <td class="mono">${x.begin}</td>
      <td class="mono">${x.end || '—'}</td>
      <td>${esc(x.operator)}</td>
      <td><span class="st st--${x.open ? 'ok' : 'off'}">${x.open ? 'Открыта' : 'Закрыта'}</span></td></tr>`).join('')
      || '<tr><td colspan="5" style="text-align:center;color:var(--text-muted)">Нет данных</td></tr>';
    $('[data-f="shifts-count"]').textContent = `${rows.length} записей`;
  };
  renderShifts('');
  $('#shift-table tbody').addEventListener('click', e => { const tr = e.target.closest('tr[data-key]'); if (tr && Number(tr.dataset.key) !== n) goShift(Number(tr.dataset.key)); });
  $('#shift-table tbody').addEventListener('keydown', e => { if (e.key !== 'Enter') return; const tr = e.target.closest('tr[data-key]'); if (tr && Number(tr.dataset.key) !== n) goShift(Number(tr.dataset.key)); });
  $('#sh-search').addEventListener('input', e => renderShifts(e.target.value.trim()));

  /* ---------- Диалог деталей (боевые Dialog с парами «поле — значение») ---------- */
  const dlg = $('#dlg-item');
  const showItem = (title, rows) => {
    $('#dlg-item-t').textContent = title;
    $('#dlg-item-tbl tbody').innerHTML = rows.map(([k2, v]) => `<tr><th scope="row" style="width:50%">${k2}</th><td style="text-align:right">${v}</td></tr>`).join('');
    SNC.dialog.open('dlg-item');
  };

  /* ---------- Резервуары: чертёж-карточка (концепция прототипа) ---------- */
  const tankSvg = t => {
    const W = 260, H = 132, x0 = 20, y0 = 18, w = 200, h = 84, r = 42;
    const lvl = Math.max(0, Math.min(1, t.end / t.cap));
    const liquidTop = y0 + h * (1 - lvl);
    const warn = t.level < 20;
    return `<svg class="tank tank--${warn ? 'warn' : 'ok'}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t.n ? `Резервуар ${t.n}, ` : ''}${esc(t.fuel)}: заполнен на ${t.level}%, ${fmt(t.end)} из ${fmt(t.cap)} литров">
      <defs><clipPath id="tk${t.n || t.fuel.replace(/\W/g, '')}"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="${r}"/></clipPath></defs>
      <path class="tank__ground" d="M4,${y0 - 8}H${W - 4}"/>
      <rect class="tank__shell-fill" x="${x0}" y="${y0}" width="${w}" height="${h}" rx="${r}"/>
      <g clip-path="url(#tk${t.n || t.fuel.replace(/\W/g, '')})"><rect class="tank__liquid" x="${x0}" y="${liquidTop}" width="${w}" height="${y0 + h - liquidTop}" style="fill:${fuelColor(t.fuel)}" data-liquid/>
        <rect class="tank__water" x="${x0}" y="${y0 + h - Math.max(1.5, t.water || 0)}" width="${w}" height="${Math.max(1.5, t.water || 0)}"/></g>
      <rect class="tank__shell" x="${x0}" y="${y0}" width="${w}" height="${h}" rx="${r}"/>
      <path class="tank__line" d="M${x0 + 60},${y0}V${y0 - 12}h14V${y0}M${x0 + 140},${y0}V${y0 - 8}"/>
      <path class="tank__dim" d="M${x0 + w + 12},${y0}v${h}M${x0 + w + 8},${y0}h8M${x0 + w + 8},${y0 + h}h8M${x0 + w + 6},${liquidTop}h12"/>
      <text class="tank__lbl" x="${x0 + w + 22}" y="${liquidTop + 4}">${t.level}%</text>
      <path class="tank__level" d="M${x0 - 6},${liquidTop}h${w + 12}"/>
      <text class="tank__cap" x="${x0}" y="${H - 6}">${fmt(t.cap)} л</text>
    </svg>`;
  };
  const tankDetails = t => [
    ['Максимальный объем', `${fmt(t.maxVolume)} л`],
    ['Остаток', `${pct(levelPct(t))} %`],
    ['Начало смены', `${fmt(t.start)} л / ${fmt(t.beginMass)} кг / ${fmt(t.density, 4)} кг/л`],
    ['Отпущено', `${fmt(t.sold)} л / ${fmt(t.sellingMass)} кг`],
    ['Принято', `${fmt(t.inc)} л / ${fmt(t.supplyMass)} кг`],
    ['Конец смены', `${fmt(t.end)} л / ${fmt(t.endMass)} кг / ${fmt(t.densityEnd, 4)} кг/л`],
    ['Свободно', `${fmt(freeVol(t))} л`]
  ];
  const tankCard = (t, kind) => `<article class="panel tank-card" tabindex="0" role="button" data-kind="${kind}" data-key="${kind === 'tank' ? t.n : esc(t.fuel)}" aria-haspopup="dialog" aria-label="${esc(t.fuel)}${kind === 'tank' ? `, резервуар ${t.n}` : ''}, подробнее">
    <header class="tank-card__head"><h2>${kind === 'tank' ? `Резервуар ${t.n}` : esc(t.fuel)}</h2><span class="fuel-key"><i style="background:${fuelColor(t.fuel)}"></i>${esc(t.fuel)}</span>${t.level < 20 ? '<span class="st st--warn">Мало топлива</span>' : ''}</header>
    ${tankSvg(t)}
    <dl class="tank-card__kv">
      <div class="kv"><dt>Доступно</dt><dd class="mono">${fmt(t.end)} л</dd></div>
      <div class="kv"><dt>Свободно</dt><dd class="mono">${fmt(freeVol(t))} л</dd></div>
      <div class="kv"><dt>Отпущено</dt><dd class="mono">${fmt(t.sold)} л</dd></div>
      <div class="kv"><dt>Принято</dt><dd class="mono">${t.inc ? `${fmt(t.inc)} л` : '—'}</dd></div>
      <div class="kv"><dt>Плотность</dt><dd class="mono">${fmt(t.density, 4)} кг/л</dd></div>
      <div class="kv"><dt>Масса на конец</dt><dd class="mono">${fmt(t.endMass)} кг</dd></div>
    </dl>
    <div class="tank-card__foot" aria-hidden="true"><span>Подробнее</span><svg class="ico"><use href="#i-chevron-right"/></svg></div></article>`;
  const bindCards = wrap => {
    wrap.addEventListener('click', e => { const c = e.target.closest('[data-kind]'); if (!c) return; openTankDialog(c); });
    wrap.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const c = e.target.closest('[data-kind]');
      if (!c) return;
      if (e.key === ' ') e.preventDefault();
      openTankDialog(c);
    });
  };
  const openTankDialog = card => {
    const t = card.dataset.kind === 'grade' ? grades.find(g => g.fuel === card.dataset.key) : tanks.find(x => String(x.n) === card.dataset.key);
    if (!t) return;
    showItem(`${t.n ? `Резервуар № ${t.n}` : t.fuel} — ${t.fuel}`, tankDetails(t));
  };

  $('#tanks').innerHTML = tanks.map(t => tankCard(t, 'tank')).join('');
  bindCards($('#tanks'));

  /* уровень поднимается при первом показе — один раз, как на листе чертежа */
  if (!REDUCED) $$('[data-liquid]').forEach((el, i) => { el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'bottom'; el.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 900, delay: 120 + i * 90, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }); });

  /* ---------- Мини-индикатор остатка (боевой TankIcon: сектор заливки) ---------- */
  const tankPie = it => {
    const p = Math.max(0, Math.min(100, levelPct(it)));
    const half = p * 0.018; // угол сектора от 12 часов
    const a1 = -Math.PI / 2 - half * Math.PI, a2 = -Math.PI / 2 + half * Math.PI;
    const cx = 33, cy = 30, rr = 20;
    const x1 = cx + rr * Math.cos(a1), y1 = cy + rr * Math.sin(a1), x2 = cx + rr * Math.cos(a2), y2 = cy + rr * Math.sin(a2);
    const large = p > 50 ? 1 : 0;
    return `<svg class="tank-pie" viewBox="0 0 66 54" role="img" aria-label="Остаток ${Math.round(p)}%">
      <circle class="ring" cx="${cx}" cy="${cy}" r="23"/>
      ${p > 0 ? `<path class="pie" d="M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${rr},${rr} 0 ${large} 1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${fuelColor(it.fuel)}"/>` : ''}
      <text x="${cx}" y="${cy + 6}">${Math.round(p)}</text></svg>`;
  };

  /* ---------- Вкладка «Остатки по резервуарам»: таблица ---------- */
  const unitCol = units => `<td class="unit-col">${units.map(u => `<div>${u}</div>`).join('')}</td>`;
  const bindRows = (tbl, pick) => {
    tbl.tBodies[0].addEventListener('click', e => { const tr = e.target.closest('tr[data-i]'); if (tr) showItem(...pick(Number(tr.dataset.i))); });
  };
  const tt = $('#tank-table');
  tt.tBodies[0].innerHTML = tanks.map((t, i) => `<tr data-i="${i}" tabindex="0">
      <td>${tankPie(t)}</td>
      <td class="mono">№ ${t.n}</td>
      <td><span class="fuel-key"><i style="background:${fuelColor(t.fuel)}"></i>${esc(t.fuel)}</span></td>
      ${unitCol(['л', 'кг', 'кг/л'])}
      <td class="num-cell"><div>${fmt(t.start)}</div><div>${fmt(t.beginMass)}</div><div>${fmt(t.density, 4)}</div></td>
      <td class="num-cell"><div>${fmt(t.sold)}</div><div>${fmt(t.sellingMass)}</div></td>
      <td class="num-cell"><div>${fmt(t.inc)}</div><div>${fmt(t.supplyMass)}</div></td>
      <td class="num-cell"><div>${fmt(t.end)}</div><div>${fmt(t.endMass)}</div><div>${fmt(t.densityEnd, 4)}</div></td>
      <td class="num-cell"><div>${fmt(freeVol(t))}</div></td>
    </tr>`).join('');
  bindRows(tt, i => [`Резервуар № ${tanks[i].n} — ${tanks[i].fuel}`, tankDetails(tanks[i])]);

  /* ---------- Вкладка «Остатки по сортам» ---------- */
  const gradeDetails = g => [
    ['Максимальный объем', `${fmt(g.maxVolume)} л`],
    ['Остаток', `${pct(levelPct(g))} %`],
    ['Начало смены', `${fmt(g.start)} л / ${fmt(g.beginMass)} кг`],
    ['Отпущено', `${fmt(g.sold)} л / ${fmt(g.sellingMass)} кг`],
    ['Принято', `${fmt(g.inc)} л / ${fmt(g.supplyMass)} кг`],
    ['Конец смены', `${fmt(g.end)} л / ${fmt(g.endMass)} кг`],
    ['Свободно', `${fmt(Math.max(0, g.maxVolume - g.end))} л`]
  ];
  $('#res-cards').innerHTML = grades.map(g => tankCard({ ...g, n: 0, level: Math.round(levelPct(g)), water: 0, temp: '', density: (tanks.find(t => t.fuel === g.fuel) || {}).density || 0 }, 'grade')).join('');
  bindCards($('#res-cards'));
  const rt = $('#res-table');
  rt.tBodies[0].innerHTML = grades.map((g, i) => `<tr data-i="${i}" tabindex="0">
      <td>${tankPie(g)}</td>
      <td><span class="fuel-key"><i style="background:${fuelColor(g.fuel)}"></i>${esc(g.fuel)}</span></td>
      ${unitCol(['л', 'кг'])}
      <td class="num-cell"><div>${fmt(g.start)}</div><div>${fmt(g.beginMass)}</div></td>
      <td class="num-cell"><div>${fmt(g.sold)}</div><div>${fmt(g.sellingMass)}</div></td>
      <td class="num-cell"><div>${fmt(g.inc)}</div><div>${fmt(g.supplyMass)}</div></td>
      <td class="num-cell"><div>${fmt(g.end)}</div><div>${fmt(g.endMass)}</div></td>
    </tr>`).join('');
  bindRows(rt, i => [`${grades[i].fuel} — сорт`, gradeDetails(grades[i])]);

  /* ---------- Вкладка «Оборот ТНП»: группы, футер «Всего:» ---------- */
  const gt = $('#goods-table');
  const gsum = key => Math.round(goods.reduce((a, g) => a + g[key], 0) * 100) / 100;
  let ghtml = '', lastGroup = null;
  goods.forEach((g, i) => {
    if (g.group !== lastGroup) { ghtml += `<tr class="grp"><th scope="rowgroup" colspan="7">${esc(g.group)}</th></tr>`; lastGroup = g.group; }
    ghtml += `<tr data-i="${i}" tabindex="0">
      <td class="cell-main">${esc(g.name)}<span class="cell-sub mono">${g.code}</span></td>
      ${unitCol(['шт.', 'руб.'])}
      <td class="num-cell"><div>${fmt(g.start, 0)}</div><div>${money(g.startSum)}</div></td>
      <td class="num-cell"><div>${fmt(g.supply, 0)}</div><div>${money(g.supplySum)}</div></td>
      <td class="num-cell"><div>${fmt(g.sold, 0)}</div><div>${money(g.soldSum)}</div></td>
      <td class="num-cell"><div>${fmt(g.ret, 0)}</div><div>${money(g.retSum)}</div></td>
      <td class="num-cell"><div>${fmt(g.end, 0)}</div><div>${money(g.endSum)}</div></td>
    </tr>`;
  });
  gt.tBodies[0].innerHTML = ghtml;
  gt.tFoot.innerHTML = `<tr><th scope="row" colspan="2">Всего:</th>
    <td class="num-cell">${money(gsum('startSum'))}</td>
    <td class="num-cell">${money(gsum('supplySum'))}</td>
    <td class="num-cell">${money(gsum('soldSum'))}</td>
    <td class="num-cell">${money(gsum('retSum'))}</td>
    <td class="num-cell">${money(gsum('endSum'))}</td></tr>`;
  bindRows(gt, i => { const g = goods[i]; return [g.name, [
    ['Начало смены', `${fmt(g.start, 0)} шт. / ${money(g.startSum)} руб.`],
    ['Приход', `${fmt(g.supply, 0)} шт. / ${money(g.supplySum)} руб.`],
    ['Реализовано', `${fmt(g.sold, 0)} шт. / ${money(g.soldSum)} руб.`],
    ['Возврат/списано', `${fmt(g.ret, 0)} шт. / ${money(g.retSum)} руб.`],
    ['Конец смены', `${fmt(g.end, 0)} шт. / ${money(g.endSum)} руб.`]
  ]]; });

  /* ---------- Вкладка «Реализация НП»: группы по видам оплаты ---------- */
  const realRow = x => `<tr data-i="${real.indexOf(x)}" tabindex="0">
      <td>${x.isDiscount ? 'в т.ч. по ДК' : `<span class="fuel-key"><i style="background:${fuelColor(x.fuel)}"></i>${esc(x.fuel)}</span>`}</td>
      <td class="num-cell">${fmt(x.litres, 2)}</td>
      <td class="num-cell">${fmt(x.mass, 2)}</td>
      <td class="num-cell">${money(x.cost)}</td>
      <td class="num-cell">${money(x.discountCash)}</td>
      <td class="num-cell">${money(x.discountBonus)}</td>
      <td class="num-cell">${money(x.bonusIn)}</td>
      <td class="num-cell">${money(x.bonusOut)}</td></tr>`;
  const rsum = key => Math.round(real.reduce((a, x) => a + x[key], 0) * 100) / 100;
  const rbody = $('#real-table tbody');
  let rhtml = '', lastPay = null;
  real.forEach(x => {
    if (x.pay !== lastPay) {
      if (lastPay !== null) {
        const g = real.filter(y => y.pay === lastPay);
        rhtml += `<tr class="sub"><th scope="row" colspan="1">Итого по: ${esc(lastPay)}</th>
          <td class="num-cell">${fmt(g.reduce((a, y) => a + y.litres, 0), 2)}</td>
          <td class="num-cell">${fmt(g.reduce((a, y) => a + y.mass, 0), 2)}</td>
          <td class="num-cell">${money(g.reduce((a, y) => a + y.cost, 0))}</td>
          <td class="num-cell">${money(g.reduce((a, y) => a + y.discountCash, 0))}</td>
          <td class="num-cell">${money(g.reduce((a, y) => a + y.discountBonus, 0))}</td>
          <td class="num-cell">${money(g.reduce((a, y) => a + y.bonusIn, 0))}</td>
          <td class="num-cell">${money(g.reduce((a, y) => a + y.bonusOut, 0))}</td></tr>`;
      }
      rhtml += `<tr class="grp"><th scope="rowgroup" colspan="8">${esc(x.pay)}</th></tr>`;
      lastPay = x.pay;
    }
    rhtml += realRow(x);
  });
  if (lastPay !== null) {
    const g = real.filter(y => y.pay === lastPay);
    rhtml += `<tr class="sub"><th scope="row">Итого по: ${esc(lastPay)}</th>
      <td class="num-cell">${fmt(g.reduce((a, y) => a + y.litres, 0), 2)}</td>
      <td class="num-cell">${fmt(g.reduce((a, y) => a + y.mass, 0), 2)}</td>
      <td class="num-cell">${money(g.reduce((a, y) => a + y.cost, 0))}</td>
      <td class="num-cell">${money(g.reduce((a, y) => a + y.discountCash, 0))}</td>
      <td class="num-cell">${money(g.reduce((a, y) => a + y.discountBonus, 0))}</td>
      <td class="num-cell">${money(g.reduce((a, y) => a + y.bonusIn, 0))}</td>
      <td class="num-cell">${money(g.reduce((a, y) => a + y.bonusOut, 0))}</td></tr>`;
  }
  rbody.innerHTML = rhtml;
  $('#real-table tfoot').innerHTML = `<tr><th scope="row">Всего:</th>
    <td class="num-cell">${fmt(rsum('litres'), 2)}</td>
    <td class="num-cell">${fmt(rsum('mass'), 2)}</td>
    <td class="num-cell">${money(rsum('cost'))}</td>
    <td class="num-cell">${money(rsum('discountCash'))}</td>
    <td class="num-cell">${money(rsum('discountBonus'))}</td>
    <td class="num-cell">${money(rsum('bonusIn'))}</td>
    <td class="num-cell">${money(rsum('bonusOut'))}</td></tr>`;
  bindRows($('#real-table'), i => { const x = real[i]; return [x.isDiscount ? 'в т.ч. по ДК' : x.fuel, [
    ['Вид оплаты', esc(x.pay)],
    ['Реализовано', `${fmt(x.litres, 2)} л / ${fmt(x.mass, 2)} кг`],
    ['Сумма', `${money(x.cost)} руб.`],
    ['Скидка', `${money(x.discountCash)} руб.`],
    ['Скидка за бонусы', `${money(x.discountBonus)} руб.`],
    ['Бонусов начислено', `${money(x.bonusIn)} руб.`],
    ['Бонусов списано', `${money(x.bonusOut)} руб.`]
  ]]; });

  /* ---------- Вкладка «Расход НП по ТРК» ---------- */
  const payCell = p => `<td class="num-cell"><div>${fmt(p.v)}</div><div>${fmt(p.m)}</div><div>${money(p.c)}</div></td>`;
  const pt = $('#pump-table');
  pt.tBodies[0].innerHTML = pumps.map((p, i) => `<tr data-i="${i}" tabindex="0">
      <td class="mono">№ ${p.n}</td>
      <td><span class="fuel-key"><i style="background:${fuelColor(p.fuel)}"></i>${esc(p.fuel)}</span></td>
      ${unitCol(['л', 'кг', 'руб.'])}
      ${payCell(p.cash)}${payCell(p.card)}${payCell(p.bank)}${payCell(p.statement)}
      <td class="num-cell"><div>${fmt(p.totV)}</div><div>${fmt(p.totM)}</div><div>${money(p.totC)}</div></td>
      <td class="num-cell">${fmt(p.counterStart)}</td>
      <td class="num-cell">${fmt(p.counterEnd)}</td>
      <td class="num-cell"><div>${fmt(p.checking)}</div></td>
      <td class="num-cell"><div>${fmt(p.result)}</div></td>
      <td class="num-cell"><div>${fmt(p.delta)}</div></td>
    </tr>`).join('');
  const psum3 = key => round3(pumps.reduce((a, p) => a + p[key].v, 0));
  const psumM = key => round3(pumps.reduce((a, p) => a + p[key].m, 0));
  const psumC = key => round2(pumps.reduce((a, p) => a + p[key].c, 0));
  const footPay = key => `<td class="num-cell"><div>${fmt(psum3(key))}</div><div>${fmt(psumM(key))}</div><div>${money(psumC(key))}</div></td>`;
  pt.tFoot.innerHTML = `<tr><th scope="row" colspan="3">Итого по всем ТРК:</th>
    ${footPay('cash')}${footPay('card')}${footPay('bank')}${footPay('statement')}
    <td class="num-cell"><div>${fmt(round3(pumps.reduce((a, p) => a + p.totV, 0)))}</div><div>${fmt(round3(pumps.reduce((a, p) => a + p.totM, 0)))}</div><div>${money(round2(pumps.reduce((a, p) => a + p.totC, 0)))}</div></td>
    <td class="num-cell">-</td>
    <td class="num-cell">-</td>
    <td class="num-cell"><div>${fmt(round3(pumps.reduce((a, p) => a + p.checking, 0)))}</div></td>
    <td class="num-cell"><div>${fmt(round3(pumps.reduce((a, p) => a + p.result, 0)))}</div></td>
    <td class="num-cell">-</td></tr>`;
  bindRows(pt, i => { const p = pumps[i]; return [`ТРК № ${p.n} — ${p.fuel}`, [
    ['Наличные, включая ДК', `${fmt(p.cash.v)} л / ${fmt(p.cash.m)} кг / ${money(p.cash.c)} руб.`],
    ['Топливные карты', `${fmt(p.card.v)} л / ${fmt(p.card.m)} кг / ${money(p.card.c)} руб.`],
    ['Банковские карты, включая ДК', `${fmt(p.bank.v)} л / ${fmt(p.bank.m)} кг / ${money(p.bank.c)} руб.`],
    ['Ведомости', `${fmt(p.statement.v)} л / ${fmt(p.statement.m)} кг / ${money(p.statement.c)} руб.`],
    ['Итого продаж по СУ', `${fmt(p.totV)} л / ${fmt(p.totM)} кг / ${money(p.totC)} руб.`],
    ['Счетчик на начало', `${fmt(p.counterStart)} л`],
    ['Счетчик на конец', `${fmt(p.counterEnd)} л`],
    ['Поверка', `${fmt(p.checking)} л`],
    ['Итого продаж по ТРК', `${fmt(p.result)} л`],
    ['Баланс', `${fmt(p.delta)} л`]
  ]]; });

  /* ---------- Переключатель вида «карточки/таблица» (резервуары и сорта) ---------- */
  const viewBtn = $('#sh-view');
  const VIEWS = { 'p-tanks': [$('#tanks'), $('#tank-table-wrap')], 'p-res': [$('#res-cards'), $('#res-table-wrap')] };
  let asTable = false;
  const applyView = () => {
    Object.values(VIEWS).forEach(([cards, tbl]) => { cards.hidden = asTable; tbl.hidden = !asTable; });
    viewBtn.querySelector('use').setAttribute('href', asTable ? '#i-log' : '#i-table');
    viewBtn.setAttribute('aria-label', asTable ? 'Показать карточками' : 'Показать таблицей');
  };
  viewBtn.addEventListener('click', () => { asTable = !asTable; applyView(); });
  viewBtn.hidden = false; // стартовая вкладка — резервуары; tabs:change от initTabs случился до подписки

  /* вкладки: на резервуарах и сортах доступен переключатель вида */
  $('.tabs').addEventListener('tabs:change', e => { const p = e.detail.tab.getAttribute('aria-controls'); viewBtn.hidden = !(p in VIEWS); });

  $('[data-report]').addEventListener('click', () => SNC.toast({ type: 'info', title: 'Сменный отчёт готовится', text: `Смена № ${n}, ${s.name}. Файл скачается автоматически.` }));
})();
