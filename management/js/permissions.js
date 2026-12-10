/* =========================================================
   Привилегии пользователя (admin/permissions.html). ?user=<id>.
   Дерево прав — боевая структура из data/admin.js (SNC_ADM.privTree):
   Администрирование / СНК-АЗС / СНК-Офис (справочники и склад —
   пары «Просмотр»/«Редактирование»). Правила: write тянет read,
   складские read тянут «Точки обслуживания», «Договоры» — Hasp-ключи.
   Сохранение и блокировка — с комментарием операции.
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const D = window.SNC_DEMO, A = window.SNC_ADM, SNC = window.SNC;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nowStr = () => '30.09.2026 ' + new Date().toTimeString().slice(0, 5);
  const qs = new URLSearchParams(location.search);
  const uid = Number(qs.get('user')) || 0;
  const orgCtx = Number(qs.get('org')) || 0;
  const u = A.users.find(x => x.id === uid) || (orgCtx ? A.users.find(x => x.org === orgCtx) : null) || A.users[0];
  const form = $('#perm-form');
  const blocked = () => u.blocked;

  /* ---------- Несохранённые изменения (без data-dirty-watch: сохранение идёт через подтверждение) ---------- */
  let dirty = false;
  const note = $('.actionbar__note', form);
  const markDirty = () => { dirty = true; note.hidden = false; };
  const clearDirty = () => { dirty = false; note.hidden = true; };

  /* ---------- Подтверждение с комментарием (#dlg-cmt). Отмена/Esc → null ---------- */
  let cmtResolve = null;
  $('#dlg-cmt').addEventListener('close', () => { if (cmtResolve) { const r = cmtResolve; cmtResolve = null; r(null); } });
  function askComment({ title, sub = '', cta = 'Подтвердить', icon = 'i-warn' }) {
    return new Promise(resolve => {
      cmtResolve = resolve;
      $('#dlg-cmt-ico use').setAttribute('href', '#' + icon);
      $('#dlg-cmt-t').textContent = title;
      $('#dlg-cmt-d').textContent = sub;
      $('#cmt-text').value = '';
      $('#cmt-cta').textContent = cta;
      SNC.dialog.open('dlg-cmt');
    });
  }
  $('#form-cmt').addEventListener('submit', ev => {
    ev.preventDefault();
    if (!cmtResolve) return;
    if (!SNC.validate($('#form-cmt'))) return;
    const r = cmtResolve; cmtResolve = null;
    SNC.dialog.close('dlg-cmt');
    r($('#cmt-text').value.trim());
  });

  /* ---------- Шапка ---------- */
  const stateBadge = () => blocked()
    ? '<span class="st st--err">Блокирован</span>'
    : u.needActivate ? '<span class="st st--warn">Требует активации</span>' : '<span class="st st--ok">Активен</span>';
  const name = () => u.fullName || u.login;
  const head = () => {
    $('[data-f="name"]').textContent = name();
    $('[data-f="sub"]').innerHTML = `<span class="mono">${esc(u.login)}</span> · <a href="organization.html?org=${u.org}">${esc(u.orgName)}</a> · ${stateBadge()}`;
    $('[data-f="role"]').textContent = A.ROLES[u.role];
    $('[data-f="last"]').textContent = u.updated;
    $('[data-block-label]').textContent = blocked() ? 'Разблокировать' : 'Заблокировать';
    $('[data-block]').className = `btn btn--${blocked() ? 'outline' : 'danger'} btn--sm`;
  };
  head();
  document.title = `${name()} · Привилегии · Управление продуктами СНК`;
  const crumb = $('.crumbs [aria-current]'); if (crumb) crumb.textContent = name();

  /* ---------- Дерево привилегий (боевая структура) ---------- */
  const tree = $('#perm-tree');
  const cb = (label, checked) => `<label class="cb"><input type="checkbox" tabindex="-1" aria-label="${esc(label)}"${checked ? ' checked' : ''}><span class="cb__box"><svg viewBox="0 0 12 12"><path class="cb__tick" d="M2.5 6.2l2.3 2.3L9.5 3.5"/><path class="cb__dash" d="M3 6h6"/></svg></span></label>`;
  const twist = '<button class="tree__twist" type="button" tabindex="-1" aria-hidden="true"><svg><use href="#i-chevron-right"/></svg></button>';
  const KEY_LBL = {};
  const walk = (nodes, path) => nodes.forEach(n => {
    const p = [...path, n.label];
    if (n.children) walk(n.children, p);
    else KEY_LBL[n.key] = p.join(' · ');
  });
  walk(A.privTree, []);
  let cur = new Set(u.perms);

  let rows = '';
  const renderRows = (nodes, level) => nodes.forEach(n => {
    if (n.children && n.children.length) {
      const leafCount = (function cnt(a) { return a.reduce((s, x) => s + (x.children ? cnt(x.children) : 1), 0); })(n.children);
      rows += `<div class="tree__row" role="treeitem" aria-level="${level}" aria-expanded="${!!n.open}"><div class="tree__main">${twist}${cb(n.label, false)}<span class="tree__name">${esc(n.label)}</span></div><span class="tree__meta">${leafCount} пунктов</span></div>`;
      renderRows(n.children, level + 1);
    } else {
      const rw = n.key.endsWith('.read') || n.key.endsWith('.write');
      rows += `<div class="tree__row" role="treeitem" aria-level="${level}" data-key="${n.key}"><div class="tree__main"><span class="tree__leaf"></span>${cb(n.label, cur.has(n.key))}<span class="tree__name">${esc(n.label)}</span></div><span class="tree__meta">${rw ? (n.key.endsWith('.write') ? 'создание, правка, удаление' : 'чтение') : ''}</span></div>`;
    }
  });
  renderRows(A.privTree, 1);
  tree.innerHTML = rows;
  tree.setAttribute('data-tree', '');
  SNC.initTree(tree);

  /* Синхронизация: initTree сам ведёт родителей; здесь — боевые правила связей */
  const leafRows = () => $$('.tree__row[data-key]', tree);
  const leafInput = key => { const r = leafRows().find(x => x.dataset.key === key); return r ? $('.cb input', r) : null; };
  const collect = () => { cur = new Set(leafRows().filter(r => $('.cb input', r).checked).map(r => r.dataset.key)); };
  let applying = false;
  const flip = (key, on) => {
    const inp = leafInput(key);
    if (!inp || inp.checked === on) return;
    applying = true;
    inp.checked = on; inp.indeterminate = false;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    applying = false;
  };
  tree.addEventListener('change', ev => {
    if (applying) return;
    const inp = ev.target.closest('.cb input');
    if (!inp) return;
    collect();
    const key = inp.closest('.tree__row').dataset.key;
    if (key) {
      if (inp.checked) {
        if (A.PERM_LINKS[key]) flip(A.PERM_LINKS[key], true);
        if (key.endsWith('.write')) flip(key.replace(/\.write$/, '.read'), true);
      } else if (key.endsWith('.read')) {
        flip(key.replace(/\.read$/, '.write'), false);
      }
    }
    collect();
    markDirty();
  });

  /* ---------- Готовые наборы ---------- */
  const applySet = keys => {
    applying = true;
    leafRows().forEach(r => {
      const c = $('.cb input', r);
      const on = keys.includes(r.dataset.key);
      if (c.checked !== on) { c.checked = on; c.indeterminate = false; c.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    applying = false;
    collect();
    markDirty();
  };
  $('[data-preset]').addEventListener('click', e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    if (b.dataset.p === 'none') applySet([]);
    if (b.dataset.p === 'view') applySet(leafRows().map(r => r.dataset.key).filter(k => !k.endsWith('.write')));
    if (b.dataset.p === 'azs') applySet(A.PERM_PRESETS.operatorAzs);
    SNC.toast({ type: 'info', title: `Набор «${b.textContent.trim()}» применён`, text: 'Проверьте отметки и сохраните.' });
  });

  /* ---------- ТО пользователя ---------- */
  const st = D.stations.filter(s => s.org === u.org);
  const list = $('#poses');
  const inPoses = id => u.poses.some(p => p.id === id);
  list.innerHTML = st.map(s => `<li class="pos"><label class="pos__label">${cb(`${s.name}, ${s.code}`, inPoses(s.id)).replace('tabindex="-1" ', '')}<span><b>${esc(s.name)}</b> <span class="mono muted">${s.code}</span><small>${esc(s.address)}</small></span></label><span class="st st--${D.STATE[s.state].st}">${D.STATE[s.state].short || D.STATE[s.state].label}</span></li>`).join('');
  const posInputs = () => $$('.pos input', list);
  const posCount = () => { const n = posInputs().filter(c => c.checked).length; $('[data-f="poses"]').textContent = `${n} из ${st.length}`; $('[data-f="poses-count"]').textContent = n; };
  posCount();
  list.addEventListener('change', () => { posCount(); markDirty(); });
  $('[data-pos-all]').addEventListener('click', () => { posInputs().forEach(c => { if (!c.closest('.pos').hidden) c.checked = true; }); posCount(); markDirty(); });
  $('[data-pos-none]').addEventListener('click', () => { posInputs().forEach(c => { c.checked = false; }); posCount(); markDirty(); });
  $('[data-pos-search]').addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); $$('.pos', list).forEach(li => { li.hidden = q && !li.textContent.toLowerCase().includes(q); }); });

  /* ---------- Действия ---------- */
  $('[data-reset-pass]').addEventListener('click', () => SNC.toast({ type: 'ok', title: 'Ссылка для нового пароля отправлена', text: `На ${u.email || 'email пользователя'}. Ссылка действует 24 часа.` }));
  $('[data-block]').addEventListener('click', async () => {
    if (blocked()) {
      const cm = await askComment({ title: `Вы хотите разблокировать пользователя ${u.login}?`, sub: 'Доступ будет восстановлен.', cta: 'Разблокировать', icon: 'i-ok' });
      if (cm === null) return;
      u.blocked = false;
      u.ops.unshift({ type: 'Разблокировка пользователя', date: nowStr(), comment: cm, changes: [{ field: 'Состояние', before: 'Блокирован', after: 'Активен' }], failed: false, user: 'И. Петров' });
      SNC.toast({ type: 'ok', title: 'Пользователь разблокирован' });
    } else {
      const cm = await askComment({ title: `Вы хотите заблокировать пользователя ${u.login}?`, sub: 'Пользователь не сможет войти в систему.', cta: 'Заблокировать', icon: 'i-lock' });
      if (cm === null) return;
      u.blocked = true;
      u.ops.unshift({ type: 'Блокировка пользователя', date: nowStr(), comment: cm, changes: [{ field: 'Состояние', before: 'Активен', after: 'Блокирован' }], failed: false, user: 'И. Петров' });
      SNC.toast({ type: 'warn', title: 'Пользователь заблокирован' });
    }
    u.updated = nowStr();
    head();
  });

  /* ---------- Сохранение: привилегии + ТО, с комментарием ---------- */
  const sortKeys = set => [...set].sort();
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!dirty) return;
    const cm = await askComment({ title: `Изменить доступ пользователя ${u.login}?`, sub: u.orgName, cta: 'Изменить', icon: 'i-ok' });
    if (cm === null) return;
    const beforePerms = new Set(u.perms);
    const changes = [];
    sortKeys(cur).filter(k => !beforePerms.has(k)).forEach(k => changes.push({ field: KEY_LBL[k] || k, before: 'нет', after: 'доступен' }));
    sortKeys(beforePerms).filter(k => !cur.has(k)).forEach(k => changes.push({ field: KEY_LBL[k] || k, before: 'доступен', after: 'нет' }));
    const posesBefore = new Set(u.poses.map(p => p.id));
    const posesNow = st.filter((s, i) => posInputs()[i].checked);
    const posesChanged = posesNow.length !== posesBefore.size || posesNow.some(s => !posesBefore.has(s.id));
    if (posesChanged) changes.push({ field: 'Точки обслуживания', before: String(posesBefore.size), after: String(posesNow.length) });
    u.perms = sortKeys(cur);
    u.poses = posesNow.map(s => ({ id: s.id, code: s.code, name: s.name, address: s.address, group: A.groupOfStation(s) }));
    u.updated = nowStr();
    u.ops.unshift({ type: changes.some(c => c.field !== 'Точки обслуживания') ? 'Изменение привилегий' : 'Изменение закрепленных точек обслуживания', date: nowStr(), comment: cm, changes, failed: false, user: 'И. Петров' });
    head();
    clearDirty();
    SNC.toast({ type: 'ok', title: 'Привилегии сохранены', text: changes.length ? `Изменений: ${changes.length}.` : '' });
  });
})();
