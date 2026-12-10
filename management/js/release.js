/* =========================================================
   СНК · Управление продуктами — выпуск обновления (мастер).
   Шаги: архив → новость на сайт → проверка → ход выполнения.
   Версия, срок действия и продукт читаются из имени архива,
   ход выпуска имитируется по таймеру (TODO: сервер и рассылка).
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const D = window.SNC_DEMO, SNC = window.SNC;
  const A = window.SNC_ADM;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const steps = $('#rel-steps').snc;

  const target = { ...A.newsTarget, categories: A.newsTopics.slice() };
  const info = { feature: '', version: '', expirationDate: '', archive: '', archiveSize: '' };
  const news = { title: '', text: '', category: '' };
  let siteOn = true, targetReady = false, recorded = false;
  const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const clearTimers = () => { timers.forEach(clearTimeout); timers.length = 0; };

  /* демо-операция с неудавшейся рассылкой — для «(сбой)» и отчёта о досылке */
  if (!A.releaseOps.some(o => o.failed)) A.releaseOps.push({
    date: '18.06.2026 17:22', type: 'Рассылка новости', comment: '', user: A.releaseOps[0]?.user || '',
    failed: true, details: ['Обработано 2 из 4, пропущено 2'],
  });

  const addMonths = (dmy, n) => {
    const [d, m, y] = dmy.split('.').map(Number);
    const dt = new Date(y, m - 1 + n, Math.min(d, 28));
    return [String(dt.getDate()).padStart(2, '0'), String(dt.getMonth() + 1).padStart(2, '0'), String(dt.getFullYear())].join('.');
  };

  /* ---------- Шаг 2: сайт-получатель новости ---------- */
  $('#rn-topic').innerHTML = '<option value="" selected>Выберите тему</option>' +
    target.categories.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
  /* natsel перерисовывает надпись только по клику — при программной смене значения обновляем сами */
  const syncNativeLabel = sel => {
    const v = $('.sel__value', sel.previousElementSibling || sel.parentElement);
    if (!v) return;
    const o = sel.selectedOptions[0];
    v.textContent = o ? o.textContent.trim() : 'Выберите';
    v.classList.toggle('is-placeholder', !o || o.value === '');
  };

  const renderTarget = () => {
    targetReady = target.ready && siteOn && target.categories.length > 0;
    const lines = [];
    if (!target.ready) lines.push('Новость о выпуске ПО публиковать некуда: ни у одного сайта не включено «Новости о выпуске ПО публикуются на этом сайте».');
    else if (!siteOn) lines.push(`Сайт ${target.domain}, на котором выходят новости о выпуске ПО, выключен — новость не опубликовать.`);
    else {
      lines.push(`Новость будет опубликована на ${target.domain} (${target.legal}).`);
      if (!target.categories.length) lines.push('У сайта нет тем новостей — добавьте их кнопкой «Темы» в новостях сайта.');
    }
    if (targetReady) {
      if (!target.mail) lines.push('Рассылка у сайта выключена — писем не будет.');
      else if (!target.subscribers) lines.push('У сайта пока нет подписчиков — писем не будет.');
      else lines.push(`Письмо получат подписчики сайта: ${target.subscribers}.`);
    }
    $('#rn-target').className = `banner ${targetReady ? 'banner--info' : 'banner--warn'}`;
    $('#rn-target-text').innerHTML = lines.map(l => `<div>${l}</div>`).join('') +
      (targetReady ? '' : `<div><a href="sites.html">Открыть сайты</a></div>`);
    $('#fld-rn-topic').hidden = !targetReady;
    if (!targetReady) { news.category = ''; $('#rn-topic').value = ''; syncNativeLabel($('#rn-topic')); }
  };

  const suggestCategory = () => {
    const hint = [`Обновление ${info.feature}`, info.feature].find(h => target.categories.includes(h));
    news.category = targetReady ? (hint || '') : '';
    $('#rn-topic').value = news.category;
    syncNativeLabel($('#rn-topic'));
  };

  const newsBlocked = () => (!targetReady || !news.category) &&
    !!($('#rn-title').value.trim() || $('#rn-text').value.trim());
  const syncNewsGo = () => { $('#rn-go').disabled = newsBlocked(); };

  $('#rn-siteon').addEventListener('change', e => { siteOn = e.target.checked; renderTarget(); syncNewsGo(); });
  $('#rn-topic').addEventListener('change', e => { news.category = e.target.value; syncNewsGo(); });
  $('#rn-title').addEventListener('input', syncNewsGo);
  $('#rn-text').addEventListener('input', syncNewsGo);

  /* ---------- Шаг 1: архив, парсинг имени ---------- */
  const fileRow = () => $$('#rel-files .file.is-done').at(-1);
  const parseArchive = name => {
    const m = /snk-(azs|office)-(\d+\.\d+\.\d+)\.zip$/i.exec(name || '');
    return m ? { feature: m[1].toLowerCase() === 'azs' ? 'СНК-АЗС' : 'СНК-Офис', version: m[2] } : null;
  };
  const syncUploadUi = () => {
    if (fileRow()) $('#rl-parse-err').hidden = true;
    $('#rl-go').disabled = !fileRow();
  };
  new MutationObserver(syncUploadUi).observe($('#rel-files'), { childList: true, subtree: true, attributeFilter: ['class'] });

  $('#rl-go').addEventListener('click', () => {
    const row = fileRow();
    const parsed = row && parseArchive($('.file__name', row).textContent);
    if (!parsed) { $('#rl-parse-err').hidden = false; return; }
    Object.assign(info, {
      ...parsed,
      expirationDate: addMonths(D.today, 3),
      archive: $('.file__name', row).textContent,
      archiveSize: $('.file__meta span', row).textContent,
    });
    recorded = false;
    $('#rl-news').hidden = true;
    $('#rl-loading').hidden = false;
    steps.go(1);
    later(() => {
      suggestCategory();
      renderTarget();
      syncNewsGo();
      $('#rl-loading').hidden = true;
      $('#rl-news').hidden = false;
    }, 600);
  });

  /* ---------- Шаг 2 → 3 → 4: навигация ---------- */
  $('#rn-back').addEventListener('click', () => steps.go(0));
  $('#rn-go').addEventListener('click', () => {
    news.title = $('#rn-title').value.trim();
    news.text = $('#rn-text').value.trim();
    news.category = $('#rn-topic').value;
    $('#rc-feature').textContent = `Выпуск обновления для ${info.feature}`;
    $('#rc-version').textContent = info.version;
    $('#rc-exp').textContent = info.expirationDate;
    $('#rc-title').value = news.title;
    $('#rc-category').hidden = !news.category;
    $('#rc-category-v').textContent = news.category;
    $('#rc-text').textContent = news.text || 'Текст новости не заполнен.';
    steps.go(2);
  });
  $('#rc-back').addEventListener('click', () => steps.go(1));

  /* ---------- Шаг 4: ход выпуска (демо-имитация) ---------- */
  const setPhase = (key, st, pct, infoText) => {
    const row = $(`#rlp-${key}`);
    if (!row) return;
    row.classList.toggle('is-err', !!st.error);
    if (key === 'upload') $('[data-label]', row).textContent = st.done ? 'Файлы успешно загружены' : 'Идёт загрузка файлов';
    const pctEl = $('[data-pct]', row);
    if (pctEl) { pctEl.toggleAttribute('hidden', !st.load); if (pct != null) pctEl.textContent = `${Math.round(pct)}%`; }
    const meter = $('[data-meter]', row);
    if (meter) { meter.toggleAttribute('hidden', !st.load); if (pct != null) $('i', meter).style.setProperty('--p', pct / 100); }
    const done = $('[data-st]', row);
    if (done) done.toggleAttribute('hidden', !st.done);
    const inf = $('[data-info]', row);
    if (inf) { inf.toggleAttribute('hidden', !infoText); if (infoText) inf.textContent = infoText; }
  };
  const resetPhases = () => {
    setPhase('upload', {}, null);
    setPhase('news', {}, null);
    setPhase('send', {}, null);
  };

  const subs = () => target.mail && target.subscribers ? target.subscribers : 0;

  const startRelease = () => {
    clearTimers();
    $('#rlp-repeat').disabled = true;
    $('#rlp-complete').disabled = true;
    resetPhases();
    const n = subs();
    setPhase('upload', { load: true }, 0);
    let p = 0;
    const tickUpload = () => {
      p = Math.min(100, p + 8 + Math.random() * 12);
      setPhase('upload', { load: true }, p);
      if (p < 100) later(tickUpload, 170);
      else later(() => {
        setPhase('upload', { done: true });
        setPhase('news', { load: true });
        later(() => {
          setPhase('news', { done: true });
          setPhase('send', { load: true }, 0);
          let s = 0;
          const tickSend = () => {
            s = Math.min(100, s + 9 + Math.random() * 13);
            setPhase('send', { load: true }, s);
            if (s < 100) later(tickSend, 190);
            else {
              setPhase('send', { done: true }, null, `Обработано ${n} из ${n}, пропущено 0`);
              finishRelease();
            }
          };
          tickSend();
        }, 900);
      }, 300);
    };
    tickUpload();
  };

  const finishRelease = () => {
    $('#rlp-repeat').disabled = false;
    $('#rlp-complete').disabled = false;
    record();
  };

  const record = () => {
    if (recorded) return;
    recorded = true;
    const stamp = `${D.today} ${new Date().toTimeString().slice(0, 5)}`;
    const user = A.releaseOps[0]?.user || '';
    A.releaseOps.unshift({
      date: stamp, type: 'Выпуск версии', comment: 'Плановый релиз', user,
      details: [`${info.feature}, версия ${info.version}, доступна до ${info.expirationDate}`, 'Для всех эмитентов', `Архив: ${info.archive} (${info.archiveSize})`],
    });
    if (news.title || news.text) {
      A.releaseOps.unshift({
        date: stamp, type: 'Публикация новости', comment: '', user,
        details: [`Новость: «${news.title || 'Без заголовка'}»`, `Сайты: ${target.domain}`],
      });
      if (subs()) A.releaseOps.unshift({
        date: stamp, type: 'Рассылка новости', comment: `${subs()} подписчиков`, user, fresh: true,
        details: [`Обработано ${subs()} из ${subs()}, пропущено 0`],
      });
    }
    renderOps();
    SNC.toast({ type: 'ok', title: `${info.feature} ${info.version} выпущено`, text: 'Точки начнут установку сегодня ночью.' });
  };

  $('#rc-go').addEventListener('click', () => { steps.go(3); startRelease(); });
  $('#rlp-repeat').addEventListener('click', () => steps.go(2));
  $('#rlp-complete').addEventListener('click', () => {
    clearTimers();
    $('#rel-files').innerHTML = '';
    $('#rn-title').value = '';
    $('#rn-text').value = '';
    Object.assign(info, { feature: '', version: '', expirationDate: '', archive: '', archiveSize: '' });
    Object.assign(news, { title: '', text: '', category: '' });
    $('#rl-parse-err').hidden = true;
    resetPhases();
    steps.go(0);
  });

  /* ---------- История операций выпуска ---------- */
  const renderOps = () => {
    $('#ops-table tbody').innerHTML = A.releaseOps.map((o, i) => `<tr>
        <td class="mono">${esc(o.date)}</td>
        <td>${esc(o.type)}${o.failed ? ' <span class="st st--err">(сбой)</span>' : ''}${o.type === 'Рассылка новости' ? `<div><button class="link-btn" type="button" data-mailing="${i}">Отчёт о рассылке</button></div>` : ''}</td>
        <td class="muted wrap" style="min-width:160px">${esc(o.comment) || '—'}</td>
        <td>${esc(o.user)}</td>
        <td class="muted wrap">${(o.details || []).map(d => `<div style="font-size:12.5px">${esc(d)}</div>`).join('')}</td>
      </tr>`).join('');
  };
  renderOps();
  $('#btn-ops').addEventListener('click', () => { renderOps(); SNC.dialog.open('dlg-ops'); });

  /* ---------- Отчёт о рассылке ---------- */
  const MAIL = {
    sent: ['Отправлено', 'st--ok'],
    queued: ['В очереди', 'st--info'],
    temporary: ['Временный сбой', 'st--warn'],
    rejected: ['Отказ', 'st--err'],
    cancelled: ['Отписался', 'st--off'],
  };
  const MAX_ATTEMPTS = 5;
  const titleRe = /Новость: «(.+)»/;
  const newsTitleFor = i => {
    const order = A.releaseOps.map((_, j) => j).sort((a, b) => Math.abs(a - i) - Math.abs(b - i));
    for (const j of order) {
      const m = titleRe.exec((A.releaseOps[j].details || []).join(' '));
      if (m) return m[1];
    }
    return '';
  };
  const buildReport = allSent => Array.from({ length: target.subscribers || 14 }, (_, i) => ({
    address: `user${String(i + 1).padStart(2, '0')}@demo-oil.example`,
    status: allSent ? 'sent' : i === 7 ? 'temporary' : i === 13 ? 'cancelled' : 'sent',
    attempts: allSent ? 1 : i === 7 ? 4 : 1,
    error: allSent || i !== 7 ? '' : 'Превышено время ожидания ответа почтового сервера',
    updatedAt: '22.09.2026 09:41',
  }));
  let report = [];
  const pending = () => report.filter(r => r.status === 'queued' || r.status === 'temporary').length;

  const renderMailing = () => {
    const counts = {};
    report.forEach(r => { counts[r.status] = (counts[r.status] || 0) + 1; });
    $('#dm-summary').innerHTML = `<b>Адресатов: ${report.length}</b>` +
      Object.entries(MAIL).filter(([k]) => counts[k])
        .map(([k, [label, st]]) => ` <span class="st ${st}">${label}: ${counts[k]}</span>`).join('');
    $('#dm-table tbody').innerHTML = report.map(r => `<tr>
        <td class="mono">${esc(r.address)}</td>
        <td><span class="st ${MAIL[r.status][1]}">${MAIL[r.status][0]}</span></td>
        <td class="mono">${r.attempts} / ${MAX_ATTEMPTS}</td>
        <td${r.error ? ' style="color:var(--accent)"' : ' class="muted"'}>${esc(r.error) || '—'}</td>
        <td class="mono">${r.updatedAt}</td>
      </tr>`).join('');
    const blocked = pending() ? '' : 'Досылать некому: остальным письмо отправлено или отказано';
    const btn = $('#dm-resend');
    btn.disabled = !!blocked;
    btn.dataset.tip = blocked || `Отправить письмо адресатам в очереди и с временным сбоем: ${pending()}`;
  };

  const openMailing = i => {
    $('#dm-t').textContent = `Отчёт о рассылке: ${newsTitleFor(i) || 'Новость о выпуске'}`;
    report = buildReport(!!A.releaseOps[i]?.fresh);
    renderMailing();
    SNC.dialog.open('dlg-mailing');
  };

  $('#ops-table').addEventListener('click', e => {
    const b = e.target.closest('[data-mailing]');
    if (b) openMailing(Number(b.dataset.mailing));
  });
  $('#dm-refresh').addEventListener('click', renderMailing);
  $('#dm-resend').addEventListener('click', () => {
    report.forEach(r => {
      if (r.status === 'queued' || r.status === 'temporary') { r.status = 'sent'; r.attempts += 1; r.error = ''; }
    });
    renderMailing();
    SNC.toast({ type: 'ok', title: 'Досылка запущена' });
  });

  /* ---------- Инициализация ---------- */
  renderTarget();
  syncNewsGo();
  resetPhases();
  $('#rl-go').disabled = true;
})();
