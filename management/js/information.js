/* =========================================================
   СНК · Управление продуктами — карточка ТО («Информация по ТО»).
   ?to=<id> — какая точка; без параметра — первая ТО в сети с 4+ колонками. Вкладки заполняются
   из демо-данных: сведения, ТРК (схемы колонок), операции, события,
   версии файлов, заявки, команды. TODO: API и живые данные по NATS.
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const D = window.SNC_DEMO, SNC = window.SNC, AZS = window.SNC_AZS, C = SNC.charts;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nf = new Intl.NumberFormat('ru-RU'), money = n => n.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const download = (name, content, mime = 'text/plain;charset=utf-8') => {
    const u = URL.createObjectURL(new Blob(['﻿' + content], { type: mime }));
    const a = document.createElement('a');
    a.href = u; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  };
  const ago = s => s < 15 ? 'только что' : s < 60 ? `${s} с` : s < 3600 ? `${Math.floor(s / 60)} мин` : s < 86400 ? `${Math.floor(s / 3600)} ч` : `${Math.floor(s / 86400)} д`;

  // без параметра — показательная точка: в сети и с 4+ колонками
  const id = Number(new URLSearchParams(location.search).get('to'));
  // точки выбранной организации; прямую ссылку на чужую точку всё равно открываем
  const mine = D.stations.filter(x => !SNC.org.id || x.org === Number(SNC.org.id));
  const s = D.stations.find(x => x.id === id) || mine.find(x => x.state === 1 && x.pumps.length >= 4) || mine[0] || D.stations[0];
  const org = D.ORGS.find(o => o.id === s.org);
  const state = D.STATE[s.state];
  const online = s.state !== 0 && s.state !== 6;
  document.title = `${s.name} · Информация по ТО · Управление продуктами СНК`;

  /* ---------- Шапка ---------- */
  const set = (k, v, html) => $$(`[data-f="${k}"]`).forEach(el => { if (html) el.innerHTML = v; else el.textContent = v; });
  set('name', s.name);
  set('address', s.address);
  set('state', `<span class="st st--${state.st}">${esc(state.label)}</span>`, true);
  set('code', s.code);
  set('version', s.version);
  set('shift', `№ ${s.shift.n}${s.shift.open ? '' : ' · закр.'}`);
  let seen = s.seen;
  set('seen', ago(seen));
  const live = $('[data-f="live"]');
  if (!online) live.classList.add('live--off'); else if (s.state === 2) live.classList.add('live--stale');
  $('[data-f-href="shift"]').href = `../office/shift.html?to=${s.id}`;
  $('.crumbs [aria-current]')?.insertAdjacentText('beforeend', ` · ${s.name}`);
  if (!online || s.state === 5) {
    const msg = s.state === 5
      ? ['banner--err', 'i-alert', 'Нет лицензии — продажи через СНК-АЗС остановлены', 'Лицензии организации заняты или истекли. Выдайте лицензию в карточке организации.', `<a class="btn btn--outline btn--xs" href="../admin/organization.html?org=${s.org}#t-lic">Лицензии организации</a>`]
      : ['banner--warn', 'i-wifi-off', s.state === 6 ? 'Сервис отключён вручную' : 'Точка не выходит на связь', `Последний сеанс — ${ago(s.seen)} назад. Данные ниже могут быть неактуальны.`, ''];
    $('#to-banner').innerHTML = `<div class="banner ${msg[0]}" role="status"><svg class="ico" aria-hidden="true"><use href="#${msg[1]}"/></svg><div class="banner__text">${msg[2]}<small>${msg[3]}</small></div>${msg[4]}</div>`;
  }

  /* ---------- Переключатель ТО ---------- */
  const sw = $('#to-switch');
  $('.opts', sw).innerHTML = (mine.includes(s) ? mine : [s, ...mine]).map(x => `<div class="opt" role="option" data-value="${x.id}" aria-selected="${x.id === s.id}"><span class="opt__text">${esc(x.name)}</span><small>${x.code} · ${esc(x.city)}</small></div>`).join('');
  $$('.opt', sw).forEach(o => { o.dataset.label = `${o.querySelector('.opt__text').textContent} · ${o.querySelector('small').textContent.split(' · ')[0]}`; });
  SNC.initSelect(sw);
  sw.addEventListener('change', e => { const v = e.detail?.values[0]; if (v && Number(v) !== s.id) location.search = `?to=${v}`; });

  /* ---------- Информация ---------- */
  const fuels = [...new Set(s.pumps.flatMap(p => p.fuels))];
  const hasp = D.hasps.find(h => h.station === s.id);
  const kv = [
    ['Организация', `<a href="../admin/organization.html?org=${org.id}">${esc(org.name)}</a>`],
    ['Адрес', esc(s.address)],
    ['Координаты', `<span class="mono">${s.lat.toFixed(4)}, ${s.lon.toFixed(4)}</span> <a class="link-more" href="https://yandex.ru/maps/?pt=${s.lon},${s.lat}&z=15&l=map" target="_blank" rel="noopener">На карте</a>`],
    ['Терминал', `<span class="mono">${s.terminal}</span>`],
    ['Hasp-ключ', hasp ? `<span class="mono">${hasp.number}</span> <span class="st st--${hasp.st}">${hasp.state}</span>` : '<span class="muted">не привязан</span>'],
    ['Версия СНК-АЗС', `<span class="mono">${s.version}</span> ${s.version === '4.12.0' ? '<span class="st st--ok">актуальная</span>' : '<span class="st st--warn">доступна 4.12.0</span>'}`],
    ['Смена', `<span class="mono">№ ${s.shift.n}</span> · ${s.shift.open ? 'открыта' : 'закрыта'}`],
    ['Продажи за смену', `<span class="mono">${online ? `${money(s.sales)} ₽` : '—'}</span>`],
    ['Виды топлива', esc(fuels.join(', '))],
    ['ТРК', `${s.pumps.length}, работают ${s.pumps.filter(p => [1, 3, 6].includes(p.state)).length}`]
  ];
  $('#info-kv').innerHTML = kv.map(([k, v]) => `<div class="kv"><dt>${k}</dt><dd>${v}</dd></div>`).join('');

  /* ---------- Карточки: версии / конфигурация ПК / Hasp-ключи (перенос из боевого) ---------- */
  const vv = AZS.versions[s.id], pcc = AZS.pc[s.id], ring = AZS.keyRings[s.id];
  const kvRow = (k, x) => `<div class="kv"><dt>${k}</dt><dd>${x}</dd></div>`;
  const card = (title, inner) => `<section class="panel"><div class="panel__head"><h2 class="panel__title">${title}</h2></div><div class="panel__body"><dl class="info-grid">${inner}</dl></div></section>`;
  $('#info-cards').innerHTML = card('Текущее состояние версий',
      kvRow('Установлена', `<span class="mono">${esc(vv.install)}</span> <span class="muted">· ${vv.installAt}</span>`)
    + kvRow('Загружена', vv.download === '—' ? '<span class="muted">обновлений нет</span>' : `<span class="mono">${esc(vv.download)}</span> <span class="muted">· ${vv.downloadAt}</span>`)
    + kvRow('Доступна', `<span class="mono">${esc(vv.access)}</span>`)
    + kvRow('СУБД', `<span class="mono">${esc(vv.db)}</span>`))
    + card('Конфигурация ПК',
      kvRow('Операционная система', esc(pcc.os))
    + kvRow('Процессор', `${esc(pcc.cpu)} <span class="muted">· ${pcc.cores} ядра</span>`)
    + kvRow('Сборка ОС', `<span class="mono">${pcc.build}</span>`)
    + kvRow('Компьютер', `<span class="mono">${pcc.computerId}</span>`)
    + kvRow('СУБД', `<span class="mono">${esc(pcc.dbType)}</span>`))
    + `<section class="panel"><div class="panel__head"><h2 class="panel__title">Hasp-ключи</h2>
        <div class="hasp-nav"${ring.length < 2 ? ' hidden' : ''}><button class="icon-btn icon-btn--sm" type="button" data-hasp-prev aria-label="Предыдущий ключ"><svg class="ico" aria-hidden="true"><use href="#i-chevron-left"/></svg></button><span class="mono muted" data-hasp-pos style="font-size:12px"></span><button class="icon-btn icon-btn--sm" type="button" data-hasp-next aria-label="Следующий ключ"><svg class="ico" aria-hidden="true"><use href="#i-chevron-right"/></svg></button></div></div>
        <div class="panel__body"><dl class="info-grid" id="hasp-kv"></dl></div></section>`;
  let haspIdx = 0;
  const renderHasp = () => {
    const k = ring[haspIdx];
    $('#hasp-kv').innerHTML = kvRow('Тип · номер', `<span class="mono">${esc(k.type)} · ${k.number}</span>`)
      + kvRow('Состояние', `<span class="st st--${k.st}">${esc(k.state)}</span>`)
      + kvRow('Синхронизация', k.sync ? '<span class="st st--warn">требуется</span>' : '<span class="st st--ok">актуальна</span>')
      + kvRow('Лицензии', k.licenses.map(l => esc(l)).join(', '));
    const pos = $('[data-hasp-pos]');
    if (pos) pos.textContent = `${haspIdx + 1} из ${ring.length}`;
  };
  renderHasp();
  $('[data-hasp-prev]')?.addEventListener('click', () => { haspIdx = (haspIdx + ring.length - 1) % ring.length; renderHasp(); });
  $('[data-hasp-next]')?.addEventListener('click', () => { haspIdx = (haspIdx + 1) % ring.length; renderHasp(); });

  /* ---------- ТРК: схема колонки + пистолеты ---------- */
  const pumpSvg = (p, st) => {
    const nozzles = p.fuels.length;
    const hooks = Array.from({ length: nozzles }, (_, i) => { const y = 58 + i * 22; return `<path class="pc-line" d="M96,${y}h10v14"/><rect class="pc-fill pc-line" x="102" y="${y + 12}" width="8" height="10" rx="2"/>`; }).join('');
    const disp = st === 'info' ? (8 + (p.n * 7.3) % 40).toFixed(2).replace('.', ',') : '0,00';
    return `<svg class="pc-svg pc--${st}" viewBox="0 0 140 170" aria-hidden="true">
      <path class="pc-soft" d="M8,160H132"/>
      <rect class="pc-fill pc-body" x="34" y="18" width="62" height="136" rx="5"/>
      <rect class="pc-screen" x="42" y="28" width="46" height="22" rx="2"/>
      <text class="pc-digits" x="65" y="43" text-anchor="middle">${disp}</text>
      <path class="pc-line" d="M42,62h46M42,74h46"/>
      ${hooks}
      <text class="pc-label" x="65" y="146" text-anchor="middle">ТРК ${p.n}</text>
      <path class="pc-soft" d="M20,18V154M16,18h8M16,154h8"/><text class="pc-dim" x="14" y="90" text-anchor="middle" transform="rotate(-90 14 90)">1 850</text>
    </svg>`;
  };
  const renderPumps = () => {
    $('#pump-grid').innerHTML = s.pumps.map(p => {
      const ps = D.PUMP[p.state];
      const blocked = p.state === 100;
      return `<article class="pump-card pump-card--${ps.st}" data-pump="${p.n}">
        <header class="pump-card__head"><h2>ТРК ${p.n}</h2><span class="st st--${ps.st}">${ps.label}</span></header>
        ${pumpSvg(p, ps.st)}
        <table class="table pump-card__nz"><caption class="sr-only">Пистолеты ТРК ${p.n}</caption><thead><tr><th scope="col">Пист.</th><th scope="col">Топливо</th><th scope="col" class="num-cell">Цена</th></tr></thead>
          <tbody>${p.fuels.map((f, i) => `<tr><td class="mono">${i + 1}</td><td>${f}</td><td class="num-cell">${money(D.PRICE[f])}</td></tr>`).join('')}</tbody></table>
        <footer class="pump-card__foot">${online ? `<button class="btn btn--${blocked ? 'outline' : 'danger'} btn--xs" type="button" data-pump-toggle="${p.n}"><span>${blocked ? 'Разблокировать' : 'Заблокировать'}</span></button>` : '<span class="muted" style="font-size:12.5px">Нет связи с точкой</span>'}</footer>
      </article>`;
    }).join('');
  };
  renderPumps();
  $('#pump-grid').addEventListener('click', e => {
    const b = e.target.closest('[data-pump-toggle]'); if (!b) return;
    const p = s.pumps.find(x => x.n === Number(b.dataset.pumpToggle));
    const prev = p.state;
    p.state = prev === 100 ? 1 : 100;
    renderPumps();
    SNC.toast({ type: 'ok', title: `ТРК ${p.n} ${p.state === 100 ? 'заблокирована' : 'разблокирована'}`, text: 'Команда уйдёт на точку при ближайшем сеансе связи.', action: { label: 'Вернуть', onClick: () => { p.state = prev; renderPumps(); } } });
  });

  /* ---------- Операции ---------- */
  const tx = D.txFor(s.id);
  $('#ops-table tbody').innerHTML = online ? tx.map(t => `<tr><td class="mono" data-v="${t.n}">${t.n}</td><td class="mono">${t.time}</td><td class="mono" data-v="${t.pump}">${t.pump}</td><td>${t.fuel}</td>
    <td class="num-cell" data-v="${t.litres}">${money(t.litres)}</td><td class="num-cell" data-v="${t.price}">${money(t.price)}</td><td class="num-cell" data-v="${t.sum}">${money(t.sum)}</td><td>${t.pay}</td><td class="mono" data-v="${t.check}">${t.check}</td></tr>`).join('') : '';
  const sumL = tx.reduce((a, t) => a + t.litres, 0), sumR = tx.reduce((a, t) => a + t.sum, 0);
  $('[data-ops-total]').textContent = online ? `Итого: ${money(sumL)} л · ${money(sumR)} ₽` : '';
  SNC.initTable($('#ops-table'));

  /* ---------- События ---------- */
  const ev = D.eventsFor(s.id);
  $('#events').innerHTML = ev.map(e => `<li class="kv${e.st === 'err' ? ' is-err' : ''}"><span class="kv__k mono">${e.when} · ${e.src}</span><span class="kv__v">${esc(e.text)}${e.detail ? ` <span class="muted">· ${esc(e.detail)}</span>` : ''}</span></li>`).join('');

  /* ---------- Версии файлов ---------- */
  const files = D.filesFor(s.id);
  const outdated = files.filter(f => !f.ok).length;
  $('#files tbody').innerHTML = files.map(f => `<tr><td class="cell-main mono">${f.name}</td><td class="mono">${f.version}</td><td class="mono">${f.actual}</td>
    <td>${f.ok ? '<span class="st st--ok">Актуальная</span>' : '<span class="st st--warn">Устарела</span>'}</td><td class="num-cell">${f.size}</td><td class="mono">${f.date}</td></tr>`).join('');
  if (outdated) $('#files-banner').innerHTML = `<div class="banner banner--info" style="margin-bottom:16px" role="status"><svg class="ico" aria-hidden="true"><use href="#i-update"/></svg><div class="banner__text">Доступно обновление СНК-АЗС 4.12.0<small>Устарело файлов: ${outdated}. Установка — ночью после закрытия смены, торговля не прервётся.</small></div><button class="btn btn--outline btn--xs" type="button" data-update><span>Назначить обновление</span></button></div>`;
  $('#files-banner').addEventListener('click', e => { if (e.target.closest('[data-update]')) { e.target.closest('.banner').remove(); SNC.toast({ type: 'ok', title: 'Обновление назначено', text: `${s.name} обновится до 4.12.0 сегодня ночью.` }); } });

  /* ---------- Заявки ---------- */
  const reqs = D.requests.filter(r => r.station === s.id);
  $('#req-box').innerHTML = reqs.length
    ? `<div class="dt__scroll"><table class="table"><caption class="sr-only">Заявки мобильных сервисов на этой ТО</caption><thead><tr><th scope="col">№</th><th scope="col">Время</th><th scope="col">ТРК</th><th scope="col">Топливо</th><th scope="col">Заказ</th><th scope="col" class="num-cell">Отпущено, л</th><th scope="col">Сервис</th><th scope="col">Состояние</th></tr></thead>
      <tbody>${reqs.map(r => `<tr><td class="mono"><a href="requests.html?id=${r.id}">${r.id}</a></td><td class="mono">${r.time}</td><td class="mono">${r.pump} / ${r.nozzle}</td><td>${r.fuel}</td><td class="mono">${esc(r.ordered)}</td><td class="num-cell">${money(r.litres)}</td><td>${esc(r.service)}</td><td><span class="st st--${r.st}">${r.state}</span></td></tr>`).join('')}</tbody></table></div>`
    : `<div class="empty"><svg class="empty__art" viewBox="0 0 176 112" aria-hidden="true"><rect class="bp-soft" x="8" y="8" width="160" height="96" rx="4"/><rect class="bp" x="66" y="26" width="44" height="64" rx="4"/><path class="bp" d="M74 38h28M74 50h28"/></svg><div class="empty__title">Сегодня заявок не было</div><p class="empty__text">Заявки мобильных сервисов появятся здесь, как только водитель оплатит топливо в приложении на этой точке.</p></div>`;

  /* ---------- Мобильные сервисы точки (перенос из боевого «Сервисов») ---------- */
  const svcSel = $('#msvc-sel');
  const svcs = D.services;
  $('.opts', svcSel).innerHTML = svcs.map(x => `<div class="opt" role="option" data-value="${x.id}" data-label="${esc(x.name)}" aria-selected="${x.id === svcs[0].id}"><span class="opt__text">${esc(x.name)}</span><small>${x.active ? 'включён' : 'отключён'}</small></div>`).join('');
  SNC.initSelect(svcSel);
  let svc = svcs[0], nozzles = [];
  /* nozzlesFor/svcHist в data/azs.js пересобирают массив на каждый вызов —
     правки (видимость пистолета, записи истории) держим в кэше страницы */
  const nozCache = new Map(), histCache = new Map();
  const nozOf = id => { if (!nozCache.has(id)) nozCache.set(id, AZS.nozzlesFor(s.id, id)); return nozCache.get(id); };
  const histOf = id => { if (!histCache.has(id)) histCache.set(id, AZS.svcHist(id, s.id)); return histCache.get(id); };
  const renderSvc = () => {
    const st = AZS.SVC_STATES[AZS.svcState[svc.id][s.id]];
    // Перенос ConfirmDialogPartnerChange: кнопка показывает состояние существительным («Включен»/«Отключен»);
    // сервис, отключённый у организации, недоступен — disabled с пояснением из боевого
    const off = AZS.svcState[svc.id][s.id] === 6;
    const enabled = svc.active && !off;
    const tgl = svc.active
      ? `<button class="msvc-switch" type="button" role="switch" aria-checked="${enabled}" data-msvc-toggle><span class="msvc-switch__track" aria-hidden="true"><span class="msvc-switch__thumb"></span></span><span class="msvc-switch__label">${off ? 'Отключен' : 'Включен'}</span></button>`
      : `<button class="msvc-switch" type="button" role="switch" aria-checked="false" data-msvc-toggle disabled title="Сервис отключен для организации"><span class="msvc-switch__track" aria-hidden="true"><span class="msvc-switch__thumb"></span></span><span class="msvc-switch__label">Отключен</span></button><span class="msvc-status__note">Отключён у организации</span>`;
    $('#msvc-state').innerHTML = `
      <div class="msvc-status msvc-status--${st.st}">
        <div class="msvc-status__ctrl">${tgl}</div>
        <div class="msvc-status__info">
          <div class="msvc-status__top">
            <span class="msvc-status__name">${esc(svc.name)}</span>
            <span class="st st--${st.st}">${esc(st.label)}</span>
          </div>
          <p class="msvc-status__desc">${esc(st.desc)}</p>
        </div>
      </div>`;
    nozzles = nozOf(svc.id);
    const hist = histOf(svc.id);
    $('#msvc-body').innerHTML = `
      <section class="panel"><div class="panel__head"><h2 class="panel__title">Конфигурация пистолетов</h2></div>
        <div class="dt__scroll msvc-nozzles"><table class="table msvc-nozzles__table"><caption class="sr-only">Пистолеты сервиса ${esc(svc.name)} на точке</caption>
          <thead><tr><th scope="col">ТРК / пист.</th><th scope="col">Топливо</th><th scope="col" class="num-cell">Цена, ₽</th><th scope="col" class="msvc-nozzles__vis">Видимость в приложении</th></tr></thead>
          <tbody>${nozzles.map((nz, i) => `<tr><td class="mono">${nz.pump} / ${nz.n}</td><td>${nz.fuel}</td><td class="num-cell">${money(nz.price)}</td>
            <td class="msvc-nozzles__vis"><span style="display:inline-flex;gap:6px;align-items:center"><button class="btn btn--outline btn--xs" type="button" data-nz="${i}"><svg class="ico" aria-hidden="true"><use href="#${nz.hidden ? 'i-eye-off' : 'i-eye'}"/></svg><span>${nz.hidden ? 'Скрыт' : 'Виден'}</span></button><button class="icon-btn icon-btn--sm" type="button" data-nz-hist="${i}" title="История изменений" aria-label="История изменений пистолета ТРК ${nz.pump} / ${nz.n}"><svg class="ico" aria-hidden="true"><use href="#i-history"/></svg></button></span></td></tr>`).join('')}</tbody></table></div></section>
      <section class="panel"><div class="panel__head"><h2 class="panel__title">Анализ подключения</h2></div><div class="panel__body"><div id="msvc-chart"></div></div></section>
      <section class="panel"><div class="panel__head"><h2 class="panel__title">История сервиса</h2></div><div class="panel__body"><ol class="timeline">${hist.map(h => `<li class="kv"><span class="kv__k mono">${h.at}</span><span class="kv__v">${esc(h.text)}</span></li>`).join('')}</ol></div></section>`;
    C.bar($('#msvc-chart'), {
      title: 'Время ответа сервиса по часам, мс', labelTitle: 'Час', name: 'Время ответа', unit: 'мс',
      labels: Array.from({ length: 12 }, (_, i) => String((3 + i) % 24).padStart(2, '0')),
      values: Array.from({ length: 12 }, (_, i) => Math.round(220 + 260 * Math.abs(Math.sin(svc.id * 3.7 + s.id * 1.13 + i * 1.31))))
    });
  };
  renderSvc();
  svcSel.addEventListener('change', e => { svc = svcs.find(x => x.id === Number(e.detail?.values?.[0])) || svcs[0]; renderSvc(); });
  $('#msvc-body').addEventListener('click', e => {
    const b = e.target.closest('[data-nz]'); if (!b) return;
    const nz = nozzles[Number(b.dataset.nz)];
    const hiding = !nz.hidden;
    SNC.confirm({
      title: hiding ? 'Скрыть пистолет' : 'Сделать видимым',
      sub: `${svc.name} · ТРК ${nz.pump} / ${nz.n} · ${nz.fuel}`,
      items: hiding ? ['Пистолет исчезнет из приложения партнёра на этой точке'] : ['Пистолет снова появится в приложении партнёра'],
      cta: hiding ? 'Скрыть' : 'Показать', icon: hiding ? 'i-eye-off' : 'i-eye'
    }).then(y => {
      if (!y) return;
      nz.hidden = hiding;
      histOf(svc.id).unshift({ at: new Date().toLocaleTimeString('ru-RU').slice(0, 5), text: `${nz.hidden ? 'Скрыт' : 'Возвращён'} пистолет ТРК ${nz.pump} / ${nz.n}` });
      renderSvc();
      SNC.toast({ type: 'ok', title: nz.hidden ? 'Пистолет скрыт' : 'Пистолет виден', text: `${svc.name}: настройка уйдёт на точку при ближайшем сеансе связи.` });
    });
  });

  // История конфигурации пистолета (перенос AzsMobileServiceActivityDialogHistoryNozzle)
  $('#msvc-body').addEventListener('click', e => {
    const hb = e.target.closest('[data-nz-hist]');
    if (!hb) return;
    nzHistCtx = { idx: Number(hb.dataset.nzHist), nz: nozzles[Number(hb.dataset.nzHist)] };
    $('#dlg-nh-t').textContent = `История изменений конфигурации пистолета: №${nzHistCtx.idx + 1}`;
    $('[data-nzh-sub]').textContent = `${svc.name} · ТРК ${nzHistCtx.nz.pump} / ${nzHistCtx.nz.n} · ${nzHistCtx.nz.fuel}`;
    nzhStateSel.clear(); nzhTypeSel.clear();
    $('[data-nzh-from]').value = `${TODAY_D.getFullYear()}-${pad2(TODAY_D.getMonth() + 1)}-01`;
    $('[data-nzh-to]').value = `${TODAY_D.getFullYear()}-${pad2(TODAY_D.getMonth() + 1)}-${pad2(new Date(TODAY_D.getFullYear(), TODAY_D.getMonth() + 1, 0).getDate())}`;
    applyNzHist();
    SNC.dialog.open('dlg-nz-hist');
  });

  // Вкл/выкл сервиса на точке: подтверждение с обязательным комментарием
  // (перенос ConfirmDialogPartnerChange + ConfirmDialogMobileService)
  $('#msvc-state').addEventListener('click', e => {
    const b = e.target.closest('[data-msvc-toggle]');
    if (!b || b.disabled) return;
    msvcToggleOff = AZS.svcState[svc.id][s.id] === 6;
    $('[data-tgl-title]').textContent = s.name;
    $('[data-tgl-sub]').textContent = svc.name;
    $('[data-tgl-msg]').innerHTML = `Вы хотите <b>${msvcToggleOff ? 'Включить' : 'Отключить'}</b> ${esc(svc.name)}?`;
    $('#form-msvc-toggle').reset();
    $('[data-tgl-submit]').disabled = true;
    SNC.dialog.open('dlg-msvc-toggle');
  });

  /* ---------- Счётчики на вкладках ---------- */
  const cnt = { pumps: s.pumps.length, ops: online ? tx.length : 0, events: ev.length, files: outdated || '', req: reqs.length, msvc: svcs.length };
  Object.entries(cnt).forEach(([k, v]) => { const el = $(`[data-count="${k}"]`); if (el) { el.textContent = v; el.hidden = v === '' || v === 0; } });

  /* ---------- Команды ---------- */
  const hist = $('#cmd-hist tbody');
  const addCmd = (when, name, who, st, label) => { hist.insertAdjacentHTML('afterbegin', `<tr><td class="mono">${when}</td><td>${esc(name)}</td><td>${esc(who)}</td><td><span class="st st--${st}">${label}</span></td></tr>`); return hist.firstElementChild; };
  [['30.09.2026 09:12', 'Обновить цены', 'Смирнова А. В.'], ['29.09.2026 21:40', 'Выгрузить журнал', 'Петров И. С.'], ['29.09.2026 08:03', 'Перезапустить сервис', 'Кузнецов Д. Н.']].reverse().forEach(c => addCmd(c[0], c[1], c[2], 'ok', 'Выполнена'));
  const send = name => {
    if (!online) { SNC.toast({ type: 'err', title: 'Команда не отправлена', text: 'Точка не на связи. Команда уйдёт, когда связь восстановится, — повторите позже.' }); return; }
    const d = new Date();
    const tr = addCmd(`${d.toLocaleDateString('ru-RU')} ${d.toLocaleTimeString('ru-RU').slice(0, 5)}`, name, 'Петров И. С.', 'info', 'Отправлена');
    SNC.toast({ type: 'ok', title: 'Команда отправлена', text: `${name} — ${s.name}` });
    setTimeout(() => { tr.cells[3].innerHTML = '<span class="st st--ok">Выполнена</span>'; tr.cells[3].classList.add('is-changed'); }, 3500);
  };
  $('#cmd-form').addEventListener('submit', e => { e.preventDefault(); if (!SNC.validate(e.currentTarget)) return; send($('#cmd-kind').value); e.currentTarget.reset(); });
  $$('[data-cmd]').forEach(b => b.addEventListener('click', () => { SNC.pop.close(); send(b.dataset.cmd); }));

  /* ---------- Архивы настроек, скачивание, подтверждение операции, правка ---------- */
  const nowDT = () => { const d = new Date(); return `${d.toLocaleDateString('ru-RU')} ${d.toLocaleTimeString('ru-RU').slice(0, 5)}`; };
  $('[data-arch]')?.addEventListener('click', () => {
    $('[data-arch-who]').textContent = `${s.name} · ${s.code}`;
    renderArchList();
    SNC.dialog.open('dlg-arch');
  });
  $('[data-arch-list]').addEventListener('click', e => {
    const b = e.target.closest('[data-arch-dl]'); if (!b) return;
    const a = AZS.archives[s.id][Number(b.dataset.archDl)];
    download(`settings-${s.code.toLowerCase()}-${a.at.replace(/[^\d]/g, '')}.zip.txt`, `Архив настроек ${s.name} (${s.code})\r\nДата архива: ${a.at}\r\nВерсия СНК-АЗС: ${a.version}\r\nТерминал: ${s.terminal}\r\n(демо-файл прототипа)\r\n`);
    SNC.toast({ type: 'info', title: 'Архив выгружается', text: `Архив от ${a.at} скачается автоматически.` });
  });
  const dlSet = $('[data-dl-settings]');
  if (dlSet && online) dlSet.disabled = false;
  dlSet?.addEventListener('click', () => {
    download(`settings-${s.code.toLowerCase()}.txt`, `Текущие настройки ${s.name} (${s.code})\r\nДата: ${nowDT()}\r\nВерсия СНК-АЗС: ${vv.install}\r\nТерминал: ${s.terminal}\r\nСУБД: ${vv.db}\r\nТоплива: ${fuels.join(', ')}\r\n(демо-файл прототипа)\r\n`);
    SNC.toast({ type: 'ok', title: 'Настройки выгружены', text: `Файл settings-${s.code.toLowerCase()}.txt скачается автоматически.` });
  });
  $('[data-op-confirm]')?.addEventListener('click', () => {
    $('[data-op-who]').textContent = `${s.name} · ${s.code}`;
    $('#form-op').reset();
    $('#op-auth').value = '';
    SNC.dialog.open('dlg-op');
  });
  $('[data-op-gen]').addEventListener('click', () => { $('#op-auth').value = String(100000 + Math.floor(Math.random() * 900000)); });
  $('#form-op').addEventListener('submit', e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!SNC.validate(form)) return;
    const code = $('#op-code').value.trim();
    if (!/^\d{4}-?\d{4}$/.test(code)) { $('#op-code').closest('.fld').classList.add('is-invalid'); return; }
    const list = AZS.opLog[s.id];
    const o = list.find(x => x.stateIdx === 0);
    if (o) { o.stateIdx = 1; o.code = code; o.auth = $('#op-auth').value; }
    else list.unshift({ at: nowDT(), name: 'Синхронизация справочников', code, auth: $('#op-auth').value, stateIdx: 1, user: 'Петров И. С.' });
    SNC.dialog.close('dlg-op');
    SNC.toast({ type: 'ok', title: 'Операция подтверждена', text: `${s.name}: код ${code}` });
  });
  $('[data-edit]')?.addEventListener('click', () => {
    $('[data-edit-who]').textContent = `${s.name} · ${s.code}`;
    $('#edit-name').value = s.name;
    $('#edit-address').value = s.address;
    SNC.dialog.open('dlg-edit');
  });
  $('#form-edit').addEventListener('submit', e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!SNC.validate(form)) return;
    s.name = $('#edit-name').value.trim();
    s.address = $('#edit-address').value.trim();
    document.title = `${s.name} · Информация по ТО · Управление продуктами СНК`;
    set('name', s.name);
    set('address', s.address);
    SNC.dialog.close('dlg-edit');
    SNC.toast({ type: 'ok', title: 'Изменения сохранены', text: `${s.name}: наименование и адрес обновятся на точке при ближайшем сеансе связи.` });
  });

  /* =========================================================
     Перенос недостающего боевого функционала карточки ТО
     (DialogServicePointsOperations, AzsInformation «Архивы обновлений»,
     ConfirmDialogPartnerChange, AzsMobileServiceActivityDialogHistoryNozzle,
     NavigationServicePoint). Демо-данные детерминированные, «сегодня» — 30.09.2026.
     ========================================================= */
  const TODAY_D = new Date(2026, 8, 30, 14, 5, 0);
  const pad2 = n => String(n).padStart(2, '0');
  const seededL = t => () => { t |= 0; t = t + 0x6D2B79F5 | 0; let u = Math.imul(t ^ t >>> 15, 1 | t); u = u + Math.imul(u ^ u >>> 7, 61 | u) ^ u; return ((u ^ u >>> 14) >>> 0) / 4294967296; };
  const intRl = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pickRl = (r, a) => a[Math.floor(r() * a.length)];
  const daysAgoL = (n, h, m, sec) => { const d = new Date(TODAY_D); d.setDate(d.getDate() - n); if (n === 0 && h >= 14) h = 8 + h % 6; d.setHours(h, m, sec || 0, 0); return d; };
  const fmtDTl = d => `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const fmtDTs = d => `${fmtDTl(d)}:${pad2(d.getSeconds())}`;
  const parseDTl = v => { const [dmy, tm] = v.split(' '); const [d, m, y] = dmy.split('.'); const [h, mi, sc] = (tm || '').split(':'); return new Date(+y, +m - 1, +d, +h || 0, +mi || 0, +sc || 0); };

  // Словари боевого приложения (organizationStations, mobileService)
  const OPS_KEYS = { 1: 'Создание', 2: 'Редактирование', 3: 'Удаление', 4: 'Мобильные сервисы', 5: 'Конфигурация сервисов', 6: 'Сброс идентификатора ПК' };
  const OPS_ACTIONS = { 0: 'Отключили', 1: 'Включили' };
  const OPS_NOZZLE_ACTIONS = { 0: 'Включили', 1: 'Отключили' };
  const OPS_USERS = ['Петров И. С.', 'Смирнова А. В.', 'Кузнецов Д. Н.'];
  const NZ_STATES = { 0: 'Новая запись', 1: 'Внесены изменения', 2: 'Запись удалена' };
  const NZ_TYPES = { 0: 'Вся запись', 1: 'Набор товаров', 2: 'Код товара', 3: 'Цена', 4: 'Мнемоника топлива', 5: 'Состояние ТРК' };
  // в демо партнёры организации — включённые сервисы; отключённый у организации сервис: Макет-Флит
  const ORG_PARTNERS = svcs.filter(x => x.active).map(x => x.name);

  /* ---------- Журнал правок точки (перенос DialogServicePointsOperations) ---------- */
  const opsCache = new Map();
  const opsOf = () => {
    if (opsCache.has(s.id)) return opsCache.get(s.id);
    const r = seededL(s.id * 211 + 5);
    const stType = pickRl(r, [8400, 5300]);
    const oldName = s.name.replace(/№ ?\d+/, `№ ${intRl(r, 1, 60)}`);
    const pcId = `PC-${intRl(r, 100000, 999999)}`;
    const nozSvc = pickRl(r, ORG_PARTNERS);
    const list = [
      { n: 1, key: 2, changes: `<b>Наименование</b>: ${esc(s.name)}<br><b>Адрес</b>: ${esc(s.address)}`, comment: 'Переоформление точки по договору', user: pickRl(r, OPS_USERS) },
      { n: 4, key: 2, changes: `<b>Статус</b>: Отключена`, comment: 'Временное отключение на время ремонта', user: pickRl(r, OPS_USERS) },
      { n: 7, key: 5, changes: `<b>${OPS_NOZZLE_ACTIONS[1]}</b>: Пистолет №${intRl(r, 1, 4)} ${esc(nozSvc)}`, comment: '', user: pickRl(r, OPS_USERS) },
      { n: 9, key: 6, changes: `<b>Идентификатор ПК</b>: ${pcId}`, comment: 'Смена компьютера на кассе', user: pickRl(r, OPS_USERS) },
      { n: 12, key: 4, changes: `<b>${OPS_ACTIONS[0]}</b>: Макет-Флит`, comment: 'Квота партнёра истекла', failed: true, user: pickRl(r, OPS_USERS) },
      { n: 16, key: 2, changes: `<b>Тип</b>: ${stType === 8400 ? 'СНК-Касса самообслуживания' : 'СНК-АЗС дополнительное рабочее место'}<br><b>Код у эмитента</b>: ${s.code}`, comment: '', user: pickRl(r, OPS_USERS) },
      { n: 22, key: 2, changes: `<b>Наименование</b>: ${esc(oldName)}<br><b>Координаты</b>: ${s.lat.toFixed(4)}, ${s.lon.toFixed(4)}`, comment: 'Уточнение реквизитов после инвентаризации', user: pickRl(r, OPS_USERS) },
      { n: 30, key: 1, changes: '', comment: 'Первичная регистрация точки', user: pickRl(r, OPS_USERS) }
    ].map(x => ({ ...x, dt: fmtDTl(daysAgoL(x.n, intRl(r, 8, 20), intRl(r, 0, 59))) }));
    opsCache.set(s.id, list);
    return list;
  };
  $('[data-ops-hist]')?.addEventListener('click', () => {
    $('#dlg-oh-t').textContent = `История операций: ${s.name}`;
    $('[data-ops-who]').textContent = `${org.name} · ${s.code}`;
    $('[data-ops-list]').innerHTML = opsOf().map(o => `<tr><td class="mono">${o.dt}</td><td>${OPS_KEYS[o.key]}</td><td class="cell-main">${o.changes || '<span class="muted">—</span>'}${o.failed ? ' <span class="st st--err">Не выполнено</span>' : ''}</td><td>${esc(o.comment || '—')}</td><td>${esc(o.user)}</td></tr>`).join('');
    SNC.dialog.open('dlg-ops-hist');
  });

  /* ---------- Архив обновлений: фильтр-диапазон дат (перенос AzsInformation) ---------- */
  const archFrom = $('[data-arch-from]'), archTo = $('[data-arch-to]');
  const renderArchList = () => {
    const from = archFrom.value ? new Date(`${archFrom.value}T00:00:00`) : null;
    const to = archTo.value ? new Date(`${archTo.value}T23:59:59`) : null;
    const rows = AZS.archives[s.id].map((a, i) => ({ a, i })).filter(({ a }) => { const t = parseDTl(a.at); return (!from || t >= from) && (!to || t <= to); });
    $('[data-arch-list]').innerHTML = rows.length
      ? rows.map(({ a, i }) => `<tr><td class="mono">${a.at}</td><td class="mono">${esc(a.version)}</td><td class="col-actions"><button class="btn btn--outline btn--xs" type="button" data-arch-dl="${i}"><svg class="ico" aria-hidden="true"><use href="#i-download"/></svg><span>Скачать</span></button></td></tr>`).join('')
      : '<tr><td colspan="3" style="text-align:center;color:var(--text-muted);font-size:13px;padding:16px 0">В выбранном диапазоне архивов нет</td></tr>';
  };
  archFrom?.addEventListener('input', renderArchList);
  archTo?.addEventListener('input', renderArchList);
  const archOpen = $('[data-arch]');
  if (archOpen) {
    // стартовый диапазон боевого: дата последнего архива минус один месяц — по дату последнего
    const lastArch = parseDTl(AZS.archives[s.id][0].at);
    const fromD = new Date(lastArch); fromD.setMonth(fromD.getMonth() - 1);
    archFrom.value = `${fromD.getFullYear()}-${pad2(fromD.getMonth() + 1)}-${pad2(fromD.getDate())}`;
    archTo.value = `${lastArch.getFullYear()}-${pad2(lastArch.getMonth() + 1)}-${pad2(lastArch.getDate())}`;
  }

  /* ---------- Протокол пистолета (перенос AzsMobileServiceActivityDialogHistoryNozzle) ---------- */
  const nzValue = (r, type) => type === 3 ? (56 + r() * 6).toFixed(2)
    : type === 2 ? String(intRl(r, 1000, 9999))
    : type === 4 ? pickRl(r, ['92', '95', 'DT'])
    : type === 5 ? pickRl(r, ['Работает', 'Не работает'])
    : type === 1 ? pickRl(r, ['АИ-92, АИ-95, ДТ', 'АИ-92, АИ-95'])
    : `${pickRl(r, ['АИ-92', 'АИ-95', 'ДТ'])} · пистолет №${intRl(r, 1, 4)}`;
  const nzHistCache = new Map();
  const nzHistOf = idx => {
    const key = `${svc.id}:${s.id}:${idx}`;
    if (nzHistCache.has(key)) return nzHistCache.get(key);
    const r = seededL(svc.id * 613 + s.id * 31 + idx * 7);
    const list = Array.from({ length: intRl(r, 10, 14) }, (_, k) => ({
      dt: fmtDTs(daysAgoL(Math.floor(k * 2.2), intRl(r, 8, 20), intRl(r, 0, 59), intRl(r, 0, 59))),
      state: pickRl(r, [0, 1, 1, 1, 2]),
      type: intRl(r, 0, 5),
      value: ''
    })).map(x => ({ ...x, value: nzValue(r, x.type) }));
    nzHistCache.set(key, list);
    return list;
  };
  const initMs = (root, options, labelEl, placeholder) => {
    $(`.opts`, root).innerHTML = options.map((o, i) => `<div class="opt" role="option" aria-selected="false" data-msi="${i}"><svg class="ico" aria-hidden="true"><use href="#i-check"/></svg><span class="opt__text">${esc(o)}</span></div>`).join('');
    const sel = new Set();
    root.addEventListener('click', e => {
      const o = e.target.closest('[data-msi]');
      if (!o) return;
      const i = Number(o.dataset.msi);
      sel.has(i) ? sel.delete(i) : sel.add(i);
      o.setAttribute('aria-selected', sel.has(i) ? 'true' : 'false');
      const names = [...sel].sort((a, b) => a - b).map(k => options[k]);
      labelEl.textContent = !names.length ? placeholder : names.length <= 3 ? names.join(', ') : `${names.slice(0, 2).join(', ')} · ещё ${names.length - 2}`;
    });
    return { clear: () => { sel.clear(); $$('.opt', root).forEach(o => o.setAttribute('aria-selected', 'false')); labelEl.textContent = placeholder; }, get: () => [...sel].sort((a, b) => a - b) };
  };
  const nzhStateSel = initMs($('#nzh-state'), Object.values(NZ_STATES), $('[data-nzh-state-label]'), 'Действие');
  const nzhTypeSel = initMs($('#nzh-type'), Object.values(NZ_TYPES), $('[data-nzh-type-label]'), 'Изменяемое поле');
  let nzHistCtx = null, nzhFiltered = [], nzhPage = 1;
  const renderNzPage = () => {
    const pages = Math.max(1, Math.ceil(nzhFiltered.length / 10));
    nzhPage = Math.min(nzhPage, pages);
    const slice = nzhFiltered.slice((nzhPage - 1) * 10, nzhPage * 10);
    $('[data-nzh-list]').innerHTML = slice.length
      ? slice.map(x => `<tr><td class="mono">${x.dt}</td><td>${NZ_STATES[x.state]}</td><td>${NZ_TYPES[x.type]}</td><td class="mono">${esc(x.value)}</td></tr>`).join('')
      : '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);font-size:13px;padding:16px 0">По выбранным фильтрам записей нет</td></tr>';
    $('[data-nzh-pager]').innerHTML = pages > 1
      ? `<button class="btn btn--ghost btn--xs" type="button" data-nzh-prev ${nzhPage === 1 ? 'disabled' : ''} aria-label="Предыдущая страница"><svg class="ico" aria-hidden="true"><use href="#i-chevron-left"/></svg></button><span class="mono muted" style="font-size:12px">${nzhPage} / ${pages}</span><button class="btn btn--ghost btn--xs" type="button" data-nzh-next ${nzhPage === pages ? 'disabled' : ''} aria-label="Следующая страница"><svg class="ico" aria-hidden="true"><use href="#i-chevron-right"/></svg></button>`
      : '';
  };
  const applyNzHist = () => {
    if (!nzHistCtx) return;
    const from = $('[data-nzh-from]').value ? new Date(`${$('[data-nzh-from]').value}T00:00:00`) : null;
    const to = $('[data-nzh-to]').value ? new Date(`${$('[data-nzh-to]').value}T23:59:59`) : null;
    const states = nzhStateSel.get(), types = nzhTypeSel.get();
    nzhFiltered = nzHistOf(nzHistCtx.idx).filter(x => {
      const t = parseDTl(x.dt);
      if (from && t < from) return false;
      if (to && t > to) return false;
      if (states.length && !states.includes(x.state)) return false;
      if (types.length && !types.includes(x.type)) return false;
      return true;
    });
    nzhPage = 1;
    renderNzPage();
  };
  $('[data-nzh-show]')?.addEventListener('click', applyNzHist);
  $('[data-nzh-pager]')?.addEventListener('click', e => {
    const p = e.target.closest('[data-nzh-prev], [data-nzh-next]');
    if (!p || p.disabled) return;
    nzhPage += p.hasAttribute('data-nzh-next') ? 1 : -1;
    renderNzPage();
  });

  /* ---------- Вкл/выкл сервиса: обязательный комментарий (ConfirmDialogMobileService) ---------- */
  let msvcToggleOff = false;
  $('#tgl-comment').addEventListener('input', e => { $('[data-tgl-submit]').disabled = !e.target.value.trim(); });
  $('#form-msvc-toggle').addEventListener('submit', e => {
    e.preventDefault();
    if (!SNC.validate(e.currentTarget)) return;
    const comment = $('#tgl-comment').value.trim();
    AZS.svcState[svc.id][s.id] = msvcToggleOff ? 1 : 6;
    histOf(svc.id).unshift({ at: nowDT(), text: msvcToggleOff ? 'Сервис включён' : 'Сервис отключён' });
    opsOf().unshift({ dt: nowDT(), key: 4, changes: `<b>${msvcToggleOff ? OPS_ACTIONS[1] : OPS_ACTIONS[0]}</b>: ${esc(svc.name)}`, comment, user: OPS_USERS[0] });
    SNC.dialog.close('dlg-msvc-toggle');
    renderSvc();
    SNC.toast({ type: 'ok', title: msvcToggleOff ? 'Сервис включён' : 'Сервис отключён', text: `${svc.name} · ${s.name}` });
  });

  /* ---------- Быстрые ссылки (перенос NavigationServicePoint) ---------- */
  const qnavMap = {
    hasp: `../admin/organization.html?org=${s.org}#t-hasp`,
    sp: `../admin/organization.html?org=${s.org}#t-azs`,
    mon: '../azs/monitoring.html'
  };
  $$('[data-qnav]').forEach(a => { a.href = qnavMap[a.dataset.qnav] || '#'; });
  $('[data-qnav="events"]')?.addEventListener('click', e => {
    e.preventDefault();
    history.replaceState(null, '', '#t-events');
    $('#t-events').click();
  });

  /* ---------- Налив на работающих колонках (имитация) ----------
     Цифры на дисплее идут, пока вкладка «ТРК» открыта; в режиме «меньше движения» — стоят. */
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (online && !REDUCED) setInterval(() => {
    if (document.hidden || $('#p-pumps').hidden) return;
    $$('.pump-card--info .pc-digits').forEach(t => {
      const v = Number(t.textContent.replace(',', '.')) + 0.07 + Math.random() * 0.05;
      t.textContent = (v > 60 ? 0 : v).toFixed(2).replace('.', ',');
    });
  }, 140);

  /* ---------- «На связи» тикает ---------- */
  if (online) setInterval(() => { seen = seen > 25 ? 0 : seen + 5; set('seen', ago(seen)); }, 5000);

  /* ---------- Статистика по точке (вкладка /azs/information/:shopKey/statistic) ---------- */
  (() => {
    const kpiBox = $('#to-stat-kpi'), barsBox = $('#to-stat-bars'), tbody = $('#to-stat-tbl tbody');
    if (!kpiBox || !barsBox || !tbody) return;
    const base = 120 + (s.id * 37) % 180;
    const bySvc = [
      { name: 'Яндекс.Заправки', cnt: Math.round(base * 0.52), ok: 96, lit: Math.round(base * 14.2), sum: Math.round(base * 820) },
      { name: 'Тинькофф Топливо', cnt: Math.round(base * 0.28), ok: 94, lit: Math.round(base * 7.6), sum: Math.round(base * 445) },
      { name: 'СберЗаправки', cnt: Math.round(base * 0.14), ok: 91, lit: Math.round(base * 3.9), sum: Math.round(base * 226) },
      { name: 'Benzuber', cnt: Math.max(4, Math.round(base * 0.06)), ok: 89, lit: Math.round(base * 1.8), sum: Math.round(base * 105) }
    ];
    const totCnt = bySvc.reduce((a, x) => a + x.cnt, 0);
    const totLit = bySvc.reduce((a, x) => a + x.lit, 0);
    const totSum = bySvc.reduce((a, x) => a + x.sum, 0);
    kpiBox.innerHTML = [
      ['Заявок за 30 дней', nf.format(totCnt), 'st--info', 'мобильные сервисы'],
      ['Успешных', '94,8%', 'st--ok', 'проблемных ' + Math.max(1, Math.round(totCnt * 0.02))],
      ['Отпущено топлива', `${nf.format(totLit)} л`, 'st--plain', 'через приложения'],
      ['Сумма реализации', `${nf.format(totSum)} ₽`, 'st--plain', 'с учётом скидок']
    ].map(([k, v, cls, sub]) => `<div class="panel"><div class="panel__body" style="padding:14px 16px"><div class="muted" style="font-size:12px">${k}</div><div class="mono" style="font-size:20px;font-weight:700;margin:4px 0">${v}</div><span class="st ${cls}">${sub}</span></div></div>`).join('');
    barsBox.innerHTML = bySvc.map(x => {
      const pct = Math.round((x.cnt / Math.max(1, totCnt)) * 100);
      return `<div style="display:grid;grid-template-columns:160px 1fr 70px;align-items:center;gap:10px;font-size:13px">
        <span>${esc(x.name)}</span>
        <div style="height:10px;background:var(--bg-soft,#F1F3F6);border-radius:999px;overflow:hidden"><div style="height:100%;width:${pct}%;background:var(--accent,#D32F2F);border-radius:999px"></div></div>
        <span class="mono muted" style="text-align:right">${pct}% · ${x.cnt}</span>
      </div>`;
    }).join('');
    tbody.innerHTML = bySvc.map(x => `<tr><td>${esc(x.name)}</td><td class="num-cell mono">${x.cnt}</td><td class="num-cell mono">${x.ok}%</td><td class="num-cell mono">${nf.format(x.lit)}</td><td class="num-cell mono">${nf.format(x.sum)}</td></tr>`).join('');
    $('#to-stat-full').href = `statistic.html?to=${s.id}`;
  })();

  // Открыть вкладку по якорю (#t-ops и т. п.)
  const tab = location.hash && $(`${location.hash}[role="tab"]`);
  if (tab) tab.click();
})();
