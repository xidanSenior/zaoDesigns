/* =========================================================
   СНК · Управление продуктами — экран «Мониторинг ТО».
   Плитки-фильтры, фильтры по организации и версии, вид «таблица / карта»,
   карта-схема точек (SVG без тайлов), имитация живых данных, действия со строками.
   Строки таблицы статичны (tools/generate.mjs из data/demo.js) — JS только оживляет.
   TODO: в боевой версии живые данные приходят по NATS, а не по таймеру.
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const SNC = window.SNC;
  const DEMO = window.SNC_DEMO;
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dt = $('#to-table');
  if (!dt || !dt.snc || !DEMO) return;

  const allRows = () => $$('tbody > tr:not(.row-detail)', dt);
  // строки выбранной организации (переключатель в верхней панели); таблицу фильтрует общий слой
  const rows = () => allRows().filter(SNC.orgMatch);
  const byId = id => $(`tbody > tr[data-id="${id}"]`, dt);
  const station = id => DEMO.stations.find(s => s.id === Number(id));
  const ago = s => s < 15 ? 'только что' : s < 60 ? `${s} с` : s < 3600 ? `${Math.floor(s / 60)} мин` : s < 86400 ? `${Math.floor(s / 3600)} ч` : `${Math.floor(s / 86400)} д`;
  const flash = el => { if (!el || REDUCED) return; el.classList.remove('is-changed'); void el.offsetWidth; el.classList.add('is-changed'); };
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* нет storage */ } } };
  // детерминированный ГПСЧ на ключ (как seeded() в data/azs.js) — для демо-состояний точки
  const seedR = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* ---------- Фильтры ---------- */
  const F = { kpi: 'all', orgs: [], version: '' };
  const resetBtn = $('[data-reset-filters]', dt);
  const apply = () => {
    dt.snc.setFilter(tr =>
      (F.kpi === 'all' || tr.dataset.st === F.kpi) &&
      (!F.orgs.length || F.orgs.includes(tr.dataset.org)) &&
      (!F.version || tr.dataset.version === F.version));
    resetBtn.hidden = F.kpi === 'all' && !F.orgs.length && !F.version;
    Map_.dim();
  };
  $$('[data-kpi]').forEach(b => b.addEventListener('click', () => {
    F.kpi = b.dataset.kpi === F.kpi ? 'all' : b.dataset.kpi; // повторный клик снимает фильтр
    $$('[data-kpi]').forEach(x => { const on = x.dataset.kpi === F.kpi; x.classList.toggle('is-active', on); x.setAttribute('aria-pressed', String(on)); });
    apply();
    SNC.announce(`Показаны: ${b.querySelector('.kpi__label').textContent.trim()}, ${dt.snc.visible.length}`);
  }));
  $('#f-org').addEventListener('change', e => { if (e.detail) { F.orgs = e.detail.values; apply(); } });
  $('#f-ver').addEventListener('change', e => { if (e.detail) { F.version = e.detail.values[0] || ''; apply(); } });
  const resetAll = () => {
    F.kpi = 'all'; F.orgs = []; F.version = '';
    $$('#f-org .opt').forEach(o => o.setAttribute('aria-selected', 'false'));
    $$('#f-ver .opt').forEach((o, i) => o.setAttribute('aria-selected', String(i === 0)));
    // перерисовать подписи select'ов: клик по «Сбросить» внутри панели
    $('#f-org [data-clear]').click();
    $('#f-ver .opt').click();
    $$('[data-kpi]').forEach(x => { const on = x.dataset.kpi === 'all'; x.classList.toggle('is-active', on); x.setAttribute('aria-pressed', String(on)); });
    apply();
  };
  resetBtn.addEventListener('click', resetAll);
  dt.addEventListener('dt:reset-filters', resetAll);

  /* ---------- Плитки: пересчёт по строкам ---------- */
  const kpis = () => {
    const all = rows();
    const n = { all: all.length, ok: 0, warn: 0, err: 0, off: 0 };
    all.forEach(tr => { n[tr.dataset.st] = (n[tr.dataset.st] || 0) + 1; });
    Object.entries(n).forEach(([k, v]) => {
      const el = $(`[data-kpi-n="${k}"]`);
      if (el && el.textContent !== String(v)) { el.textContent = v; flash(el); }
    });
    const foot = $('[data-kpi="all"] .kpi__foot'); if (foot) foot.textContent = SNC.org.id ? SNC.org.name : `в ${new Set(all.map(tr => tr.dataset.org)).size} организациях`;
    const share = $('[data-kpi-share="ok"]');
    if (share) share.textContent = `${Math.round(n.ok / n.all * 100)}% точек`;
    $('[data-count-total]').textContent = n.all;
  };

  /* ---------- Смена состояния ТО (живые данные и действия) ---------- */
  function setState(id, state) {
    const tr = byId(id);
    const s = station(id);
    if (!tr || !s) return;
    const st = DEMO.STATE[state];
    s.state = state;
    tr.dataset.state = state; tr.dataset.st = st.st;
    const cell = $('[data-cell="state"]', tr);
    cell.dataset.v = `${st.st}${state}`;
    cell.innerHTML = `<span class="st st--${st.st}">${st.short || st.label}</span>`;
    flash(cell);
    const online = state !== 0 && state !== 6;
    if (!online) { const sales = $('[data-cell="sales"]', tr); sales.textContent = '—'; }
    kpis();
    Map_.update(id);
    dt.snc.paint();
  }

  /* ---------- Вид: таблица / карта ---------- */
  const VIEW_KEY = 'snc-mgmt-monitoring-view';
  const setView = v => {
    $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
    $$('[data-view-panel]', dt).forEach(p => { p.hidden = p.dataset.viewPanel !== v; });
    $$('[data-dt-density], [data-dt-cols]', dt).forEach(el => { el.hidden = v === 'map'; });
    if (v === 'map') Map_.render();
    store.set(VIEW_KEY, v);
  };
  $$('[data-view]').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));

  /* ---------- Статус онлайна: «Статус неизвестен» ----------
     Боевой AzsMainTable/ButtonStatusServicePoint: статусы точек грузятся отдельным
     запросом и при недоступности службы СНК показывают warn-бейдж «Статус неизвестен»
     с tooltip «Служба СНК не доступна» — без тихого «все offline».
     Демо-триггер недоступности: ?snc=down. */
  let sncDown = new URLSearchParams(location.search).get('snc') === 'down';
  const stOf = s => sncDown
    ? { st: 'unknown', short: 'Статус неизвестен', label: 'Статус неизвестен: служба СНК не доступна' }
    : DEMO.STATE[s.state];

  /* ---------- Карта-схема ----------
     Лист чертежа: сетка координат, засечки, ТО как условные знаки, связи с сервером СНК.
     Томск и Северск — плотное скопление, поэтому они вынесены в «выносной элемент А»
     в укрупнённом масштабе (приём чертежа). У каждой ТО одна доступная точка:
     в скоплении — во выноске, на основном поле — только знак без фокуса. */
  const Map_ = (() => {
    const host = $('#to-map');
    const NS = 'http://www.w3.org/2000/svg';
    const LON = [76.6, 89.4], LAT = [55.8, 61.3];
    const K = Math.cos(58.5 * Math.PI / 180);
    const W = 1000, PAD = 44;
    const scale = (W - PAD * 2) / ((LON[1] - LON[0]) * K);
    const H = Math.round((LAT[1] - LAT[0]) * scale + PAD * 2);
    const xy = (lat, lon) => [PAD + (lon - LON[0]) * K * scale, PAD + (LAT[1] - lat) * scale];
    // выноска А: Томск и Северск
    const A = { lat: [56.38, 56.72], lon: [84.66, 85.20] };
    const inA = s => s.lat >= A.lat[0] && s.lat <= A.lat[1] && s.lon >= A.lon[0] && s.lon <= A.lon[1];
    const aScale = 300 / ((A.lon[1] - A.lon[0]) * K);
    const aW = 300, aH = Math.round((A.lat[1] - A.lat[0]) * aScale);
    const aX = W - PAD - aW - 24, aY = PAD + 64;
    const xyA = (lat, lon) => [aX + (lon - A.lon[0]) * K * aScale, aY + (A.lat[1] - lat) * aScale];
    const HUB = [56.4977, 84.9744]; // Томск — сервер СНК
    let svg = null, chip = null, layerPk = null;
    const pts = new Map();   // доступные точки (для фильтров и событий)
    const marks = new Map(); // знаки на основном поле для ТО из выноски
    const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); (parent || svg).append(n); return n; };
    const COLOR = { ok: 'var(--st-ok)', warn: 'var(--st-warn)', err: 'var(--st-err)', off: 'var(--st-off)', info: 'var(--st-info)' };
    const shape = (g, st, small) => {
      g.querySelector('.shape')?.remove();
      const c = COLOR[st] || COLOR.warn, k = small ? 0.7 : 1;
      let n;
      if (st === 'unknown') n = el('path', { d: `M0,${-7 * k}L${6.5 * k},${5 * k}H${-6.5 * k}Z`, fill: 'var(--bg)', stroke: c, 'stroke-width': 2 }, g);
      else if (st === 'warn') n = el('path', { d: `M0,${-7 * k}L${6.5 * k},${5 * k}H${-6.5 * k}Z`, fill: c }, g);
      else if (st === 'err') n = el('rect', { x: -5.5 * k, y: -5.5 * k, width: 11 * k, height: 11 * k, rx: 1.5, fill: c }, g);
      else if (st === 'off') n = el('circle', { r: 5 * k, fill: 'var(--bg)', stroke: c, 'stroke-width': 2 }, g);
      else n = el('circle', { r: 5.5 * k, fill: c }, g);
      n.classList.add('shape');
      if (st === 'off' || st === 'unknown') n.style.stroke = c;
      g.prepend(n);
    };
    const showChip = (g, s) => {
      const b = host.getBoundingClientRect(), r = g.getBoundingClientRect();
      const st = stOf(s);
      const seen = Number(byId(s.id)?.querySelector('[data-cell="seen"]')?.dataset.v ?? s.seen);
      chip.innerHTML = `<b>${s.name}</b><span class="mono">${s.code} · ${s.address}</span><div><span class="st st--${st.st === 'unknown' ? 'warn' : st.st}">${st.short || st.label}</span></div><span class="mono">на связи: ${ago(seen)}</span>`;
      chip.classList.add('is-visible');
      const cw = chip.offsetWidth, ch = chip.offsetHeight;
      let x = r.left - b.left + r.width / 2 - cw / 2, y = r.top - b.top - ch - 12;
      if (y < 8) y = r.bottom - b.top + 12;
      chip.style.left = `${Math.max(8, Math.min(b.width - cw - 8, x))}px`;
      chip.style.top = `${y}px`;
    };
    const point = (parent, s, x, y) => {
      const a = el('a', { href: `information.html?to=${s.id}`, class: 'map__pt', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, 'aria-label': `${s.name}, ${s.address}: ${stOf(s).label}` }, parent);
      el('circle', { r: 10, class: 'ring' }, a);
      el('circle', { r: 13, fill: 'transparent' }, a); // область наведения больше знака
      shape(a, stOf(s).st);
      a.addEventListener('pointerenter', () => showChip(a, s));
      a.addEventListener('focus', () => showChip(a, s));
      a.addEventListener('pointerleave', () => chip.classList.remove('is-visible'));
      a.addEventListener('blur', () => chip.classList.remove('is-visible'));
      pts.set(s.id, a);
    };
    const render = () => {
      if (svg) return;
      svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.setAttribute('role', 'group');
      svg.setAttribute('aria-label', 'Точки обслуживания на карте-схеме Томской области, Томск и Северск — на выноске А. Демо-данные.');
      host.append(svg);
      // сетка координат
      const grid = el('g', {});
      for (let lat = Math.ceil(LAT[0]); lat <= LAT[1]; lat++) {
        const [, y] = xy(lat, LON[0]);
        el('line', { x1: PAD, x2: W - PAD, y1: y, y2: y, class: 'map__grid' }, grid);
        el('text', { x: PAD - 8, y: y + 3, 'text-anchor': 'end', class: 'map__tick' }, grid).textContent = `${lat}°`;
      }
      for (let lon = Math.ceil(LON[0]); lon <= LON[1]; lon += 2) {
        const [x] = xy(LAT[0], lon);
        el('line', { x1: x, x2: x, y1: PAD, y2: H - PAD, class: 'map__grid' }, grid);
        el('text', { x, y: H - PAD + 16, 'text-anchor': 'middle', class: 'map__tick' }, grid).textContent = `${lon}°`;
      }
      el('rect', { x: PAD, y: PAD, width: W - PAD * 2, height: H - PAD * 2, class: 'map__frame' });
      [[PAD, PAD], [W - PAD, PAD], [PAD, H - PAD], [W - PAD, H - PAD]].forEach(([x, y]) => el('path', { d: `M${x - 8},${y}h16M${x},${y - 8}v16`, class: 'map__frame' }));
      el('text', { x: PAD + 10, y: PAD + 20, class: 'map__tick' }).textContent = 'ТОМСКАЯ ОБЛАСТЬ · КАРТА-СХЕМА ТО';

      const hub = xy(...HUB);
      // связи ТО → сервер (для ТО из выноски — внутри выноски)
      const links = el('g', {});
      DEMO.stations.filter(s => !inA(s)).forEach(s => { const [x, y] = xy(s.lat, s.lon); el('line', { x1: hub[0], y1: hub[1], x2: x, y2: y, class: 'map__link' }, links); });
      const cities = el('g', {});
      DEMO.PLACES.forEach(([name, lat, lon]) => { if (inA({ lat, lon })) return; const [x, y] = xy(lat, lon); el('text', { x: x + 10, y: y - 9, class: 'map__city' }, cities).textContent = name; });

      // рамка «А» на основном поле и линия-выноска
      const [ax0, ay0] = xy(A.lat[1], A.lon[0]), [ax1, ay1] = xy(A.lat[0], A.lon[1]);
      el('rect', { x: ax0 - 6, y: ay0 - 6, width: ax1 - ax0 + 12, height: ay1 - ay0 + 12, rx: 4, class: 'map__frame', 'stroke-dasharray': '3 3' });
      el('text', { x: ax1 + 10, y: ay0 + 4, class: 'map__hub-label' }).textContent = 'А';
      el('path', { d: `M${ax1 + 6},${ay0 - 6}L${aX + aW / 2},${aY + aH + 14}`, class: 'map__link', 'stroke-dasharray': '3 3' });

      layerPk = el('g', {});
      const layer = el('g', {});
      // знаки ТО из выноски на основном поле — без фокуса, только для общей картины
      DEMO.stations.filter(inA).forEach(s => {
        const [x, y] = xy(s.lat, s.lon);
        const g = el('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, 'aria-hidden': 'true' }, layer);
        shape(g, DEMO.STATE[s.state].st, true);
        marks.set(s.id, g);
      });
      el('rect', { x: hub[0] - 6, y: hub[1] - 6, width: 12, height: 12, class: 'map__hub', transform: `rotate(45 ${hub[0]} ${hub[1]})` }, layer);
      DEMO.stations.filter(s => !inA(s)).forEach(s => { const [x, y] = xy(s.lat, s.lon); point(layer, s, x, y); });

      // выноска А
      const box = el('g', {});
      el('rect', { x: aX - 16, y: aY - 40, width: aW + 32, height: aH + 64, rx: 8, fill: 'var(--bg)', stroke: 'var(--blueprint)', 'stroke-width': 1 }, box);
      el('text', { x: aX - 4, y: aY - 18, class: 'map__hub-label' }, box).textContent = `А · Томск и Северск, крупнее в ${Math.round(aScale / scale)} раз`;
      el('path', { d: `M${aX - 16},${aY - 8}h${aW + 32}`, class: 'map__grid' }, box);
      const ahub = xyA(...HUB);
      DEMO.stations.filter(inA).forEach(s => { const [x, y] = xyA(s.lat, s.lon); el('line', { x1: ahub[0], y1: ahub[1], x2: x, y2: y, class: 'map__link' }, box); });
      [['Томск', 56.4977, 84.9744], ['Северск', 56.6031, 84.8809]].forEach(([n, lat, lon]) => { const [x, y] = xyA(lat, lon); el('text', { x: x + 14, y: y - 12, class: 'map__city' }, box).textContent = n; });
      el('rect', { x: ahub[0] - 8, y: ahub[1] - 8, width: 16, height: 16, class: 'map__hub', transform: `rotate(45 ${ahub[0]} ${ahub[1]})` }, box);
      // подпись сервера — с выносной линией в свободный нижний угол, чтобы не спорить с точками
      el('path', { d: `M${ahub[0]},${ahub[1] + 8}L${aX + 10},${aY + aH - 4}H${aX + 96}`, class: 'map__link', stroke: 'var(--blueprint)' }, box);
      el('text', { x: aX + 10, y: aY + aH - 10, class: 'map__hub-label' }, box).textContent = 'СЕРВЕР СНК';
      DEMO.stations.filter(inA).forEach(s => { const [x, y] = xyA(s.lat, s.lon); point(box, s, x, y); });

      chip = document.createElement('div'); chip.className = 'map-chip'; chip.setAttribute('aria-hidden', 'true');
      host.append(chip);
      const legend = document.createElement('div');
      legend.className = 'map__legend';
      legend.innerHTML = '<span class="st st--ok">В сети</span><span class="st st--warn">Требуют внимания</span><span class="st st--err">Нет лицензии</span><span class="st st--off">Не в сети</span>';
      host.append(legend);
      dim();
    };
    const update = id => {
      const s = station(id);
      const a = pts.get(Number(id));
      if (a) { shape(a, stOf(s).st); a.setAttribute('aria-label', `${s.name}, ${s.address}: ${stOf(s).label}`); }
      const m = marks.get(Number(id));
      if (m) shape(m, stOf(s).st, true);
    };
    const passes = tr => SNC.orgMatch(tr) && (F.kpi === 'all' || tr.dataset.st === F.kpi) && (!F.orgs.length || F.orgs.includes(tr.dataset.org)) && (!F.version || tr.dataset.version === F.version);
    const dim = () => {
      if (!svg) return;
      rows().forEach(tr => {
        const ok = passes(tr), id = Number(tr.dataset.id);
        const a = pts.get(id);
        a?.classList.toggle('is-dim', !ok);
        a?.setAttribute('tabindex', ok ? '0' : '-1');
        marks.get(id)?.setAttribute('opacity', ok ? '1' : '.14');
      });
    };
    // пакет данных от ТО к серверу — видно, кто только что вышел на связь
    const packet = id => {
      if (!svg || REDUCED || host.closest('[hidden]')) return;
      const s = station(id);
      const [x, y] = inA(s) ? xyA(s.lat, s.lon) : xy(s.lat, s.lon);
      const [hx, hy] = inA(s) ? xyA(...HUB) : xy(...HUB);
      const c = el('circle', { r: 3, class: 'map__packet' }, layerPk.parentNode === svg && inA(s) ? svg : layerPk);
      const d = Math.hypot(hx - x, hy - y);
      c.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: `translate(${hx}px, ${hy}px)` }], { duration: Math.min(2400, Math.max(500, d * 3.2)), easing: 'linear' }).onfinish = () => c.remove();
    };
    return { render, update, dim, packet };
  })();

  /* ---------- Загрузка статусов онлайна: скелетон → ответ ----------
     Боевой AzsMainTable: версии рендерятся сразу, статусы приходят отдельно —
     пока ответа нет, в бейджах Skeleton; при недоступности службы — «Статус
     неизвестен» и банер «Служба СНК не доступна» с кнопкой «Повторить». */
  const ONLINE_WAIT = 900; // имитация задержки ответа службы
  let onlineReady = false;
  const paintOnline = () => {
    allRows().forEach(tr => {
      const cell = $('[data-cell="state"]', tr);
      if (!cell) return;
      if (!onlineReady) cell.innerHTML = '<span class="st-skel" role="status" aria-label="Статус загружается"></span>';
      else if (sncDown) cell.innerHTML = '<span class="st st--warn" title="Служба СНК не доступна"><svg class="ico" aria-hidden="true"><use href="#i-warn"/></svg>Статус неизвестен</span>';
      else { const st = DEMO.STATE[Number(tr.dataset.state)]; cell.innerHTML = `<span class="st st--${st.st}">${st.short || st.label}</span>`; }
    });
    dt.snc.paint();
  };
  const sncBanner = on => {
    const slot = $('#snc-live');
    if (!slot) return;
    slot.hidden = !on;
    slot.innerHTML = on ? '<div class="banner banner--warn" role="status"><svg class="ico" aria-hidden="true"><use href="#i-warn"/></svg><div class="banner__text">Служба СНК не доступна<small>Статусы точек не обновляются: данные о подключении недоступны.</small></div><button class="btn btn--outline btn--xs" type="button" data-snc-retry>Повторить</button></div>' : '';
  };
  const loadOnline = () => {
    onlineReady = false;
    sncBanner(false);
    stop(); // живой поток статусов невозможен, пока служба не ответила
    paintOnline();
    setTimeout(() => {
      onlineReady = true;
      paintOnline();
      if (!sncDown) { kpis(); allRows().forEach(tr => Map_.update(tr.dataset.id)); start(); }
      else sncBanner(true);
    }, ONLINE_WAIT);
  };
  const liveSlot = document.createElement('div');
  liveSlot.id = 'snc-live';
  liveSlot.className = 'live-banners';
  liveSlot.setAttribute('aria-live', 'polite');
  liveSlot.hidden = true;
  ($('.app-main .top') || $('.app-main'))?.after(liveSlot);
  liveSlot.addEventListener('click', e => { if (e.target.closest('[data-snc-retry]')) loadOnline(); });

  /* ---------- Живые данные (имитация) ---------- */
  const clock = $('[data-clock]');
  const live = $('[data-live]');
  let last = Date.now();
  const tick = () => {
    const now = Date.now();
    const dSec = Math.round((now - last) / 1000);
    last = now;
    clock.textContent = new Date().toLocaleTimeString('ru-RU');
    // все счётчики «на связи» растут
    rows().forEach(tr => {
      const c = $('[data-cell="seen"]', tr);
      const v = Number(c.dataset.v) + dSec;
      c.dataset.v = v;
      const t = ago(v); if (c.textContent !== t) c.textContent = t;
    });
    // две-три точки выходят на связь
    const online = rows().filter(tr => !['0', '6'].includes(tr.dataset.state));
    for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) {
      const tr = online[Math.floor(Math.random() * online.length)];
      const c = $('[data-cell="seen"]', tr);
      c.dataset.v = 0; c.textContent = 'только что';
      if (!tr.hidden) flash(c);
      const sales = $('[data-cell="sales"]', tr);
      const v = Number(sales.dataset.v) + Math.round(Math.random() * 90) * 10;
      sales.dataset.v = v; sales.textContent = v.toLocaleString('ru-RU', { minimumFractionDigits: 2 });
      Map_.packet(tr.dataset.id);
    }
  };
  // Иногда связь у одной ТО становится нестабильной и восстанавливается
  let flips = 0;
  const flip = () => {
    const warn = rows().filter(tr => tr.dataset.state === '2');
    const ok = rows().filter(tr => tr.dataset.state === '1');
    const toOk = flips++ % 2 === 0 && warn.length;
    const tr = toOk ? warn[0] : ok[Math.floor(Math.random() * ok.length)];
    const s = station(tr.dataset.id);
    setState(s.id, toOk ? 1 : 2);
    SNC.toast(toOk
      ? { type: 'ok', title: `${s.name} снова в сети`, text: `${s.code} · ${s.city}` }
      : { type: 'warn', title: `${s.name}: нестабильное подключение`, text: `${s.code} · ${s.city}. Данные могут приходить с задержкой.`, action: { label: 'Показать в таблице', onClick: () => { F.kpi = 'warn'; $('[data-kpi="warn"]').click(); } } });
  };
  let tTick = null, tFlip = null;
  const start = () => { if (sncDown) return; last = Date.now(); tTick = setInterval(tick, 3000); tFlip = setInterval(flip, 24000); live.classList.remove('live--stale'); };
  const stop = () => { clearInterval(tTick); clearInterval(tFlip); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (!sncDown) { tick(); start(); } });

  /* ---------- Действия ---------- */
  let targets = [];
  const dlg = $('#dlg-disable');
  const askDisable = trs => {
    targets = trs.filter(tr => !['0', '6'].includes(tr.dataset.state));
    if (!targets.length) { SNC.toast({ type: 'info', title: 'Сервис уже отключён', text: 'У выбранных точек нет связи или сервис выключен.' }); return; }
    const n = targets.length;
    const word = n % 10 === 1 && n % 100 !== 11 ? 'точка' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'точки' : 'точек';
    $('[data-disable-who]').textContent = n === 1 ? `${station(targets[0].dataset.id).name} · ${targets[0].querySelector('.cell-sub').textContent}` : `${n} ${word} обслуживания`;
    $('[data-disable-cta]').textContent = n === 1 ? 'Отключить сервис' : `Отключить у ${n}`;
    SNC.dialog.open('dlg-disable');
  };
  $('#form-disable').addEventListener('submit', e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!SNC.validate(form)) return;
    const b = $('[type="submit"]', form);
    b.dataset.loading = 'true'; b.insertAdjacentHTML('beforeend', '<span class="spinner" aria-hidden="true"></span>');
    setTimeout(() => { // TODO: команда на сервер
      delete b.dataset.loading; $('.spinner', b)?.remove();
      const prev = targets.map(tr => [tr.dataset.id, Number(tr.dataset.state)]);
      prev.forEach(([id]) => setState(id, 6));
      SNC.dialog.close('dlg-disable'); form.reset();
      $('[data-dt-clear]', dt).click();
      SNC.toast({ type: 'ok', title: prev.length === 1 ? 'Сервис отключён' : `Сервис отключён у ${prev.length} ТО`, action: { label: 'Вернуть', onClick: () => { prev.forEach(([id, st]) => setState(id, st)); SNC.toast({ type: 'info', title: 'Сервис снова включён' }); } } });
    }, 800);
  });

  dt.addEventListener('rowmenu', e => {
    const { action, row } = e.detail;
    const s = station(row.dataset.id);
    if (action === 'open') window.location.href = `information.html?to=${s.id}`;
    if (action === 'copy') {
      navigator.clipboard?.writeText(s.code).then(
        () => SNC.toast({ type: 'ok', title: `Код ${s.code} скопирован` }),
        () => SNC.toast({ type: 'err', title: 'Не удалось скопировать', text: 'Браузер запретил доступ к буферу обмена. Выделите код в таблице вручную.' }));
    }
    if (action === 'restart') SNC.toast({ type: 'ok', title: 'Команда отправлена', text: `${s.name} перезапустит сервис при следующем сеансе связи.` });
    if (action === 'disable') askDisable([row]);
  });
  const selected = () => rows().filter(tr => $('.col-check input', tr)?.checked);
  $$('[data-bulk]', dt).forEach(b => b.addEventListener('click', () => {
    const sel = selected();
    if (b.dataset.bulk === 'disable') return askDisable(sel);
    if (b.dataset.bulk === 'restart') SNC.toast({ type: 'ok', title: `Команда отправлена на ${sel.length} ТО`, text: 'Сервис перезапустится при следующем сеансе связи.' });
    if (b.dataset.bulk === 'update') SNC.toast({ type: 'ok', title: `Обновление назначено на ${sel.length} ТО`, text: 'Установка — в ближайшую ночь после закрытия смены.' });
  }));
  $('[data-export]').addEventListener('click', () => SNC.toast({ type: 'info', title: 'Выгрузка готовится', text: `${dt.snc.visible.length} строк с учётом фильтров. Файл скачается автоматически.` })); // TODO: выгрузка на сервере

  /* ---------- Колонки версий и журналы (перенос из боевого кабинета) ----------
     Строки таблицы генерирует tools/generate.mjs (gen:monitoring-rows), поэтому
     td версий добавляются при загрузке: сортировка, поиск и переключатели
     колонок читают DOM живо. Журналы запросов/операций — в раскрытии строки,
     как в боевом «Мониторинге ТО». */
  const AZS = window.SNC_AZS;
  const esc = w => String(w ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ts = str => { const [d, t] = str.split(' '); const [dd, mm, yy] = d.split('.'); return new Date(+yy, mm - 1, +dd, ...(t ? t.split(':').map(Number) : [])).getTime(); };
  const injectCells = () => {
    allRows().forEach(tr => {
      if ($('[data-cell="instat"]', tr)) return;
      const s = station(tr.dataset.id);
      const v = AZS.versions[s.id];
      const actions = $('.col-actions', tr);
      if (!actions) return;
      [[ts(v.installAt), v.installAt, 'instat'], [v.download, v.download], [v.downloadAt === '—' ? ts(v.installAt) : ts(v.downloadAt), v.downloadAt], [v.access, v.access], [v.db, v.db]]
        .forEach(([dvv, txt, cell]) => {
          const td = document.createElement('td');
          td.className = 'mono';
          td.dataset.v = String(dvv);
          td.textContent = txt;
          if (cell) td.dataset.cell = cell;
          actions.before(td);
        });
    });
    $$('.row-detail td', dt).forEach(td => { td.colSpan = 17; });
    dt.snc.paint();
  };

  /* Ширина видимой области таблицы — для липкого раскрытия строки (.to-detail) */
  const dtScroll = $('[data-view-panel="table"] > .dt__scroll', dt);
  if (dtScroll) {
    const syncViewW = () => { if (dtScroll.clientWidth) dtScroll.style.setProperty('--dt-view-w', `${dtScroll.clientWidth}px`); };
    syncViewW();
    new ResizeObserver(syncViewW).observe(dtScroll);
  }

  const buildDetailCard = (s, activeTab) => {
    const cmds = AZS.cmdLog[s.id] || [], ops = AZS.opLog[s.id] || [];
    const prog = c => c.state === 'Выполнена' ? `<span class="muted mono">${c.secs} с</span>` : c.state === 'Выполняется' ? '<span class="st st--info">Выполняется…</span>' : '<span class="st st--err">Ошибка выполнения</span>';
    const file = c => c.file ? `<span style="display:inline-flex;gap:6px;align-items:center"><button class="icon-btn icon-btn--sm" type="button" data-azs-dl="${esc(c.file)}" aria-label="Скачать ${esc(c.file)}"><svg class="ico" aria-hidden="true"><use href="#i-download"/></svg></button><span class="cell-sub mono">${esc(c.file)}</span></span>` : '<span class="muted">—</span>';
    const opst = i => { const [l, st] = AZS.OP_STATES[i]; return `<span class="st st--${st}">${l}</span>`; };
    // боевой AzsTableCommand: «Запросить данные» недоступна, когда точка не в сети
    const off = s.state === 0 || s.state === 6;
    const isOps = activeTab === 'ops';
    const uid = `to-${s.id}`;
    const cmdBody = cmds.length
      ? `<table class="table to-detail__table"><caption class="sr-only">История запросов, ${esc(s.name)}</caption>
          <thead><tr><th scope="col">Дата выполнения</th><th scope="col">Рабочее место</th><th scope="col">Тип</th><th scope="col">Параметры</th><th scope="col">Прогресс</th><th scope="col">Результат</th></tr></thead>
          <tbody>${cmds.map(c => `<tr><td class="mono">${c.at}</td><td>${esc(c.place)}</td><td>${esc(c.type)}</td><td class="muted">${esc(c.params) || '—'}</td><td>${prog(c)}</td><td>${file(c)}</td></tr>`).join('')}</tbody></table>`
      : '<div class="to-detail__empty">Запросов пока нет</div>';
    const opBody = ops.length
      ? `<table class="table to-detail__table"><caption class="sr-only">История операций, ${esc(s.name)}</caption>
          <thead><tr><th scope="col">Дата</th><th scope="col">Наименование</th><th scope="col">Код операции</th><th scope="col">Код авторизации</th><th scope="col">Состояние</th><th scope="col">Пользователь</th></tr></thead>
          <tbody>${ops.map(o => `<tr><td class="mono">${o.at}</td><td>${esc(o.name)}</td><td class="mono">${o.code}</td><td class="mono">${o.auth || '—'}</td><td>${opst(o.stateIdx)}</td><td>${esc(o.user)}</td></tr>`).join('')}</tbody></table>`
      : '<div class="to-detail__empty">Операций пока нет</div>';
    const card = document.createElement('div');
    card.className = 'to-detail__card';
    card.innerHTML = `
      <div class="to-detail__head">
        <div class="tabs" role="tablist" aria-label="Журналы ${esc(s.name)}">
          <button class="tab" role="tab" type="button" id="${uid}-t-cmds" aria-controls="${uid}-p-cmds" aria-selected="${!isOps}" data-detail-tab="cmds">История запросов <span class="tab__count">${cmds.length}</span></button>
          <button class="tab" role="tab" type="button" id="${uid}-t-ops" aria-controls="${uid}-p-ops" aria-selected="${isOps}" data-detail-tab="ops">История операций <span class="tab__count">${ops.length}</span></button>
        </div>
        <div class="to-detail__actions" data-tab-actions="cmds"${isOps ? ' hidden' : ''}>
          <button class="icon-btn icon-btn--sm" type="button" data-azs-refresh="cmds" title="Обновить историю запросов" aria-label="Обновить историю запросов"><svg class="ico" aria-hidden="true"><use href="#i-refresh"/></svg></button>
          <button class="btn btn--outline btn--xs" type="button" data-azs-cmd${off ? ' disabled' : ''}><span>Запросить данные</span></button>
        </div>
        <div class="to-detail__actions" data-tab-actions="ops"${!isOps ? ' hidden' : ''}>
          <button class="icon-btn icon-btn--sm" type="button" data-azs-refresh="ops" title="Обновить историю операций" aria-label="Обновить историю операций"><svg class="ico" aria-hidden="true"><use href="#i-refresh"/></svg></button>
          <button class="btn btn--outline btn--xs" type="button" data-azs-op><span>Подтвердить операцию</span></button>
        </div>
      </div>
      <div class="to-detail__panel" role="tabpanel" id="${uid}-p-cmds" aria-labelledby="${uid}-t-cmds"${isOps ? ' hidden' : ''}>
        <div class="to-detail__scroll">${cmdBody}</div>
      </div>
      <div class="to-detail__panel" role="tabpanel" id="${uid}-p-ops" aria-labelledby="${uid}-t-ops"${!isOps ? ' hidden' : ''}>
        <div class="to-detail__scroll">${opBody}</div>
      </div>`;
    return card;
  };
  const mountDetailTabs = card => {
    const tablist = $('.tabs', card);
    if (!tablist) return;
    SNC.initTabs(tablist);
    tablist.addEventListener('tabs:change', e => {
      const key = e.detail.tab.dataset.detailTab;
      $$('[data-tab-actions]', card).forEach(a => { a.hidden = a.dataset.tabActions !== key; });
    });
  };

  const fillDetail = (tr, tab) => {
    const det = tr.nextElementSibling;
    if (!det || !det.classList.contains('row-detail')) return;
    const existing = $('[data-azs-detail]', det);
    if (existing) {
      if (tab) $(`[data-detail-tab="${tab}"]`, existing)?.click();
      return;
    }
    const s = station(tr.dataset.id);
    const td = det.firstElementChild;
    const dl = $('dl.row-detail__inner', det);
    const wrap = document.createElement('div');
    wrap.className = 'to-detail';
    wrap.dataset.azsDetail = '';
    const meta = document.createElement('div');
    meta.className = 'to-detail__meta';
    if (dl) meta.append(dl);
    meta.insertAdjacentHTML('beforeend', `<a class="btn btn--ghost btn--xs to-detail__open" href="../azs/information.html?to=${s.id}"><span>Карточка ТО</span><svg class="ico" aria-hidden="true"><use href="#i-external"/></svg></a>`);
    const card = buildDetailCard(s, tab || 'cmds');
    wrap.append(meta, card);
    td.append(wrap);
    mountDetailTabs(card);
  };
  const refreshDetail = id => {
    const tr = byId(id);
    if (!tr || $('.row-toggle', tr)?.getAttribute('aria-expanded') !== 'true') return;
    const det = tr.nextElementSibling;
    const wrap = $('[data-azs-detail]', det);
    if (!wrap) { fillDetail(tr); return; }
    const activeTab = $('.tab[aria-selected="true"]', wrap)?.dataset.detailTab || 'cmds';
    const card = buildDetailCard(station(id), activeTab);
    $('.to-detail__card', wrap)?.replaceWith(card);
    mountDetailTabs(card);
  };

  /* Обновление журналов раскрытой строки. Боевой refresh (AzsTableCommand /
     AzsTableOperation — pi-refresh в шапке каждого журнала) перечитывает историю
     точки с сервера; демо-семантика — перегенерация журнала этой точки. */
  const CMD_TYPES_R = ['Запросить состояние', 'Обновить цены', 'Выгрузить журнал', 'Синхронизировать справочников', 'Перезапустить сервис', 'Проверить связь с ТРК'];
  const OP_USERS_R = ['Петров И. С.', 'Смирнова А. В.', 'Кузнецов Д. Н.', 'Иванова Е. П.'];
  let detailRev = 0;
  const atR = r => `${DEMO.today} ${String(8 + Math.floor(r() * 6)).padStart(2, '0')}:${String(Math.floor(r() * 60)).padStart(2, '0')}`;
  const regenCmds = s => {
    const r = seedR(s.id * 313 + (++detailRev) * 971);
    AZS.cmdLog[s.id] = Array.from({ length: 4 + Math.floor(r() * 4) }, () => {
      const type = CMD_TYPES_R[Math.floor(r() * CMD_TYPES_R.length)];
      const secs = Math.round(8 + r() * 130);
      const done = r() < 0.8;
      return {
        at: atR(r), place: 'Основное', type,
        params: type === 'Выгрузить журнал' ? `Журнал операций, смена № ${s.shift.n}` : type === 'Проверить связь с ТРК' ? `ТРК: ${1 + Math.floor(r() * s.pumps.length)}` : '',
        secs, state: done ? 'Выполнена' : r() < 0.35 ? 'Ошибка выполнения' : 'Выполняется',
        file: done ? `${s.code.toLowerCase()}-${['state', 'prices', 'journal', 'refs'][Math.floor(r() * 4)]}.zip` : ''
      };
    });
  };
  const regenOps = s => {
    const r = seedR(s.id * 977 + (++detailRev) * 613);
    AZS.opLog[s.id] = Array.from({ length: 3 + Math.floor(r() * 4) }, (_, k) => ({
      at: atR(r),
      name: AZS.OP_NAMES[Math.floor(r() * AZS.OP_NAMES.length)],
      code: `${1000 + Math.floor(r() * 9000)}-${1000 + Math.floor(r() * 9000)}`,
      auth: k === 0 ? '' : String(100000 + Math.floor(r() * 900000)),
      stateIdx: k === 0 ? 0 : r() < 0.7 ? 1 : 2,
      user: OP_USERS_R[Math.floor(r() * OP_USERS_R.length)]
    }));
  };

  /* ---------- Диалог «Выполнить команду» (боевой AzsModalCommand) ----------
     Спецификация ПО точки — демо боевого getCommandList (softCommandInfo): рабочее
     место, список команд с типизированными параметрами; при выборе команды параметры
     перечитываются (боевой Skeleton вместо каждого параметра, isInitParams).
     Дерево — тип параметра (боевой ParamTree): разделы спецификации ПО, выбор
     листьев накапливает ключи через ';', первый корень раскрыт.
     Выполнение — commandExecute (демо: запись «Выполняется» → готовый результат);
     повтор той же команды с теми же параметрами — боевое подтверждение
     «Требуется подтверждение» (DialogConfirmCommand): скачать результат или
     выполнить ещё раз. */
  const SOFT_CMDS = [
    { guid: 'a7ceb5c0-86bf-44cb-a0b8-4222167267bd', name: 'Протоколы мобильных сервисов', params: [
      { key: 'sections', label: 'Разделы спецификации ПО', type: 'Tree', value: '', template: JSON.stringify([
        { key: 'req', label: 'Заявки', children: [{ key: 'req-done', label: 'Завершённые' }, { key: 'req-problem', label: 'Проблемные' }, { key: 'req-empty', label: 'Без отпуска топлива' }] },
        { key: 'shift', label: 'Смены и операции', children: [{ key: 'shift-close', label: 'Закрытие смены' }, { key: 'shift-cash', label: 'Внесение/инкассация' }, { key: 'shift-corr', label: 'Чек коррекции' }] },
        { key: 'dev', label: 'Оборудование', children: [{ key: 'dev-pump', label: 'ТРК' }, { key: 'dev-kkt', label: 'ККТ' }] },
        { key: 'svc', label: 'Сервис СНК' }
      ]) }
    ] },
    { guid: '2f19c7f6-53a1-4d0e-9a8b-1c0d44e0a701', name: 'Запросить состояние', params: [] },
    { guid: 'bd3e61ac-90f4-4dc2-8f7a-3a2b0f5c9e12', name: 'Обновить цены', params: [
      { key: 'source', label: 'Источник цен', type: 'SelectBox', value: '', template: JSON.stringify(['Файл цен со сервера', 'Справочник СНК']) }
    ] },
    { guid: 'c4d5a9e2-77b0-4f3a-b6c8-9d1e2f304a55', name: 'Выгрузить журнал', params: [
      { key: 'date', label: 'Дата журнала', type: 'Date', value: '' }
    ] },
    { guid: 'd8f0b3c7-1e26-4a9d-8e5f-70c1a2b3d904', name: 'Синхронизировать справочники', params: [
      { key: 'goods', label: 'Только товары', type: 'Checkbox', value: '', template: 'false' }
    ] },
    { guid: 'e9a1d4b8-3c57-4be2-9c60-85f2d3e4b716', name: 'Проверить связь с ТРК', params: [
      { key: 'pump', label: 'Номер ТРК', type: 'Number', value: '' }
    ] }
  ];
  const SOFT_WAIT = 180; // имитация загрузки параметров выбранной команды
  const cmdTo = $('#cmd-to'), cmdType = $('#cmd-type'), cmdParams = $('#cmd-params'), cmdSubmit = $('#cmd-submit');
  let cmdToVal = '', softCmd = null, softParams = [], softReady = false, tSoft = 0;
  const mkSel = (sel, values, selected) => {
    $('.opts', sel).innerHTML = values.map(v => `<div class="opt" role="option" data-value="${esc(v)}" aria-selected="${v === selected}"><span class="opt__text">${esc(v)}</span></div>`).join('');
    SNC.initSelect(sel);
  };
  const mkSelId = (sel, items, selectedId) => {
    $('.opts', sel).innerHTML = items.map(n => `<div class="opt" role="option" data-value="${n.id}" data-label="${esc(n.label)}" aria-selected="${String(n.id) === String(selectedId)}"><span class="opt__text">${esc(n.label)}</span></div>`).join('');
    SNC.initSelect(sel);
  };
  const treeOf = p => JSON.parse(p.template);
  const treeLabels = (p, keys) => { const acc = []; const walk = n => { if (keys.includes(n.key)) acc.push(n.label); (n.children || []).forEach(walk); }; treeOf(p).forEach(walk); return acc; };
  const paramsStr = () => softParams.filter(p => (p.value || '').length)
    .map(p => p.type === 'Checkbox' ? p.label : `${p.label}: ${(p.type === 'Tree' ? treeLabels(p, p.value.split(';')) : [p.value]).join(', ')}`)
    .join('; ');
  const checkReady = () => { // боевой isDisabledButton: место + команда + параметры загружены + все параметры заполнены
    cmdSubmit.disabled = !cmdToVal || !softCmd || !softReady || softParams.some(p => !(p.value || '').length);
  };
  const renderTree = (host, p) => {
    const build = (nodes, level) => nodes.map((n, i) => {
      const branch = Array.isArray(n.children) && n.children.length;
      const twist = branch ? '<button class="tree__twist" type="button" tabindex="-1" aria-hidden="true"><svg><use href="#i-chevron-right"/></svg></button>' : '<span class="tree__leaf"></span>';
      const meta = branch ? `<span class="tree__meta">${n.children.length} разд.</span>` : '';
      // первый корень раскрыт по умолчанию (боевой ParamTree)
      const open = branch ? String(level === 1 && i === 0) : null;
      return `<div class="tree__row" role="treeitem" aria-level="${level}" aria-selected="false" data-tree-key="${esc(n.key)}"${open !== null ? ` aria-expanded="${open}"` : ''}><div class="tree__main">${twist}<span class="tree__name">${esc(n.label)}</span></div>${meta}</div>${branch ? build(n.children, level + 1) : ''}`;
    }).join('');
    host.innerHTML = `<div class="tree" role="tree" aria-label="${esc(p.label)}">${build(treeOf(p), 1)}</div>`;
    SNC.initTree($('.tree', host));
  };
  const renderSoftParams = () => {
    if (!softParams.length) { cmdParams.innerHTML = '<p class="muted" style="font-size:13px;margin:0">Параметры не требуются.</p>'; return; }
    cmdParams.innerHTML = '';
    softParams.forEach(p => {
      const fld = document.createElement('div');
      fld.className = 'fld';
      if (p.type === 'Tree') {
        fld.innerHTML = `<span class="fld__label">${esc(p.label)}</span>`;
        const host = document.createElement('div');
        fld.append(host);
        renderTree(host, p);
      } else if (p.type === 'SelectBox') {
        fld.innerHTML = `<label class="fld__label" for="soft-par-btn">${esc(p.label)}</label><div class="sel" data-placeholder="${esc(p.label)}"><button class="sel__btn" type="button" data-pop="lb-soft-par" id="soft-par-btn" aria-expanded="false" aria-controls="lb-soft-par"><span class="sel__value"></span><svg class="ico" aria-hidden="true"><use href="#i-chevron"/></svg></button><div class="pop" id="lb-soft-par"><div class="opts" role="listbox" aria-label="${esc(p.label)}"></div></div></div>`;
        const sel = $('.sel', fld);
        mkSel(sel, treeOf(p), undefined);
        sel.addEventListener('change', e => { p.value = e.detail?.values?.[0] || ''; checkReady(); });
      } else if (p.type === 'Checkbox') {
        fld.innerHTML = `<label class="check" style="font-size:14px;color:var(--text)"><input type="checkbox" data-par="${esc(p.key)}"><span class="check__box" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg></span>${esc(p.label)}</label>`;
      } else {
        const type = p.type === 'Date' ? 'date' : p.type === 'Number' ? 'number' : 'text';
        const extra = p.type === 'Date' ? ` value="${DEMO.todayIso}"` : p.type === 'Number' ? ' min="1"' : '';
        fld.innerHTML = `<label class="fld__label" for="soft-${esc(p.key)}">${esc(p.label)}</label><input class="in${p.type === 'Number' ? ' mono' : ''}" type="${type}" id="soft-${esc(p.key)}" data-par="${esc(p.key)}"${extra}>`;
      }
      cmdParams.append(fld);
    });
  };
  const onPar = e => {
    const t = e.target.closest('[data-par]');
    if (!t) return;
    const p = softParams.find(x => x.key === t.dataset.par);
    if (!p) return;
    p.value = t.type === 'checkbox' ? (t.checked ? 'true' : '') : t.value.trim();
    checkReady();
  };
  cmdParams.addEventListener('input', onPar);
  cmdParams.addEventListener('change', e => { if (e.target.type === 'checkbox') onPar(e); });
  // ParamTree: клик по ветке — expand/collapse (ведёт initTree), клик по листу — выбор
  cmdParams.addEventListener('click', e => {
    const row = e.target.closest('[data-tree-key]');
    if (!row || row.hasAttribute('aria-expanded')) return;
    const p = softParams.find(x => x.type === 'Tree');
    if (!p) return;
    const on = row.getAttribute('aria-selected') !== 'true';
    row.setAttribute('aria-selected', String(on));
    const keys = p.value ? p.value.split(';') : [];
    const key = row.dataset.treeKey;
    p.value = (on ? [...keys, key] : keys.filter(k => k !== key)).join(';');
    checkReady();
  });
  const openCmd = trs => {
    mkSelId(cmdTo, trs.map(tr => { const s = station(tr.dataset.id); return { id: s.id, label: `${s.name} · ${s.code}` }; }), trs[0] ? station(trs[0].dataset.id).id : '');
    cmdToVal = '';
    softCmd = null;
    softParams = [];
    softReady = false;
    mkSel(cmdType, SOFT_CMDS.map(c => c.name), undefined);
    cmdParams.innerHTML = '<p class="muted" style="font-size:13px;margin:0">Выберите команду.</p>';
    checkReady();
    SNC.dialog.open('dlg-cmd');
  };
  cmdTo.addEventListener('change', e => { cmdToVal = e.detail?.values?.[0] || ''; checkReady(); });
  cmdType.addEventListener('change', e => {
    softCmd = SOFT_CMDS.find(c => c.name === (e.detail?.values?.[0] || '')) || null;
    softParams = [];
    softReady = false;
    clearTimeout(tSoft);
    if (!softCmd) { cmdParams.innerHTML = '<p class="muted" style="font-size:13px;margin:0">Выберите команду.</p>'; checkReady(); return; }
    cmdParams.innerHTML = '<span class="skel" style="height:36px;border-radius:8px"></span><span class="skel" style="height:36px;border-radius:8px"></span>';
    tSoft = setTimeout(() => { softParams = (softCmd.params || []).map(p => ({ ...p, value: p.type === 'Date' ? DEMO.todayIso : '' })); softReady = true; renderSoftParams(); checkReady(); }, SOFT_WAIT);
  });
  let confirmCtx = null;
  const execute = (s, paramsText) => {
    // боевой commandExecute: команда уходит, «Выполняется»; результат — в истории запросов
    const rec = { at: `${DEMO.today} 14:05`, place: 'Основное', type: softCmd.name, params: paramsText, secs: 0, state: 'Выполняется', file: '', cmdKey: `${s.id}|${softCmd.name}|${paramsText}` };
    AZS.cmdLog[s.id].unshift(rec);
    SNC.dialog.close('dlg-cmd');
    SNC.toast({ type: 'ok', title: 'Команда отправлена', text: `${softCmd.name} — ${s.name}. Результат появится в истории запросов.` });
    refreshDetail(s.id);
    setTimeout(() => { // демо-завершение: результат доступен для скачивания
      if (rec.state !== 'Выполняется') return;
      rec.state = 'Выполнена';
      rec.secs = Math.round(6 + Math.random() * 20);
      rec.file = `${s.code.toLowerCase()}-result.zip`;
      refreshDetail(s.id);
    }, 4000);
  };
  $('#form-cmd').addEventListener('submit', e => {
    e.preventDefault();
    if (cmdSubmit.disabled) return;
    const s = station(cmdToVal);
    const paramsText = paramsStr();
    // демо-имитация боевого needConfirm: та же команда с теми же параметрами уже выполнялась
    const prev = (AZS.cmdLog[s.id] || []).find(c => c.cmdKey === `${s.id}|${softCmd.name}|${paramsText}` && c.file);
    if (prev) {
      confirmCtx = { s, paramsText, file: prev.file };
      $('[data-cmd-confirm-who]').textContent = `${softCmd.name} — ${s.name} · ${s.code}`;
      SNC.dialog.open('dlg-cmd-confirm');
      return;
    }
    execute(s, paramsText);
  });
  $('#cmd-confirm-dl').addEventListener('click', () => { // боевой downloadButton: скачать готовый результат
    const c = confirmCtx;
    confirmCtx = null;
    SNC.dialog.close('dlg-cmd-confirm');
    if (c) SNC.toast({ type: 'info', title: 'Файл скачается автоматически', text: c.file });
  });
  $('#cmd-confirm-retry').addEventListener('click', () => { // боевой doneButton: выполнить ещё раз
    const c = confirmCtx;
    confirmCtx = null;
    SNC.dialog.close('dlg-cmd-confirm');
    if (c) execute(c.s, c.paramsText);
  });
  $('#dlg-cmd').addEventListener('close', () => { $('#form-cmd').reset(); cmdParams.innerHTML = ''; cmdSubmit.disabled = true; cmdToVal = ''; softCmd = null; softParams = []; softReady = false; clearTimeout(tSoft); });

  /* ---------- Диалог «Подтвердить операцию» ---------- */
  let opRow = null;
  const openOp = tr => {
    opRow = tr;
    const s = station(tr.dataset.id);
    $('[data-op-who]').textContent = `${s.name} · ${s.code}`;
    $('#form-op').reset();
    $('#op-auth').value = '';
    SNC.dialog.open('dlg-op');
  };
  $('[data-op-gen]').addEventListener('click', () => { $('#op-auth').value = String(100000 + Math.floor(Math.random() * 900000)); });
  $('#form-op').addEventListener('submit', e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!SNC.validate(form)) return;
    const code = $('#op-code').value.trim();
    if (!/^\d{4}-?\d{4}$/.test(code)) { $('#op-code').closest('.fld').classList.add('is-invalid'); return; }
    const s = station(opRow.dataset.id);
    const list = AZS.opLog[s.id];
    const o = list.find(x => x.stateIdx === 0);
    if (o) { o.stateIdx = 1; o.code = code; o.auth = $('#op-auth').value; }
    else list.unshift({ at: `${DEMO.today} 14:05`, name: 'Синхронизация справочников', code, auth: $('#op-auth').value, stateIdx: 1, user: 'Петров И. С.' });
    SNC.dialog.close('dlg-op');
    SNC.toast({ type: 'ok', title: 'Операция подтверждена', text: `${s.name}: код ${code}` });
    refreshDetail(s.id);
  });

  /* ---------- Диалог «Удалённый стол» ----------
     Боевой AzsMainTable: canRemoteDesktop = isAdmin(user) — пункт только у
     администратора; кнопка disabled с подсказкой, когда у точки нет ни одного
     рабочего места с настроенным доступом (remoteAccessProvisioned). */
  const IS_ADMIN = true; // демо: текущий пользователь кабинета — администратор (переключателя ролей нет)
  const RDP_NO_CRED = 'Удалённый доступ не настроен ни для одного рабочего места этой ТО';
  const rdpReady = id => seedR(Number(id) * 149 + 77)() < 0.85;
  let rdpRow = null, rdpSel = '';
  const openRdp = tr => {
    rdpRow = tr; rdpSel = '';
    const s = station(tr.dataset.id);
    $('[data-rdp-who]').textContent = `${s.name} · ${s.code}`;
    $('#rdp-list').innerHTML = AZS.workplacesFor(s.id).map((w, i) => `<button class="opt" role="option" type="button" data-wp="${i}" aria-selected="false"${w.sftp ? '' : ' disabled style="opacity:.55"'} style="text-align:left;justify-content:flex-start"><span class="opt__text">${esc(w.name)}</span>${w.sftp ? '<span class="st st--info">SFTP</span>' : '<span class="cell-sub">доступ не настроен</span>'}</button>`).join('');
    $('#rdp-connect').disabled = true;
    SNC.dialog.open('dlg-rdp');
  };
  $('#rdp-list').addEventListener('click', e => {
    const b = e.target.closest('[data-wp]'); if (!b) return;
    $$('#rdp-list [data-wp]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
    rdpSel = b.querySelector('.opt__text').textContent;
    $('#rdp-connect').disabled = false;
  });
  /* ---------- VNC + SFTP сессия (RemoteDesktopViewer + RemoteSftpPanel) ---------- */
  let vncTimer = null, vncSec = 0, sftpDir = 'Logs', sftpEnabled = true;
  const SFTP_TREE = {
    '': [
      { name: 'Logs', dir: true, size: '—', dt: '30.09.2026' },
      { name: 'Config', dir: true, size: '—', dt: '28.09.2026' },
      { name: 'Backups', dir: true, size: '—', dt: '29.09.2026' },
      { name: 'snc-azs.exe', dir: false, size: '18.4 МБ', dt: '25.09.2026' }
    ],
    'Logs': [
      { name: 'azs-2026-09-30.log', dir: false, size: '4.2 МБ', dt: '30.09.2026 14:05' },
      { name: 'kkt-atol-2026-09-30.log', dir: false, size: '842 КБ', dt: '30.09.2026 14:04' },
      { name: 'mobile-svc.log', dir: false, size: '1.1 МБ', dt: '30.09.2026 14:02' }
    ],
    'Config': [
      { name: 'station.man', dir: false, size: '14 КБ', dt: '28.09.2026 09:12' },
      { name: 'pumps.json', dir: false, size: '6 КБ', dt: '21.09.2026 17:40' }
    ],
    'Backups': [
      { name: 'db-2026-09-29.tar.gz', dir: false, size: '62.8 МБ', dt: '29.09.2026 03:00' }
    ]
  };
  const renderSftp = () => {
    $('#sftp-path').textContent = `C:\\SNC\\AZS${sftpDir ? '\\' + sftpDir : ''}`;
    $('#sftp-up').disabled = !sftpDir;
    const items = SFTP_TREE[sftpDir] || [];
    $('#sftp-list').innerHTML = items.map((it, idx) => `<div style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:6px;font-size:13px;border:1px solid transparent" data-sftp-row="${idx}">
      <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${it.dir ? '📁 ' : '📄 '}${it.dir ? `<button type="button" class="btn btn--ghost btn--xs" style="padding:0;height:auto" data-sftp-cd="${esc(it.name)}">${esc(it.name)}</button>` : esc(it.name)}</span>
      <span class="mono muted" style="font-size:11px">${esc(it.size)}</span>
      ${it.dir ? '' : `<button type="button" class="icon-btn icon-btn--sm" data-sftp-dl="${esc(it.name)}" title="Скачать файл" aria-label="Скачать ${esc(it.name)}"><svg class="ico"><use href="#i-download"/></svg></button>`}
    </div>`).join('');
  };
  const runSftpTransfer = (label, onDone) => {
    const box = $('#sftp-prog'), bar = $('#sftp-prog-bar'), pct = $('#sftp-prog-pct');
    $('#sftp-prog-name').textContent = label;
    box.hidden = false; bar.style.width = '10%'; pct.textContent = '10%';
    let p = 10;
    const iv = setInterval(() => {
      p = Math.min(100, p + 30);
      bar.style.width = `${p}%`; pct.textContent = `${p}%`;
      if (p >= 100) { clearInterval(iv); setTimeout(() => { box.hidden = true; onDone?.(); }, 250); }
    }, 180);
  };
  const closeVnc = () => {
    clearInterval(vncTimer); vncTimer = null;
    SNC.dialog.close('dlg-vnc');
  };
  const openVnc = (s, wpName) => {
    vncSec = 0; sftpDir = 'Logs'; sftpEnabled = true;
    $('#vnc-sub').textContent = `${s.name} (${s.code}) · ${wpName}`;
    $('#vnc-win-title').textContent = `СНК-АЗС · ${wpName} (${s.terminal || '192.168.10.21'})`;
    $('#vnc-sftp').hidden = false;
    $('#vnc-layout').style.gridTemplateColumns = '1fr 310px';
    $('#vnc-sftp-tgl').setAttribute('aria-pressed', 'true');
    $('#vnc-screen').style.transform = 'scale(1)';
    renderSftp();
    clearInterval(vncTimer);
    $('#vnc-timer').textContent = '00:00';
    vncTimer = setInterval(() => {
      vncSec++;
      $('#vnc-timer').textContent = `${String(Math.floor(vncSec / 60)).padStart(2, '0')}:${String(vncSec % 60).padStart(2, '0')}`;
    }, 1000);
    SNC.dialog.open('dlg-vnc');
  };
  $('#rdp-connect').addEventListener('click', () => {
    if (!rdpRow) return;
    const s = station(rdpRow.dataset.id);
    SNC.dialog.close('dlg-rdp');
    openVnc(s, rdpSel);
  });
  $('#dlg-vnc')?.addEventListener('close', () => { clearInterval(vncTimer); vncTimer = null; });
  $('#vnc-disc')?.addEventListener('click', () => { closeVnc(); SNC.toast({ type: 'info', title: 'Сессия удалённого доступа завершена' }); });
  $('#vnc-sftp-tgl')?.addEventListener('click', e => {
    const b = e.currentTarget, show = $('#vnc-sftp').hidden;
    $('#vnc-sftp').hidden = !show;
    $('#vnc-layout').style.gridTemplateColumns = show ? '1fr 310px' : '1fr';
    b.setAttribute('aria-pressed', String(show));
  });
  $('#vnc-clip')?.addEventListener('click', () => SNC.toast({ type: 'info', title: 'Буфер обмена синхронизирован', text: 'Текст передан в удалённую сессию VNC.' }));
  $('#vnc-fs')?.addEventListener('click', () => {
    const dlg = $('#dlg-vnc');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else dlg.requestFullscreen?.().catch(() => SNC.toast({ type: 'info', title: 'Полноэкранный режим VNC' }));
  });
  $$('[data-vnc-zoom]').forEach(b => b.addEventListener('click', () => {
    $$('[data-vnc-zoom]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const z = b.dataset.vncZoom;
    $('#vnc-screen').style.transform = z === 'fit' ? 'scale(1)' : `scale(${z})`;
  }));
  $('#sftp-up')?.addEventListener('click', () => { sftpDir = ''; renderSftp(); });
  $('#sftp-list')?.addEventListener('click', e => {
    const cd = e.target.closest('[data-sftp-cd]');
    if (cd) { sftpDir = cd.dataset.sftpCd; renderSftp(); return; }
    const dl = e.target.closest('[data-sftp-dl]');
    if (dl) runSftpTransfer(`Скачивание ${dl.dataset.sftpDl}`, () => SNC.toast({ type: 'ok', title: 'Файл скачан по SFTP', text: dl.dataset.sftpDl }));
  });
  $('#sftp-upload')?.addEventListener('click', () => $('#sftp-file').click());
  $('#sftp-file')?.addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return;
    runSftpTransfer(`Загрузка ${f.name}`, () => {
      (SFTP_TREE[sftpDir] ||= []).unshift({ name: f.name, dir: false, size: `${Math.max(1, Math.round(f.size / 1024))} КБ`, dt: 'только что' });
      renderSftp();
      SNC.toast({ type: 'ok', title: 'Файл загружен на рабочее место', text: `${f.name} → C:\\SNC\\AZS\\${sftpDir}` });
    });
    e.target.value = '';
  });
  $('#sftp-nosftp')?.addEventListener('click', () => {
    sftpEnabled = false;
    $('#vnc-sftp').hidden = true;
    $('#vnc-layout').style.gridTemplateColumns = '1fr';
    $('#vnc-sftp-tgl').setAttribute('aria-pressed', 'false');
    SNC.toast({ type: 'warn', title: 'Переподключение без SFTP', text: 'VNC-сессия продолжена только в режиме экрана.' });
  });

  /* ---------- Меню строки и кнопки в раскрытии ---------- */
  // пункт «Удалённый стол» настраивается перед каждым открытием меню (app.js
  // клонирует шаблон на клик): скрыт для не-админа; aria-disabled + подсказка,
  // если доступ не настроен (боевой tooltip на disabled-кнопке)
  dt.addEventListener('pointerdown', e => {
    if (!e.target.closest('[data-row-menu]')) return;
    const item = $('template[data-row-menu-tpl]', dt)?.content?.querySelector('[data-action="rdp"]');
    if (!item) return;
    if (!IS_ADMIN) { item.hidden = true; return; }
    const s = station(e.target.closest('tr')?.dataset.id);
    const ok = Boolean(s && rdpReady(s.id));
    item.hidden = false;
    item.setAttribute('aria-disabled', String(!ok));
    if (!ok) item.title = RDP_NO_CRED; else item.removeAttribute('title');
  }, true);
  dt.addEventListener('rowmenu', e => {
    const { action, row } = e.detail;
    if (action === 'cmdlog' || action === 'oplog') {
      const tgl = $('.row-toggle', row);
      if (tgl.getAttribute('aria-expanded') !== 'true') tgl.click();
      fillDetail(row, action === 'oplog' ? 'ops' : 'cmds');
      row.nextElementSibling?.scrollIntoView({ block: 'nearest' });
    }
    if (action === 'rdp') {
      if (!IS_ADMIN) return;
      const s = station(row.dataset.id);
      if (!rdpReady(s.id)) { SNC.toast({ type: 'warn', title: 'Удалённый доступ не настроен', text: RDP_NO_CRED }); return; }
      openRdp(row);
    }
  });
  dt.addEventListener('click', e => {
    const tgl = e.target.closest('.row-toggle');
    if (tgl) fillDetail(tgl.closest('tr'));
    const rbtn = e.target.closest('[data-azs-refresh]');
    if (rbtn) {
      const row = rbtn.closest('.row-detail').previousElementSibling;
      const s = station(row.dataset.id);
      const isCmds = rbtn.dataset.azsRefresh === 'cmds';
      if (isCmds) regenCmds(s); else regenOps(s);
      SNC.toast({ type: 'info', title: isCmds ? 'История запросов обновлена' : 'История операций обновлена', text: `${s.name} · ${s.code}` });
      refreshDetail(s.id);
      return;
    }
    const cbtn = e.target.closest('[data-azs-cmd]');
    if (cbtn) openCmd([cbtn.closest('.row-detail').previousElementSibling]);
    const obtn = e.target.closest('[data-azs-op]');
    if (obtn) openOp(obtn.closest('.row-detail').previousElementSibling);
    const dbtn = e.target.closest('[data-azs-dl]');
    if (dbtn) SNC.toast({ type: 'info', title: 'Файл скачается автоматически', text: dbtn.dataset.azsDl });
  });
  $('[data-refresh]').addEventListener('click', () => {
    tick();
    SNC.toast({ type: 'info', title: 'Данные обновлены', text: `${rows().length} точек в текущей выборке.` });
  });

  /* ---------- Старт ---------- */
  injectCells();
  kpis();
  apply();
  setView(store.get(VIEW_KEY) === 'map' ? 'map' : 'table');
  loadOnline(); // статусы онлайна: скелетон → ответ службы (в бою — /poses/online)
})();
