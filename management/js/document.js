/* =========================================================
   СНК · Карточка документа склада (office/warehouse/document.html).
   Боевая модель HeaderTableDocument: поля шапки по типу документа,
   товарная часть с НДС, Провести/Сохранить/Копировать/Печать
   (Провести и Копировать — только черновик). ?doc=ID | ?doc=new&kind=…&of=ID.
   «Сегодня» прототипа — 30.09.2026.
   ========================================================= */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const SNC = window.SNC, W = window.SNC_WAREHOUSE, D = window.SNC_DEMO;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money2 = n => Number(n).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const TODAY = '30.09.2026';
  const d2i = s => s.split('-').reverse().join('.');   // 2026-09-30 → 30.09.2026
  const i2d = s => s.split('.').reverse().join('-');   // 30.09.2026 → 2026-09-30

  const qs = new URLSearchParams(location.search);

  const KINDS = {
    requests:   { page: 'requests.html',    table: 5, title: 'Заявка на поставку ТМЦ',    nav: 'Заявки на поставку ТМЦ', pre: 'ЗП-', numLabel: 'Накладная/УПД',   fields: ['num', 'date', 'end', 'contractor', 'dest'] },
    invoices:   { page: 'invoices.html',    table: 6, title: 'Накладная на поставку ТМЦ', nav: 'Накладные ТМЦ',          pre: 'НК-', numLabel: 'Накладная/УПД',   fields: ['num', 'date', 'end', 'contractor', 'dest', 'contract', 'ttn'] },
    movements:  { page: 'movements.html',   table: 4, title: 'Перемещение ТМЦ',           nav: 'Перемещение ТМЦ',        pre: 'ПМ-', numLabel: 'Номер',           fields: ['num', 'date', 'shift', 'sender', 'dest'] },
    writeoffs:  { page: 'write-offs.html',  table: 2, title: 'Списание ТМЦ',              nav: 'Списание ТМЦ',           pre: 'СП-', numLabel: 'Списание №',       fields: ['num', 'date', 'dest', 'priceType'] },
    postings:   { page: 'postings.html',    table: 3, title: 'Оприходование ТМЦ',         nav: 'Оприходование ТМЦ',      pre: 'ОП-', numLabel: 'Оприходование №', fields: ['num', 'date', 'dest'] },
    pricelists: { page: 'price-lists.html', table: 1, title: 'Прайс-лист',                nav: 'Прайс-листы',            pre: 'ПЛ-', numLabel: 'Номер документа',  fields: ['num', 'date', 'start', 'end', 'dest'] }
  };

  /* Поставки карточки не имеют — боевой журнал TableSupplies без создания */
  let kind = qs.get('kind') || (W.docs.find(d => d.id === Number(qs.get('doc'))) || {}).kind;
  if (kind === 'orders') { location.replace('orders.html'); return; }
  let K = KINDS[kind];
  if (!K) { location.replace('requests.html'); return; }

  const stChip = code => { const s = W.ST[code]; return `<span class="st st--${s.cls}">${s.label}</span>`; };
  const unitName = u => u === 1 ? 'кг' : 'шт.';
  const shopName = id => W.shopByStation(id);
  const senderName = v => v === 'STORE' ? W.STORE : shopName(v);

  const autoNum = () => {
    const nums = W.docs.filter(d => d.kind === kind).map(d => d.num);
    let max = 0;
    nums.forEach(n => { const m = n.match(/(\d+)(?:-К)?$/); if (m) max = Math.max(max, Number(m[1])); });
    return K.pre + String(max + 1).padStart(5, '0');
  };
  const nextId = () => Math.max(...W.docs.map(d => d.id)) + 1;

  /* ---------- Состояние карточки ---------- */
  const basis = qs.has('of') ? W.docs.find(d => d.id === Number(qs.get('of'))) : null;
  let doc;
  const id = Number(qs.get('doc'));
  if (id && W.docs.some(d => d.id === id)) {
    doc = W.docs.find(d => d.id === id);
    kind = doc.kind; K = KINDS[kind];
  } else {
    const ctxId = qs.has('org') ? Number(qs.get('org')) : (SNC.org.id || 0) || 1;
    doc = {
      id: nextId(), kind, table: K.table, org: ctxId, state: 7,
      num: autoNum(), date: TODAY, end: '', start: '',
      contractor: basis ? basis.contractor : W.SUP[0],
      dest: basis ? basis.dest : (D.stations[0] || {}).id,
      sender: 'STORE', shift: basis ? basis.shift : '', contract: basis ? basis.contract : '', ttn: '',
      comment: basis ? `Создано на основании ${basis.num}` : '',
      items: basis ? JSON.parse(JSON.stringify(basis.items)) : [],
      parentId: basis ? basis.id : 0, rel: []
    };
  }

  const editable = () => doc.state === 7;
  const dis = () => editable() ? '' : ' disabled';

  /* ---------- Шапка: поля по типу документа ---------- */
  const fld = (label, inner, req) => `<div class="fld"><label class="fld__label">${label}${req ? '<span class="fld__req" aria-hidden="true">*</span>' : ''}</label>${inner}</div>`;
  const textIn = (id, val, req, ph) => `<input class="in" type="text" id="${id}" value="${esc(val)}"${req ? ' required' : ''}${dis()}${ph ? ` placeholder="${ph}"` : ''}>`;
  const dateIn = (id, val) => `<input class="in in--mono" type="date" id="${id}" value="${val ? i2d(val) : ''}"${dis()}>`;
  const numIn = (id, val) => `<input class="in in--mono" type="number" id="${id}" value="${esc(val)}" min="1" step="1"${dis()}>`;
  const optsHtml = (opts, cur, anyLabel) => `<select class="in" id="${opts.id}"${dis()}>${anyLabel ? `<option value="">${anyLabel}</option>` : ''}${opts.items.map(o => `<option value="${esc(o.v)}"${String(o.v) === String(cur) ? ' selected' : ''}>${esc(o.t)}</option>`).join('')}</select>`;

  const headField = f => {
    switch (f) {
      case 'num': return fld(K.numLabel, textIn('d-num', doc.num, true), true);
      case 'date': return fld('Дата', dateIn('d-date', doc.date), true);
      case 'start': return fld('Дата старта', dateIn('d-start', doc.start));
      case 'end': return fld('Срок действия', dateIn('d-end', doc.end));
      case 'contractor': return fld('Поставщик', optsHtml({ id: 'd-contractor', items: W.SUP.map(s => ({ v: s, t: s })) }, doc.contractor), true);
      case 'dest': return fld('Получатель', optsHtml({ id: 'd-dest', items: D.stations.map(s => ({ v: s.id, t: `${s.name} · ${s.city}` })) }, doc.dest), true);
      case 'sender': return fld('Отправитель', optsHtml({ id: 'd-sender', items: [{ v: 'STORE', t: W.STORE }].concat(D.stations.map(s => ({ v: s.id, t: `${s.name} · ${s.city}` }))) }, doc.sender));
      case 'shift': return fld('Номер смены', numIn('d-shift', doc.shift || ''));
      case 'contract': return fld('Договор', `<div style="display:flex;gap:6px">${textIn('d-contract', doc.contract || '', false, '17-Д/2025')}${editable() ? '<button class="btn btn--outline btn--sm" type="button" data-ctr-pick title="Выбрать договор контрагента">Выбрать</button>' : ''}</div>`);
      case 'ttn': return fld('Номер поставки', textIn('d-ttn', doc.ttn || ''), false, 'ПС-2031');
      case 'priceType': return `<div class="fld"><span class="fld__label">Тип цены списания</span>
          <label class="radio"><input type="radio" name="d-price-type" value="0"${Number(doc.priceType) === 0 ? ' checked' : ''}${dis()}><span class="radio__dot" aria-hidden="true"></span>Цена реализации</label>
          <label class="radio"><input type="radio" name="d-price-type" value="1"${Number(doc.priceType) === 1 ? ' checked' : ''}${dis()}><span class="radio__dot" aria-hidden="true"></span>Последняя цена поставщика</label></div>`;
      default: return '';
    }
  };

  const renderHead = () => { $('[data-head]').innerHTML = K.fields.map(headField).join(''); };

  /* ---------- Товарная часть ---------- */
  const tbody = $('#doc-lines tbody');
  const recalc = (it) => {
    it.sum = Math.round(it.qty * it.price * 100) / 100;
    it.vat = Math.round(it.sum * W.vatRate * 100) / 100;
    it.taxed = Math.round((it.sum + it.vat) * 100) / 100;
  };
  const renderLines = () => {
    addWrap.hidden = !editable();
    tbody.innerHTML = doc.items.map((it, i) => `<tr data-i="${i}">
        <td class="mono">${i + 1}</td>
        <td class="mono">${esc(it.code)}</td>
        <td>${esc(it.name)}</td>
        <td>${unitName(it.unit)}</td>
        <td><input class="in in--mono" type="number" data-qty="${i}" value="${it.qty}" min="0.01" step="any" ${dis()} aria-label="Количество: ${esc(it.name)}"></td>
        <td><input class="in in--mono" type="number" data-price="${i}" value="${it.price}" min="0" step="any" ${dis()} aria-label="Цена: ${esc(it.name)}"></td>
        <td class="num-cell" data-c="sum">${money2(it.sum)}</td>
        <td class="num-cell">20%</td>
        <td class="num-cell" data-c="vat">${money2(it.vat)}</td>
        <td class="num-cell" data-c="taxed">${money2(it.taxed)}</td>
        <td class="col-actions">${editable() ? `<button class="icon-btn icon-btn--sm" type="button" data-line-del="${i}" aria-label="Удалить строку: ${esc(it.name)}"><svg class="ico" aria-hidden="true"><use href="#i-trash"/></svg></button>` : ''}</td>
      </tr>`).join('');
    const totals = doc.items.reduce((a, it) => { a.sum += it.sum; a.vat += it.vat; a.taxed += it.taxed; return a; }, { sum: 0, vat: 0, taxed: 0 });
    $('[data-sum="sum"]').textContent = money2(totals.sum);
    $('[data-sum="vat"]').textContent = money2(totals.vat);
    $('[data-sum="taxed"]').textContent = money2(totals.taxed);
    $('[data-f="count"]').textContent = doc.items.length;
    $('[data-f="total"]').textContent = money2(totals.taxed);
  };

  /* Добавление товара из номенклатуры */
  const addWrap = $('[data-add]'), addSel = $('#add-good');
  addSel.innerHTML = W.GOODS.map(g => `<option value="${esc(g.code)}">${esc(g.code)} — ${esc(g.name)}</option>`).join('');
  $('[data-line-add]').addEventListener('click', () => {
    const g = W.GOODS.find(x => x.code === addSel.value);
    if (!g) return;
    const it = { code: g.code, name: g.name, unit: g.unit, qty: 1, price: g.price };
    recalc(it);
    doc.items.push(it);
    renderLines();
  });

  tbody.addEventListener('input', e => {
    const t = e.target;
    const i = t.dataset.qty ?? t.dataset.price;
    if (i === undefined) return;
    const it = doc.items[Number(i)];
    it.qty = Number(t.dataset.qty !== undefined ? t.value : it.qty) || 0;
    it.price = Number(t.dataset.price !== undefined ? t.value : it.price) || 0;
    recalc(it);
    renderLines();
    const inp = $(t.dataset.qty !== undefined ? `[data-qty="${i}"]` : `[data-price="${i}"]`);
    if (inp) inp.focus();
  });
  tbody.addEventListener('click', e => {
    const btn = e.target.closest('[data-line-del]');
    if (!btn) return;
    doc.items.splice(Number(btn.dataset.lineDel), 1);
    renderLines();
  });

  /* ---------- Шапка страницы: заголовок, статус, кнопки ---------- */
  const renderPhead = () => {
    $('[data-f="title"]').textContent = `${K.title} № ${doc.num}`;
    $('[data-f="date"]').textContent = doc.date ? `от ${doc.date}` : '';
    $('[data-f="state"]').innerHTML = stChip(doc.state);
    $('[data-f="number"]').textContent = doc.num;
    document.title = `${K.title} № ${doc.num} · Управление продуктами СНК`;

    const btn = (id, cls, icon, label, show) => show ? `<button class="btn ${cls} btn--sm" type="button" id="${id}"><svg class="ico" aria-hidden="true"><use href="#${icon}"/></svg><span>${label}</span></button>` : '';
    $('[data-actions]').innerHTML =
      btn('doc-accept', 'btn--primary', 'i-ok', 'Провести', editable()) +
      btn('doc-save', 'btn--outline', 'i-check', 'Сохранить', true) +
      btn('doc-copy', 'btn--ghost', 'i-copy', 'Копировать', editable()) +
      btn('doc-print', 'btn--ghost', 'i-report', 'Печать', true);

    $('#doc-accept')?.addEventListener('click', () => {
      SNC.confirm({
        title: `Провести ${esc(doc.num)}?`,
        sub: `${K.title} от ${doc.date}. После проведения документ станет доступен в журнале.`,
        items: ['Состояние: Черновик → Проведен', 'Товарная часть станет доступной только для чтения'],
        cta: 'Провести', icon: 'i-ok'
      }).then(ok => {
        if (!ok) return;
        doc.state = 2;
        renderPhead(); renderHead(); renderLines();
        SNC.toast({ type: 'ok', title: 'Документ проведён', text: `№ ${doc.num} от ${doc.date}` });
      });
    });
    $('#doc-save')?.addEventListener('click', () => {
      if (!SNC.validate($('#doc-form'))) return;
      const isNew = !W.docs.some(d => d.id === doc.id);
      if (isNew) W.docs.unshift(doc);
      syncFields();
      SNC.toast({ type: 'ok', title: isNew ? 'Документ создан' : 'Изменения сохранены', text: `№ ${doc.num} от ${doc.date}` });
    });
    $('#doc-copy')?.addEventListener('click', () => {
      const copy = JSON.parse(JSON.stringify(doc));
      copy.id = nextId();
      copy.num = doc.num.replace(/(\d+)(?:-К)?$/, m => String(Number(m) + 1).padStart(m.length, '0')) + '-К';
      copy.state = 7; copy.parentId = 0; copy.rel = [];
      W.docs.unshift(copy);
      doc = copy;
      history.replaceState(null, '', `document.html?doc=${copy.id}`);
      renderPhead(); renderHead(); renderLines();
      SNC.toast({ type: 'ok', title: 'Документ скопирован', text: `Создан черновик № ${copy.num}` });
    });
    $('#doc-print')?.addEventListener('click', () => {
      syncFields();
      const tot = doc.items.reduce((a, it) => a + it.taxed, 0);
      SNC.pdfPreview({
        title: `${K.title} № ${doc.num}`,
        sub: `от ${doc.date} · ${W.ST[doc.state]?.label || ''}`,
        fileName: `${doc.num.replace(/\s+/g, '_')}.pdf`,
        meta: [
          ['Организация / получатель', shopName(doc.dest)],
          ['Поставщик / отправитель', doc.contractor || senderName(doc.sender)],
          ['Договор', doc.contract || '—'],
          ['Итого с НДС', `${money2(tot)} ₽`]
        ],
        rows: [
          ['№', 'Артикул', 'Номенклатура', 'Кол-во', 'Цена, ₽', 'Сумма с НДС, ₽'],
          ...doc.items.map((it, i) => [i + 1, it.code, it.name, `${it.qty} ${unitName(it.unit)}`, money2(it.price), money2(it.taxed)])
        ],
        note: 'Печатная форма документа СНК-Офис сформирована для предпросмотра и печати.'
      });
    });
  };

  /* Поля шапки → состояние (после правок пользователем) */
  const syncFields = () => {
    if (!editable()) return;
    const v = id => { const el = $(id); return el ? el.value : undefined; };
    if ($('#d-num')) doc.num = v('#d-num') || doc.num;
    if ($('#d-date')) doc.date = v('#d-date') ? d2i(v('#d-date')) : doc.date;
    if ($('#d-start')) doc.start = v('#d-start') ? d2i(v('#d-start')) : '';
    if ($('#d-end')) doc.end = v('#d-end') ? d2i(v('#d-end')) : '';
    if ($('#d-contractor')) doc.contractor = v('#d-contractor') || doc.contractor;
    if ($('#d-dest')) doc.dest = Number(v('#d-dest')) || doc.dest;
    if ($('#d-sender')) doc.sender = v('#d-sender') === 'STORE' ? 'STORE' : Number(v('#d-sender'));
    if ($('#d-shift')) doc.shift = v('#d-shift') ? Number(v('#d-shift')) : '';
    if ($('#d-contract')) doc.contract = v('#d-contract') || '';
    if ($('#d-ttn')) doc.ttn = v('#d-ttn') || '';
    const pt = $('input[name="d-price-type"]:checked');
    if (pt) doc.priceType = Number(pt.value);
  };

  /* ---------- Баннер «создано на основании» ---------- */
  if (basis) {
    $('[data-banner]').innerHTML = `<div class="banner banner--info banner--top" role="status">
      <svg class="ico" aria-hidden="true"><use href="#i-info"/></svg>
      <div><b>${esc(K.title)} создаётся на основании:</b> ${esc(W.DOC_TITLE[basis.table])} № ${esc(basis.num)} от ${esc(basis.date)}. Товарная часть скопирована.</div>
    </div>`;
  }

  /* ---------- Сайдбар/крошки под журнал документа ---------- */
  $$('.sb__link[aria-current="page"]').forEach(a => a.removeAttribute('aria-current'));
  const sbLink = $(`.sb__link[href$="${K.page}"]`);
  if (sbLink) sbLink.setAttribute('aria-current', 'page');
  const crumbLink = $('.crumbs a[href*="warehouse/orders.html"]');
  if (crumbLink) { crumbLink.href = K.page; crumbLink.textContent = K.nav; }

  /* ---------- Выбор договора контрагента (#dlg-contracts) ---------- */
  const SUP_CONTRACTS = [
    { num: '17-Д/2025', date: '12.01.2025', sup: W.SUP[0], until: '31.12.2026', active: true },
    { num: '44-П/2026', date: '03.03.2026', sup: W.SUP[0], until: '31.12.2026', active: true },
    { num: '08-Д/2026', date: '15.02.2026', sup: W.SUP[1] || W.SUP[0], until: '31.12.2026', active: true },
    { num: '92-Д/2024', date: '01.09.2024', sup: W.SUP[2] || W.SUP[0], until: '01.09.2025', active: false }
  ];
  const renderContracts = (q = '') => {
    const f = q.trim().toLowerCase();
    const rows = SUP_CONTRACTS.filter(c => !f || `${c.num} ${c.sup}`.toLowerCase().includes(f));
    $('#ctr-tbl tbody').innerHTML = rows.map(c => `<tr style="cursor:pointer" data-ctr-num="${esc(c.num)}">
      <td class="mono"><b>${esc(c.num)}</b></td><td class="mono">${esc(c.date)}</td><td>${esc(c.sup)}</td><td class="mono">${esc(c.until)}</td>
      <td><span class="st ${c.active ? 'st--ok' : 'st--off'}">${c.active ? 'Действует' : 'Истёк'}</span></td>
    </tr>`).join('');
  };
  $('[data-head]').addEventListener('click', e => {
    if (!e.target.closest('[data-ctr-pick]')) return;
    $('#ctr-q').value = '';
    renderContracts();
    SNC.dialog.open('dlg-contracts');
  });
  $('#ctr-q')?.addEventListener('input', e => renderContracts(e.target.value));
  $('#ctr-tbl')?.addEventListener('click', e => {
    const tr = e.target.closest('[data-ctr-num]'); if (!tr) return;
    doc.contract = tr.dataset.ctrNum;
    if ($('#d-contract')) $('#d-contract').value = doc.contract;
    SNC.dialog.close('dlg-contracts');
    SNC.toast({ type: 'ok', title: 'Договор выбран', text: doc.contract });
  });

  /* ---------- Мультиподбор товаров (#dlg-resources) ---------- */
  const resChecked = new Map();
  const renderRes = (q = '') => {
    const f = q.trim().toLowerCase();
    const list = W.GOODS.filter(g => !f || `${g.code} ${g.name}`.toLowerCase().includes(f));
    $('#res-tbl tbody').innerHTML = list.map(g => {
      const checked = resChecked.has(g.code);
      const qty = resChecked.get(g.code) || 1;
      return `<tr>
        <td><input type="checkbox" data-res-cb="${esc(g.code)}"${checked ? ' checked' : ''}></td>
        <td class="mono">${esc(g.code)}</td>
        <td>${esc(g.name)}</td>
        <td class="num-cell mono">${money2(g.price)}</td>
        <td><input class="in in--mono" type="number" min="1" step="1" value="${qty}" data-res-qty="${esc(g.code)}" style="height:30px;padding:0 8px"></td>
      </tr>`;
    }).join('');
    $('#res-sel-cnt').textContent = `Выбрано: ${resChecked.size}`;
    $('#res-apply').disabled = resChecked.size === 0;
  };
  $('[data-res-open]')?.addEventListener('click', () => {
    resChecked.clear();
    $('#res-q').value = '';
    renderRes();
    SNC.dialog.open('dlg-resources');
  });
  $('#res-q')?.addEventListener('input', e => renderRes(e.target.value));
  $('#res-tbl')?.addEventListener('change', e => {
    const cb = e.target.closest('[data-res-cb]');
    if (cb) {
      const code = cb.dataset.resCb;
      const qInp = $(`[data-res-qty="${code}"]`);
      if (cb.checked) resChecked.set(code, Number(qInp?.value || 1) || 1);
      else resChecked.delete(code);
      $('#res-sel-cnt').textContent = `Выбрано: ${resChecked.size}`;
      $('#res-apply').disabled = resChecked.size === 0;
    }
    const qi = e.target.closest('[data-res-qty]');
    if (qi && resChecked.has(qi.dataset.resQty)) resChecked.set(qi.dataset.resQty, Number(qi.value || 1) || 1);
  });
  $('#res-apply')?.addEventListener('click', () => {
    let added = 0;
    resChecked.forEach((qty, code) => {
      const g = W.GOODS.find(x => x.code === code);
      if (!g) return;
      const it = { code: g.code, name: g.name, unit: g.unit, qty, price: g.price };
      recalc(it);
      doc.items.push(it);
      added++;
    });
    renderLines();
    SNC.dialog.close('dlg-resources');
    SNC.toast({ type: 'ok', title: 'Позиции добавлены', text: `Добавлено товаров: ${added}` });
  });

  /* ---------- Старт ---------- */
  renderPhead();
  renderHead();
  renderLines();
})();
