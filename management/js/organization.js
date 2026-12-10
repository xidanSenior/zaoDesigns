/* =========================================================
   СНК · Управление продуктами — карточка организации (Администрирование).
   ?org=<id>. Вкладки: сведения (реквизиты и история операций), договоры
   со спецификациями, лицензии, квоты по клиентам (партнёр), Hasp-ключи
   (активация мастером из трёх шагов, меню действий и история), точки
   обслуживания, перекодировка топлива, сервисы партнёров и сервисы
   партнёра, управление обновлениями, офисное ПО и внешние ТО. TODO: API.
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const D = window.SNC_DEMO, S = window.SNC_SITES, SNC = window.SNC, A = window.SNC_ADM;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nf = new Intl.NumberFormat('ru-RU');
  const ico = id => `<svg class="ico" aria-hidden="true"><use href="#${id}"/></svg>`;

  // без ?org — организация из переключателя в верхней панели
  const oid = Number(new URLSearchParams(location.search).get('org')) || Number(SNC.org.id) || 1;
  const X = (window.SNC_ORGS_EXTRA || {})[oid] || null;
  const org = D.ORGS_ALL.find(o => o.id === oid) || D.ORGS[0];
  const idx = D.ORGS_ALL.indexOf(org);
  const isClient = [1, 2].includes(org.type), isPartner = org.type === 4, isService = org.type === 3;

  /* ---------- Вкладки по типу организации — как правила маршрутов боевого приложения ----------
     клиент: всё, кроме «Сервисов партнёра»; партнёр: информация, договоры, пользователи,
     квоты по клиентам, сервисы партнёра; сервис: карточки нет — управление в «Справочнике сервисов». */
  const hideTab = id => { const t = $(`#t-${id}`); if (t) { t.hidden = true; $(`#p-${id}`).hidden = true; } };
  if (!isClient) { ['upd', 'lic', 'hasp', 'azs', 'soft', 'ext', 'fuel', 'svc'].forEach(hideTab); $('[data-dialog="dlg-activate"]').hidden = true; }
  else $('#t-psvc').hidden = true;
  if (isPartner) { $('#t-quota').hidden = false; $('#t-psvc').hidden = false; }
  if (isService) {
    ['info', 'contracts', 'users', 'quota'].forEach(hideTab);
    $('[data-f-href="newspec"]').hidden = true;
    $('.tabs').insertAdjacentHTML('beforebegin', `<div class="banner banner--info" role="status"><svg class="ico" aria-hidden="true"><use href="#i-info"/></svg><div class="banner__text">${esc(org.name)} — сервис<small>У сервисов нет договоров, точек и пользователей кабинета. Подключение и состояние сервиса — в справочнике сервисов.</small></div><a class="btn btn--outline btn--xs" href="catalogues.html">Справочник сервисов</a></div>`);
    $('.tabs').hidden = true;
  }
  const stations = D.stations.filter(s => s.org === org.id);
  const contracts = (window.SNC_CONTRACTS || []).filter(c => c.org === org.id);
  const lic = D.licenses.filter(l => l.org === org.id);
  const hasps = D.hasps.filter(h => h.org === org.id);
  const users = A.users.filter(u => u.org === org.id);
  document.title = `${org.name} · Карточка организации · Управление продуктами СНК`;
  $('.crumbs [aria-current]').textContent = org.name;

  const set = (k, v) => $$(`[data-f="${k}"]`).forEach(el => { el.textContent = v; });
  const inn = `70170000${String(idx + 1).padStart(2, '0')}`;
  set('name', org.name); set('inn', `ИНН ${inn} · ${D.ORG_TYPES[org.type]}`); set('since', ['2019', '2021', '2022', '2024'][idx] || '2024');
  set('stations', isClient ? stations.length : '—'); set('lic', isClient ? lic.reduce((a, l) => a + l.total, 0) : '—');
  $('[data-f-href="newspec"]').href = `contracts.html?org=${org.id}`;
  if (!contracts.length) $('[data-f-href="newspec"]').hidden = true; // спецификация — только к договору
  const count = (k, v) => { const el = $(`[data-count="${k}"]`); if (el) el.textContent = v; };
  count('contracts', contracts.length); count('users', users.length); count('azs', stations.length);

  const TODAY = '30.09.2026', NOW = `${TODAY} 13:40`;
  const isoRu = iso => { const [y, m, d] = String(iso || '').split('-'); return d ? `${d}.${m}.${y}` : '—'; };

  /* ---------- Информация: реквизиты, настройки, партнёры и история операций ---------- */
  const req = X || {
    full: org.name, inn, kpp: `7017010${String(idx + 1).padStart(2, '0')}`, ogrn: '—', opf: D.ORG_TYPES[org.type],
    supportDate: null, comment: '', nats: true, lic: true,
    ops: [{ date: NOW, type: 'Создание', changes: ['Нет изменений'], comment: '', user: 'И. Петров' }]
  };
  const addrOf = a => a ? `${a.index || ''}, ${a.country}, г. ${a.city}, ${a.street}, д. ${a.house}` : 'совпадает с юридическим';
  const isoToday = '2026-09-30';
  const setSupportTag = () => $$('[data-f="support-tag"]').forEach(el => {
    const [cls, label] = !req.supportDate ? ['st--off', 'Не задано']
      : new Date(req.supportDate) >= new Date(isoToday) ? ['st--ok', 'В работе'] : ['st--warn', 'Окончено'];
    el.className = `st ${cls}`; el.textContent = label;
  });
  set('support', req.supportDate ? isoRu(req.supportDate) : 'не задано');
  setSupportTag();
  set('comment', req.comment || 'нет комментария');
  const comBtn = $('[data-pop="pop-comment"]');
  if (comBtn) comBtn.classList.toggle('is-empty', !req.comment);
  $('[data-org-file="nats"]')?.toggleAttribute('hidden', !req.nats);
  $('[data-org-file="man"]')?.toggleAttribute('hidden', !req.lic);

  const renderInfo = () => {
    const bank = req.bank;
    const kv = [
      ['Полное название', esc(req.full || org.name)],
      ['ИНН / КПП', `<span class="mono">${req.inn || inn} / ${req.kpp || '—'}</span>`],
      ['ОГРН', `<span class="mono">${esc(req.ogrn || '—')}</span>`],
      ['Организационно-правовая форма', esc(req.opf || D.ORG_TYPES[org.type])],
      ['Юридический адрес', esc(req.city ? addrOf(req) : `634009, г. Томск, ул. Демонстрационная, ${10 + idx}`)],
      ['Фактический адрес', esc(req.factSame ? 'совпадает с юридическим' : addrOf(req.fact))],
      ['E-mail для уведомлений', `<span class="mono">${esc(req.email || `office@demo-oil.example`)}</span>`],
      ['Телефон', `<span class="mono">${esc(req.phone || '+7 (3822) 00-00-00')}</span>`],
      ['Банк', bank ? `${esc(bank.name)} · БИК <span class="mono">${esc(bank.bik)}</span><span class="cell-sub mono">р/с ${esc(bank.rs)} · к/с ${esc(bank.ks)}</span>` : '—'],
      ['Подписант', bank ? `${esc(bank.person)}<span class="cell-sub">на основании ${esc(bank.basis).toLowerCase()}</span>` : '—'],
      ['Номер в СНК', `<span class="mono">${esc(req.number || String(org.id))}</span>`],
      ['Эмитент', esc(req.issuerName || '—')],
      ['Валюта договоров', esc(req.currency || 'RUB')],
      ['Продукты', [...new Set(lic.map(l => l.product))].join(', ') || '—'],
      ...(isClient ? [['Точек обслуживания', `${stations.length}, в сети ${stations.filter(s => s.state === 1).length}`]] : [])
    ];
    $('#info-kv').innerHTML = kv.map(([k, v]) => `<div class="kv"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  };
  renderInfo();

  const opsRow = o => `<tr><td class="mono">${esc(o.date)}<span class="cell-sub">${esc(o.user)}</span></td><td>${esc(o.type)}</td>
    <td>${(o.changes || []).map(esc).join('<span class="cell-sub">')}${o.changes && o.changes.length > 1 ? '</span>' : ''}${o.comment ? `<span class="cell-sub">${esc(o.comment)}</span>` : ''}</td></tr>`;
  const opsTable = (list, cap) => `<div class="dt__scroll"><table class="table"><caption class="sr-only">${cap}</caption>
    <thead><tr><th scope="col">Дата</th><th scope="col">Операция</th><th scope="col">Изменения</th></tr></thead>
    <tbody>${list.map(opsRow).join('')}</tbody></table></div>`;
  /* История операций организации: как в бою — Дата / Тип / Изменения / Комментарий / Пользователь,
     комментарий редактируется (кроме «Создание»). */
  const orgOpsRow = (o, i) => `<tr><td class="mono">${esc(o.date)}</td><td>${esc(o.type)}</td>
    <td>${(o.changes || []).map(esc).join('<span class="cell-sub">')}${o.changes && o.changes.length > 1 ? '</span>' : ''}</td>
    <td>${o.type === 'Создание' ? '<span class="muted">—</span>' : `<span style="display:inline-flex;align-items:center;gap:4px"><span${o.comment ? '' : ' class="muted"'} data-tip="${o.comment ? esc(o.comment) : 'Комментарий не изменялся'}">${o.comment ? esc(o.comment) : '—'}</span><button class="icon-btn icon-btn--sm" type="button" data-op-cmt="${i}" data-tip="Изменить комментарий" aria-label="Изменить комментарий операции">${ico('i-edit')}</button><button class="icon-btn icon-btn--sm" type="button" data-op-rev="${i}" data-tip="История правок комментария" aria-label="История правок комментария">${ico('i-history')}</button></span>`}</td>
    <td>${esc(o.user)}</td></tr>`;
  const orgOpsTable = list => `<div class="dt__scroll"><table class="table"><caption class="sr-only">История операций организации</caption>
    <thead><tr><th scope="col">Дата</th><th scope="col">Тип</th><th scope="col">Изменения</th><th scope="col">Комментарий</th><th scope="col">Пользователь</th></tr></thead>
    <tbody>${list.map(orgOpsRow).join('')}</tbody></table></div>`;
  const renderOps = () => { $('#org-ops').innerHTML = req.ops.length ? orgOpsTable(req.ops)
    : '<div class="empty"><div class="empty__title">Операций пока нет</div><p class="empty__text">Здесь появятся правки реквизитов, клиенты, лицензии и квоты.</p></div>'; };
  renderOps();
  const pushOp = (type, changes, comment = '') => {
    if (!X) return;
    window.SNC_ORGS_PUSH_OP(org.id, { date: NOW, type, changes, comment, user: 'И. Петров' });
    renderOps();
  };
  $('#org-ops').addEventListener('click', e => {
    const rev = e.target.closest('[data-op-rev]');
    if (rev) {
      const op = req.ops[Number(rev.dataset.opRev)]; if (!op) return;
      const list = op.revisions || (op.comment ? [{ date: op.date, user: op.user, before: '—', after: op.comment }] : []);
      SNC.openCommentRevisions({ title: 'История правок комментария', sub: `${op.type} · ${op.date}`, revisions: list });
      return;
    }
    const b = e.target.closest('[data-op-cmt]'); if (!b) return;
    const op = req.ops[Number(b.dataset.opCmt)]; if (!op) return;
    $('#dlg-oc-sub').textContent = `${op.type} · ${op.date}`;
    $('#oc-text').value = op.comment || '';
    $('#form-op-cmt').dataset.op = b.dataset.opCmt;
    SNC.dialog.open('dlg-op-cmt');
  });
  $('#form-op-cmt').addEventListener('submit', e => {
    e.preventDefault();
    const op = req.ops[Number($('#form-op-cmt').dataset.op)]; if (!op) return;
    const prev = op.comment || '';
    const next = $('#oc-text').value.trim();
    if (prev !== next) {
      op.revisions = [{ date: NOW, user: 'И. Петров', before: prev, after: next }, ...(op.revisions || [])];
      op.comment = next;
    }
    renderOps();
    SNC.dialog.close('dlg-op-cmt');
    SNC.toast({ type: 'ok', title: 'Комментарий сохранён', text: 'Ревизия добавлена в историю правок.' });
  });

  /* Закрытие поповеров кнопкой «Закрыть» (data-pop открыт по клику в app.js) */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-close-pop]'); if (!b) return;
    const pop = b.closest('.pop'); if (!pop) return;
    if (SNC.pop.current?.panel === pop) SNC.pop.close(false);
    else { pop.classList.remove('is-open'); $(`[data-pop="${pop.id}"]`)?.setAttribute('aria-expanded', 'false'); }
  });

  /* Поповер «Сопровождение до»: календарь + обязательное обоснование, «Сохранить» недоступна
     без обоснования и пока дата не изменилась. */
  const supForm = $('#form-support'), supSave = $('#sup-save');
  const supSync = () => { supSave.disabled = !$('#sup-why').value.trim() || $('#sup-date').value === (req.supportDate || ''); };
  $('[data-pop="pop-support"]').addEventListener('click', () => {
    $('#sup-date').value = req.supportDate || '';
    $('#sup-why').value = '';
    $$('.fld', supForm).forEach(f => { f.classList.remove('is-invalid'); const el = $('.fld__err', f); if (el) el.textContent = ''; });
    supSync();
  });
  $('#sup-date').addEventListener('input', supSync);
  $('#sup-why').addEventListener('input', supSync);
  $('#sup-today').addEventListener('click', () => { $('#sup-date').value = isoToday; supSync(); });
  supForm.addEventListener('submit', e => {
    e.preventDefault();
    if (!SNC.validate(supForm) || supSave.disabled) return;
    const v = $('#sup-date').value, old = req.supportDate || '';
    req.supportDate = v || null;
    pushOp('Сопровождение', [`Сопровождение до: ${old ? isoRu(old) : 'не задано'} → ${v ? isoRu(v) : 'не задано'}`], $('#sup-why').value.trim());
    set('support', v ? isoRu(v) : 'не задано');
    setSupportTag();
    if (SNC.pop.current?.panel === supForm.closest('.pop')) SNC.pop.close(false);
    else { supForm.closest('.pop').classList.remove('is-open'); $('[data-pop="pop-support"]')?.setAttribute('aria-expanded', 'false'); }
    SNC.toast({ type: 'ok', title: 'Изменения сохранены', text: 'Дата сопровождения обновлена.' });
  });

  /* Поповер комментария организации */
  const cmtForm = $('#form-comment');
  $('[data-pop="pop-comment"]').addEventListener('click', () => { $('#cmt-new').value = req.comment || ''; });
  cmtForm.addEventListener('submit', e => {
    e.preventDefault();
    const v = $('#cmt-new').value.trim();
    if (SNC.pop.current?.panel === cmtForm.closest('.pop')) SNC.pop.close(false);
    else { cmtForm.closest('.pop').classList.remove('is-open'); $('[data-pop="pop-comment"]')?.setAttribute('aria-expanded', 'false'); }
    if (v === (req.comment || '')) return;
    const old = req.comment || '';
    req.comment = v;
    pushOp('Комментарий', [`Комментарий: ${old || '—'} → ${v || '—'}`]);
    set('comment', v || 'нет комментария');
    comBtn?.classList.toggle('is-empty', !v);
    SNC.toast({ type: 'ok', title: 'Изменения сохранены', text: 'Комментарий организации обновлён.' });
  });

  /* Тумблеры «Настройки»: смена — только через подтверждение, как в бою */
  const SET_LABEL = { soft: 'Обновление ПО', lic: 'Обновление лицензий', nats: 'Настройки NATS', visible: 'Видимость' };
  const licRow = $('[data-lic-row]');
  if (licRow && isPartner) licRow.hidden = true;
  $$('[data-set]').forEach(c => {
    const k = c.dataset.set;
    c.checked = !!req[k];
    c.addEventListener('change', async () => {
      const on = c.checked, old = !on;
      if (!await SNC.confirm({ title: `Вы хотите ${on ? 'включить' : 'выключить'} «${SET_LABEL[k]}»?`, sub: org.name, icon: 'i-info', cta: on ? 'Включить' : 'Выключить' })) { c.checked = old; return; }
      req[k] = on;
      pushOp('Настройки', [`${SET_LABEL[k]}: ${old ? 'включили' : 'выключили'} → ${on ? 'включили' : 'выключили'}`]);
      if (k === 'nats') $('[data-org-file="nats"]')?.toggleAttribute('hidden', !on);
      if (k === 'lic') $('[data-org-file="man"]')?.toggleAttribute('hidden', !on);
      SNC.toast({ type: 'ok', title: 'Изменения сохранены', text: `${SET_LABEL[k]}: ${on ? 'включено' : 'выключено'}.` });
    });
  });

  /* Партнеры клиента: бейджи с первой буквой и состоянием сервиса партнёра */
  const SVC_BADGE = { 1: ['Включен', 'ok'], 2: ['Выключен', 'err'], 3: ['Не синхронизирован с ПЦ', 'warn'] };
  const svcStatusOf = pid => { const r = (window.SNC_ORG_SERVICES || {})[org.id]?.find(x => x.partnerId === pid); return r ? r.status : 3; };
  const fsPartners = $('#fs-partners'), fsFeatures = $('#fs-features'), fsClients = $('#fs-clients');
  if (fsPartners && isPartner) fsPartners.hidden = true;
  const renderPartners = () => {
    if (!fsPartners) return;
    const list = req.partners || [];
    fsPartners.hidden = !list.length;
    $('#org-partners').innerHTML = list.map(p => {
      const [label, sev] = SVC_BADGE[svcStatusOf(p.id)];
      return `<button class="st st--${sev}" type="button" data-partner="${p.id}" data-tip="${esc(p.name)} (${label})"><b style="font-weight:700;margin-right:6px">${esc((p.name || '?')[0])}</b>${esc(p.name)}</button>`;
    }).join('');
  };
  renderPartners();
  $('#org-partners')?.addEventListener('click', e => {
    const b = e.target.closest('[data-partner]'); if (!b) return;
    location.href = `organization.html?org=${b.dataset.partner}`;
  });

  /* У партнёра: распространяемые лицензии (теги + карандаш) и таблица клиентов */
  const FEATURE_POOL = ['Демо-Заправка (мобильное приложение)', 'СНК-ВС ПЦ', 'Пример-Pay (мобильное приложение)'];
  if (isPartner) {
    fsFeatures.hidden = false;
    fsClients.hidden = false;
    if (!req.clients) {
      const seen = new Set();
      req.clients = (X.quotas || []).filter(q => !seen.has(q.client) && seen.add(q.client)).map(q => ({ id: q.client, name: q.clientName }));
    }
    const renderFeatures = () => {
      $('#org-features').innerHTML = `${(req.features || []).map(f => `<span class="chip">${esc(f.name)}</span>`).join('') || '<span class="muted">не заданы</span>'}<button class="icon-btn icon-btn--sm" type="button" data-ft-edit data-tip="Редактировать лицензии" aria-label="Редактировать распространяемые лицензии">${ico('i-edit')}</button>`;
    };
    const pcNum = c => (window.SNC_ORGS_EXTRA || {})[c.id]?.number || String(c.id);
    const renderClients = () => {
      $('#org-clients').innerHTML = `<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><label class="dt-search" style="flex:1"><span class="sr-only">Поиск по клиенту</span><svg class="ico" aria-hidden="true"><use href="#i-search"/></svg><input class="in" type="search" placeholder="Поиск по клиенту" data-cl-search></label><button class="icon-btn icon-btn--sm" type="button" data-cl-edit data-tip="Редактировать клиентов" aria-label="Редактировать клиентов">${ico('i-edit')}</button></div>
        <table class="table"><caption class="sr-only">Клиенты партнёра</caption><thead><tr><th scope="col">Наименование</th><th scope="col">Номер</th></tr></thead>
        <tbody>${(req.clients || []).map(c => `<tr data-cl-row="${esc(c.name.toLowerCase())}"><td class="cell-main"><a href="organization.html?org=${c.id}">${esc(c.name)}</a></td><td class="mono">${esc(pcNum(c))}</td></tr>`).join('') || '<tr><td colspan="2" class="muted">Клиентов нет</td></tr>'}</tbody></table>`;
    };
    renderFeatures();
    renderClients();
    $('#org-clients').addEventListener('input', e => {
      if (!e.target.closest('[data-cl-search]')) return;
      const q = e.target.value.trim().toLowerCase();
      $$('#org-clients tbody tr[data-cl-row]').forEach(tr => { tr.hidden = q && !tr.dataset.clRow.includes(q); });
    });
    $('#org-features').addEventListener('click', e => {
      if (!e.target.closest('[data-ft-edit]')) return;
      const quotaFeat = new Set((X.quotas || []).map(q => q.feature));
      $('#ft-list').innerHTML = FEATURE_POOL.map((name, i) => {
        const has = (req.features || []).some(f => f.name === name);
        return `<label class="cb"><input type="checkbox" value="${esc(name)}"${has ? ' checked' : ''}${quotaFeat.has(i) ? ' data-locked="1"' : ''}><span class="cb__box"><svg viewBox="0 0 12 12"><path class="cb__tick" d="M2.5 6.2l2.3 2.3L9.5 3.5"/><path class="cb__dash" d="M3 6h6"/></svg></span><span>${esc(name)}${quotaFeat.has(i) ? '<span class="cell-sub">по ней есть квоты</span>' : ''}</span></label>`;
      }).join('');
      SNC.dialog.open('dlg-features');
    });
    $('#ft-list').addEventListener('change', e => {
      const c = e.target;
      if (c.dataset.locked && !c.checked) { c.checked = true; SNC.toast({ type: 'warn', title: 'Лицензию не убрать', text: 'По ней уже распределены квоты клиентам.' }); }
    });
    $('#form-features').addEventListener('submit', e => {
      e.preventDefault();
      const keep = new Set($$('#ft-list input:checked').map(i => i.value));
      const oldF = req.features || [];
      req.features = FEATURE_POOL.filter(n => keep.has(n)).map(n => oldF.find(f => f.name === n) || { name: n, total: 0 });
      renderFeatures();
      SNC.dialog.close('dlg-features');
      SNC.toast({ type: 'ok', title: 'Изменения сохранены', text: 'Состав распространяемых лицензий обновлён.' });
    });
    $('#org-clients').addEventListener('click', e => {
      if (!e.target.closest('[data-cl-edit]')) return;
      $('#cl-list').innerHTML = D.ORGS.map(c => {
        const has = (req.clients || []).some(x => x.id === c.id);
        return `<label class="cb"><input type="checkbox" value="${c.id}"${has ? ' checked' : ''}><span class="cb__box"><svg viewBox="0 0 12 12"><path class="cb__tick" d="M2.5 6.2l2.3 2.3L9.5 3.5"/><path class="cb__dash" d="M3 6h6"/></svg></span><span>${esc(c.name)}</span></label>`;
      }).join('');
      SNC.dialog.open('dlg-clients');
    });
    $('#form-clients').addEventListener('submit', e => {
      e.preventDefault();
      const ids = $$('#cl-list input:checked').map(i => Number(i.value));
      req.clients = D.ORGS.filter(c => ids.includes(c.id)).map(c => ({ id: c.id, name: c.name }));
      renderClients();
      SNC.dialog.close('dlg-clients');
      SNC.toast({ type: 'ok', title: 'Изменения сохранены', text: 'Список клиентов партнёра обновлён.' });
    });
  }

  /* ---------- Форма «Редактировать организацию» — как AdminOrganizationsAddDialog в бою ---------- */
  const TYPE_TEXT = { 1: 'Агент', 2: 'Продавец', 4: 'Партнёр' }, TYPE_NUM = { 'Агент': 1, 'Продавец': 2, 'Партнёр': 4 };
  const orgForm = $('#form-org'), orgSave = $('#org-save');
  const FLD = ['issuerId', 'type', 'currency', 'opf', 'number', 'short', 'full', 'inn', 'ogrn', 'kpp', 'email', 'phone', 'country', 'region', 'city', 'street', 'house', 'index', 'fcountry', 'fregion', 'fcity', 'fstreet', 'fhouse', 'findex', 'bank', 'bik', 'rs', 'ks', 'person', 'basis', 'comment'];
  const fv = id => $(`#fo-${id}`).value.trim();
  const DIFF_LABEL = { issuerId: 'Эмитент', type: 'Тип', currency: 'Валюта', opf: 'ОПФ', number: 'Номер в СНК', short: 'Сокращенное наименование', full: 'Полное наименование', inn: 'ИНН', ogrn: 'ОГРН', kpp: 'КПП', email: 'E-mail', phone: 'Телефон', country: 'Юридический адрес: страна', region: 'Юридический адрес: регион', city: 'Юридический адрес: город', street: 'Юридический адрес: улица', house: 'Юридический адрес: дом', index: 'Юридический адрес: индекс', fcountry: 'Фактический адрес: страна', fregion: 'Фактический адрес: регион', fcity: 'Фактический адрес: город', fstreet: 'Фактический адрес: улица', fhouse: 'Фактический адрес: дом', findex: 'Фактический адрес: индекс', bank: 'Банк', bik: 'БИК', rs: 'Расчётный счёт', ks: 'Корреспондентский счёт', person: 'Подписант', basis: 'На основании', comment: 'Комментарий' };
  $('#fo-issuerId').insertAdjacentHTML('beforeend', (D.issuers || []).map((n, i) => `<option value="${500 + i}">${esc(n)}</option>`).join(''));
  let orgSnap = [];
  const fillOrgForm = () => {
    $('#fo-issuerId').value = req.issuerId ? String(req.issuerId) : '';
    $('#fo-type').value = TYPE_TEXT[org.type] || 'Агент';
    $('#fo-currency').value = req.currency || 'RUB';
    $('#fo-opf').value = req.opf || 'ООО';
    $('#fo-number').value = req.number || '';
    $('#fo-short').value = org.short || org.name;
    $('#fo-full').value = req.full || org.name;
    $('#fo-inn').value = req.inn || '';
    $('#fo-ogrn').value = req.ogrn === '—' ? '' : (req.ogrn || '');
    $('#fo-kpp').value = req.kpp || '';
    $('#fo-email').value = req.email || '';
    $('#fo-phone').value = req.phone || '';
    $('#fo-country').value = req.city ? (req.country || 'Россия') : 'Россия';
    $('#fo-region').value = req.region || '';
    $('#fo-city').value = req.city || '';
    $('#fo-street').value = req.street || '';
    $('#fo-house').value = req.house || '';
    $('#fo-index').value = req.index || '';
    $('#fo-factSame').checked = req.factSame !== false;
    const f = req.fact || {};
    $('#fo-fcountry').value = f.country || '';
    $('#fo-fregion').value = f.region || '';
    $('#fo-fcity').value = f.city || '';
    $('#fo-fstreet').value = f.street || '';
    $('#fo-fhouse').value = f.house || '';
    $('#fo-findex').value = f.index || '';
    $('#fo-bank').value = req.bank?.name || '';
    $('#fo-bik').value = req.bank?.bik || '';
    $('#fo-rs').value = req.bank?.rs || '';
    $('#fo-ks').value = req.bank?.ks || '';
    $('#fo-person').value = req.bank?.person || '';
    $('#fo-basis').value = req.bank?.basis || '';
    $('#fo-comment').value = req.comment || '';
    $('#fo-opcomment').value = '';
    $$('.fld', orgForm).forEach(fl => { fl.classList.remove('is-invalid'); const el = $('.fld__err', fl); if (el) el.textContent = ''; });
    orgSnap = FLD.map(id => $(`#fo-${id}`).value);
  };
  const orgReqOk = () => {
    const need = ['short', 'full', 'inn', 'country', 'city', 'street', 'house'];
    if (!$('#op-row').hidden && !$('#fo-opcomment').value.trim()) return false;
    return need.every(id => fv(id));
  };
  const orgPreview = () => {
    const s = fv('short'), opf = $('#fo-opf').value, num = fv('number'), city = fv('city');
    $('#org-preview').textContent = s ? (isPartner ? `${s} ${opf}` : `${s} ${opf}${num ? ` (ПЦ ${num}${city ? `, ${city}` : ''})` : city ? ` (${city})` : ''}`) : '';
  };
  const syncOrgForm = () => {
    $('#fld-kpp').hidden = $('#fo-opf').value === 'ИП';
    $('#fact-block').hidden = $('#fo-factSame').checked;
    $('#fo-issuerId').disabled = true;
    $('#fo-type').disabled = isPartner;
    $('#op-row').hidden = false;
    $('#da-warn').hidden = !$('#fo-inn').value.endsWith('3');
    orgPreview();
    orgSave.disabled = !(orgReqOk() && FLD.some((id, i) => $(`#fo-${id}`).value !== orgSnap[i]));
  };
  $('[data-org-edit]').addEventListener('click', () => {
    fillOrgForm();
    syncOrgForm();
    SNC.dialog.open('dlg-org');
    $('#fo-short').focus();
  });
  orgForm.addEventListener('input', syncOrgForm);
  $('#fo-factSame').addEventListener('change', syncOrgForm);
  $('#da-fill').addEventListener('click', async () => {
    const iv = $('#fo-inn').value.trim();
    const innFld = $('#fo-inn').closest('.fld');
    if (!/^\d{10}$|^\d{12}$/.test(iv)) {
      innFld.classList.add('is-invalid');
      const el = $('.fld__err', innFld);
      if (el) el.textContent = 'Введите ИНН (10 или 12 цифр) или ОГРН (13 или 15 цифр)';
      return;
    }
    if (!await SNC.confirm({ title: 'Заполнить реквизиты по ИНН?', sub: 'Все заполненные поля будут заменены!', icon: 'i-info', cta: 'Заполнить' })) return;
    const btn = $('#da-fill');
    btn.dataset.loading = 'true'; btn.insertAdjacentHTML('beforeend', '<span class="spinner" aria-hidden="true"></span>');
    setTimeout(() => {
      delete btn.dataset.loading; $('.spinner', btn)?.remove();
      const ip = iv.length === 12;
      $('#fo-opf').value = ip ? 'ИП' : 'ООО';
      $('#fo-short').value = ip ? 'ИП Заполненов' : 'ООО «Заполненная организация»';
      $('#fo-full').value = ip ? 'Индивидуальный предприниматель Заполненов З. З.' : 'Общество с ограниченной ответственностью «Заполненная организация»';
      $('#fo-ogrn').value = ip ? `31570000000${iv.slice(-4)}` : `105700000${iv.slice(-4)}`;
      $('#fo-kpp').value = ip ? '' : '701701001';
      $('#fo-email').value = 'info@demo-filled.example';
      $('#fo-phone').value = '+7 (3822) 00-00-00';
      $('#fo-country').value = 'Россия';
      $('#fo-region').value = 'Томская обл.';
      $('#fo-city').value = 'Томск';
      $('#fo-street').value = 'ул. Демонстрационная';
      $('#fo-house').value = '1';
      $('#fo-index').value = '634009';
      $('#fo-factSame').checked = true;
      $('#fo-bank').value = 'Демо-Банк';
      $('#fo-bik').value = '040702001';
      $('#fo-rs').value = '40702810900000000000';
      $('#fo-ks').value = '30101810900000000976';
      $('#fo-person').value = ip ? 'Заполненов З. З.' : 'Генеральный директор Иванов И. И.';
      $('#fo-basis').value = 'Устава';
      $('#da-warn').hidden = !iv.endsWith('3');
      syncOrgForm();
      SNC.toast({ type: 'ok', title: 'Реквизиты заполнены', text: 'Демо-данные из ЕГРЮЛ/ЕГРИП.' });
    }, 700);
  });
  orgForm.addEventListener('submit', e => {
    e.preventDefault();
    if (!SNC.validate(orgForm)) return;
    if (!$('#fo-opcomment').value.trim()) {
      const f = $('#fo-opcomment').closest('.fld');
      f.classList.add('is-invalid');
      const el = $('.fld__err', f);
      if (el) el.textContent = 'Укажите комментарий к операции';
      return;
    }
    if (orgSave.disabled) return;
    orgSave.dataset.loading = 'true'; orgSave.insertAdjacentHTML('beforeend', '<span class="spinner" aria-hidden="true"></span>');
    setTimeout(() => {
      delete orgSave.dataset.loading; $('.spinner', orgSave)?.remove();
      const diffs = [];
      FLD.forEach((id, i) => {
        const nv = $(`#fo-${id}`).value;
        if (nv !== orgSnap[i]) diffs.push(`${DIFF_LABEL[id]}: ${orgSnap[i].trim() || '—'} → ${nv.trim() || '—'}`);
      });
      const nt = TYPE_NUM[$('#fo-type').value];
      if (nt && nt !== org.type) org.type = nt;
      org.short = fv('short'); org.name = fv('short');
      const orgRow = D.ORGS.find(o => o.id === org.id);
      if (orgRow) { orgRow.name = fv('short'); orgRow.short = fv('short'); orgRow.type = org.type; }
      Object.assign(req, {
        full: fv('full'), inn: fv('inn'), kpp: fv('kpp'), ogrn: fv('ogrn') || '—', opf: $('#fo-opf').value,
        number: fv('number'), currency: $('#fo-currency').value, email: fv('email'), phone: fv('phone'),
        country: fv('country'), region: fv('region'), city: fv('city'), street: fv('street'), house: fv('house'), index: fv('index'),
        factSame: $('#fo-factSame').checked,
        fact: { country: fv('fcountry'), region: fv('fregion'), city: fv('fcity'), street: fv('fstreet'), house: fv('fhouse'), index: fv('findex') },
        bank: { name: fv('bank'), bik: fv('bik'), rs: fv('rs'), ks: fv('ks'), person: fv('person'), basis: fv('basis') },
        comment: fv('comment')
      });
      if (diffs.length) pushOp('Реквизиты', diffs, $('#fo-opcomment').value.trim());
      set('name', org.name);
      set('inn', `ИНН ${fv('inn') || inn} · ${D.ORG_TYPES[org.type]}`);
      document.title = `${org.name} · Карточка организации · Управление продуктами СНК`;
      $('.crumbs [aria-current]').textContent = org.name;
      renderInfo();
      SNC.dialog.close('dlg-org');
      SNC.toast({ type: 'ok', title: 'Реквизиты организации сохранены' });
    }, 700);
  });
  $$('[data-org-file]').forEach(b => b.addEventListener('click', () => SNC.toast({
    type: 'ok',
    title: b.dataset.orgFile === 'nats' ? 'Файл настроек NATS скачан' : 'Файл лицензий для внешних ТО скачан',
    text: 'Положите файл в папку программы и перезапустите её.'
  })));

  /* ---------- Договоры и спецификации — компактное дерево поверх SNC_CONTRACTS ----------
     Полные действия (меню, дистрибуция, upload) — на странице «Договоры», туда ведут шапка и ссылки. */
  const CT_META = window.SNC_CONTRACT_META || {};
  const ctSum = sp => sp.items.reduce((s, i) => s + i.qty * i.price, 0);
  const renderContracts = () => {
    $('#contracts').innerHTML = `<div class="dt__bar"><p class="muted" style="font-size:13px;margin-right:auto">Спецификации определяют, какие лицензии и ключи входят в договор.</p>
        <a class="btn btn--outline btn--xs" href="contracts.html?org=${org.id}"><span>Открыть в «Договорах»</span></a></div>
      ${contracts.length ? `<div class="dt__scroll"><table class="table"><caption class="sr-only">Договоры организации</caption>
      <thead><tr><th class="col-expand" scope="col"><span class="sr-only">Спецификации</span></th><th scope="col">Договор</th><th scope="col">Предмет</th><th scope="col">Дата</th><th scope="col" class="num-cell">Спецификаций</th><th scope="col">Состояние</th></tr></thead>
      <tbody>${contracts.map((c, ci) => {
        const st = CT_META.CONTRACT_ST?.[c.state], tp = CT_META.CONTRACT_TYPE?.[c.type];
        const specs = c.specs.map(sp => `<a class="spec" href="specification.html?spec=${sp.id}"><span class="mono">№ ${esc(sp.number)}</span><span>${esc(CT_META.SPEC_TYPE?.[sp.type] || '')} · ${sp.startDate} — ${sp.endDate}${sp.duration ? ` · рассрочка ${sp.duration} мес.` : ''}</span><span class="mono">${nf.format(ctSum(sp))} ₽</span><span class="st st--${CT_META.SPEC_ST?.[sp.state]?.st || 'off'}">${CT_META.SPEC_ST?.[sp.state]?.label || ''}</span><svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></a>`).join('');
        return `<tr data-ct-row="${ci}"><td class="col-expand"><button class="row-toggle" type="button" aria-expanded="${ci === 0}" aria-label="Спецификации договора ${esc(c.number)}"><svg aria-hidden="true"><use href="#i-chevron-right"/></svg></button></td>
          <td class="cell-main mono">${esc(c.number)}</td><td>${esc(tp || '')}</td><td class="mono">${c.date}</td><td class="num-cell">${c.specs.length}</td><td><span class="st st--${st?.st || 'off'}">${st?.label || ''}</span></td></tr>
          <tr class="row-detail"${ci === 0 ? '' : ' hidden'}><td colspan="6"><div class="specs">${specs}
            <a class="spec--add" href="contracts.html?org=${org.id}"><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg><span>Добавить спецификацию</span></a>
          </div></td></tr>`;
      }).join('')}</tbody></table></div>` : ''}`;
  };
  renderContracts();
  $('#contracts').addEventListener('click', e => {
    const t = e.target.closest('.row-toggle'); if (!t) return;
    const open = t.getAttribute('aria-expanded') !== 'true';
    t.setAttribute('aria-expanded', String(open));
    t.closest('tr').nextElementSibling.hidden = !open;
  });

  /* ---------- Лицензии: агрегированная таблица по партиям ----------
     Группировка по (поставщик, лицензия); партии выбираются при действии, чтобы списание
     попало в журнал движения лицензий. «Менеджмент» — квоты СНК, «Партнёры» — чужие квоты. */
  const SUPPLIER_OWN = 'Менеджмент';
  const FEAT_NUM = { 'СНК-АЗС': 41, 'СНК-Офис': 42, 'Мобильные сервисы': 43 };
  const parts = (S.orgLicensePartitions || []).filter(p => p.org === org.id).map(p => ({ ...p }));
  const licUI = { source: 'all', feats: [], q: '' };
  const partAvail = p => p.total - p.used;
  const usableParts = (row, purpose) => row.partitions.filter(p => purpose === 'distribute' ? partAvail(p) > 0 : p.used > 0);
  const licRowsAll = () => {
    const map = new Map();
    for (const p of parts) {
      const supplier = p.source === 'own' ? SUPPLIER_OWN : p.partner;
      const key = `${supplier}|${p.feature}`;
      const row = map.get(key) || { supplier, feature: p.feature, num: FEAT_NUM[p.feature] || 0, source: p.source, total: 0, used: 0, partitions: [] };
      row.total += p.total; row.used += p.used; row.partitions.push(p);
      map.set(key, row);
    }
    return [...map.values()].sort((a, b) => a.supplier.localeCompare(b.supplier) || a.feature.localeCompare(b.feature));
  };
  const licTag = (v, cls) => `<span class="st st--plain st--${cls}">${v}</span>`;
  const renderLic = () => {
    const rows = licRowsAll().filter(r =>
      (licUI.source === 'all' || r.source === licUI.source)
      && (!licUI.feats.length || licUI.feats.includes(String(r.num)))
      && (!licUI.q || `${r.supplier} ${r.feature} ${r.num}`.toLowerCase().includes(licUI.q)));
    const groups = new Map();
    rows.forEach(r => { if (!groups.has(r.supplier)) groups.set(r.supplier, []); groups.get(r.supplier).push(r); });
    $('#lic').innerHTML = !rows.length ? '<div class="empty"><div class="empty__title">Нет доступных лицензий</div><p class="empty__text">Лицензии появятся после заключения договора или выделения квоты партнёром.</p></div>'
      : `<div class="dt__scroll"><table class="table"><caption class="sr-only">Лицензии организации</caption><thead><tr><th scope="col">Организация</th><th scope="col">Лицензия</th><th scope="col">Итого</th><th scope="col">Использовано</th><th scope="col">Доступно</th><th class="col-actions" scope="col">Действия</th></tr></thead>
      <tbody>${[...groups.entries()].map(([sup, list]) => list.map((r, i) => `<tr data-lic-row="${esc(r.feature)}|${esc(r.supplier)}">
        ${i === 0 ? `<td class="cell-main" rowspan="${list.length}">${esc(sup)}</td>` : ''}
        <td>${esc(r.feature)}<span class="cell-sub mono">№ ${r.num}</span></td>
        <td class="mono">${r.total}</td>
        <td>${licTag(r.used, 'warn')}</td>
        <td>${licTag(r.total - r.used, r.total - r.used > 0 ? 'ok' : 'off')}</td>
        <td class="col-actions">
          <button class="icon-btn icon-btn--sm" type="button" data-lic-hasps data-tip="Список Hasp-ключей лицензии" aria-label="Список Hasp-ключей лицензии ${esc(r.feature)} (${esc(sup)})"${usableParts(r, 'haspList').length ? '' : ' disabled'}>${ico('i-key')}</button>
          <button class="icon-btn icon-btn--sm" type="button" data-lic-dist data-tip="Распределить на HASP" aria-label="Распределить на HASP: лицензия ${esc(r.feature)} (${esc(sup)})"${usableParts(r, 'distribute').length ? '' : ' disabled'}>${ico('i-copies')}</button>
        </td></tr>`).join('')).join('')}</tbody></table></div>`;
  };
  renderLic();
  $('#lic-src').addEventListener('click', e => {
    const b = e.target.closest('[data-lic-src]');
    if (!b) return;
    licUI.source = b.dataset.licSrc;
    $$('#lic-src [data-lic-src]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    renderLic();
  });
  $('#p-lic .sel').addEventListener('change', e => { licUI.feats = e.detail ? e.detail.values : []; renderLic(); });
  $('#lic-q').addEventListener('input', e => { licUI.q = e.target.value.trim().toLowerCase(); renderLic(); });
  /* Контекст: строка + партия, ради которой открыт диалог. */
  let licCtx = null;
  const openLicPart = (row, list, purpose) => {
    const distribute = purpose === 'distribute';
    const partner = row.source === 'partner';
    $('#dlg-lp-t').textContent = 'Выбор партии лицензии';
    $('#dlg-lic-part [data-f="licp"]').textContent = `${row.feature} · ${row.supplier}`;
    $('#lp-hint').textContent = distribute
      ? `У лицензии «${row.feature}» доступно несколько партий. Списание привязано к конкретной партии и попадёт в журнал движения лицензий — выберите, откуда списать.`
      : `Ключи лицензии «${row.feature}» распределены из нескольких партий — выберите партию, ключи которой показать.`;
    $('#lp-spec-h').textContent = partner ? 'Партия' : 'Спецификация';
    $('#lp-contract-h').hidden = partner;
    $('#lp-valid-h').hidden = !list.some(p => p.valid);
    $('#lp-support-h').hidden = !list.some(p => p.support);
    $('#lp-count-h').textContent = distribute ? 'Доступно' : 'Использовано';
    $('#lp-rows').innerHTML = list.map(p => `<tr data-part="${p.id}">
      <td><label class="radio"><input type="radio" name="lic-part" value="${p.id}"><span class="radio__dot"></span><span class="sr-only">Партия ${esc(p.spec)}</span></label></td>
      <td class="cell-main">${esc(p.spec)}</td>
      ${partner ? '' : `<td>${esc(p.contract)}</td>`}
      ${p.valid ? `<td class="mono">${esc(p.valid)}</td>` : ''}
      ${p.support ? `<td class="mono">${esc(p.support)}</td>` : ''}
      <td>${licTag(distribute ? partAvail(p) : p.used, distribute ? 'ok' : 'warn')}</td></tr>`).join('');
    $('#lp-go').disabled = true;
    licCtx = { row, purpose };
    SNC.dialog.open('dlg-lic-part');
  };
  $('#lp-rows').addEventListener('change', e => {
    if (e.target.name !== 'lic-part') return;
    $$('#lp-rows tr').forEach(tr => tr.classList.toggle('is-selected', tr.contains(e.target)));
    $('#lp-go').disabled = false;
  });
  $('#lp-go').addEventListener('click', () => {
    const picked = Number($('#lp-rows input:checked')?.value);
    const part = licCtx.row.partitions.find(p => p.id === picked);
    if (!part) return;
    licCtx.part = part;
    SNC.dialog.close('dlg-lic-part');
    if (licCtx.purpose === 'distribute') openLicDist(licCtx.row, part); else openLicHasps(licCtx.row);
  });
  /* Лицензии, выведенные на ключе: плановые по типу ключа + распределённые вручную. */
  const chipList = h => [...haspFeat(h), ...(h.extraFeat || [])];
  const openLicDist = (row, part) => {
    const maxN = partAvail(part);
    $('#dlg-lic-dist [data-f="licd"]').textContent = row.feature;
    $('#licd-meta').innerHTML = `<div class="kv"><dt>Поставщик</dt><dd><span class="chip">${esc(row.supplier)}</span></dd></div>${row.source === 'own' ? `
      <div class="kv"><dt>Договор</dt><dd>${esc(part.contract)}</dd></div>
      <div class="kv"><dt>Спецификация</dt><dd>${esc(part.spec)}</dd></div>
      ${part.valid ? `<div class="kv"><dt>Действует до</dt><dd class="mono">${esc(part.valid)}</dd></div>` : ''}
      ${part.support ? `<div class="kv"><dt>Поддержка до</dt><dd class="mono">${esc(part.support)}</dd></div>` : ''}` : ''}`;
    $('#licd-help').dataset.max = maxN;
    $('#licd-help').textContent = `Для выбранного набора лицензий доступно для выбора не более ${maxN} HASP-ключей`;
    $('#licd-q').value = '';
    $('#licd-rows').innerHTML = hasps.map(h => `<tr data-ld-hasp="${h.id}">
      <td><label class="cb"><input type="checkbox" value="${h.id}"><span class="cb__box"><svg viewBox="0 0 12 12"><path class="cb__tick" d="M2.5 6.2l2.3 2.3L9.5 3.5"/><path class="cb__dash" d="M3 6h6"/></svg></span></label></td>
      <td class="mono">${esc(h.number)}</td>
      <td>${esc(h.kind)}</td>
      <td>${esc(h.stationName)}</td>
      <td>${chipRow(h)}</td></tr>`).join('');
    $('#ld-go').disabled = true;
    SNC.dialog.open('dlg-lic-dist');
  };
  const licdCount = () => $$('#licd-rows input:checked').length;
  $('#licd-rows').addEventListener('change', () => {
    const n = licdCount(), max = Number($('#licd-help').dataset.max || 0);
    $('#ld-go').disabled = !n || n > max;
    $('#licd-help').classList.toggle('is-over', n > max);
  });
  $('#licd-q').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    $$('#licd-rows tr').forEach(tr => { tr.hidden = q && !tr.textContent.toLowerCase().includes(q); });
  });
  $('#ld-go').addEventListener('click', () => {
    const { row, part } = { row: licCtx.row, part: licCtx.part };
    const ids = $$('#licd-rows input:checked').map(cb => Number(cb.value));
    part.used += ids.length;
    ids.forEach(id => { const h = hasps.find(x => x.id === id); if (h && !(h.extraFeat || []).includes(row.feature)) (h.extraFeat = h.extraFeat || []).push(row.feature); });
    SNC.dialog.close('dlg-lic-dist');
    renderLic();
    SNC.toast({ type: 'ok', title: 'Лицензии распределены', text: `${row.feature} · ${row.supplier}: ${ids.length} на ключи` });
  });
  const openLicHasps = row => {
    $('#dlg-lic-hasps [data-f="lich"]').textContent = `${row.feature} · ${row.supplier}`;
    $('#lh-q').value = '';
    const withFeat = hasps.filter(h => chipList(h).includes(row.feature));
    $('#lh-rows').innerHTML = withFeat.length ? withFeat.map(h => { const op = haspOps(h).at(-1); return `<tr>
      <td class="mono cell-main">${esc(h.number)}</td>
      <td>${esc(h.kind)}</td>
      <td>${esc(h.stationName)}</td>
      <td>${chipRow(h)}</td>
      <td class="mono">${esc(h.until)}</td>
      <td>${esc(op.t)}<span class="cell-sub mono">${op.d}</span></td></tr>`; }).join('')
      : '<tr><td colspan="6" class="muted">На ключах этой лицензии нет распределённых лицензий</td></tr>';
    SNC.dialog.open('dlg-lic-hasps');
  };
  $('#lh-q').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    $$('#lh-rows tr').forEach(tr => { tr.hidden = q && !tr.textContent.toLowerCase().includes(q); });
  });
  $('#lic').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-lic-row]');
    if (!tr || !e.target.closest('button')) return;
    const [feature, supplier] = tr.dataset.licRow.split('|');
    const row = licRowsAll().find(r => r.feature === feature && r.supplier === supplier);
    if (!row) return;
    const purpose = e.target.closest('[data-lic-dist]') ? 'distribute' : 'haspList';
    const us = usableParts(row, purpose);
    if (!us.length) return;
    if (us.length === 1) { licCtx = { row, part: us[0] }; if (purpose === 'distribute') openLicDist(row, us[0]); else openLicHasps(row); return; }
    openLicPart(row, us, purpose);
  });

  /* ---------- Hasp-ключи: лицензии на ключе, последняя операция, меню действий ----------
     Лицензии выводятся по типу ключа, операции — детерминированно по номеру ключа. */
  const hnum = h => Number(String(h.number).replace(/\D/g, '')) || 0;
  const haspFeat = h => h.st === 'warn' ? [] : h.kind === 'Сервер офиса' ? ['СНК-Офис']
    : ['СНК-АЗС', ...(hnum(h) % 3 === 0 ? ['Мобильные сервисы'] : [])];
  const haspDate = (h, k) => `${String((hnum(h) + k * 7) % 27 + 1).padStart(2, '0')}.${String((hnum(h) + k) % 9 + 1).padStart(2, '0')}.2026 ${String((hnum(h) + k) % 24).padStart(2, '0')}:${String((hnum(h) * 3 + k) % 60).padStart(2, '0')}`;
  const haspOps = h => {
    const list = [{ d: haspDate(h, 0), t: 'Создание', u: 'СНК' }];
    if (h.st === 'warn') list.push({ d: haspDate(h, 1), t: 'Запрос активации', u: 'И. Петров' });
    else {
      list.push({ d: haspDate(h, 1), t: 'Активация', u: 'И. Петров' });
      if (h.st === 'err') list.push({ d: haspDate(h, 2), t: 'Отмена лицензий', u: 'А. В. Смирнова' });
      if (hnum(h) % 4 === 1) list.push({ d: haspDate(h, 2), t: 'Синхронизация с Sentinel EMS', u: 'Система' });
    }
    return list;
  };
  const haspMenu = h => h.st === 'warn' ? 'hasp-warn' : h.st === 'err' ? 'hasp-err' : 'hasp-ok';
  const chipRow = h => chipList(h).map(f => `<span class="chip">${esc(f)}</span>`).join('') || '<span class="muted">—</span>';
  const lastOp = h => { const l = haspOps(h).at(-1); return `${esc(l.t)}<span class="cell-sub mono">${l.d}</span>`; };
  const haspUI = { place: '', states: new Set(), q: '' };
  const HASP_STATES = ['Активен', 'Требует активации', 'Блокирован', 'Отменен'];
  const haspVirt = h => hnum(h) % 7 === 0;
  const applyHaspFilter = () => {
    $$('#hasp tbody tr[data-hasp]').forEach(tr => {
      const h = hasps.find(x => x.number === tr.dataset.hasp);
      if (!h) return;
      const ok = (!haspUI.place || h.kind === haspUI.place)
        && (!haspUI.states.size || haspUI.states.has(h.state))
        && (!haspUI.q || tr.textContent.toLowerCase().includes(haspUI.q));
      tr.hidden = !ok;
    });
  };
  const renderHasp = () => {
    count('hasp', hasps.filter(h => h.st === 'warn').length || '');
    $('#hasp').innerHTML = hasps.length ? `<div class="dt__bar" style="position:relative"><label class="dt-search"><span class="sr-only">Поиск по номеру ключа</span><svg class="ico" aria-hidden="true"><use href="#i-search"/></svg><input class="in" type="search" placeholder="Номер ключа" data-hasp-search value="${esc(haspUI.q)}"></label>
      <select class="in" data-hasp-place aria-label="Фильтр по рабочему месту" style="height:32px;max-width:190px"><option value="">Все рабочие места</option><option${haspUI.place === 'Рабочее место АЗС' ? ' selected' : ''}>Рабочее место АЗС</option><option${haspUI.place === 'Сервер офиса' ? ' selected' : ''}>Сервер офиса</option></select>
      <span style="position:relative"><button class="btn btn--outline btn--xs" type="button" data-pop="pop-hasp-st" aria-haspopup="true" aria-expanded="false">Состояние${haspUI.states.size ? `: ${haspUI.states.size}` : ''}</button>
        <div class="pop pop--right" id="pop-hasp-st" style="min-width:230px"><div class="opts" role="group" aria-label="Состояния ключей">
          ${HASP_STATES.map(s => `<label class="opt" style="cursor:pointer"><span class="cb"><input type="checkbox" data-hasp-state="${s}"${haspUI.states.has(s) ? ' checked' : ''}><span class="cb__box"><svg viewBox="0 0 12 12"><path class="cb__tick" d="M2.5 6.2l2.3 2.3L9.5 3.5"/><path class="cb__dash" d="M3 6h6"/></svg></span></span>${s}</label>`).join('')}
          <div class="opt-sep" role="separator"></div>
          <button class="opt" type="button" data-hasp-stclear>Сбросить</button>
        </div></div></span>
      <p class="muted" style="font-size:13px;margin-right:auto">Ключи организации и лицензии на них.</p>
      <button class="btn btn--outline btn--xs" type="button" data-hasp-sync>${ico('i-update')}<span>Синхронизировать с Sentinel EMS</span></button></div>
      <div class="dt__scroll"><table class="table"><caption class="sr-only">Hasp-ключи организации</caption>
      <thead><tr><th colspan="3" scope="colgroup" style="text-align:center;border-right:1px solid var(--line)">Расположение</th><th rowspan="2" scope="col">Номер</th><th rowspan="2" scope="col">Статус</th><th rowspan="2" scope="col">Лицензии</th><th rowspan="2" scope="col">Действует до</th><th rowspan="2" scope="col">Последняя операция</th><th rowspan="2" class="col-actions" scope="col">Действия</th></tr>
      <tr><th scope="col">Тип</th><th scope="col">Рабочее место</th><th scope="col" style="border-right:1px solid var(--line)">Наименование</th></tr></thead>
      <tbody>${hasps.map(h => `<tr data-hasp="${h.number}"><td><span class="st st--plain">${haspVirt(h) ? 'Виртуальный' : 'Физический'}</span></td><td>${esc(h.kind)}</td><td class="cell-main">${h.station ? `<a href="../azs/information.html?to=${h.station}">${esc(h.stationName)}</a>` : '<span class="muted">не привязан</span>'}</td><td class="mono">${h.number}</td><td><span class="st st--${h.st}">${h.state}</span></td>
        <td>${chipRow(h)}</td><td class="mono">${h.st === 'warn' ? '—' : h.until}</td><td>${lastOp(h)}</td>
        <td class="col-actions"><button class="icon-btn icon-btn--sm" type="button" data-row-menu="${haspMenu(h)}" data-tip="Действия с ключом" aria-label="Действия с ключом ${h.number}"><svg class="ico" aria-hidden="true"><use href="#i-more"/></svg></button></td></tr>`).join('')}</tbody></table></div>
      <template data-row-menu-tpl="hasp-warn"><div class="opts" role="menu" aria-label="Действия с ключом">
        <button class="opt" role="menuitem" type="button" data-action="activate">Активировать</button>
        <button class="opt" role="menuitem" type="button" data-action="decline">Отклонить</button>
        <div class="opt-sep" role="separator"></div>
        <button class="opt" role="menuitem" type="button" data-action="history">История операций</button></div></template>
      <template data-row-menu-tpl="hasp-ok"><div class="opts" role="menu" aria-label="Действия с ключом">
        <button class="opt" role="menuitem" type="button" data-action="extend">Продлить</button>
        <button class="opt" role="menuitem" type="button" data-action="revoke">Отменить лицензии</button>
        <button class="opt" role="menuitem" type="button" data-action="sync">Синхронизировать</button>
        <div class="opt-sep" role="separator"></div>
        <button class="opt" role="menuitem" type="button" data-action="replace">Заменить Hasp-ключ</button>
        <button class="opt" role="menuitem" type="button" data-action="transfer">Передать в другую организацию</button>
        <button class="opt" role="menuitem" type="button" data-action="history">История операций</button></div></template>
      <template data-row-menu-tpl="hasp-err"><div class="opts" role="menu" aria-label="Действия с ключом">
        <button class="opt" role="menuitem" type="button" data-action="restore">Восстановить ключ</button>
        <button class="opt" role="menuitem" type="button" data-action="sync">Синхронизировать</button>
        <button class="opt" role="menuitem" type="button" data-action="replace">Заменить Hasp-ключ</button>
        <button class="opt" role="menuitem" type="button" data-action="transfer">Передать в другую организацию</button>
        <div class="opt-sep" role="separator"></div>
        <button class="opt" role="menuitem" type="button" data-action="delete">Удалить</button>
        <button class="opt" role="menuitem" type="button" data-action="history">История операций</button></div></template>`
      : '<div class="empty"><div class="empty__title">Ключей пока нет</div><p class="empty__text">Ключи появятся после подписания спецификации с лицензиями СНК-АЗС.</p></div>';
  };
  renderHasp();
  $('#hasp').addEventListener('input', e => {
    if (e.target.closest('[data-hasp-search]')) { haspUI.q = e.target.value.trim().toLowerCase(); applyHaspFilter(); }
  });
  $('#hasp').addEventListener('change', e => {
    if (e.target.closest('[data-hasp-place]')) { haspUI.place = e.target.value; applyHaspFilter(); }
    if (e.target.closest('[data-hasp-state]')) {
      const c = e.target;
      haspUI.states.has(c.dataset.haspState) === c.checked || (c.checked ? haspUI.states.add(c.dataset.haspState) : haspUI.states.delete(c.dataset.haspState));
      applyHaspFilter();
      const trig = $('#hasp [data-pop="pop-hasp-st"]');
      if (trig) trig.childNodes[0].textContent = `Состояние${haspUI.states.size ? `: ${haspUI.states.size}` : ''}`;
    }
  });
  $('#hasp').addEventListener('click', e => {
    if (e.target.closest('[data-hasp-stclear]')) {
      haspUI.states.clear();
      $$('#hasp [data-hasp-state]').forEach(c => { c.checked = false; });
      applyHaspFilter();
      const trig = $('#hasp [data-pop="pop-hasp-st"]');
      if (trig) trig.childNodes[0].textContent = 'Состояние';
    }
    if (e.target.closest('[data-hasp-sync]')) SNC.toast({ type: 'ok', title: 'Синхронизация с Sentinel EMS выполнена', text: 'Состояния всех ключей организации обновлены.' });
  });
  const updUntil = until => { const [d, m, y] = until.split('.'); return `${d}.${m}.${Number(y) + 1}`; };
  $('#hasp').addEventListener('rowmenu', async e => {
    const { action, row } = e.detail;
    const h = hasps.find(x => x.number === row.dataset.hasp); if (!h) return;
    const done = (type, title, text) => { renderHasp(); SNC.toast({ type, title, text }); };
    if (action === 'activate') openAct(h.number);
    if (action === 'decline') {
      if (!await SNC.confirm({ title: 'Отклонить ключ?', sub: `Hasp-ключ ${h.number}`, icon: 'i-key', cta: 'Отклонить', items: ['Ключ не привяжется к точке', 'Организация сможет запросить новый ключ'] })) return;
      const snap = { ...h }; Object.assign(h, { state: 'Отменен', st: 'off' });
      renderHasp(); SNC.toast({ type: 'ok', title: `Ключ ${h.number} отклонён`, action: { label: 'Вернуть', onClick: () => { Object.assign(h, snap); renderHasp(); } } });
    }
    if (action === 'extend') {
      if (!await SNC.confirm({ title: 'Продлить лицензии на ключе?', sub: `Hasp-ключ ${h.number} · ${haspFeat(h).join(', ')}`, icon: 'i-key', cta: 'Продлить', items: [`Срок действия продлится с ${h.until} до ${updUntil(h.until)}`, 'Количество лицензий не изменится', 'Операция попадёт в историю ключа'] })) return;
      const old = h.until; h.until = updUntil(h.until);
      renderHasp();
      const shopKey = h.station ? String(h.stationName).split('·')[1].trim() : 'OF';
      $('#hd-file span').textContent = `ТО_№${shopKey}_${h.number}.v2c`;
      SNC.dialog.open('dlg-hasp-done');
      SNC.toast({ type: 'ok', title: `Ключ ${h.number} продлён`, text: `Лицензии действуют до ${h.until}.` });
    }
    if (action === 'revoke') {
      if (!await SNC.confirm({ title: 'Отменить лицензии на ключе?', sub: `Hasp-ключ ${h.number}`, icon: 'i-warn', cta: 'Отменить лицензии', items: ['Лицензии вернутся в пул организации', 'Точка перестанет принимать оплату', 'Ключ останется в карточке со состоянием «Блокирован»'] })) return;
      const snap = { ...h }; Object.assign(h, { state: 'Блокирован', st: 'err' });
      renderHasp(); SNC.toast({ type: 'ok', title: 'Лицензии отменены', text: `Ключ ${h.number} блокирован.`, action: { label: 'Вернуть', onClick: () => { Object.assign(h, snap); renderHasp(); } } });
    }
    if (action === 'sync') SNC.toast({ type: 'ok', title: 'Синхронизация с Sentinel EMS выполнена', text: `Состояния ключа ${h.number} обновлены.` });
    if (action === 'replace') {
      curHasp = h;
      $('#dlg-hasp-replace [data-f="hasp"]').textContent = `Hasp-ключ ${h.number} · ${h.kind}`;
      $('#hr-ack').checked = false;
      $('#hr-go').disabled = true;
      SNC.dialog.open('dlg-hasp-replace');
    }
    if (action === 'transfer') {
      curHasp = h;
      $('#dlg-hasp-transfer [data-f="hasp"]').textContent = `Hasp-ключ ${h.number} · ${h.kind}`;
      $('#ht-org').innerHTML = '<option value="">Выберите</option>' + D.ORGS_ALL.filter(o => o.id !== org.id).map(o => `<option value="${o.id}">${esc(o.name)}</option>`).join('');
      $('#ht-org').value = '';
      $('#ht-plan-box').hidden = true;
      $('#ht-plan-list').innerHTML = '';
      SNC.dialog.open('dlg-hasp-transfer');
    }
    if (action === 'restore') {
      if (!await SNC.confirm({ title: 'Восстановить Hasp-ключ?', sub: `Hasp-ключ ${h.number}`, icon: 'i-refresh', cta: 'Восстановить', items: ['Состояние ключа вернётся в «Активен»', 'Операция будет записана в журнал HASP'] })) return;
      Object.assign(h, { state: 'Активен', st: 'ok' });
      renderHasp();
      SNC.toast({ type: 'ok', title: `Ключ ${h.number} восстановлен` });
    }
    if (action === 'delete') {
      if (!await SNC.confirm({ title: 'Удалить ключ?', sub: `Hasp-ключ ${h.number}`, icon: 'i-trash', cta: 'Удалить', items: ['Ключ пропадёт из карточки организации', 'Операцию можно восстановить из истории'] })) return;
      hasps.splice(hasps.indexOf(h), 1);
      renderHasp(); SNC.toast({ type: 'ok', title: `Ключ ${h.number} удалён`, action: { label: 'Вернуть', onClick: () => { hasps.unshift(h); renderHasp(); } } });
    }
    if (action === 'history') {
      $('#drw-hasp-sub').textContent = `Hasp-ключ ${h.number} · ${h.kind}`;
      const planEntry = { date: '18.08.2026 11:20', type: 'Передача ключа (план)', changes: [`Источник: ${org.name} → Получатель: ООО «Демо-Ойл»`, 'СНК-АЗС (1 шт.), Мобильные сервисы (1 шт.)'], comment: 'Перевод ТО между юрлицами', user: 'И. Петров' };
      $('#hasp-ops').innerHTML = opsTable([planEntry, ...haspOps(h).map(o => ({ date: o.d, type: o.t, changes: [], comment: '', user: o.u }))], `История ключа ${h.number}`);
      SNC.dialog.open('drawer-hasp-ops');
    }
  });

  /* ---------- Hasp: замена и передача ключа ---------- */
  let curHasp = null;
  $('#hr-ack').addEventListener('change', () => { $('#hr-go').disabled = !$('#hr-ack').checked; });
  $('#hr-go').addEventListener('click', () => {
    const h = curHasp; if (!h) return;
    const old = h.number;
    h.number = String(Number(old.replace(/\D/g, '')) + 11);
    renderHasp();
    SNC.dialog.close('dlg-hasp-replace');
    SNC.toast({ type: 'ok', title: 'Ключ заменён', text: `Лицензии перенесены на ключ ${h.number}, ключ ${old} аннулирован.` });
  });
  $('#ht-org').addEventListener('change', () => { $('#ht-plan-box').hidden = true; });
  $('#ht-plan').addEventListener('click', () => {
    const to = D.ORGS_ALL.find(o => o.id === Number($('#ht-org').value));
    if (!to) { SNC.toast({ type: 'info', title: 'Выберите организацию-получатель' }); return; }
    const feats = curHasp ? haspFeat(curHasp) : [];
    $('#ht-plan-list').innerHTML = feats.length
      ? feats.map(f => `<li>${esc(f)} — 1 шт.: спишется с «${esc(org.name)}», зачислится на «${esc(to.name)}».</li>`).join('')
      : '<li>Лицензий на ключе нет — передастся пустой ключ.</li>';
    $('#ht-plan-box').hidden = false;
  });
  $('#ht-go').addEventListener('click', () => {
    const h = curHasp, fld = $('#ht-org').closest('.fld');
    const to = D.ORGS_ALL.find(o => o.id === Number($('#ht-org').value));
    if (!to) { fld.classList.add('is-invalid'); $('.fld__err', fld).textContent = 'Выберите организацию-получатель'; return; }
    fld.classList.remove('is-invalid'); $('.fld__err', fld).textContent = '';
    hasps.splice(hasps.indexOf(h), 1);
    renderHasp();
    SNC.dialog.close('dlg-hasp-transfer');
    SNC.toast({ type: 'ok', title: 'Ключ передан', text: `Hasp-ключ ${h.number} передан организации ${to.name}.` });
  });

  /* ---------- Активация ключа ---------- */
  const dlg = $('#dlg-activate');
  const stepper = $('[data-stepper]', dlg);
  $('#act-keys').innerHTML = hasps.filter(h => h.st === 'warn').map(h => `<option value="${h.number}">`).join('');
  $('#act-to').insertAdjacentHTML('beforeend', stations.map(s => `<option value="${s.id}">${esc(s.name)} · ${s.code}${D.hasps.some(h => h.station === s.id) ? ' — уже есть ключ' : ''}</option>`).join(''));
  const openAct = key => {
    $('#act-key').value = key || ''; $('#act-to').value = '';
    $$('.fld', dlg).forEach(f => { f.classList.remove('is-invalid'); const e = $('.fld__err', f); if (e) e.textContent = ''; });
    stepper.snc.go(0);
    SNC.dialog.open('dlg-activate');
  };
  $('[data-dialog="dlg-activate"]').addEventListener('click', () => stepper.snc.go(0));
  stepper.addEventListener('click', e => {
    if (e.target.closest('[data-step-next]') && stepper.snc.step === 2) {
      const s = D.stations.find(x => x.id === Number($('#act-to').value));
      $('#act-summary').innerHTML = [['Ключ', `<span class="mono">${esc($('#act-key').value)}</span>`], ['Тип', $('input[name="act-kind"]:checked').value], ['Точка', s ? `${esc(s.name)} <span class="mono muted">${s.code}</span>` : '—'], ['Организация', esc(org.name)]].map(([k, v]) => `<div class="kv"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    }
    const fin = e.target.closest('[data-activate]');
    if (!fin) return;
    fin.dataset.loading = 'true'; fin.insertAdjacentHTML('beforeend', '<span class="spinner" aria-hidden="true"></span>');
    setTimeout(() => { // TODO: активация на сервере лицензирования
      delete fin.dataset.loading; $('.spinner', fin)?.remove();
      const num = $('#act-key').value.trim();
      const s = D.stations.find(x => x.id === Number($('#act-to').value));
      let h = hasps.find(x => x.number === num);
      if (!h) { h = { number: num, org: org.id }; hasps.unshift(h); }
      Object.assign(h, { station: s.id, stationName: `${s.name} · ${s.code}`, kind: $('input[name="act-kind"]:checked').value, state: 'Активен', st: 'ok', until: '30.09.2027' });
      renderHasp();
      SNC.dialog.close('dlg-activate');
      $('#t-hasp').click();
      const row = $(`tr[data-hasp="${num}"]`); row?.classList.add('is-changed');
      SNC.toast({ type: 'ok', title: `Ключ ${num} активирован`, text: `${s.name}. Лицензия действует до 30.09.2027.` });
    }, 900);
  });

  /* ---------- Пользователи: та же таблица, что в разделе «Пользователи», скоуп по организации.
     Действия: письмо активации, привилегии, точки обслуживания, правка, профиль, история, блокировка. ---------- */
  const uState = u => u.blocked ? ['Блокирован', 'err'] : u.needActivate ? ['Требует активации', 'warn'] : ['Активен', 'ok'];
  const uop = (type, comment, changes, failed) => ({ type, date: NOW, comment: comment || '', changes: changes || [], failed: !!failed, user: 'И. Петров' });
  const uch = (field, before, after) => ({ field, before, after });
  const findU = id => users.find(u => u.id === Number(id)) || A.users.find(u => u.id === Number(id));
  let uq = '';
  const renderUsers = () => {
    const s = uq.trim().toLowerCase();
    const rows = users.filter(u => !s || [u.login, u.email, u.fullName].some(v => String(v || '').toLowerCase().includes(s)));
    $('#u-body').innerHTML = rows.length ? rows.map(u => {
      const [st, cls] = uState(u);
      return `<tr data-u="${u.id}"><td class="cell-main">${esc(u.fullName || u.login)}<span class="cell-sub mono">${esc(u.login)}</span></td>` +
        `<td class="mono">${esc(u.email || '—')}</td><td>${A.ROLES[u.role]}</td>` +
        `<td><span class="st st--${cls}">${st}</span></td><td style="white-space:nowrap">${esc(u.updated)}</td>` +
        `<td class="col-actions"><button class="icon-btn icon-btn--sm" type="button" data-row-menu="u" data-tip="Действия с пользователем" aria-label="Действия с пользователем ${esc(u.login)}">${ico('i-more')}</button></td></tr>`;
    }).join('') : `<tr><td colspan="6" class="muted" style="text-align:center;padding:18px 0">${s ? 'Ничего не найдено' : 'Пользователей пока нет — добавьте сотрудника кнопкой «Добавить пользователя».'}</td></tr>`;
    count('users', users.length);
  };
  if (!isService) {
    $('#users').innerHTML = `<div class="dt__bar"><p class="muted" style="font-size:13px;margin-right:auto">Список пользователей</p>
      <button class="btn btn--outline btn--xs" type="button" id="u-add"><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg><span>Добавить пользователя</span></button><span class="dt__spacer"></span>
      <label class="in-wrap"><span class="sr-only">Поиск по пользователям</span><svg class="ico" aria-hidden="true"><use href="#i-search"/></svg><input class="in" type="search" id="u-q" placeholder="Логин, e-mail, ФИО"></label></div>
      <div class="dt__scroll"><table class="table"><caption class="sr-only">Пользователи организации</caption><thead><tr><th scope="col">Пользователь</th><th scope="col">E-mail</th><th scope="col">Роль</th><th scope="col">Состояние</th><th scope="col">Дата обновления</th><th class="col-actions2" scope="col">Действия</th></tr></thead><tbody id="u-body"></tbody></table></div>
      <template data-row-menu-tpl="u">
        <div class="opts" role="menu" aria-label="Действия с пользователем">
          <button class="opt" role="menuitem" type="button" data-action="mail"><svg class="ico" aria-hidden="true"><use href="#i-file"/></svg>Отправить письмо для активации</button>
          <button class="opt" role="menuitem" type="button" data-action="permissions"><svg class="ico" aria-hidden="true"><use href="#i-key"/></svg>Привилегии</button>
          <button class="opt" role="menuitem" type="button" data-action="poses"><svg class="ico" aria-hidden="true"><use href="#i-station"/></svg>Точки обслуживания</button>
          <div class="opt-sep" role="separator"></div>
          <button class="opt" role="menuitem" type="button" data-action="edit"><svg class="ico" aria-hidden="true"><use href="#i-edit"/></svg>Редактировать</button>
          <button class="opt" role="menuitem" type="button" data-action="profile"><svg class="ico" aria-hidden="true"><use href="#i-user"/></svg>Профиль</button>
          <button class="opt" role="menuitem" type="button" data-action="history"><svg class="ico" aria-hidden="true"><use href="#i-history"/></svg>История операций</button>
          <div class="opt-sep" role="separator"></div>
          <button class="opt" role="menuitem" type="button" data-action="block"><svg class="ico" aria-hidden="true"><use href="#i-lock"/></svg>Заблокировать</button>
          <button class="opt" role="menuitem" type="button" data-action="unblock"><svg class="ico" aria-hidden="true"><use href="#i-lock"/></svg>Разблокировать</button>
        </div>
      </template>`;
    renderUsers();
    $('#u-q').addEventListener('input', () => { uq = $('#u-q').value; renderUsers(); });
    $('#u-add').addEventListener('click', () => openUserForm(null));

    /* меню подстраивается под состояние пользователя (как на странице «Пользователи») */
    let menuDis = new Set();
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-row-menu="u"]');
      if (!btn) return;
      const panel = $('#row-menu-pop');
      if (!panel) return;
      const u = findU(btn.closest('tr').dataset.u);
      if (!u) return;
      menuDis = new Set();
      const mset = (act, show, dis) => {
        const el = panel.querySelector(`[data-action="${act}"]`);
        if (!el) return;
        el.hidden = !show;
        el.setAttribute('aria-disabled', String(!!dis));
        if (dis) menuDis.add(act);
      };
      const own = u.login === 'petrov';
      mset('mail', u.needActivate, u.blocked);
      mset('permissions', u.role !== 1, u.blocked);
      mset('poses', true, u.blocked);
      mset('edit', true, u.blocked);
      mset('profile', !u.needActivate && !u.blocked, false);
      mset('history', true, false);
      mset('block', !u.blocked, own);
      mset('unblock', u.blocked, own);
    }, true);

    /* подтверждение с обязательным комментарием (#dlg-u-cmt). Отмена/Esc → null */
    let uCmtResolve = null;
    $('#dlg-u-cmt').addEventListener('close', () => { if (uCmtResolve) { const r = uCmtResolve; uCmtResolve = null; r(null); } });
    const askUComment = ({ title, sub = '', cta = 'Подтвердить', icon = 'i-warn' }) => new Promise(resolve => {
      uCmtResolve = resolve;
      $('#ucm-ico use').setAttribute('href', '#' + icon);
      $('#ucm-t').textContent = title;
      $('#ucm-d').textContent = sub;
      $('#ucm-text').value = '';
      $('#ucm-cta').textContent = cta;
      SNC.dialog.open('dlg-u-cmt');
    });
    $('#form-u-cmt').addEventListener('submit', ev => {
      ev.preventDefault();
      if (!uCmtResolve) return;
      if (!SNC.validate($('#form-u-cmt'))) return;
      const r = uCmtResolve; uCmtResolve = null;
      SNC.dialog.close('dlg-u-cmt');
      r($('#ucm-text').value.trim());
    });

    /* история операций пользователя (#dlg-uhs) */
    const openUHist = u => {
      $('#uhs-t').textContent = 'История операций пользователя';
      $('#uhs-sub').textContent = `${u.login} · ${u.fullName || 'без ФИО'} · ${u.orgName}`;
      $('#uhs-body').innerHTML = u.ops.map(o => `<tr>
        <td style="white-space:nowrap">${esc(o.date)}</td>
        <td>${esc(o.type)}${o.failed ? ' <span class="st st--err">выполнено не полностью</span>' : ''}</td>
        <td>${o.changes && o.changes.length ? `<ul class="chg">${o.changes.map(c => `<li>${esc(c.field)}: ${esc(c.before)} → ${esc(c.after)}</li>`).join('')}</ul>` : '—'}</td>
        <td>${esc(o.comment || '—')}</td><td>${esc(o.user)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Операций нет</td></tr>';
      SNC.dialog.open('dlg-uhs');
    };

    /* регистрация / правка (#dlg-user): из карточки организация уже выбрана */
    let editU = null, uDirty = false;
    const syncUGo = () => { $('#u-go').disabled = !(uDirty && $('#u-role').value && $('#u-email').value.trim()); };
    const openUserForm = u => {
      editU = u || null;
      uDirty = false;
      $('#dlg-user-t').textContent = u ? 'Редактировать пользователя' : 'Регистрация пользователя';
      $('#u-role').value = u ? String(u.role) : '';
      $('#u-email').value = u ? (u.email || '') : '';
      $('#fld-u-org').hidden = true;
      $('#u-org').disabled = true;
      $('#u-hint-wrap').hidden = !!u && !u.needActivate;
      $('#u-go').disabled = true;
      SNC.dialog.open('dlg-user');
    };
    $('#form-user').addEventListener('input', () => { uDirty = true; syncUGo(); });
    $('#form-user').addEventListener('change', () => { uDirty = true; syncUGo(); });
    $('#form-user').addEventListener('submit', ev => {
      ev.preventDefault();
      if (!SNC.validate($('#form-user'))) return;
      const role = Number($('#u-role').value);
      const email = $('#u-email').value.trim();
      if (editU) {
        const changes = [];
        if (editU.role !== role) changes.push(uch('Уровень доступа', A.ROLES[editU.role], A.ROLES[role]));
        if ((editU.email || '') !== email) changes.push(uch('E-mail', editU.email || '—', email));
        editU.role = role;
        editU.email = email;
        editU.updated = NOW;
        editU.ops.unshift(uop('Редактирование пользователя', '', changes));
        SNC.dialog.close('dlg-user');
        renderUsers();
        SNC.toast({ type: 'ok', title: 'Пользователь отредактирован' });
      } else {
        const nid = Math.max(...A.users.map(x => x.id)) + 1;
        const issuer = (X && X.issuerId) || 500 + org.id, issuerName = (X && X.issuerName) || `ПЦ ${500 + org.id}`;
        const nu = {
          id: nid, issuer, issuerName, org: org.id, orgName: org.name,
          login: email.split('@')[0].replace(/[._-]+/g, '') || 'user' + nid,
          email, fullName: '', phone: '', role, blocked: false, needActivate: true, updated: NOW, poses: [], poseGroups: [],
          ops: [uop('Создание пользователя', '', [], true)]
        };
        nu.perms = role === 1 ? A.PERM_PRESETS.adminFull.slice()
          : (org.id === 1 || org.id === 2 ? A.PERM_PRESETS.operatorOffice.slice() : A.PERM_PRESETS.operatorAzs.slice());
        A.users.push(nu);
        users.push(nu);
        SNC.dialog.close('dlg-user');
        renderUsers();
        SNC.toast({ type: 'ok', title: 'Пользователь добавлен', text: 'Отправлено письмо для активации.' });
      }
      editU = null;
    });

    /* закреплённые точки обслуживания (#dlg-poses): группы заменяют отдельные точки */
    let plU = null, plGroups = new Set(), plPoses = new Set(), plInitG = '', plInitS = '';
    const orgStations = () => D.stations.filter(s => s.org === plU.org);
    const plSetTab = tab => {
      $('#pl-tab-g').setAttribute('aria-selected', String(tab === 'g'));
      $('#pl-tab-s').setAttribute('aria-selected', String(tab === 's'));
      $('#pl-pane-g').hidden = tab !== 'g';
      $('#pl-pane-s').hidden = tab !== 's';
    };
    $('#pl-tab-g').addEventListener('click', () => plSetTab('g'));
    $('#pl-tab-s').addEventListener('click', () => plSetTab('s'));
    const plural = n => { const m = n % 10, h = n % 100; return h >= 11 && h <= 14 ? 'точек' : m === 1 ? 'точка' : m >= 2 && m <= 4 ? 'точки' : 'точек'; };
    const plRender = () => {
      const gq = $('#pl-g-avail-q').value.trim().toLowerCase(), gqf = $('#pl-g-fixed-q').value.trim().toLowerCase();
      const sq = $('#pl-s-avail-q').value.trim().toLowerCase(), sqf = $('#pl-s-fixed-q').value.trim().toLowerCase();
      const gCnt = gid => orgStations().filter(s => A.groupOfStation(s) === gid).length;
      const gItem = (g, fixed) => `<li class="pl-item"><span class="pl-item__t">${esc(g.name)}<span class="cell-sub">${gCnt(g.id)} ${plural(gCnt(g.id))}</span></span>
        <button class="icon-btn icon-btn--sm" type="button" ${fixed ? `data-g-del="${g.id}" aria-label="Открепить ${esc(g.name)}"` : `data-g-add="${g.id}" aria-label="Закрепить ${esc(g.name)}"`}><svg class="ico" aria-hidden="true"><use href="#${fixed ? 'i-chevron-left' : 'i-chevron-right'}"/></svg></button></li>`;
      const match = (s2, qy) => !qy || `${s2.code} ${s2.name} ${s2.address}`.toLowerCase().includes(qy);
      const sItem = (s2, fixed) => `<li class="pl-item"><span class="pl-item__t">${esc(s2.code)} · ${esc(s2.name)}<span class="cell-sub">${esc(s2.address || '')}</span></span>
        <button class="icon-btn icon-btn--sm" type="button" ${fixed ? `data-s-del="${s2.id}" aria-label="Открепить ${esc(s2.code)}"` : `data-s-add="${s2.id}" aria-label="Закрепить ${esc(s2.code)}"`}><svg class="ico" aria-hidden="true"><use href="#${fixed ? 'i-chevron-left' : 'i-chevron-right'}"/></svg></button></li>`;
      $('#pl-g-avail').innerHTML = A.poseGroups.filter(g => !plGroups.has(g.id) && g.name.toLowerCase().includes(gq)).map(g => gItem(g, false)).join('') || '<li class="muted" style="padding:8px 10px;font-size:13px">Не найдено</li>';
      $('#pl-g-fixed').innerHTML = A.poseGroups.filter(g => plGroups.has(g.id) && g.name.toLowerCase().includes(gqf)).map(g => gItem(g, true)).join('') || '<li class="muted" style="padding:8px 10px;font-size:13px">Список пуст</li>';
      $('#pl-s-avail').innerHTML = orgStations().filter(s2 => !plPoses.has(s2.id) && match(s2, sq)).map(s2 => sItem(s2, false)).join('') || '<li class="muted" style="padding:8px 10px;font-size:13px">Не найдено</li>';
      $('#pl-s-fixed').innerHTML = orgStations().filter(s2 => plPoses.has(s2.id) && match(s2, sqf)).map(s2 => sItem(s2, true)).join('') || '<li class="muted" style="padding:8px 10px;font-size:13px">Список пуст</li>';
      $('#pl-save').disabled = [...plGroups].sort().join(',') === plInitG && [...plPoses].sort().join(',') === plInitS;
    };
    ['#pl-g-avail-q', '#pl-g-fixed-q', '#pl-s-avail-q', '#pl-s-fixed-q'].forEach(sel => $(sel).addEventListener('input', plRender));
    $('#dlg-poses').addEventListener('click', e => {
      const ga = e.target.closest('[data-g-add]');
      if (ga) { plGroups.add(Number(ga.dataset.gAdd)); plRender(); return; }
      const gd = e.target.closest('[data-g-del]');
      if (gd) { plGroups.delete(Number(gd.dataset.gDel)); plRender(); return; }
      const sa = e.target.closest('[data-s-add]');
      if (sa) { plPoses.add(Number(sa.dataset.sAdd)); plRender(); return; }
      const sd = e.target.closest('[data-s-del]');
      if (sd) { plPoses.delete(Number(sd.dataset.sDel)); plRender(); }
    });
    const openPoses = u => {
      plU = u;
      plGroups = new Set(u.poseGroups);
      plPoses = new Set(u.poses.map(p => p.id));
      plInitG = [...plGroups].sort().join(',');
      plInitS = [...plPoses].sort().join(',');
      $('#pl-sub').textContent = `${u.login} · ${u.fullName || 'без ФИО'} · ${u.orgName}`;
      ['#pl-g-avail-q', '#pl-g-fixed-q', '#pl-s-avail-q', '#pl-s-fixed-q'].forEach(sel => { $(sel).value = ''; });
      plSetTab('g');
      plRender();
      SNC.dialog.open('dlg-poses');
    };
    $('#pl-save').addEventListener('click', async () => {
      const cm = await askUComment({ title: 'Закрепленные точки обслуживания будут изменены.', sub: `${plU.login} · ${plU.orgName}`, cta: 'Сохранить', icon: 'i-ok' });
      if (cm === null) return;
      const hadG = plU.poseGroups.length, hadP = plU.poses.length;
      plU.poseGroups = [...plGroups];
      plU.poses = orgStations().filter(s => plPoses.has(s.id))
        .map(s => ({ id: s.id, code: s.code, name: s.name, address: s.address, group: A.groupOfStation(s) }));
      plU.updated = NOW;
      const type = hadG !== plU.poseGroups.length || (!plU.poses.length && !hadP) ? 'Изменение закрепленных групп точек обслуживания' : 'Изменение закрепленных точек обслуживания';
      plU.ops.unshift(uop(type, cm, [uch('Группы', String(hadG), String(plU.poseGroups.length)), uch('Точки', String(hadP), String(plU.poses.length))]));
      SNC.dialog.close('dlg-poses');
      SNC.toast({ type: 'ok', title: 'Закрепленные точки сохранены' });
      plU = null;
    });

    $('#users').addEventListener('rowmenu', async ev => {
      const { action, row } = ev.detail;
      const u = findU(row.dataset.u);
      if (!u || menuDis.has(action)) return;
      if (action === 'mail') {
        u.ops.unshift(uop('Отправка письма активации'));
        renderUsers();
        SNC.toast({ type: 'ok', title: 'Письмо отправлено', text: `Активационное письмо направлено на ${u.email}.` });
      }
      if (action === 'permissions') location.href = `permissions.html?user=${u.id}&org=${org.id}`;
      if (action === 'poses') openPoses(u);
      if (action === 'edit') openUserForm(u);
      if (action === 'profile') location.href = `../profile.html?user=${u.id}`;
      if (action === 'history') openUHist(u);
      if (action === 'block') {
        const cm = await askUComment({ title: `Вы хотите заблокировать пользователя ${u.login}?`, sub: 'Пользователь не сможет войти в систему.', cta: 'Заблокировать', icon: 'i-lock' });
        if (cm === null) return;
        u.blocked = true;
        u.updated = NOW;
        u.ops.unshift(uop('Блокировка пользователя', cm, [uch('Состояние', 'Активен', 'Блокирован')]));
        renderUsers();
        SNC.toast({ type: 'warn', title: 'Пользователь заблокирован' });
      }
      if (action === 'unblock') {
        const cm = await askUComment({ title: `Вы хотите разблокировать пользователя ${u.login}?`, sub: 'Доступ будет восстановлен.', cta: 'Разблокировать', icon: 'i-ok' });
        if (cm === null) return;
        u.blocked = false;
        u.updated = NOW;
        u.ops.unshift(uop('Разблокировка пользователя', cm, [uch('Состояние', 'Блокирован', 'Активен')]));
        renderUsers();
        SNC.toast({ type: 'ok', title: 'Пользователь разблокирован' });
      }
    });
  }
  /* ---------- Точки обслуживания: дерево Склад → группы → ТО → доп. места ---------- */
  const si = s => (s.id - 100) / 7;
  const groups = [{ id: 'g0', name: 'Городская сеть' }, { id: 'g1', name: 'Трасса М-53' }];
  const gOf = s => (si(s) <= 20 ? groups[0] : groups[1]) || groups[0];
  const subBase = s => (si(s) % 3 === 1 ? 1 : 0) + (si(s) === 40 ? 1 : 0);
  const subCount = s => (s._subsT ?? subBase(s));
  const emitCode = s => `Э-${400 + si(s)}`;
  const pcId = s => `PC-${String(s.hasp).slice(-4)}-${String(s.id % 97).padStart(2, '0')}`;
  const azsUI = { filter: 'all', q: '', open: new Set(['root', 'g0', 'g1', ...stations.filter(s => subBase(s) > 0).map(s => `s${s.id}`)]) };
  const stTag = s => `<span class="st st--${D.STATE[s.state].st}">${D.STATE[s.state].short || D.STATE[s.state].label}</span>`;
  const azsTgl = (id, label) => `<button class="tt-toggle" type="button" data-azs-tgl="${id}" aria-expanded="${azsUI.open.has(id)}" aria-label="${azsUI.open.has(id) ? 'Свернуть' : 'Развернуть'}: ${esc(label)}"><svg class="ico" aria-hidden="true"><use href="#i-chevron-right"/></svg></button>`;
  const azsSlot = '<span class="tt-slot" aria-hidden="true"></span>';
  const rowStationMenu = (state, delBlocked) => `<div class="opts" role="menu" aria-label="Действия с точкой">
    <button class="opt" role="menuitem" type="button" data-action="history">История операций</button>
    <button class="opt" role="menuitem" type="button" data-action="toggle">${state === 6 ? 'Включить ТО' : 'Отключить ТО'}</button>
    <button class="opt" role="menuitem" type="button" data-action="move">Изменить организацию</button>
    <div class="opt-sep" role="separator"></div>
    <button class="opt" role="menuitem" type="button" data-action="edit">Редактировать</button>
    <button class="opt" role="menuitem" type="button" data-action="delete"${delBlocked ? ' aria-disabled="true" data-tip="Сначала удалите дополнительные места"' : ''}>Удалить</button></div>`;
  const azsMenuName = s => s.state === 6 ? 'azs-off' : subCount(s) > 0 ? 'azs-del' : 'azs';
  const rowRoot = () => `<tr data-lvl="0" data-azs-node="root"><td class="cell-main"><div class="tt-cell">${azsTgl('root', 'Склад')}<div class="tt-body"><div class="tt-title"><span>Склад</span><span class="tt-count">${stations.length}</span></div><div class="tt-sub">${esc(org.name)}</div></div></div></td><td></td><td></td><td></td><td></td><td></td><td></td><td class="col-actions4"></td></tr>`;
  const rowGroup = g => {
    const items = stations.filter(s => gOf(s) === g);
    const has = items.length > 0;
    return `<tr data-lvl="1" data-azs-node="${g.id}"><td class="cell-main"><div class="tt-cell">${has ? azsTgl(g.id, g.name) : azsSlot}<div class="tt-body"><div class="tt-title"><span>${esc(g.name)}</span><span class="tt-count">${items.length}</span></div></div></div></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="col-actions4"><span class="row-acts">
        <button class="icon-btn icon-btn--sm tt-add" type="button" data-azs-addto="${g.id}" data-tip="Добавить ТО в группу" aria-label="Добавить ТО в группу ${esc(g.name)}">${ico('i-plus')}</button>
        <button class="icon-btn icon-btn--sm" type="button" data-azs-gedit="${g.id}" data-tip="Переименовать группу" aria-label="Переименовать группу ${esc(g.name)}">${ico('i-edit')}</button>
        <button class="icon-btn icon-btn--sm" type="button" data-azs-gdel="${g.id}" ${has ? 'aria-disabled="true"' : ''} data-tip="${has ? 'Сначала удалите или перенесите ТО группы' : 'Удалить группу'}" aria-label="Удалить группу ${esc(g.name)}">${ico('i-trash')}</button>
      </span></td></tr>`;
  };
  const rowStation = s => {
    const n = subCount(s);
    const queued = si(s) === 12;
    const pc = s._pc === null ? '<span class="muted">не привязан</span>' : `<span class="mono">${pcId(s)}</span>${queued ? ' <span class="chip">2-е в очереди</span>' : ''}`;
    return `<tr data-lvl="2" data-azs="${s.id}"><td class="cell-main"><div class="tt-cell">${n ? azsTgl(`s${s.id}`, s.name) : azsSlot}<div class="tt-body"><div class="tt-title"><a href="../azs/information.html?to=${s.id}">${esc(s.name)}</a>${n ? `<span class="tt-count">+${n}</span>` : ''}</div></div></div></td>
      <td>${stTag(s)}</td><td class="mono">${esc(s.code)}</td><td class="mono">${emitCode(s)}</td><td>${pc}</td><td class="mono">${esc(s.hasp)}</td><td>${esc(s.address)}</td>
      <td class="col-actions4"><span class="row-acts">
        <button class="icon-btn icon-btn--sm tt-add" type="button" data-azs-sub-add data-tip="Добавить дополнительное место" aria-label="Добавить дополнительное место: ${esc(s.name)}">${ico('i-plus')}</button>
        <button class="icon-btn icon-btn--sm" type="button" data-azs-pc-reset data-tip="Сбросить идентификатор ПК" aria-label="Сбросить идентификатор ПК: ${esc(s.name)}">${ico('i-refresh')}</button>
        <button class="icon-btn icon-btn--sm" type="button" data-azs-cfg data-tip="Получить конфигурационный файл" aria-label="Конфигурационный файл: ${esc(s.name)}">${ico('i-download')}</button>
        <button class="icon-btn icon-btn--sm" type="button" data-row-menu="${azsMenuName(s)}" data-tip="Действия с точкой" aria-label="Действия с точкой ${esc(s.name)}">${ico('i-more')}</button>
      </span></td></tr>`;
  };
  const rowSub = (s, k) => `<tr data-lvl="3" data-azs-sub="${s.id * 100 + k}"><td class="cell-main"><div class="tt-cell"><div class="tt-body"><div class="tt-title"><span>Дополнительное место ${k + 1}</span></div></div></div></td>
    <td>${stTag(s)}</td><td class="muted">—</td><td class="muted">—</td><td class="mono">${esc(pcId(s))}-${k + 1}</td><td class="muted">—</td><td class="muted">—</td>
    <td class="col-actions4"><span class="row-acts">
      <button class="icon-btn icon-btn--sm" type="button" data-azs-sub-del data-tip="Удалить дополнительное место" aria-label="Удалить дополнительное место: ${esc(s.name)}">${ico('i-trash')}</button>
      <button class="icon-btn icon-btn--sm" type="button" data-azs-cfg data-tip="Получить конфигурационный файл" aria-label="Конфигурационный файл: ${esc(s.name)}">${ico('i-download')}</button>
    </span></td></tr>`;
  const renderAzs = () => {
    const q = azsUI.q.trim().toLowerCase();
    const on = s => s.state !== 6;
    const pass = s => (azsUI.filter === 'all' || (azsUI.filter === 'on' ? on(s) : !on(s))) && (!q || `${s.name} ${s.code} ${s.address} ${emitCode(s)}`.toLowerCase().includes(q));
    const vis = new Set(stations.filter(pass).map(s => s.id));
    const body = [];
    if (stations.length) {
      body.push(rowRoot());
      if (azsUI.open.has('root') || q) {
        groups.forEach(g => {
          const items = stations.filter(s => gOf(s) === g);
          const nameVis = q && g.name.toLowerCase().includes(q);
          if (!items.some(s => vis.has(s.id)) && !nameVis) return;
          body.push(rowGroup(g));
          if (azsUI.open.has(g.id) || q) {
            items.forEach(s => {
              if (!vis.has(s.id) && !nameVis) return;
              body.push(rowStation(s));
              if ((azsUI.open.has(`s${s.id}`) || q) && (vis.has(s.id) || nameVis)) for (let k = 0; k < subCount(s); k++) body.push(rowSub(s, k));
            });
          }
        });
      }
    }
    const add = stations.reduce((a, s) => a + subCount(s), 0);
    $('#azs').innerHTML = `<div class="dt__bar" style="position:relative"><label class="in-wrap"><span class="sr-only">Поиск по точкам</span><svg class="ico" aria-hidden="true"><use href="#i-search"/></svg><input class="in" type="search" placeholder="Название или код точки" data-azs-search value="${esc(azsUI.q)}"></label>
      <div class="seg" role="group" aria-label="Фильтр точек" data-azs-seg><button class="seg__btn" type="button" aria-pressed="${azsUI.filter === 'all'}" data-azs-f="all">Все</button><button class="seg__btn" type="button" aria-pressed="${azsUI.filter === 'on'}" data-azs-f="on">Активные</button><button class="seg__btn" type="button" aria-pressed="${azsUI.filter === 'off'}" data-azs-f="off">Отключенные</button></div>
      <p class="muted" style="font-size:13px;margin-right:auto">Группы точек, ТО и дополнительные места сети.</p>
      <button class="btn btn--outline btn--xs" type="button" data-azs-xlsx>${ico('i-download')}<span>Сохранить xlsx</span></button>
      <span style="position:relative"><button class="icon-btn icon-btn--sm tt-add" type="button" data-pop="pop-azs-add" data-tip="Добавить" aria-label="Добавить" aria-haspopup="true" aria-expanded="false">${ico('i-plus')}</button>
        <div class="pop pop--right" id="pop-azs-add" style="min-width:170px"><div class="opts" role="menu" aria-label="Добавить">
          <button class="opt" role="menuitem" type="button" data-close-pop data-azs-add>Точку</button>
          <button class="opt" role="menuitem" type="button" data-close-pop data-azs-group>Группу</button>
        </div></div></span></div>
      ${stations.length ? `<div class="dt__scroll"><table class="table table--pin table--tree table--pin-actions"><caption class="sr-only">Точки организации</caption><thead><tr><th scope="col">Наименование</th><th scope="col">Статус</th><th scope="col">Код у продавца</th><th scope="col">Код у эмитента</th><th scope="col">Идентификатор ПК</th><th scope="col">Hasp-ключи</th><th scope="col">Адрес</th><th class="col-actions4" scope="col">Действия</th></tr></thead>
      <tbody>${body.join('')}</tbody>
      <tfoot><tr><td colspan="8">Всего рабочих мест: ${stations.length + add}, в т.ч. основных: ${stations.length} и дополнительных: ${add}</td></tr></tfoot></table></div>
      <template data-row-menu-tpl="azs">${rowStationMenu(1, false)}</template>
      <template data-row-menu-tpl="azs-del">${rowStationMenu(1, true)}</template>
      <template data-row-menu-tpl="azs-off">${rowStationMenu(6, false)}</template>`
      : '<div class="empty"><div class="empty__title">Нет данных</div><p class="empty__text">Добавьте группу точек обслуживания.</p></div>'}`;
  };
  renderAzs();
  $('#azs').addEventListener('input', e => {
    if (!e.target.closest('[data-azs-search]')) return;
    const q = e.target.value.trim().toLowerCase();
    azsUI.q = q;
    if (!q) { renderAzs(); e.target.focus(); return; }
    stations.forEach(s => {
      const tr = $(`#azs tr[data-azs="${s.id}"]`);
      if (!tr) return;
      const subs = Array.from({ length: subCount(s) }, (_, k) => $(`#azs tr[data-azs-sub="${s.id * 100 + k}"]`)).filter(Boolean);
      const vis = `${s.name} ${s.code} ${s.address}`.toLowerCase().includes(q) || subs.some(t => t.textContent.toLowerCase().includes(q));
      tr.hidden = !vis;
      subs.forEach(t => { t.hidden = !vis; });
    });
    groups.forEach(g => {
      const gtr = $(`#azs tr[data-azs-node="${g.id}"]`);
      if (!gtr) return;
      const vis = stations.some(x => gOf(x) === g && !$(`#azs tr[data-azs="${x.id}"]`)?.hidden);
      gtr.hidden = !vis && !g.name.toLowerCase().includes(q);
    });
  });
  $('#azs').addEventListener('click', e => {
    const t = e.target.closest('[data-azs-tgl]');
    if (t) {
      const id = t.dataset.azsTgl;
      azsUI.open.has(id) ? azsUI.open.delete(id) : azsUI.open.add(id);
      renderAzs();
      return;
    }
    const f = e.target.closest('[data-azs-f]');
    if (f) { azsUI.filter = f.dataset.azsF; azsUI.q = ''; renderAzs(); return; }
    if (e.target.closest('[data-azs-xlsx]')) SNC.toast({ type: 'ok', title: 'Список сохранён в xlsx', text: 'Файл включает группы, ТО и дополнительные места с их состоянием.' });
    const st = e.target.closest('tr[data-azs]');
    const s = st && stations.find(x => x.id === Number(st.dataset.azs));
    if (e.target.closest('[data-azs-add]')) openAzsEdit(null, null);
    if (e.target.closest('[data-azs-group]')) openAzsGroup(null);
    const addTo = e.target.closest('[data-azs-addto]');
    if (addTo) openAzsEdit(null, addTo.closest('tr[data-azs-node]')?.dataset.azsNode || null);
    const gEdit = e.target.closest('[data-azs-gedit]');
    if (gEdit) {
      const gid = gEdit.closest('tr[data-azs-node]')?.dataset.azsNode;
      openAzsGroup(groups.find(x => String(x.id) === String(gid)) || null);
    }
    if (e.target.closest('[data-azs-cfg]')) SNC.toast({ type: 'ok', title: 'Конфигурационный файл скачан', text: `${s ? s.name : 'Точка'}: положите файл на кассу и перезапустите сервис.` });
    if (e.target.closest('[data-azs-pc-reset]') && s) {
      SNC.confirm({ title: 'Сбросить идентификатор ПК?', sub: `${s.name} · ${s.code}`, icon: 'i-refresh', cta: 'Сбросить', items: ['Точка потеряет привязку к компьютеру', 'Новый идентификатор привяжется при следующем запуске сервиса точки'] }).then(ok => {
        if (!ok) return;
        s._pc = null;
        renderAzs();
        SNC.toast({ type: 'ok', title: 'Идентификатор ПК сброшен', text: `${s.name}: привязка обновится при следующем запуске.` });
      });
    }
    if (e.target.closest('[data-azs-sub-add]') && s) {
      s._subsT = subCount(s) + 1;
      azsUI.open.add(`s${s.id}`);
      renderAzs();
      SNC.toast({ type: 'ok', title: 'Дополнительное место добавлено', text: `${s.name}: идентификатор ПК привяжется при первом запуске.` });
    }
    if (e.target.closest('[data-azs-sub-del]')) {
      const subTr = e.target.closest('tr[data-azs-sub]');
      const owner = stations.find(x => subTr && Math.floor(Number(subTr.dataset.azsSub) / 100) === x.id);
      if (owner) {
        owner._subsT = Math.max(0, subCount(owner) - 1);
        renderAzs();
        SNC.toast({ type: 'ok', title: 'Дополнительное место удалено', text: `${owner.name}: место освободится после перезапуска сервиса.` });
      }
    }
  });
  $('#azs').addEventListener('rowmenu', async e => {
    const { action, row } = e.detail;
    const s = stations.find(x => x.id === Number(row.dataset.azs)); if (!s) return;
    if (action === 'edit') openAzsEdit(s, null);
    if (action === 'history') {
      $('#drw-azs-sub').textContent = `${s.name} · ${s.code}`;
      $('#azs-ops').innerHTML = opsTable([
        { date: '28.08.2026 10:24', type: 'Привязка ТО', changes: ['Точку привязали к организации'], comment: '', user: 'И. Петров' },
        ...(s.state === 6 ? [{ date: '22.09.2026 16:02', type: 'Отключение ТО', changes: ['Точка отключена'], comment: 'по заявке владельца', user: 'И. Петров' }] : []),
        { date: '20.08.2026 09:10', type: 'Обновление', changes: [`Версия ПО: → ${s.version}`], comment: '', user: 'Система' },
        { date: '11.07.2026 17:45', type: 'Синхронизация', changes: ['Справочники товаров и цен обновлены'], comment: '', user: 'Система' }
      ], `История точки ${s.code}`);
      SNC.dialog.open('drawer-azs-ops');
    }
    if (action === 'toggle') {
      if (s.state === 6) {
        if (!await SNC.confirm({ title: 'Включить точку?', sub: `${s.name} · ${s.code}`, icon: 'i-update', cta: 'Включить', items: ['Точка возобновит приём оплат после перезапуска сервиса', 'Операция попадёт в историю операций точки'] })) return;
        s.state = s._prev !== undefined && s._prev !== 6 ? s._prev : 1;
        delete s._prev;
        renderAzs();
        SNC.toast({ type: 'ok', title: 'Точка включена', text: `${s.name} вернётся в работу после перезапуска сервиса.` });
      } else {
        if (!await SNC.confirm({ title: 'Точка будет отключена', sub: `${s.name} · ${s.code}`, icon: 'i-x', cta: 'Отключить', items: ['Точка перестанет принимать оплаты на кассах', 'Открытие смены на точке будет заблокировано', 'Синхронизация справочников и цен остановится', 'Обновления ПО перестанут устанавливаться', 'Hasp-ключи точки сохранят привязку', 'Вернуть точку в работу можно в любой момент'] })) return;
        s._prev = s.state; s.state = 6;
        renderAzs();
        SNC.toast({ type: 'ok', title: 'Точка отключена', text: `${s.name}: сервис остановится после закрытия смены.` });
      }
    }
    if (action === 'delete') {
      if (!await SNC.confirm({ title: 'Удалить точку?', sub: `${s.name} · ${s.code}`, icon: 'i-trash', cta: 'Удалить', items: ['Точка удалится вместе с дополнительными местами', 'История операций точки сохранится', 'Действие необратимо'] })) return;
      stations.splice(stations.indexOf(s), 1);
      renderAzs();
      SNC.toast({ type: 'ok', title: 'Точка удалена', text: `${s.name} (${s.code}) удалена из организации.` });
    }
    if (action === 'move') {
      moved = s;
      $('#dlg-azs-move [data-f="azs"]').textContent = `${s.name} · ${s.code}`;
      const sel = $('#am-org'), gs = $('#am-group');
      sel.innerHTML = '<option value="">Выберите</option>' + D.ORGS_ALL.filter(o => o.id !== org.id).map(o => `<option value="${o.id}">${esc(o.name)}</option>`).join('');
      sel.value = '';
      gs.innerHTML = '<option value="">Выберите</option>' + ['Городская сеть', 'Трасса М-53', 'Без группы'].map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('');
      gs.value = ''; gs.disabled = true;
      $('#am-summary').innerHTML = '';
      $('#am-plan').innerHTML = '<li>Выберите организацию и группу — план лицензий появится здесь.</li>';
      $('#dlg-azs-move [data-stepper]').snc.go(0);
      SNC.dialog.open('dlg-azs-move');
    }
  });
  let moved = null;
  const amOrg = $('#am-org'), amGroup = $('#am-group');
  const amFill = () => {
    amGroup.disabled = !amOrg.value;
    if (!amOrg.value || !amGroup.value) return;
    const s = moved, to = D.ORGS_ALL.find(o => o.id === Number(amOrg.value));
    if (!s || !to) return;
    $('#am-summary').innerHTML = [['Точка', `<span class="mono">${esc(s.code)}</span> ${esc(s.name)}`], ['Текущая организация', esc(org.name)], ['Новая организация', esc(to.name)], ['Группа ТО', esc(amGroup.value)]].map(([k, v]) => `<div class="kv"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    const feats = ['СНК-АЗС — 1 шт.', ...(Number(s.hasp) % 3 === 0 ? ['Мобильные сервисы — 1 шт.'] : [])];
    $('#am-plan').innerHTML = feats.map(f => `<li>${esc(f)} — спишется с «${esc(org.name)}», зачислится на «${esc(to.name)}».</li>`).join('');
  };
  amOrg.addEventListener('change', amFill);

  /* ---------- Модалки CRUD ТО и групп ТО (#dlg-azs-edit, #dlg-azs-group) ---------- */
  let editAzs = null, editAzsGrp = null;
  const openAzsEdit = (s, preGroupId) => {
    editAzs = s || null;
    $('#dlg-ae-t').textContent = s ? `Редактирование · ${s.name}` : 'Новая точка обслуживания';
    $('#ae-group').innerHTML = groups.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('');
    $('#ae-name').value = s?.name || '';
    $('#ae-code').value = s?.code || `ТО-${String(410 + stations.length).padStart(4, '0')}`;
    $('#ae-group').value = String(preGroupId || (s ? gOf(s)?.id : groups[0]?.id) || '');
    $('#ae-city').value = s?.city || 'Томск';
    $('#ae-addr').value = s?.address || '';
    $('#ae-lat').value = s?.lat ? s.lat.toFixed(4) : '56.4977';
    $('#ae-lon').value = s?.lon ? s.lon.toFixed(4) : '84.9744';
    $('#ae-free-box').hidden = true;
    SNC.dialog.open('dlg-azs-edit');
  };
  $('#ae-free-num')?.addEventListener('click', () => {
    const box = $('#ae-free-box');
    const base = 410 + stations.length;
    box.innerHTML = [base, base + 1, base + 2, base + 5].map(n => `<button type="button" class="btn btn--outline btn--xs mono" data-pick-num="ТО-${String(n).padStart(4, '0')}">ТО-${String(n).padStart(4, '0')}</button>`).join('');
    box.hidden = false;
  });
  $('#ae-free-box')?.addEventListener('click', e => {
    const b = e.target.closest('[data-pick-num]'); if (!b) return;
    $('#ae-code').value = b.dataset.pickNum;
    $('#ae-free-box').hidden = true;
  });
  $('#form-azs-edit')?.addEventListener('submit', e => {
    e.preventDefault();
    if (!SNC.validate(e.currentTarget)) return;
    const name = $('#ae-name').value.trim(), code = $('#ae-code').value.trim(), city = $('#ae-city').value.trim(), address = $('#ae-addr').value.trim();
    const lat = parseFloat($('#ae-lat').value) || 56.4977, lon = parseFloat($('#ae-lon').value) || 84.9744;
    if (editAzs) {
      Object.assign(editAzs, { name, code, city, address, lat, lon });
      SNC.toast({ type: 'ok', title: 'Точка обслуживания обновлена', text: `${name} (${code})` });
    } else {
      stations.unshift({ id: Date.now(), org: org.id, name, code, city, address, lat, lon, state: 1, version: '4.12.0', shift: { n: 1, open: true }, sales: 0, seen: 5, pumps: [{ n: 1, state: 1, fuels: ['АИ-92', 'АИ-95'] }], terminal: '192.168.10.99', hasp: '—' });
      count('azs', stations.length);
      SNC.toast({ type: 'ok', title: 'Точка обслуживания добавлена', text: `${name} (${code})` });
    }
    SNC.dialog.close('dlg-azs-edit');
    renderAzs();
  });
  const openAzsGroup = g => {
    editAzsGrp = g || null;
    $('#dlg-ag-t').textContent = g ? 'Переименовать группу ТО' : 'Новая группа ТО';
    $('#ag-name').value = g?.name || '';
    SNC.dialog.open('dlg-azs-group');
  };
  $('#form-azs-group')?.addEventListener('submit', e => {
    e.preventDefault();
    if (!SNC.validate(e.currentTarget)) return;
    const name = $('#ag-name').value.trim();
    if (editAzsGrp) { editAzsGrp.name = name; SNC.toast({ type: 'ok', title: 'Группа переименована', text: name }); }
    else { groups.push({ id: `g${Date.now()}`, name }); SNC.toast({ type: 'ok', title: 'Группа ТО создана', text: name }); }
    SNC.dialog.close('dlg-azs-group');
    renderAzs();
  });
  amGroup.addEventListener('change', amFill);
  $('#am-finish').addEventListener('click', () => {
    const s = moved, to = D.ORGS_ALL.find(o => o.id === Number(amOrg.value));
    if (!s || !to || !amGroup.value) return;
    stations.splice(stations.indexOf(s), 1);
    renderAzs();
    SNC.dialog.close('dlg-azs-move');
    SNC.toast({ type: 'ok', title: 'Точка перенесена', text: `${s.name} → ${to.name}, группа «${amGroup.value}». Лицензии зачислены на новую организацию.` });
  });

  /* ---------- Перекодировка топлива: мнемоники сервиса → ресурсы СНК ----------
     Боевой формат: выбор сервиса партнёра, по каждой мнемонике — ресурс АЗС,
     группа топлива (shortName) и код в справочнике ОЦ; перекодировка переносит привязку. */
  const FUEL_GROUP = { 0: 'Любой', 1: 'Сопут. товары', 2: 'АИ-80', 3: 'АИ-92', 4: 'АИ-95', 5: 'АИ-98', 6: 'ДТ', 7: 'Масло', 8: 'Газ' };
  const fmEntry = (S.orgFuelMap || []).find(m => m.org === org.id);
  const fmServices = (fmEntry ? fmEntry.services : []).map(s => ({ ...s, fuels: s.fuels.map(f => ({ ...f })) }));
  if (!fmServices.length) hideTab('fuel');
  else {
    const fmSel = $('#fuel-partner');
    $$('#fuel-partner .opt').forEach(o => { o.hidden = !fmServices.some(s => s.partnerId === Number(o.dataset.value)); });
    let fuelCtx = null;
    const fmSvc = () => fmServices.find(s => s.partnerId === Number(fmSel.dataset.value || 0));
    const fuelRow = m => {
      const f = fmSvc().fuels.find(x => x.mnemonic === m);
      return `<tr data-fuel-mn="${esc(m)}"><td class="mono">${esc(m)}</td>
        <td>${f ? esc(f.name) : '<span class="muted">Не задано</span>'} <button class="icon-btn icon-btn--sm" type="button" data-fuel-edit="${esc(m)}" data-tip="Указать топливо" aria-label="Указать топливо для мнемоники ${esc(m)}">${ico('i-edit')}</button></td>
        <td>${f ? `${esc(FUEL_GROUP[f.group])} (${f.group})` : '—'}</td>
        <td class="mono">${f ? esc(f.code) : '—'}</td>
        <td class="mono">—</td></tr>`;
    };
    const renderFuel = () => {
      const svc = fmSvc();
      $('#fuel-save').disabled = !svc;
      $('#fuel').innerHTML = !svc ? '<div class="empty"><div class="empty__title">Выберите сервис</div><p class="empty__text">Таблица перекодировок заполняется по мнемоникам выбранного сервиса.</p></div>'
        : `<div class="dt__scroll"><table class="table"><caption class="sr-only">Перекодировка топлива: ${esc(svc.name)}</caption><thead><tr><th scope="col">Мнемоника у сервиса</th><th scope="col">Мнемоника топлива на АЗС</th><th scope="col">Группа топлива</th><th scope="col">Код в справочнике ОЦ</th><th scope="col">Глобальный идентификатор в СНК</th></tr></thead>
        <tbody>${svc.mnemonics.map(fuelRow).join('')}</tbody></table></div>`;
    };
    fmSel.addEventListener('change', renderFuel);
    $('#fuel').addEventListener('click', e => {
      const b = e.target.closest('[data-fuel-edit]'); if (!b) return;
      const svc = fmSvc(); if (!svc) return;
      fuelCtx = { svc, mnemonic: b.dataset.fuelEdit };
      $('[data-f="fuelt"]').textContent = fuelCtx.mnemonic;
      const cur = svc.fuels.find(x => x.mnemonic === fuelCtx.mnemonic);
      $('#fuel-res-rows').innerHTML = svc.fuels.filter(x => !x.mnemonic || x.mnemonic === fuelCtx.mnemonic).map(f => `<tr data-fuel-key="${esc(f.key)}" tabindex="0" aria-selected="${!!cur && cur.key === f.key}"><td>${esc(f.name)}</td><td>${esc(FUEL_GROUP[f.group])} (${f.group})</td><td class="mono">${esc(f.code)}</td><td class="mono">—</td></tr>`).join('');
      $('#fuel-go').disabled = true;
      SNC.dialog.open('dlg-fuel');
    });
    $('#fuel-res-rows').addEventListener('click', e => {
      const tr = e.target.closest('tr[data-fuel-key]'); if (!tr) return;
      $$('#fuel-res-rows tr').forEach(x => { x.classList.toggle('is-selected', x === tr); x.setAttribute('aria-selected', String(x === tr)); });
      $('#fuel-go').disabled = false;
    });
    $('#fuel-go').addEventListener('click', () => {
      const tr = $('#fuel-res-rows tr[aria-selected="true"]');
      if (!fuelCtx || !tr) return;
      const f = fuelCtx.svc.fuels.find(x => x.key === tr.dataset.fuelKey); if (!f) return;
      fuelCtx.svc.fuels.forEach(x => { if (x.mnemonic === fuelCtx.mnemonic) x.mnemonic = ''; });
      f.mnemonic = fuelCtx.mnemonic;
      fuelCtx = null;
      SNC.dialog.close('dlg-fuel');
      renderFuel();
    });
    $('#fuel-save').addEventListener('click', () => SNC.toast({ type: 'ok', title: 'Таблица обновлена', text: 'Перекодировка топлива применяется на точках при ближайшей синхронизации справочников.' }));
    renderFuel();
  }

  /* ---------- Сервисы партнёров (у клиента) и сервисы партнёра ----------
     Боевой формат: статус — power-кнопка, видимость ТО — сетка shopKey в раскрытии
     строки (открыта максимум одна), журнал запросов и история операций;
     у партнёра — дерево «сервисы → клиенты» (только просмотр). */
  const SVC_ST = { 1: ['Включен', 'ok'], 2: ['Выключен', 'off'], 3: ['Не синхронизирован с ПЦ', 'warn'] };
  const svcSt = n => { const [t, c] = SVC_ST[n] || SVC_ST[3]; return `<span class="st st--${c}" data-tip="${esc(t)}">${esc(t)}</span>`; };
  const copyBtn = v => `<button class="icon-btn icon-btn--sm" type="button" data-key-copy="${esc(v)}" data-tip="Скопировать API Key" aria-label="Скопировать API Key"><svg class="ico" aria-hidden="true"><use href="#i-copy"/></svg></button>`;
  const orgSvc = (window.SNC_ORG_SERVICES || {})[org.id];
  const svcRows = (orgSvc || []).map(r => ({ ...r, shopKeys: r.shopKeys === undefined ? [] : r.shopKeys, comment: r.comment || '' }));
  let svcConfirmCb = null;
  const askConfirm = (title, msg, cls, cb) => {
    svcConfirmCb = cb;
    $('#svcc-t').textContent = title;
    $('#svcc-msg').className = `banner ${cls}`;
    $('#svcc-msg use').setAttribute('href', cls === 'banner--err' ? '#i-alert' : '#i-ok');
    $('#svcc-msg-text').textContent = msg;
    SNC.dialog.open('dlg-svc-confirm');
  };
  $('#svcc-go').addEventListener('click', () => {
    const cb = svcConfirmCb; svcConfirmCb = null;
    SNC.dialog.close('dlg-svc-confirm');
    if (cb) cb();
  });
  if (isClient) {
    const svcVisible = (r, code) => r.shopKeys === 'all' || r.shopKeys.includes(code);
    const svcCount = r => r.shopKeys === 'all' ? stations.length : stations.filter(s => r.shopKeys.includes(s.code)).length;
    const svcSetVisible = (r, code, on) => {
      if (r.shopKeys === 'all') r.shopKeys = stations.map(s => s.code);
      if (on && !r.shopKeys.includes(code)) r.shopKeys.push(code);
      if (!on) r.shopKeys = r.shopKeys.filter(c => c !== code);
    };
    const svcGrid = r => {
      const vis = svcCount(r), allOn = vis === stations.length;
      return `<div class="svc-detail">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><span class="muted" style="font-size:13px">Без группы · <span class="mono">${vis} из ${stations.length}</span></span>
          <button class="icon-btn icon-btn--sm" type="button" data-svc-eye data-tip="${allOn ? 'Выключить видимость группы' : 'Включить видимость группы'}" aria-label="Видимость группы ТО"><svg class="ico" aria-hidden="true"><use href="#${allOn ? 'i-eye' : 'i-eye-off'}"/></svg></button></div>
        <div style="display:flex;flex-wrap:wrap;gap:6px">${stations.map(s => `<button class="btn btn--xs ${svcVisible(r, s.code) ? 'btn--primary' : 'btn--outline'}" type="button" data-svc-shop="${esc(s.code)}" data-tip="№${esc(s.code)}: ${esc(s.name)}"><span>${esc(s.code)}</span></button>`).join('')}</div></div>`;
    };
    const renderSvc = () => {
      const q = ($('#svc-q').value || '').trim().toLowerCase();
      const list = svcRows.filter(r => !q || [r.service, String(r.partnerId), r.apiKey].some(v => String(v || '').toLowerCase().includes(q)));
      $('#svc-rows').innerHTML = list.length ? list.map(r => `<tr data-svc-row="${r.partnerId}">
        <td><button class="icon-btn icon-btn--sm" type="button" data-svc-power="${r.partnerId}" data-tip="${esc((SVC_ST[r.status] || SVC_ST[3])[0])}" aria-label="Статус сервиса ${esc(r.service)}" style="color:${r.status === 1 ? 'var(--st-ok)' : r.status === 2 ? 'var(--st-err)' : 'var(--st-warn)'}"><svg class="ico" aria-hidden="true"><use href="#i-power"/></svg></button></td>
        <td class="cell-main"><div class="tt-cell"><button class="tt-toggle" type="button" data-svc-exp aria-expanded="false" aria-label="Видимость ТО сервиса ${esc(r.service)}"><svg class="ico" aria-hidden="true"><use href="#i-chevron-right"/></svg></button><div class="tt-body"><div class="tt-title"><span>${esc(r.service)}</span></div></div></div></td>
        <td><span class="mono">${svcCount(r)} из ${stations.length}</span></td>
        <td><span class="mono" data-tip="${esc(r.apiKey)}">${esc(r.apiKey)}</span> ${copyBtn(r.apiKey)}</td>
        <td>${esc(r.lastOp || '—')}</td>
        <td class="col-actions2"><span class="row-acts">
          <button class="icon-btn icon-btn--sm" type="button" data-svc-log="${r.partnerId}" data-tip="Журнал последних запросов" aria-label="Журнал последних запросов: ${esc(r.service)}">${ico('i-file')}</button>
          <button class="icon-btn icon-btn--sm" type="button" data-svc-ops="${r.partnerId}" data-tip="История операций" aria-label="История операций: ${esc(r.service)}">${ico('i-history')}</button>
          <button class="icon-btn icon-btn--sm" type="button" data-svc-edit="${r.partnerId}" data-tip="Редактировать" aria-label="Редактировать сервис ${esc(r.service)}">${ico('i-edit')}</button></span></td></tr>
        <tr class="row-detail" hidden><td colspan="6">${svcGrid(r)}</td></tr>`).join('')
        : `<tr><td colspan="6">${q ? 'Ничего не найдено.' : 'Сервисы партнёров не подключены.'}</td></tr>`;
    };
    $('#svc').innerHTML = `<div class="dt__bar"><p class="muted" style="font-size:13px;margin-right:auto">Список сервисов</p>
        <button class="btn btn--outline btn--xs" type="button" id="svc-add-open"><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg><span>Добавить</span></button><span class="dt__spacer"></span>
        <label class="in-wrap"><span class="sr-only">Поиск по сервисам</span><svg class="ico" aria-hidden="true"><use href="#i-search"/></svg><input class="in" type="search" id="svc-q" placeholder="Ключ, наименование, № сервиса"></label></div>
      <div class="dt__scroll"><table class="table"><caption class="sr-only">Сервисы партнёров</caption><thead><tr><th scope="col" style="width:56px">Статус</th><th scope="col">Наименование</th><th scope="col">Видимость ТО</th><th scope="col">API Key</th><th scope="col">Последняя операция</th><th class="col-actions2" scope="col">Действия</th></tr></thead><tbody id="svc-rows"></tbody></table></div>`;
    renderSvc();
    $('#svc-q').addEventListener('input', renderSvc);
    $('#svc').addEventListener('click', async e => {
      const copy = e.target.closest('[data-key-copy]');
      if (copy) {
        try { await navigator.clipboard.writeText(copy.dataset.keyCopy); SNC.toast({ type: 'ok', title: 'API Key скопирован', text: 'Ключ передаётся партнёру при подключении сервиса.' }); }
        catch { SNC.toast({ type: 'warn', title: 'Не удалось скопировать', text: 'Браузер запретил доступ к буферу обмена.' }); }
        return;
      }
      const rowOf = el => svcRows.find(r => r.partnerId === Number((el.closest('tr[data-svc-row]') || el.closest('tr.row-detail')?.previousElementSibling)?.dataset.svcRow));
      const exp = e.target.closest('[data-svc-exp]');
      if (exp) {
        const open = exp.getAttribute('aria-expanded') !== 'true';
        $$('#svc-rows [data-svc-exp]').forEach(x => { if (x !== exp) { x.setAttribute('aria-expanded', 'false'); x.closest('tr').nextElementSibling.hidden = true; } });
        exp.setAttribute('aria-expanded', String(open));
        exp.closest('tr').nextElementSibling.hidden = !open;
        return;
      }
      const pow = e.target.closest('[data-svc-power]');
      if (pow) {
        const r = rowOf(pow); if (!r) return;
        const on = r.status === 1;
        askConfirm(org.name, `Сервис «${r.service}» будет ${on ? 'выключен' : 'включён'} для точек организации.`, on ? 'banner--err' : 'banner--info', () => {
          r.status = on ? 2 : 1;
          r.lastOp = `${TODAY} · ${on ? 'Видимость ТО выключили' : 'Видимость ТО включили'}`;
          r.ops.unshift({ date: NOW, op: 'Мобильные сервисы', changes: `Сервис ${on ? 'выключили' : 'включили'}`, comment: '', user: 'Петров И. С.' });
          renderSvc();
          SNC.toast({ type: 'ok', title: `${r.service}: ${on ? 'выключен' : 'включён'}`, text: 'Состояние синхронизируется с сервисом партнёра.' });
        });
        return;
      }
      const lg = e.target.closest('[data-svc-log]');
      if (lg) {
        const r = rowOf(lg); if (!r) return;
        $('[data-f="svcl"]').textContent = `${r.service} · ${org.name}`;
        $('#svcl-rows').innerHTML = r.log.length ? r.log.map(l => `<tr><td>${esc(l.type)}</td><td class="mono">${esc(l.params)}</td><td class="mono">${esc(l.pos)}</td><td>${esc(l.at)}</td></tr>`).join('') : '<tr><td colspan="4">Запросов не зафиксировано.</td></tr>';
        SNC.dialog.open('dlg-svc-log');
        return;
      }
      const opb = e.target.closest('[data-svc-ops]');
      if (opb) {
        const r = rowOf(opb); if (!r) return;
        $('[data-f="svco"]').textContent = `${r.service} · ${org.name}`;
        $('#svco-rows').innerHTML = r.ops.length ? r.ops.map(o => `<tr><td>${esc(o.date)}</td><td>${esc(o.op)}</td><td>${esc(o.changes)}</td><td>${esc(o.comment || '—')}</td><td>${esc(o.user)}</td></tr>`).join('') : '<tr><td colspan="5">Операций не зафиксировано.</td></tr>';
        SNC.dialog.open('dlg-svc-ops');
        return;
      }
      const ed = e.target.closest('[data-svc-edit]');
      if (ed) { openSvcEdit(rowOf(ed)); return; }
      const eye = e.target.closest('[data-svc-eye]');
      if (eye) {
        const r = rowOf(eye); if (!r) return;
        const allOn = svcCount(r) === stations.length;
        askConfirm('ТО группы «Без группы»', allOn ? `Видимость будет выключена для всех точек группы (${stations.length}).` : `Видимость будет включена для всех точек группы (${stations.length}).`, allOn ? 'banner--err' : 'banner--info', () => {
          r.shopKeys = allOn ? [] : 'all';
          r.lastOp = `${TODAY} · ${allOn ? 'Видимость ТО выключили' : 'Видимость ТО включили'}`;
          renderSvc();
          const tr = $(`#svc-rows tr[data-svc-row="${r.partnerId}"]`);
          if (tr) { tr.querySelector('[data-svc-exp]').setAttribute('aria-expanded', 'true'); tr.nextElementSibling.hidden = false; }
        });
        return;
      }
      const shop = e.target.closest('[data-svc-shop]');
      if (shop) {
        const r = rowOf(shop); if (!r) return;
        const code = shop.dataset.svcShop;
        const st = stations.find(s => s.code === code);
        const on = svcVisible(r, code);
        askConfirm(r.service, `Видимость ${on ? 'отключена' : 'включена'} №${code}: ${st ? st.name : ''}`, on ? 'banner--err' : 'banner--info', () => {
          svcSetVisible(r, code, !on);
          r.lastOp = `${TODAY} · ${!on ? 'Видимость ТО включили' : 'Видимость ТО выключили'}`;
          renderSvc();
          const tr = $(`#svc-rows tr[data-svc-row="${r.partnerId}"]`);
          if (tr) { tr.querySelector('[data-svc-exp]').setAttribute('aria-expanded', 'true'); tr.nextElementSibling.hidden = false; }
        });
      }
    });
    const SVC_PARTNERS = D.ORGS_ALL.filter(o => o.type === 4 || o.type === 3);
    const svcKeyRule = pid => pid === 6 ? 'ask' : 'generated';
    const genKey = pid => `${pid === 6 ? 'pp' : 'sv'}-${(pid * 7919 % 65536).toString(16).padStart(4, '0')}-${(pid * 104729 % 65536).toString(16).padStart(4, '0')}-${(pid * 15485863 % 65536).toString(16).padStart(4, '0')}`;
    const svcHasFeat = pid => ((window.SNC_ORGS_EXTRA || {})[pid]?.features || []).length > 0;
    let svcCtx = null;
    const svcFormOk = () => {
      const pid = Number($('#svc-partner').value || 0);
      const key = $('#svc-key').value.trim();
      return !!pid && !!key && svcHasFeat(pid) && (!svcCtx || key !== svcCtx.apiKey || $('#svc-comment').value.trim() !== (svcCtx.comment || ''));
    };
    const updateSvcGo = () => { $('#svc-add-go').disabled = !svcFormOk(); };
    const fillSvcPartners = () => {
      const connected = new Set(svcRows.map(r => r.partnerId));
      $('#svc-partner').innerHTML = '<option value="">Укажите сервис</option>' + SVC_PARTNERS.filter(o => !connected.has(o.id)).map(o => `<option value="${o.id}">${esc(o.short || o.name)}</option>`).join('');
    };
    const openSvcAdd = () => {
      svcCtx = null;
      $('#dlg-sa-t').textContent = 'Добавить сервис';
      fillSvcPartners();
      $('#svc-partner').value = ''; $('#svc-partner').disabled = false;
      $('#svc-key').value = ''; $('#svc-key-regen').hidden = true;
      $('#svc-lic-warn').hidden = true; $('#svc-key-hint').hidden = true;
      $('#svc-comment').value = '';
      updateSvcGo();
      SNC.dialog.open('dlg-svc-add');
    };
    const openSvcEdit = r => {
      if (!r) return;
      svcCtx = { ...r };
      fillSvcPartners();
      const sel = $('#svc-partner');
      if (!sel.querySelector(`option[value="${r.partnerId}"]`)) sel.insertAdjacentHTML('beforeend', `<option value="${r.partnerId}">${esc(r.service)}</option>`);
      $('#dlg-sa-t').textContent = 'Редактировать сервис';
      sel.value = String(r.partnerId); sel.disabled = true;
      $('#svc-key').value = r.apiKey; $('#svc-key-regen').hidden = true;
      $('#svc-lic-warn').hidden = svcHasFeat(r.partnerId);
      $('#svc-key-hint').hidden = true;
      $('#svc-comment').value = r.comment || '';
      updateSvcGo();
      SNC.dialog.open('dlg-svc-add');
    };
    $('#svc-add-open').addEventListener('click', openSvcAdd);
    $('#svc-partner').addEventListener('change', () => {
      const pid = Number($('#svc-partner').value || 0);
      $('#svc-lic-warn').hidden = !pid || svcHasFeat(pid);
      $('#svc-key-regen').hidden = !pid || svcKeyRule(pid) !== 'generated';
      $('#svc-key-hint').hidden = !pid;
      if (pid) {
        const [hint, cls] = svcKeyRule(pid) === 'generated' ? ['API-ключ генерируется автоматически и передаётся сервису.', 'banner--info'] : ['API-ключ необходимо запросить у сервиса.', 'banner--warn'];
        $('#svc-key-hint').className = `banner ${cls}`;
        $('#svc-key-hint-text').textContent = hint;
        $('#svc-key').value = svcKeyRule(pid) === 'generated' && svcHasFeat(pid) ? genKey(pid) : '';
      } else $('#svc-key').value = '';
      updateSvcGo();
    });
    $('#svc-key-regen').addEventListener('click', () => { $('#svc-key').value = `${genKey(Number($('#svc-partner').value || 0))}-r`; updateSvcGo(); });
    $('#svc-key-copy').addEventListener('click', async () => {
      const v = $('#svc-key').value.trim(); if (!v) return;
      try { await navigator.clipboard.writeText(v); SNC.toast({ type: 'ok', title: 'API Key скопирован' }); }
      catch { SNC.toast({ type: 'warn', title: 'Не удалось скопировать', text: 'Браузер запретил доступ к буферу обмена.' }); }
    });
    $('#svc-comment').addEventListener('input', updateSvcGo);
    $('#svc-add-form').addEventListener('submit', e => {
      e.preventDefault();
      if ($('#svc-add-go').disabled) return;
      const pid = Number($('#svc-partner').value || 0);
      const p = D.ORGS_ALL.find(o => o.id === pid);
      const key = $('#svc-key').value.trim(), comment = $('#svc-comment').value.trim();
      if (svcCtx) {
        const r = svcRows.find(x => x.partnerId === svcCtx.partnerId);
        if (r) {
          r.apiKey = key; r.comment = comment;
          r.ops.unshift({ date: NOW, op: 'Редактирование', changes: key !== svcCtx.apiKey ? 'API-ключ обновлён' : 'Изменён комментарий', comment, user: 'Петров И. С.' });
          r.lastOp = `${TODAY} · Сервис отредактирован`;
        }
        SNC.dialog.close('dlg-svc-add');
        renderSvc();
        SNC.toast({ type: 'ok', title: 'Сервис обновлен', text: `${p ? p.short || p.name : ''} · ${org.name}` });
      } else {
        svcRows.push({ service: p ? p.short || p.name : '', partnerId: pid, apiKey: key, comment, status: 3, shopKeys: [], lastOp: `${TODAY} · Сервис подключён`, log: [], ops: [] });
        SNC.dialog.close('dlg-svc-add');
        renderSvc();
        SNC.toast({ type: 'ok', title: 'Сервис добавлен', text: 'Видимость точек выключена — раскройте строку и откройте сервису нужные ТО.' });
      }
    });
  }
  if (isPartner) {
    const tree = (window.SNC_PARTNER_SERVICES_TREE || {}).services || [];
    let psvcId = tree.length ? tree[0].partnerId : null;
    $('#psvc').innerHTML = `<div class="dt__bar"><p class="dt__note" style="font-weight:700;color:var(--text);margin-right:16px">Список сервисов</p>
        <div class="seg" role="group" aria-label="Сервисы партнёра" data-psvc-seg>${tree.map((s, i) => `<button class="seg__btn" type="button" aria-pressed="${i === 0}" data-v="${s.partnerId}" style="position:relative">${esc(s.name)}<span class="badge">${new Set(s.clients.map(c => c.organizationId)).size}</span></button>`).join('')}</div>
        <span class="dt__spacer"></span>
        <label class="in-wrap"><span class="sr-only">Поиск по клиентам</span><svg class="ico" aria-hidden="true"><use href="#i-search"/></svg><input class="in" type="search" id="psvc-q" placeholder="Клиент, API-ключ"></label></div>
      <div id="psvc-rows"></div>`;
    const renderPsvc = () => {
      const q = ($('#psvc-q').value || '').trim().toLowerCase();
      const svc = tree.find(s => s.partnerId === psvcId);
      const list = svc ? svc.clients.filter(c => !q || [c.name, c.apiKey].some(v => String(v || '').toLowerCase().includes(q))) : [];
      $('#psvc-rows').innerHTML = !svc ? '<div class="empty"><div class="empty__title">Сервисы не распространяются</div><p class="empty__text">Клиенты смогут использовать сервисы после подключения лицензий.</p></div>'
        : `<div class="dt__scroll"><table class="table"><caption class="sr-only">Клиенты сервиса ${esc(svc.name)}</caption><thead><tr><th scope="col">Клиент</th><th scope="col">API Key</th><th scope="col">Статус</th><th scope="col" class="num-cell">Количество ТО</th></tr></thead>
        <tbody>${list.length ? list.map(c => `<tr><td class="cell-main">${esc(c.name)}</td><td><span class="mono" data-tip="${esc(c.apiKey)}">${esc(c.apiKey)}</span> ${copyBtn(c.apiKey)}</td><td>${svcSt(c.status)}</td><td class="num-cell mono">${nf.format(c.visible)}</td></tr>`).join('') : `<tr><td colspan="4">${q ? 'Ничего не найдено.' : 'Клиентов не найдено.'}</td></tr>`}</tbody></table></div>`;
    };
    renderPsvc();
    $('#psvc-q').addEventListener('input', renderPsvc);
    $('#psvc').addEventListener('click', async e => {
      const b = e.target.closest('[data-psvc-seg] .seg__btn');
      if (b) {
        psvcId = Number(b.dataset.v);
        $$('#psvc [data-psvc-seg] .seg__btn').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        renderPsvc();
        return;
      }
      const copy = e.target.closest('[data-key-copy]');
      if (copy) {
        try { await navigator.clipboard.writeText(copy.dataset.keyCopy); SNC.toast({ type: 'ok', title: 'API Key скопирован' }); }
        catch { SNC.toast({ type: 'warn', title: 'Не удалось скопировать', text: 'Браузер запретил доступ к буферу обмена.' }); }
      }
    });
  }

  /* ---------- Квоты по клиентам (только партнёр) ----------
     По боевой вкладке AdminOrganizationsPartnerSpecQuotas: секция на каждую лицензию
     со статистикой Количество/Выделено/Использовано/Свободно, внутри — клиенты
     (квота степпером, использовано, доступно, удаление обнулением), явные
     «Отменить»/«Сохранить», осиротевшие строки и история с фильтрами клиент/лицензия
     и правкой комментария на всё событие (боевой OperationCommentCell). */
  if (isPartner && X.features) {
    const features = X.features;
    const quotas = [...X.quotas];
    quotas.forEach(q => { q.initial = q.quota; });
    /* Осиротевшие строки: квоты на клиентов, которых больше нет у партнёра (демо-константы). */
    const orphans = [
      { client: 900, clientName: 'ООО «Север-Логистик»', feature: 0, quota: 6, used: 2 },
      { client: 901, clientName: 'АО «Юг-Транс»', feature: 1, quota: 4, used: 0 }
    ];
    orphans.forEach(o => { o.initial = o.quota; });
    /* История: одно событие разворачивается в строки «клиент × лицензия»;
       плоские демо-записи разворачиваем в события по одному изменению. */
    const qevents = (X.quotaOps || []).map((o, i) => {
      const m = /Квота: (\d+) → (\d+)/.exec(o.change);
      return { guid: `ev${i}`, date: o.date, user: o.user, comment: '', commentEditedAt: null,
        changes: [{ client: o.client, feature: o.feature, old: m ? Number(m[1]) : null, nw: m ? Number(m[2]) : null }] };
    });
    const sumQuota = fi => quotas.filter(q => q.feature === fi).reduce((a, q) => a + q.quota, 0);
    const statsOf = fi => {
      const rows = quotas.filter(q => q.feature === fi);
      const allocated = rows.reduce((a, q) => a + q.quota, 0);
      return { count: features[fi].total, allocated, used: rows.reduce((a, q) => a + q.used, 0), free: features[fi].total - allocated };
    };
    const qchip = (cls, label, v) => `<span class="st st--plain ${cls}">${label}: ${v}</span>`;
    const qchips = s => qchip('', 'Количество', s.count) + qchip('st--info', 'Выделено', s.allocated) + qchip('st--warn', 'Использовано', s.used) + qchip(s.free < 0 ? 'st--err' : 'st--ok', 'Свободно', s.free);
    const qst = q => { const free = q.quota - q.used; return free < 0 ? 'err' : q.quota && q.used / q.quota >= .85 ? 'warn' : 'ok'; };
    const qstepper = (q, label) => `<div class="num" style="width:130px;height:34px"><button type="button" data-step="-1" aria-label="Меньше"><svg class="ico" aria-hidden="true"><use href="#i-minus"/></svg></button><input type="number" min="0" max="999" value="${q.quota}" aria-label="${esc(label)}" data-quota><button type="button" data-step="1" aria-label="Больше"><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg></button></div>`;
    const quotaRow = q => `<tr data-qrow="c-${q.client}-${q.feature}">
      <td class="cell-main"><a href="organization.html?org=${q.client}">${esc(q.clientName)}</a>${q.quota === 0 ? `<span class="cell-sub">${q.initial > 0 ? 'Квота обнулена — сохраните, чтобы применить' : 'Квота не выделена'}</span>` : ''}</td>
      <td>${qstepper(q, `Квота: ${esc(q.clientName)}, ${esc(features[q.feature].name)}`)}</td>
      <td class="num-cell">${q.used}</td>
      <td><span class="st st--plain st--${qst(q)}" data-avail>${q.quota === 0 ? '—' : `доступно ${q.quota - q.used}`}</span></td>
      <td class="col-actions"><button class="icon-btn icon-btn--sm" type="button" data-qdel data-tip="${q.used > 0 ? 'Использованную квоту удалить нельзя' : 'Удалить квоту (обнулить)'}" aria-label="Удалить квоту: ${esc(q.clientName)}"${q.used > 0 ? ' aria-disabled="true"' : ''}>${ico('i-trash')}</button></td></tr>`;
    const quotaHead = `<thead><tr><th scope="col">Клиент</th><th scope="col" style="width:160px">Квота</th><th scope="col" class="num-cell">Использовано</th><th scope="col">Доступно</th><th class="col-actions" scope="col">Действия</th></tr></thead>`;
    const hasChanges = () => quotas.some(q => q.quota !== q.initial) || orphans.some(o => o.quota !== o.initial);
    const hasErrors = () => quotas.some(q => q.quota < q.used) || features.some((f, fi) => statsOf(fi).free < 0);
    const syncBtns = () => { const s = $('#q-save'), c = $('#q-cancel'); if (s) s.disabled = !hasChanges() || hasErrors(); if (c) c.disabled = !hasChanges(); };
    const section = fi => {
      const f = features[fi], s = statsOf(fi);
      const rows = quotas.filter(q => q.feature === fi).sort((a, b) => a.clientName.localeCompare(b.clientName));
      return `<section class="panel" data-qsec="${fi}" aria-labelledby="qs-${fi}-t" style="margin-top:16px">
        <div class="panel__head"><div><h2 class="panel__title" id="qs-${fi}-t">${esc(f.name)}</h2></div><div class="panel__tools" data-qstats style="display:flex;gap:6px;flex-wrap:wrap">${qchips(s)}</div></div>
        ${rows.length ? `<div class="dt__scroll"><table class="table"><caption class="sr-only">Квоты: ${esc(f.name)}</caption>${quotaHead}<tbody>${rows.map(quotaRow).join('')}</tbody></table></div>`
          : '<p class="muted" style="padding:12px 16px;font-size:13px">По этой лицензии квоты ещё не распределены.</p>'}
        <div style="padding:10px 16px 14px"><button class="btn btn--outline btn--xs" type="button" data-qadd="${fi}"${s.free <= 0 ? ' aria-disabled="true" data-tip="Свободного объёма по лицензии нет"' : ''}><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg><span>Добавить клиента</span></button></div>
      </section>`;
    };
    const orphansHtml = () => orphans.length ? `<details class="panel" data-qorph style="margin-top:16px">
      <summary style="cursor:pointer;padding:12px 16px;font-weight:700;font-size:14px">Осиротевшие строки (${orphans.length})</summary>
      <div class="banner banner--warn" style="margin:0 16px"><svg class="ico" aria-hidden="true"><use href="#i-warn"/></svg><div class="banner__text">Эти клиенты больше не относятся к партнёру. Квоту можно изменить в пределах исходной или обнулить.</div></div>
      <div class="dt__scroll" style="padding-top:8px"><table class="table"><caption class="sr-only">Осиротевшие строки квот</caption>
        <thead><tr><th scope="col">Лицензия</th><th scope="col">Клиент</th><th scope="col" style="width:160px">Квота</th><th scope="col" class="num-cell">Использовано</th><th class="col-actions" scope="col">Действия</th></tr></thead>
        <tbody>${orphans.map(o => `<tr data-qrow="o-${o.client}-${o.feature}">
          <td>${esc(features[o.feature].name)}</td><td>${esc(o.clientName)}</td>
          <td>${qstepper(o, `Квота (осиротевшая): ${esc(o.clientName)}`)}</td>
          <td class="num-cell">${o.used}</td>
          <td class="col-actions"><button class="btn btn--outline btn--xs" type="button" data-qzero data-tip="${o.used > 0 ? 'Есть использованные лицензии — обнулить нельзя' : 'Обнулить квоту'}"${o.used > 0 || o.quota === 0 ? ' aria-disabled="true"' : ''}>Обнулить</button></td></tr>`).join('')}</tbody></table></div>
    </details>` : '';
    const renderQuota = (qq = '') => {
      $('#quota').innerHTML = `<div class="dt__bar"><label class="dt-search"><span class="sr-only">Поиск по клиенту</span><svg class="ico" aria-hidden="true"><use href="#i-search"/></svg><input class="in" type="search" placeholder="Поиск по клиенту" data-quota-search value="${esc(qq)}"></label>
        <p class="muted" style="font-size:13px;margin-right:auto">Правки вступают после «Сохранить»: квота не ниже использованного, сумма квот — не больше объёма лицензии.</p>
        <button class="btn btn--outline btn--xs" type="button" id="q-hist-btn"><svg class="ico" aria-hidden="true"><use href="#i-history"/></svg><span>История</span></button>
        <button class="btn btn--outline btn--xs" type="button" id="q-cancel" disabled>Отменить</button>
        <button class="btn btn--primary btn--xs" type="button" id="q-save" disabled>Сохранить</button></div>
      ${features.map((f, fi) => section(fi)).join('')}
      ${orphansHtml()}`;
      bindSteppers();
      if (qq) { const q = qq.trim().toLowerCase(); $$('#quota tbody tr').forEach(tr => { tr.hidden = q && !tr.textContent.toLowerCase().includes(q); }); }
    };
    const bindSteppers = () => $$('#quota .num').forEach(n => {
      const inp = $('input', n);
      $$('[data-step]', n).forEach(b => b.addEventListener('click', () => {
        inp.value = Math.max(0, (Number(inp.value) || 0) + Number(b.dataset.step));
        inp.dispatchEvent(new Event('change', { bubbles: true }));
      }));
    });
    const quotaErr = msg => SNC.toast({ type: 'err', title: 'Квоту не сохранить', text: msg });
    const findQ = tr => {
      const [kind, cid, fi] = tr.dataset.qrow.split('-');
      return { kind, q: (kind === 'c' ? quotas : orphans).find(x => x.client === Number(cid) && x.feature === Number(fi)) };
    };
    const updRowView = tr => {
      const { kind, q } = findQ(tr);
      if (kind === 'o') {
        const zero = tr.querySelector('[data-qzero]');
        const dis = q.used > 0 || q.quota === 0;
        zero.toggleAttribute('aria-disabled', dis);
        zero.setAttribute('data-tip', q.used > 0 ? 'Есть использованные лицензии — обнулить нельзя' : 'Обнулить квоту');
        syncBtns();
        return;
      }
      const avail = tr.querySelector('[data-avail]');
      if (avail) avail.outerHTML = `<span class="st st--plain st--${qst(q)}" data-avail>${q.quota === 0 ? '—' : `доступно ${q.quota - q.used}`}</span>`;
      const s = statsOf(q.feature);
      $(`[data-qsec="${q.feature}"] [data-qstats]`).innerHTML = qchips(s);
      const addBtn = $(`[data-qsec="${q.feature}"] [data-qadd]`);
      addBtn.toggleAttribute('aria-disabled', s.free <= 0);
      if (s.free <= 0) addBtn.setAttribute('data-tip', 'Свободного объёма по лицензии нет'); else addBtn.removeAttribute('data-tip');
      syncBtns();
    };
    $('#quota').addEventListener('input', e => {
      if (!e.target.closest('[data-quota-search]')) return;
      const q = e.target.value.trim().toLowerCase();
      $$('#quota tbody tr').forEach(tr => { tr.hidden = q && !tr.textContent.toLowerCase().includes(q); });
    });
    $('#quota').addEventListener('change', e => {
      const inp = e.target.closest('[data-quota]'); if (!inp) return;
      const tr = inp.closest('tr');
      const { kind, q } = findQ(tr);
      const nv = Math.max(0, Number(inp.value) || 0);
      if (kind === 'c') {
        if (nv < q.used) { quotaErr('Квота не может быть меньше уже использованного.'); inp.value = q.quota; return; }
        const others = sumQuota(q.feature) - q.quota;
        if (others + nv > features[q.feature].total) { quotaErr(`Сумма квот превышает общий объём по этой лицензии (${features[q.feature].total}).`); inp.value = q.quota; return; }
      } else if (nv > q.initial) { quotaErr(`Квота не может превышать исходную (${q.initial}).`); inp.value = q.quota; return; }
      if (nv === q.quota) return;
      q.quota = nv;
      updRowView(tr);
    });
    const saveQuotas = () => {
      const changes = [];
      quotas.filter(q => q.quota !== q.initial).forEach(q => changes.push({ client: q.clientName, feature: features[q.feature].name, old: q.initial, nw: q.quota, row: q }));
      orphans.filter(o => o.quota !== o.initial).forEach(o => changes.push({ client: o.clientName, feature: features[o.feature].name, old: o.initial, nw: o.quota }));
      if (!changes.length) return;
      qevents.unshift({ guid: `ev${Date.now()}`, date: NOW, user: 'И. Петров', comment: '', commentEditedAt: null,
        changes: changes.map(c => ({ client: c.client, feature: c.feature, old: c.old, nw: c.nw })) });
      changes.forEach(c => { if (c.row) { c.row.initial = c.row.quota; c.row.added = false; } });
      orphans.forEach(o => { o.initial = o.quota; });
      renderQuota(); syncBtns();
      SNC.toast({ type: 'ok', title: 'Квоты обновлены', text: `Изменений: ${changes.length}.` });
    };
    const cancelQuotas = () => {
      for (let i = quotas.length - 1; i >= 0; i--) if (quotas[i].added) quotas.splice(i, 1);
      quotas.forEach(q => { q.quota = q.initial; });
      orphans.forEach(o => { o.quota = o.initial; });
      renderQuota(); syncBtns();
    };
    $('#quota').addEventListener('click', e => {
      if (e.target.closest('#q-save')) { saveQuotas(); return; }
      if (e.target.closest('#q-cancel')) { cancelQuotas(); return; }
      if (e.target.closest('#q-hist-btn')) { fillQHistFilters(); renderQHist(); SNC.dialog.open('dlg-quota-hist'); return; }
      const del = e.target.closest('[data-qdel]');
      if (del) {
        if (del.getAttribute('aria-disabled') === 'true') return;
        const { q } = findQ(del.closest('tr'));
        q.quota = 0;
        renderQuota($('[data-quota-search]')?.value || ''); syncBtns();
        return;
      }
      const zero = e.target.closest('[data-qzero]');
      if (zero) {
        if (zero.getAttribute('aria-disabled') === 'true') return;
        const { q } = findQ(zero.closest('tr'));
        q.quota = 0;
        renderQuota($('[data-quota-search]')?.value || ''); syncBtns();
        return;
      }
      const add = e.target.closest('[data-qadd]');
      if (add && add.getAttribute('aria-disabled') !== 'true') openQAdd(Number(add.dataset.qadd));
    });
    /* История изменений квот: фильтры клиент/лицензия + сброс; комментарий правится на событие. */
    const qhRows = () => qevents.flatMap(ev => ev.changes.map(ch => ({ ev, ch })));
    const fillQHistFilters = () => {
      const rows = qhRows();
      const opts = (key, all) => [`<option value="">${all}</option>`, ...[...new Set(rows.map(r => r.ch[key]))].sort((a, b) => a.localeCompare(b)).map(v => `<option value="${esc(v)}">${esc(v)}</option>`)].join('');
      $('#qh-f-client').innerHTML = opts('client', 'Все клиенты');
      $('#qh-f-feature').innerHTML = opts('feature', 'Все лицензии');
    };
    const renderQHist = () => {
      const fc = $('#qh-f-client').value, ff = $('#qh-f-feature').value;
      const rows = qhRows().filter(r => (!fc || r.ch.client === fc) && (!ff || r.ch.feature === ff));
      $('#qh-body').innerHTML = rows.length ? rows.map(({ ev, ch }) => `<tr data-qev="${ev.guid}">
        <td class="mono">${esc(ev.date)}</td><td>${esc(ch.client)}</td><td>${esc(ch.feature)}</td>
        <td class="mono"><span class="st st--plain">${ch.old ?? '—'}</span> → <span class="st st--plain st--ok">${ch.nw}</span></td>
        <td>${esc(ev.comment || '—')}${ev.comment ? `<span class="cell-sub">Правка: ${esc(ev.commentEditedAt)}</span>` : ''}
          <button class="icon-btn icon-btn--sm" type="button" data-qcmt="${ev.guid}" data-tip="Изменить комментарий" aria-label="Изменить комментарий"><svg class="ico" aria-hidden="true"><use href="#i-edit"/></svg></button></td>
        <td>${esc(ev.user)}</td></tr>`).join('')
        : '<tr><td colspan="6"><div class="empty"><div class="empty__title">Ничего не найдено</div><p class="empty__text">По выбранным фильтрам операций нет.</p></div></td></tr>';
      $('#qh-reset').hidden = !(fc || ff);
    };
    $('#qh-f-client').addEventListener('change', renderQHist);
    $('#qh-f-feature').addEventListener('change', renderQHist);
    $('#qh-reset').addEventListener('click', () => { $('#qh-f-client').value = ''; $('#qh-f-feature').value = ''; renderQHist(); });
    let qcmtGuid = null;
    $('#dlg-quota-hist').addEventListener('click', e => {
      const b = e.target.closest('[data-qcmt]'); if (!b) return;
      qcmtGuid = b.dataset.qcmt;
      $('#qcmt-text').value = qevents.find(x => x.guid === qcmtGuid)?.comment || '';
      SNC.dialog.open('dlg-qcmt');
    });
    $('#form-qcmt').addEventListener('submit', e => {
      e.preventDefault();
      const ev = qevents.find(x => x.guid === qcmtGuid); if (!ev) { SNC.dialog.close('dlg-qcmt'); return; }
      ev.comment = $('#qcmt-text').value.trim();
      ev.commentEditedAt = ev.comment ? NOW : null;
      SNC.dialog.close('dlg-qcmt');
      renderQHist();
      SNC.toast({ type: 'ok', title: 'Комментарий сохранён', text: 'Обновлены все строки события.' });
    });
    /* «Добавить клиента» из секции лицензии: лицензия зафиксирована, квота — явная правка до «Сохранить». */
    const form = $('#quota-add-form');
    const usedPairs = () => quotas.map(q => `${q.client}-${q.feature}`);
    $('#q-client').insertAdjacentHTML('beforeend', D.ORGS.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join(''));
    $('#q-feature').insertAdjacentHTML('beforeend', features.map((f, i) => `<option value="${i}">${esc(f.name)}</option>`).join(''));
    const freeLeft = fi => features[fi] ? features[fi].total - sumQuota(fi) : 0;
    const updFree = () => { const fi = $('#q-feature').value; $('#q-free').textContent = fi !== '' ? `Свободно по лицензии: ${freeLeft(Number(fi))}` : ''; };
    $('#q-feature').addEventListener('change', updFree);
    const openQAdd = fi => {
      form.reset();
      $('#q-feature').value = String(fi);
      $('#q-feature').disabled = true;
      $('#q-quota').value = '';
      updFree();
      $('#dlg-quota-add').addEventListener('close', () => { $('#q-feature').disabled = false; }, { once: true });
      SNC.dialog.open('dlg-quota-add');
    };
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!SNC.validate(form)) return;
      const cid = Number($('#q-client').value), fi = Number($('#q-feature').value), quota = Math.max(0, Number($('#q-quota').value) || 0);
      if (usedPairs().includes(`${cid}-${fi}`)) { quotaErr('У клиента уже есть квота по этой лицензии.'); return; }
      if (quota > freeLeft(fi)) { quotaErr(`Сумма квот превышает общий объём по этой лицензии (${features[fi].total}).`); return; }
      const c = D.ORGS.find(o => o.id === cid);
      quotas.push({ client: cid, clientName: c.name, feature: fi, quota, used: 0, initial: 0, added: true });
      form.dispatchEvent(new Event('reset'));
      $('#q-feature').disabled = false;
      SNC.dialog.close('dlg-quota-add');
      renderQuota(); syncBtns();
      SNC.toast({ type: 'ok', title: 'Клиент добавлен', text: `${c.name}: квота ${quota} на «${features[fi].name}». Не забудьте сохранить.` });
    });
    renderQuota();
    syncBtns();
  }

  /* ---------- Управление обновлениями ----------
     Слева — доступные версии (вкладки «Стабильные»/«Исправленные»/«Бета»), справа — распределение
     по рабочим местам: «для всех» и «индивидуальные обновления ТО». Подтверждения — с обоснованием. */
  const updates = S.orgUpdates.map(u => ({ ...u }));
  const avail = S.orgAvailable.map(a => ({ ...a }));
  const updOps = S.updateOps.map(r => [...r]);
  const VTYPES = ['Стабильные', 'Исправленные', 'Бета'];
  const updUI = { tab: 'Стабильные' };
  const nowStamp = '30.09.2026 14:05';
  const updRow = u => `<tr data-upd="${u.id}"><td class="cell-main">${esc(u.feature)}${u.place ? `<span class="cell-sub">${esc(u.place)}</span>` : ''}</td><td class="mono">${esc(u.version)}</td><td>${esc(u.name)}</td><td class="mono">${u.number}</td><td class="mono">${u.date}</td>
    <td class="col-actions"><button class="icon-btn icon-btn--sm" type="button" data-upd-cancel data-tip="Отменить обновление" aria-label="Отменить обновление ${esc(u.feature)} ${esc(u.version)}">${ico('i-trash')}</button></td></tr>`;
  const updGroupHtml = (key, title, cancelAll) => {
    const list = updates.filter(u => u.group === key);
    return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 16px 6px"><h3 style="font-size:12.5px;font-weight:700;margin:0">${title}</h3>
      ${cancelAll && list.length ? `<button class="btn btn--ghost btn--xs" type="button" data-upd-cancel-all>Отменить всё</button>` : ''}</div>
      ${list.length ? `<div class="dt__scroll" style="max-height:240px"><table class="table"><caption class="sr-only">${title}</caption><thead><tr><th scope="col">Лицензия</th><th scope="col">Версия</th><th scope="col">Наименование</th><th scope="col">Номер</th><th scope="col">Доступно до</th><th class="col-actions" scope="col">Действия</th></tr></thead>
      <tbody>${list.map(updRow).join('')}</tbody></table></div>` : '<p class="muted" style="padding:0 16px 10px;font-size:13px">Нет данных</p>'}`;
  };
  const updCard = a => `<div data-avail="${a.id}" style="padding:12px 16px;border-bottom:1px solid var(--line)">
    <div style="display:flex;align-items:center;gap:12px">
      <div style="min-width:0"><strong>${esc(a.feature)} ${esc(a.version)}</strong><span class="cell-sub">Доступно до: ${esc(a.date)}</span></div>
      <span class="row-acts" style="margin-left:auto">
        ${a.feature === 'СНК-АЗС' ? `<button class="icon-btn icon-btn--sm" type="button" data-upd-ind="${a.id}" data-tip="Установить индивидуальное обновление" aria-label="Установить индивидуальное обновление: ${esc(a.feature)} ${esc(a.version)}">${ico('i-station')}</button>` : ''}
        <button class="icon-btn icon-btn--sm" type="button" data-upd-all="${a.id}" data-tip="Установить обновления для ВСЕХ рабочих мест" aria-label="Установить обновления для ВСЕХ рабочих мест: ${esc(a.feature)} ${esc(a.version)}">${ico('i-check')}</button>
      </span></div>
    ${a.desc ? `<details style="margin-top:8px"><summary style="cursor:pointer;font-size:13px;color:var(--text-muted)">Описание обновления</summary><p class="muted" style="font-size:13px;margin:6px 0 0;white-space:pre-wrap">${esc(a.desc)}</p></details>` : ''}</div>`;
  const renderUpd = () => {
    count('upd', updates.filter(u => u.group === 'one').length || '');
    $('#upd').innerHTML = `<div class="card-cols">
      <section class="panel" aria-labelledby="upd-avail-t"><div class="panel__head"><div><h2 class="panel__title" id="upd-avail-t">Доступные версии для распределения</h2></div></div>
        <div class="tabs" role="tablist" aria-label="Тип версии">${VTYPES.map(t => `<button class="tab" role="tab" type="button" data-upd-tab="${t}" aria-selected="${updUI.tab === t}"${t === 'Бета' ? ' aria-disabled="true" data-tip="Бета-версии выпускает эмитент — для организаций они недоступны"' : ''}>${t}</button>`).join('')}</div>
        <div>${(() => { const list = avail.filter(a => a.vtype === updUI.tab); return list.length ? list.map(updCard).join('') : '<p class="muted" style="padding:14px 16px;font-size:13px">Нет данных</p>'; })()}</div></section>
      <section class="panel" aria-labelledby="upd-conf-t"><div class="panel__head"><div><h2 class="panel__title" id="upd-conf-t">Распределение версий по рабочим местам</h2></div>
        <div class="panel__tools"><button class="btn btn--outline btn--xs" type="button" data-dialog="drawer-upd-ops">${ico('i-history')}<span>История операций</span></button></div></div>
        ${updGroupHtml('all', 'Версии доступны для всех рабочих мест', false)}
        ${updGroupHtml('one', 'Индивидуальные обновления ТО', true)}
        <p class="muted" style="padding:8px 16px 12px;font-size:13px">Точки установят разрешённую версию после закрытия смены.</p></section></div>`;
  };
  renderUpd();
  /* Подтверждение операции с обоснованием (в бою — ConfirmDialog с textarea). */
  let updAsk = null;
  const openUpdAsk = (title, sub, content) => {
    $('#dlg-ua-t').textContent = title;
    $('#dlg-upd-ask [data-f="upd"]').textContent = sub;
    $('#ua-content').innerHTML = content;
    $('#ua-comment').value = '';
    SNC.dialog.open('dlg-upd-ask');
  };
  const logOp = (operation, update, targets, comment) => {
    updOps.unshift([nowStamp, operation, update, targets, 'Петров И. С.', comment || '—']);
    renderUpdOps();
  };
  $('#ua-go').addEventListener('click', () => {
    const comment = $('#ua-comment').value.trim();
    if (!updAsk) return;
    if (updAsk.kind === 'doneAll') {
      const a = updAsk.a;
      updates.push({ id: Date.now(), group: 'all', feature: a.feature, version: a.version, name: 'Плановый релиз', number: a.version.replace(/\D/g, '').slice(0, 4), date: a.date });
      logOp('Разрешение обновления', `${a.feature} ${a.version}`, 'Организация', comment);
      SNC.toast({ type: 'ok', title: 'Обновление распределено успешно', text: `${a.feature} ${a.version}` });
    }
    if (updAsk.kind === 'delete') {
      const u = updAsk.u;
      updates.splice(updates.indexOf(u), 1);
      logOp('Отмена разрешения', `${u.feature} ${u.version}`, u.group === 'one' ? 'Рабочие места' : 'Организация', comment);
      SNC.toast({ type: 'ok', title: 'Успешно удалено', text: `${u.feature} ${u.version}` });
    }
    if (updAsk.kind === 'deleteAll') {
      const one = updates.filter(x => x.group === 'one');
      one.forEach(x => updates.splice(updates.indexOf(x), 1));
      logOp('Отмена всех индивидуальных обновлений', `Индивидуальные обновления: ${one.length}`, 'Рабочие места', comment);
      SNC.toast({ type: 'ok', title: 'Всё успешно удалено' });
    }
    updAsk = null;
    SNC.dialog.close('dlg-upd-ask');
    renderUpd();
  });
  /* Индивидуальное обновление: выбор точек обслуживания. */
  const stationsOfOrg = () => D.stations.filter(s => s.org === org.id);
  $('#uo-list').addEventListener('change', () => {
    $('#uo-go').disabled = !$$('#uo-list input:checked').length;
  });
  $('#uo-go').addEventListener('click', () => {
    const chosen = $$('#uo-list input:checked').map(cb => ({ id: Number(cb.value), name: cb.dataset.name, code: cb.dataset.code }));
    const a = updAsk && updAsk.a;
    chosen.forEach((st, i) => updates.push({ id: Date.now() + i, group: 'one', feature: a.feature, version: a.version, name: 'Индивидуальное обновление', number: a.version.replace(/\D/g, '').slice(0, 4), date: a.date, place: `${st.name} · ${st.code}` }));
    logOp('Разрешение обновления', `${a.feature} ${a.version}`, `Рабочие места: ${chosen.map(s => s.code).join(' • ')}`, $('#uo-comment').value.trim());
    updAsk = null;
    SNC.dialog.close('dlg-upd-one');
    renderUpd();
    SNC.toast({ type: 'ok', title: 'Обновление распределено успешно', text: `Выбрано точек: ${chosen.length}` });
  });
  $('#upd').addEventListener('click', e => {
    const tb = e.target.closest('[data-upd-tab]');
    if (tb) { if (tb.getAttribute('aria-disabled')) return; updUI.tab = tb.dataset.updTab; renderUpd(); return; }
    const allBtn = e.target.closest('[data-upd-all]');
    if (allBtn) {
      const a = avail.find(x => x.id === Number(allBtn.dataset.updAll));
      updAsk = { kind: 'doneAll', a };
      openUpdAsk('Разрешить обновление', `${a.feature} ${a.version} · ${org.name}`, 'Обновление будет установлено на <strong>ВСЕ</strong> рабочие места, у которых известна установленная версия.');
      return;
    }
    const ind = e.target.closest('[data-upd-ind]');
    if (ind) {
      const a = avail.find(x => x.id === Number(ind.dataset.updInd));
      updAsk = { kind: 'one', a };
      $('#dlg-upd-one [data-f="upd1"]').textContent = `${a.feature} ${a.version}`;
      $('#uo-list').innerHTML = stationsOfOrg().map(s => `<label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13.5px"><span class="cb"><input type="checkbox" value="${s.id}" data-name="${esc(s.name)}" data-code="${esc(s.code)}"><span class="cb__box"><svg viewBox="0 0 12 12"><path class="cb__tick" d="M2.5 6.2l2.3 2.3L9.5 3.5"/><path class="cb__dash" d="M3 6h6"/></svg></span></span>${esc(s.name)} · ${s.code}</label>`).join('');
      $('#uo-comment').value = '';
      $('#uo-go').disabled = true;
      SNC.dialog.open('dlg-upd-one');
      return;
    }
    const tr = e.target.closest('tr[data-upd]');
    const u = tr && updates.find(x => x.id === Number(tr.dataset.upd));
    if (e.target.closest('[data-upd-cancel]') && u) {
      updAsk = { kind: 'delete', u };
      openUpdAsk('Отменить обновление', `${u.feature} ${u.version}${u.place ? ` · ${u.place}` : ''}`, 'Данное обновление будет отменено.');
      return;
    }
    if (e.target.closest('[data-upd-cancel-all]')) {
      updAsk = { kind: 'deleteAll' };
      openUpdAsk('Отменить обновления', 'Индивидуальные обновления ТО', 'Данные обновления будут отменены.');
    }
  });
  /* История операций: область — список целей, длинные сворачиваются («ещё N»/«свернуть»). */
  const renderUpdOps = () => {
    $('#upd-ops').innerHTML = `<div class="dt__scroll"><table class="table"><caption class="sr-only">История операций с обновлениями</caption><thead><tr><th scope="col">Дата</th><th scope="col">Операция</th><th scope="col">Обновление</th><th scope="col">Область</th><th scope="col">Пользователь</th><th scope="col">Обоснование</th></tr></thead>
    <tbody>${updOps.map((r, ri) => `<tr>${r.map((v, i) => {
      if (i !== 3) return `<td${i === 0 || i === 2 ? ' class="mono"' : ''}>${esc(v)}</td>`;
      const parts = String(v).split(' • ');
      if (parts.length < 2) return `<td>${esc(v)}</td>`;
      return `<td><span data-targets="${ri}" data-open="0">${esc(parts[0])} <button class="btn btn--ghost btn--xs" type="button" data-upd-more>ещё ${parts.length - 1}</button></span><span data-targets-full="${ri}" hidden>${parts.map(esc).join(' • ')} <button class="btn btn--ghost btn--xs" type="button" data-upd-less>свернуть</button></span></td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`;
  };
  renderUpdOps();
  $('#upd-ops').addEventListener('click', e => {
    const more = e.target.closest('[data-upd-more]');
    if (more) { const ri = more.closest('[data-targets]').dataset.targets; $(`[data-targets="${ri}"]`, $('#upd-ops')).hidden = true; $(`[data-targets-full="${ri}"]`, $('#upd-ops')).hidden = false; }
    const less = e.target.closest('[data-upd-less]');
    if (less) { const ri = less.closest('[data-targets-full]').dataset.targetsFull; $(`[data-targets="${ri}"]`, $('#upd-ops')).hidden = false; $(`[data-targets-full="${ri}"]`, $('#upd-ops')).hidden = true; }
  });

  /* ---------- Офисное ПО ----------
     Основные рабочие места (СНК-Офис, СНК-ЛК-Офис, СНК-ПЦ, СНК-АСН, СНК-Личный кабинет) и дополнительные под ними.
     Действия: дополнительное место, конфигурационный файл, меню (история/редактирование/удаление),
     у копии ЛК — подключение к management (код подключения, привязка к машине, отзыв). */
  const soft = S.officeSoft.map(x => ({ ...x, children: x.children.map(c => ({ ...c })) }));
  const cidCell = v => v ? `<span class="mono" data-tip="${esc(v)}">${esc(v.slice(0, 9))}…</span>` : '<span class="muted">не привязан</span>';
  const softMenuName = x => x.type === 9905 ? 'soft-pa' : x.children?.length ? 'soft-del' : 'soft';
  const softRow = (x, child) => `<tr data-lvl="${child ? 1 : 0}" data-soft="${x.id}">
    <td class="cell-main"><div class="tt-cell"><div class="tt-body"><div class="tt-title"><span>${esc(S.SOFT_TYPES[x.type])}</span></div>${child ? '<div class="tt-sub">дополнительное место</div>' : ''}</div></div></td>
    <td>${cidCell(x.computerId)}</td><td class="mono">${esc(x.hasp)}</td><td>${esc(x.comment)}</td>
    <td class="col-actions3"><span class="row-acts">
      ${!child && x.type === 200 ? `<button class="icon-btn icon-btn--sm tt-add" type="button" data-soft-add data-tip="Добавить дополнительное рабочее место" aria-label="Добавить дополнительное рабочее место">${ico('i-plus')}</button>` : ''}
      ${x.type === 9905 ? `<button class="icon-btn icon-btn--sm" type="button" data-soft-pa data-tip="Подключение к management" aria-label="Подключение копии ЛК к management">${ico('i-external')}</button>` : ''}
      <button class="icon-btn icon-btn--sm" type="button" data-soft-cfg data-tip="Получить конфигурационный файл" aria-label="Получить конфигурационный файл: ${esc(x.comment)}">${ico('i-download')}</button>
      <button class="icon-btn icon-btn--sm" type="button" data-row-menu="${softMenuName(x)}" data-tip="Действия с рабочим местом" aria-label="Действия с рабочим местом: ${esc(x.comment)}"><svg class="ico" aria-hidden="true"><use href="#i-more"/></svg></button>
    </span></td></tr>`;
  const renderSoft = () => {
    count('soft', soft.reduce((a, x) => a + 1 + x.children.length, 0));
    $('#soft').innerHTML = `<div class="dt__bar"><p class="muted dt__note">Рабочие места офисных программ организации. Конфигурационный файл привязывает программу к организации и Hasp-ключу.</p>
        <button class="btn btn--outline btn--xs" type="button" data-soft-new>${ico('i-plus')}<span>Добавить рабочее место</span></button></div>
      <div class="dt__scroll"><table class="table table--tree"><caption class="sr-only">Офисное ПО</caption><thead><tr><th scope="col">Тип</th><th scope="col">Идентификатор ПК</th><th scope="col">Hasp-ключи</th><th scope="col">Комментарий</th><th class="col-actions3" scope="col">Действия</th></tr></thead>
      <tbody>${soft.map(x => softRow(x) + x.children.map(c => softRow(c, true)).join('')).join('')}</tbody></table></div>
      <template data-row-menu-tpl="soft"><div class="opts" role="menu" aria-label="Действия с рабочим местом">
        <button class="opt" role="menuitem" type="button" data-action="edit">Редактировать</button>
        <button class="opt" role="menuitem" type="button" data-action="delete">Удалить</button></div></template>
      <template data-row-menu-tpl="soft-del"><div class="opts" role="menu" aria-label="Действия с рабочим местом">
        <button class="opt" role="menuitem" type="button" data-action="edit">Редактировать</button>
        <button class="opt" role="menuitem" type="button" data-action="delete" aria-disabled="true" data-tip="Сначала удалите дополнительные рабочие места">Удалить</button></div></template>
      <template data-row-menu-tpl="soft-pa"><div class="opts" role="menu" aria-label="Действия с рабочим местом">
        <button class="opt" role="menuitem" type="button" data-action="history">История операций</button>
        <div class="opt-sep" role="separator"></div>
        <button class="opt" role="menuitem" type="button" data-action="edit">Редактировать</button>
        <button class="opt" role="menuitem" type="button" data-action="delete">Удалить</button></div></template>`;
  };
  const softById = id => { for (const p of soft) { if (p.id === id) return p; const c = p.children.find(x => x.id === id); if (c) return c; } return null; };
  const softParentOf = id => soft.find(p => p.children.some(c => c.id === id)) || null;
  renderSoft();

  /* Подключение копии ЛК (PaLink): состояние и журнал — демонстрационные. */
  const PA_STATUSES = { active: 'Ключ выдан', none: 'Не подключалась', revoked: 'Отозвана' };
  const pa = {
    status: 'active', online: true, machineBound: true,
    brokerUrl: 'wss://broker.sncard.ru/callout',
    lastHost: '10.20.4.17', lastSeenAt: '30.09.2026 08:41',
    code: '', codeUntil: '',
    events: [
      { d: '30.09.2026 08:41', t: 'Копия вошла', host: '10.20.4.17' },
      { d: '26.09.2026 16:03', t: 'Копия привязалась к машине', host: '10.20.4.17' },
      { d: '26.09.2026 16:02', t: 'Копия подключилась по коду', host: '10.20.4.17' }
    ],
    ops: [
      ['26.09.2026 16:02', 'Выдан код подключения', 'код действует до 03.10.2026', 'Петров И. С.'],
      ['26.09.2026 16:03', 'Код подключения погашен', 'с адреса 10.20.4.17', '—']
    ]
  };
  let curSoft = null;
  const softNow = '30.09.2026 14:05';
  const paSt = s => s === 'active' ? 'st--ok' : s === 'revoked' ? 'st--err' : 'st--plain';
  const renderPa = () => {
    $('#pa-kv').innerHTML = [
      ['Учётка', `<span class="st ${paSt(pa.status)}">${PA_STATUSES[pa.status]}</span>`],
      ['Соединение', pa.online ? '<span class="st st--ok">На связи</span>' : '<span class="st st--off">Нет соединения</span>'],
      ['Адрес копии', esc(pa.lastHost || '—')],
      ['Последний вход', esc(pa.lastSeenAt || '—')],
      ['Привязка к машине', pa.machineBound ? 'Привязана' : 'Сброшена — привяжется при следующем входе'],
      ['Последнее событие', pa.events[0] ? `${pa.events[0].d} — ${esc(pa.events[0].t)}` : 'Событий не было']
    ].map(([k, v]) => `<div class="kv"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    const hasCode = Boolean(pa.code);
    $('#pa-code-box').hidden = !hasCode;
    $('#pa-code-active').hidden = hasCode || !pa.codeUntil;
    if (hasCode) {
      $('#pa-broker').textContent = pa.brokerUrl;
      $('#pa-code').textContent = pa.code;
      $('#pa-code-hint').textContent = `Введите адрес брокера и код в админке копии ЛК, раздел «Подключение к management». Код показывается один раз и действует до ${pa.codeUntil}.`;
    } else if (pa.codeUntil) {
      $('#pa-code-active').textContent = `Действует код до ${pa.codeUntil}`;
    }
    $('#pa-reset-machine').disabled = !pa.machineBound;
    $('#pa-revoke').disabled = pa.status !== 'active' && !pa.codeUntil;
    $('#pa-journal-list').innerHTML = pa.events.length
      ? pa.events.map(e => `<div style="display:grid;grid-template-columns:10rem 1fr;gap:8px;padding:6px 0;border-bottom:1px solid var(--line);font-size:13.5px"><span class="muted">${e.d}</span><span>${esc(e.t)}${e.host ? ` <span class="muted">с адреса ${esc(e.host)}</span>` : ''}</span></div>`).join('')
      : '<p class="muted">Событий не было</p>';
  };
  const openPa = x => {
    curSoft = x;
    $('#dlg-pa-link [data-f="pa"]').textContent = `${x.comment} · ${S.SOFT_TYPES[x.type]}`;
    $('[data-pa-tab="main"]').click();
    renderPa();
    SNC.dialog.open('dlg-pa-link');
  };
  $('#dlg-pa-link').addEventListener('click', e => {
    const tb = e.target.closest('[data-pa-tab]');
    if (tb) {
      $$('#dlg-pa-link [data-pa-tab]').forEach(b => b.setAttribute('aria-selected', String(b === tb)));
      $('#pa-main').hidden = tb.dataset.paTab !== 'main';
      $('#pa-journal').hidden = tb.dataset.paTab !== 'journal';
    }
    const cp = e.target.closest('[data-pa-copy]');
    if (cp) {
      const text = $('#' + cp.dataset.paCopy).textContent;
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject())
        .then(() => SNC.toast({ type: 'ok', title: 'Скопировано' }))
        .catch(() => SNC.toast({ type: 'warn', title: 'Не удалось скопировать', text: 'Выделите текст вручную.' }));
    }
  });
  $('#pa-issue').addEventListener('click', () => {
    pa.code = 'DR7K-2Q9X';
    pa.codeUntil = '07.10.2026';
    renderPa();
    SNC.toast({ type: 'ok', title: 'Код подключения выдан', text: `Код показывается один раз и действует до ${pa.codeUntil}.` });
  });
  $('#pa-reset-machine').addEventListener('click', () => {
    SNC.confirm({
      title: 'Сбросить привязку к машине?',
      sub: 'Сброс нужен, если у сервера сменилось оборудование или переустановлена ОС.',
      items: ['Копия переподключится и привяжется к машине заново', 'Чтобы перенести копию на другой сервер, выдайте новый код и введите его там — старый сервер будет отключён автоматически'],
      cta: 'Сбросить'
    }).then(ok => {
      if (!ok) return;
      pa.machineBound = false;
      pa.ops.unshift([softNow, 'Сброшена привязка к машине', '—', 'Петров И. С.']);
      renderPa();
      SNC.toast({ type: 'ok', title: 'Привязка к машине сброшена' });
    });
  });
  $('#pa-revoke').addEventListener('click', () => {
    SNC.confirm({
      title: 'Отозвать подключение?',
      sub: pa.status === 'active'
        ? 'Копия потеряет соединение с management, действующий код подключения тоже перестанет работать.'
        : 'Выданный код подключения перестанет работать.',
      items: ['Вернуть копию можно только новым кодом подключения'],
      cta: 'Отозвать'
    }).then(ok => {
      if (!ok) return;
      pa.status = 'revoked';
      pa.online = false;
      pa.code = '';
      pa.codeUntil = '';
      pa.events.unshift({ d: softNow, t: 'Копия отключена' });
      pa.ops.unshift([softNow, 'Подключение отозвано', '—', 'Петров И. С.']);
      renderPa();
      SNC.toast({ type: 'ok', title: 'Подключение отозвано', text: 'Для повторного подключения выдайте новый код.' });
    });
  });

  /* Редактирование / добавление рабочего места. */
  let softEditId = null;
  const openSoftEdit = x => {
    softEditId = x ? x.id : null;
    $('#dlg-se-t').textContent = x ? 'Редактирование рабочего места' : 'Новое рабочее место';
    $('#dlg-soft-edit [data-f="soft"]').textContent = x ? `${S.SOFT_TYPES[x.type]} · ${x.comment}` : 'Основное рабочее место офисной программы';
    const t = $('#se-type');
    t.innerHTML = Object.entries(S.SOFT_TYPES).map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join('');
    t.disabled = Boolean(x);
    t.value = x ? x.type : 200;
    $('#se-hasp').value = x ? x.hasp : '';
    $('#se-comment').value = x ? x.comment : '';
    SNC.dialog.open('dlg-soft-edit');
  };
  $('#se-go').addEventListener('click', () => {
    const fld = $('#se-comment').closest('.fld');
    const comment = $('#se-comment').value.trim();
    fld.classList.remove('is-invalid');
    if (!comment) {
      fld.classList.add('is-invalid');
      $('.fld__err', fld).textContent = 'Укажите комментарий';
      return;
    }
    const hasp = $('#se-hasp').value.trim() || '—';
    if (softEditId) {
      Object.assign(softById(softEditId), { hasp, comment });
      SNC.toast({ type: 'ok', title: 'Рабочее место изменено' });
    } else {
      soft.push({ id: Date.now(), type: Number($('#se-type').value), computerId: null, hasp, comment, children: [] });
      SNC.toast({ type: 'ok', title: 'Рабочее место добавлено', text: 'Идентификатор ПК привяжется при первом запуске программы.' });
    }
    SNC.dialog.close('dlg-soft-edit');
    renderSoft();
  });

  $('#soft').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-soft]');
    if (e.target.closest('[data-soft-cfg]')) {
      const x = tr ? softById(Number(tr.dataset.soft)) : null;
      SNC.toast({ type: 'ok', title: 'Конфигурационный файл скачан', text: `Файл «Офисное ПО ${x ? S.SOFT_TYPES[x.type] : ''} ${esc(org.name)}.man» — положите его в папку программы и перезапустите её.` });
    }
    if (e.target.closest('[data-soft-pa]') && tr) openPa(softById(Number(tr.dataset.soft)));
    if (e.target.closest('[data-soft-new]')) openSoftEdit(null);
    if (e.target.closest('[data-soft-add]') && tr) {
      const p = soft.find(x => x.id === Number(tr.dataset.soft));
      p.children.push({ id: Date.now(), type: p.type, computerId: null, hasp: '—', comment: 'Новое рабочее место' });
      renderSoft();
      $(`tr[data-soft="${p.children.at(-1).id}"]`).classList.add('is-changed');
      SNC.toast({ type: 'ok', title: 'Рабочее место добавлено', text: 'Идентификатор ПК привяжется при первом запуске программы.' });
    }
  });
  $('#soft').addEventListener('rowmenu', e => {
    const x = softById(Number(e.detail.row.dataset.soft));
    if (!x) return;
    if (e.detail.action === 'history') {
      $('#drw-pa-sub').textContent = `${S.SOFT_TYPES[x.type]} · ${x.comment}`;
      $('#pa-ops').innerHTML = opsTable(pa.ops.map(o => ({ date: o[0], type: o[1], changes: [], comment: o[2], user: o[3] })), `История операций копии ЛК «${esc(x.comment)}»`);
      SNC.dialog.open('drawer-pa-ops');
    }
    if (e.detail.action === 'edit') openSoftEdit(x);
    if (e.detail.action === 'delete') {
      SNC.confirm({ title: 'Удалить рабочее место?', sub: `${S.SOFT_TYPES[x.type]} · ${x.comment}`, items: ['Программа на этом рабочем месте перестанет работать с организацией'], cta: 'Удалить' }).then(ok => {
        if (!ok) return;
        const p = softParentOf(x.id);
        if (p) p.children = p.children.filter(c => c.id !== x.id);
        else soft.splice(soft.indexOf(x), 1);
        renderSoft();
        SNC.toast({ type: 'ok', title: 'Рабочее место удалено' });
      });
    }
  });

  /* ---------- Внешние ТО: рабочие места СНК-ВС (шлюзы процессинга, бонусные системы)
     Тип, наименование и код у эмитента; при добавлении код подставляется свободный,
     уникальность проверяется по существующим строкам. ---------- */
  const extRows = S.externalServices;
  const freeShopKey = () => {
    const used = new Set(extRows.map(x => String(x.shopKey)));
    let n = 1;
    while (used.has(String(n).padStart(6, '0'))) n++;
    return String(n).padStart(6, '0');
  };
  const renderExt = () => {
    const q = ($('#ext-q').value || '').trim().toLowerCase();
    const list = extRows.filter(x => !q || [x.name, x.type, x.hasp, x.shopKey].some(v => String(v || '').toLowerCase().includes(q)));
    $('#ext').innerHTML = list.length ? `<div class="dt__scroll"><table class="table"><caption class="sr-only">Внешние ТО</caption><thead><tr><th scope="col">Тип</th><th scope="col">Наименование</th><th scope="col">Hasp-ключи</th><th scope="col">Код у эмитента</th><th class="col-actions2" scope="col">Действия</th></tr></thead>
    <tbody>${list.map(x => `<tr data-ext-row="${x.id}"><td>${esc(x.type)}</td><td class="cell-main">${esc(x.name)}</td><td class="mono">${esc(x.hasp)}</td><td class="mono">${esc(x.shopKey)}</td>
      <td class="col-actions2"><span class="row-acts"><button class="icon-btn icon-btn--sm" type="button" data-ext-edit="${x.id}" data-tip="Редактировать" aria-label="Редактировать ${esc(x.name)}">${ico('i-edit')}</button>
      <button class="icon-btn icon-btn--sm" type="button" data-demo-toast="ok|Конфигурационный файл скачан|${esc(x.name)}" data-tip="Получить конфигурационный файл" aria-label="Получить конфигурационный файл: ${esc(x.name)}">${ico('i-download')}</button></span></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="empty"><div class="empty__title">${q ? 'Ничего не найдено' : 'Внешних ТО нет'}</div><p class="empty__text">${q ? 'Измените условие поиска.' : 'Добавьте рабочий процессинг или бонусную систему, работающую от имени организации.'}</p></div>`;
    count('ext', extRows.length);
  };
  renderExt();
  $('#ext-q').addEventListener('input', renderExt);
  let extCtx = null;
  const extDup = () => extRows.some(x => String(x.shopKey) === String($('#ext-shopkey').value).trim() && (!extCtx || x.id !== extCtx.id));
  const updateExtGo = () => {
    const dup = extDup();
    $('#ext-shopkey').closest('.fld').querySelector('.fld__err').textContent = dup ? 'Такой код у эмитента уже используется' : '';
    $('#ext-go').disabled = dup || !$('#ext-name').value.trim() || !String($('#ext-shopkey').value).trim();
  };
  const openExtAdd = () => {
    extCtx = null;
    $('#dlg-ext-t').textContent = 'Добавить внешний сервис';
    $('#ext-type').value = 'СНК-ПЦ';
    $('#ext-shopkey').value = freeShopKey();
    $('#ext-name').value = '';
    updateExtGo();
    SNC.dialog.open('dlg-ext');
  };
  $('#ext-add').addEventListener('click', openExtAdd);
  $('#ext').addEventListener('click', e => {
    const b = e.target.closest('[data-ext-edit]'); if (!b) return;
    const x = extRows.find(y => y.id === Number(b.dataset.extEdit)); if (!x) return;
    extCtx = x;
    $('#dlg-ext-t').textContent = 'Редактировать внешний сервис';
    $('#ext-type').value = x.type;
    $('#ext-shopkey').value = x.shopKey;
    $('#ext-name').value = x.name;
    updateExtGo();
    SNC.dialog.open('dlg-ext');
  });
  $('#ext-shopkey').addEventListener('input', updateExtGo);
  $('#ext-name').addEventListener('input', updateExtGo);
  $('#ext-form').addEventListener('submit', e => {
    e.preventDefault();
    if ($('#ext-go').disabled) return;
    const patch = { type: $('#ext-type').value, shopKey: String($('#ext-shopkey').value).trim(), name: $('#ext-name').value.trim() };
    if (extCtx) { Object.assign(extCtx, patch); SNC.toast({ type: 'ok', title: 'Сервис обновлен', text: patch.name }); }
    else { extRows.push({ id: Date.now(), hasp: '—', ...patch }); SNC.toast({ type: 'ok', title: 'Сервис добавлен', text: `${patch.name} · код у эмитента ${patch.shopKey}` }); }
    SNC.dialog.close('dlg-ext');
    renderExt();
  });

  /* ---------- Пустые разделы (у партнёров и новых организаций) ---------- */
  const tab = location.hash && $(`${location.hash}[role="tab"]`);
  if (tab) tab.click();
})();
