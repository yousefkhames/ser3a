(function () {
  'use strict';
  var C = window.Core, KEY = 'ser3a.v1';
  var $ = function (id) { return document.getElementById(id); };
  var DEF = function () {
    return {
      settings: { ui: null, theme: 'auto', lenient: false, kb: !(window.matchMedia && matchMedia('(pointer: coarse)').matches), ghost: true, target: 25, sound: false },
      runs: [], weak: {}, lessons: {}, custom: [],
      setup: { lang: null, mode: 'passage', cat: 'all' }
    };
  };
  var store = load();
  var ui, view = 'race', S = null, audio = null;
  var libLang = null, progLang = null, drillLang = null;

  /* ---------- storage ---------- */
  function load() {
    var d = DEF();
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && typeof raw === 'object') {
        Object.assign(d.settings, raw.settings || {});
        Object.assign(d.setup, raw.setup || {});
        var v = C.validateImport(raw);
        if (v) { d.runs = v.runs; d.weak = v.weak; d.lessons = v.lessons; d.custom = v.custom; }
      }
    } catch (e) { /* corrupt storage: start fresh */ }
    return d;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* private mode or full */ }
  }

  /* ---------- i18n ---------- */
  function t(k) {
    var v = (window.I18N[ui] || {})[k];
    if (v === undefined) v = window.I18N.en[k];
    if (typeof v === 'function') return v.apply(null, Array.prototype.slice.call(arguments, 1));
    return v === undefined ? k : v;
  }
  function applyI18n() {
    document.documentElement.lang = ui;
    document.documentElement.dir = ui === 'ar' ? 'rtl' : 'ltr';
    document.title = ui === 'ar' ? 'سرعة · Ser3a' : 'Ser3a · Typing speed trainer';
    document.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    $('btnLang').textContent = ui === 'ar' ? 'EN' : 'ع';
    $('btnLang').setAttribute('aria-label', ui === 'ar' ? 'English' : 'العربية');
  }

  /* ---------- theme ---------- */
  function applyTheme() {
    var th = store.settings.theme;
    if (th === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', th);
    var dark = th === 'dark' || (th === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.querySelector('meta[name=theme-color]').setAttribute('content', dark ? '#17120e' : '#f6efe2');
  }

  /* ---------- helpers ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function allPassages() {
    return window.PASSAGES.concat(store.custom.map(function (c) {
      return { id: c.id, lang: c.lang, cat: 'custom', title: c.title || t('custom'), text: c.text, custom: true };
    }));
  }
  function fmtTime(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function chips(host, items, current, onPick) {
    host.innerHTML = '';
    items.forEach(function (it) {
      var b = el('button', 'chip' + (it.value === current ? ' on' : ''), it.label);
      b.type = 'button';
      b.setAttribute('aria-pressed', it.value === current ? 'true' : 'false');
      b.dataset.value = it.value;
      b.addEventListener('click', function () { onPick(it.value); });
      host.appendChild(b);
    });
  }
  function textLang() { return store.setup.lang || ui; }
  function isLetter(ch) { return /\p{L}/u.test(ch); }
  function weakFor(lang) {
    var re = lang === 'ar' ? /[\u0600-\u06FF]/ : /[a-z]/;
    var o = {};
    Object.keys(store.weak).forEach(function (k) { if (re.test(k)) o[k] = store.weak[k]; });
    return o;
  }

  /* ---------- routing ---------- */
  function route() {
    var h = (location.hash || '#race').slice(1);
    if (['race', 'drills', 'progress', 'library'].indexOf(h) < 0) h = 'race';
    abortSession();
    view = h;
    document.querySelectorAll('.view').forEach(function (v) { v.hidden = v.dataset.view !== h; });
    document.querySelectorAll('#tabs a').forEach(function (a) {
      var on = a.dataset.tab === h;
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    renderView();
    window.scrollTo(0, 0);
    if (pending) { var f = pending; pending = null; f(); }
  }
  var pending = null;
  function goRace(fn) {
    pending = fn;
    if ((location.hash || '#race') === '#race') route(); else location.hash = '#race';
  }
  function renderView() {
    if (view === 'race') { showSetup(); }
    else if (view === 'drills') renderDrills();
    else if (view === 'progress') renderProgress();
    else if (view === 'library') renderLibrary();
  }

  /* ---------- setup (race) ---------- */
  var MODES = ['passage', 't30', 't60', 't120', 'weak'];
  function renderSetup() {
    var st = store.setup, lang = textLang();
    chips($('chipLang'), [{ value: 'ar', label: t('langAr') }, { value: 'en', label: t('langEn') }], lang, function (v) {
      st.lang = v; if (window.CATS[v].indexOf(st.cat) < 0 && st.cat !== 'custom') st.cat = 'all'; save(); renderSetup();
    });
    chips($('chipMode'), MODES.map(function (m) { return { value: m, label: t('m_' + m) }; }), st.mode, function (v) { st.mode = v; save(); renderSetup(); });
    var cats = window.CATS[lang].slice();
    if (store.custom.some(function (c) { return c.lang === lang; })) cats.push('custom');
    if (cats.indexOf(st.cat) < 0) st.cat = 'all';
    chips($('chipCat'), cats.map(function (c) { return { value: c, label: t('c_' + c) === 'c_' + c ? t('custom') : t('c_' + c) }; }), st.cat, function (v) { st.cat = v; save(); renderSetup(); });
    $('chipCat').parentNode.querySelectorAll('.field-label')[1].style.display = st.mode === 'weak' ? 'none' : '';
    $('chipCat').style.display = st.mode === 'weak' ? 'none' : '';
    var hint = st.mode === 'passage' ? t('hintPassage') : st.mode === 'weak' ? (C.topWeak(weakFor(lang), 6, 2).length ? t('hintWeak') : t('hintNoWeak')) : t('hintTimed');
    $('setupHint').textContent = hint;
  }
  function showSetup() {
    $('setup').hidden = false; $('arena').hidden = true; $('hero').hidden = false;
    renderSetup(); renderHero();
  }
  function renderHero() {
    var h = $('hero'); h.innerHTML = '';
    h.appendChild(el('h2', null, t('tagline')));
    var sum = C.summarize(store.runs, textLang());
    if (!sum.runs) { h.appendChild(el('p', 'lead', t('taglineSub'))); return; }
    var rk = C.rankFor(sum.avg10 || sum.best);
    var row = el('div', 'hero-stats');
    [[t('cardBest'), sum.best || '-'], [t('cardAvg'), sum.avg10 || '-'], [t('cardStreak'), sum.streak]].forEach(function (x) {
      var d = el('div'); d.appendChild(el('b', null, String(x[1]))); d.appendChild(el('span', null, x[0])); row.appendChild(d);
    });
    var pill = el('div', 'rank-pill r' + rk.index, t('rank_' + rk.id));
    row.appendChild(pill);
    h.appendChild(row);
  }
  function poolFor(lang, cat) {
    return allPassages().filter(function (p) { return p.lang === lang && (cat === 'all' || p.cat === cat); });
  }
  function startFromSetup() {
    var st = store.setup, lang = textLang(), r = C.rng(Date.now() & 0xffffffff);
    var pool = poolFor(lang, st.cat);
    if (!pool.length) pool = poolFor(lang, 'all');
    if (st.mode === 'passage') {
      var p = pool[Math.floor(r() * pool.length)];
      return startSession({ lang: lang, text: p.text, mode: 'passage', title: p.title });
    }
    if (st.mode === 'weak') return startWeak(lang);
    var dur = st.mode === 't30' ? 30 : st.mode === 't60' ? 60 : 120;
    var min = dur === 30 ? 500 : dur === 60 ? 1000 : 1800;
    startSession({ lang: lang, text: C.buildTimedText(pool, r, min), mode: st.mode, durSec: dur });
  }
  function startWeak(lang) {
    var weak = C.topWeak(weakFor(lang), 6, 2).map(function (x) { return x.ch; });
    if (!weak.length) { renderSetup(); return false; }
    var r = C.rng(Date.now() & 0xffffffff);
    var text = C.weakWords(allPassages().filter(function (p) { return p.lang === lang; }), weak, r, 28);
    if (text.length < 20) return false;
    startSession({ lang: lang, text: text, mode: 'weak' });
    return true;
  }

  /* ---------- keyboard guide ---------- */
  function buildKb(host, lang, withSpace) {
    host.innerHTML = '';
    host.dir = 'ltr';
    C.KB[lang].forEach(function (row, ri) {
      var fromEnd = C.KB[lang].length - ri;
      var r = el('div', 'kb-row' + (row.length === 1 ? ' solo' : ' f' + fromEnd));
      row.forEach(function (k) {
        var key = el('span', 'key', k);
        key.dataset.k = k;
        r.appendChild(key);
      });
      host.appendChild(r);
    });
    if (withSpace) {
      var r3 = el('div', 'kb-row r3');
      var sh = el('span', 'key wide shift', '\u21E7'); sh.dataset.k = 'shift';
      var sp = el('span', 'key space', ''); sp.dataset.k = 'space';
      r3.appendChild(sh); r3.appendChild(sp);
      host.appendChild(r3);
    }
  }
  function markNext(ch) {
    var host = $('kb');
    host.querySelectorAll('.next').forEach(function (k) { k.classList.remove('next'); });
    if (ch === undefined) return;
    var info = C.keyFor(ch, S.lang);
    if (!info) return;
    var sel = info.space ? '[data-k=space]' : '[data-k="' + info.key + '"]';
    var k = host.querySelector(sel);
    if (k) k.classList.add('next');
    if (info.shift) { var s = host.querySelector('[data-k=shift]'); if (s) s.classList.add('next'); }
  }

  /* ---------- session ---------- */
  function abortSession() {
    if (S && S.timer) clearInterval(S.timer);
    S = null;
    document.body.classList.remove('racing');
    if ($('dlgResult').open) $('dlgResult').close();
  }
  function startSession(spec) {
    abortSession();
    var text = C.cleanText(spec.text);
    var sum = C.summarize(store.runs, spec.lang);
    S = {
      lang: spec.lang, text: text, chars: Array.from(text), mode: spec.mode, title: spec.title, spec: spec,
      durMs: spec.durSec ? spec.durSec * 1000 : 0, lessonKey: spec.lessonKey || null,
      start: 0, ks: 0, mistakes: 0, lastLen: 0, done: false, timer: null, els: [], prev: [],
      weakNow: {}, bestWpm: sum.best, lenient: !!store.settings.lenient, shownWpm: 0
    };
    $('setup').hidden = true; $('arena').hidden = false; $('hero').hidden = true; document.body.classList.add('racing');
    var box = $('text');
    box.innerHTML = ''; box.dir = spec.lang === 'ar' ? 'rtl' : 'ltr'; box.lang = spec.lang;
    box.classList.toggle('en', spec.lang === 'en');
    box.scrollTop = 0;
    var idx = 0;
    text.split(' ').forEach(function (w, wi, arr) {
      var ws = el('span', 'w');
      Array.from(w + (wi < arr.length - 1 ? ' ' : '')).forEach(function (ch) {
        var c = el('span', 'c', ch === ' ' ? '\u00A0' : ch);
        ws.appendChild(c); S.els[idx] = c; S.prev[idx] = 0; idx++;
      });
      box.appendChild(ws);
    });
    S.els[0].classList.add('cur');
    var inp = $('input');
    inp.value = ''; inp.maxLength = S.chars.length; inp.dir = box.dir;
    $('liveWpm').textContent = '0'; $('liveTime').textContent = S.durMs ? fmtTime(S.durMs) : '0:00';
    $('liveAcc').textContent = '100%'; $('liveProg').textContent = '0%';
    setGauge(0);
    buildLanes();
    var showKb = store.settings.kb;
    $('kb').hidden = !showKb;
    if (showKb) { buildKb($('kb'), spec.lang, true); markNext(S.chars[0]); }
    $('tapHint').hidden = false;
    inp.focus({ preventScroll: true });
    return true;
  }
  function buildLanes() {
    var host = $('lanes'); host.innerHTML = '';
    S.lanes = {};
    var list = [['you', ui === 'ar' ? 'أنت' : 'You']];
    if (store.settings.ghost && S.bestWpm > 0) list.push(['ghost', (ui === 'ar' ? 'أفضل رقم ' : 'Best ') + S.bestWpm]);
    list.push(['target', (ui === 'ar' ? 'الهدف ' : 'Target ') + store.settings.target]);
    var ref = Math.max(S.bestWpm || 0, store.settings.target);
    S.L = S.durMs ? ref * 5 * (S.durMs / 60000) * 1.3 : S.chars.length;
    list.forEach(function (x) {
      var lane = el('div', 'lane ' + x[0]);
      lane.appendChild(el('span', 'lane-name', x[1]));
      var track = el('div', 'track');
      var run = el('span', 'runner'); track.appendChild(run);
      lane.appendChild(track); host.appendChild(lane);
      S.lanes[x[0]] = run;
    });
    host.dir = ui === 'ar' ? 'rtl' : 'ltr';
  }
  function setGauge(w) {
    var p = Math.min(100, w) / 100;
    $('gNeedle').setAttribute('transform', 'rotate(' + (-90 + p * 180) + ' 100 100)');
    $('gFill').style.strokeDasharray = (p * 100) + ' 100';
  }
  function elapsed() { return S.start ? Date.now() - S.start : 0; }
  function liveCorrect() { return C.evaluate(S.text, $('input').value, S.lenient).correct; }

  function onInput(e) {
    var inp = $('input');
    if (!S || S.done) { inp.value = ''; return; }
    if (e && e.isComposing) return;
    var v = inp.value.replace(/[\r\n]/g, '');
    if (v !== inp.value) inp.value = v;
    var u = Array.from(v);
    if (!S.start && u.length) {
      S.start = Date.now();
      $('tapHint').hidden = true;
      S.timer = setInterval(tick, 100);
    }
    var sawMistake = false;
    for (var i = S.lastLen; i < u.length; i++) {
      var exp = S.chars[i];
      S.ks++;
      if (!C.isMatch(exp, u[i], S.lenient)) {
        S.mistakes++; sawMistake = true;
        if (isLetter(exp)) { var k = exp.toLowerCase(); S.weakNow[k] = (S.weakNow[k] || 0) + 1; }
      }
    }
    S.lastLen = u.length;
    if (sawMistake && store.settings.sound) beep();
    var ev = C.evaluate(S.text, v, S.lenient);
    for (var j = 0; j < S.els.length; j++) {
      if (S.prev[j] !== ev.states[j]) {
        S.els[j].classList.remove('ok', 'bad');
        if (ev.states[j] === 1) S.els[j].classList.add('ok');
        else if (ev.states[j] === 2) S.els[j].classList.add('bad');
        S.prev[j] = ev.states[j];
      }
    }
    var cur = Math.min(ev.typed, S.els.length - 1);
    var old = $('text').querySelector('.cur'); if (old) old.classList.remove('cur');
    var ce = S.els[cur]; ce.classList.add('cur');
    scrollTo_(ce);
    if (store.settings.kb) markNext(S.chars[ev.typed]);
    $('liveAcc').textContent = Math.round(C.calcAcc(S.ks, S.mistakes)) + '%';
    $('liveProg').textContent = Math.round(ev.typed / S.chars.length * 100) + '%';
    if (ev.typed >= S.chars.length) finish();
    else tick();
    if (inp.selectionStart !== v.length) inp.setSelectionRange(v.length, v.length);
  }
  function scrollTo_(ce) {
    var box = $('text'), lh = parseFloat(getComputedStyle(box).lineHeight) || 40;
    var top = ce.offsetTop;
    box.scrollTop = Math.max(0, top - lh);
  }
  function tick() {
    if (!S || S.done) return;
    var ms = elapsed();
    if (S.durMs && ms >= S.durMs) { finish(); return; }
    var correct = liveCorrect();
    var w = ms > 1000 ? C.calcWpm(correct, ms) : 0;
    S.shownWpm += (w - S.shownWpm) * 0.35;
    $('liveWpm').textContent = Math.round(S.shownWpm);
    setGauge(S.shownWpm);
    $('liveTime').textContent = S.durMs ? fmtTime(S.durMs - ms) : fmtTime(ms);
    var L = S.L || 1;
    function pos(x) { return Math.min(100, x / L * 100); }
    if (S.lanes.you) S.lanes.you.style.insetInlineStart = pos(correct) + '%';
    if (S.lanes.ghost) S.lanes.ghost.style.insetInlineStart = pos(S.bestWpm * 5 * ms / 60000) + '%';
    if (S.lanes.target) S.lanes.target.style.insetInlineStart = pos(store.settings.target * 5 * ms / 60000) + '%';
  }

  function finish() {
    if (!S || S.done) return;
    S.done = true;
    clearInterval(S.timer);
    var ms = S.durMs ? S.durMs : Math.max(1, elapsed());
    var ev = C.evaluate(S.text, $('input').value, S.lenient);
    var wpm = C.calcWpm(ev.correct, ms), acc = C.calcAcc(S.ks, S.mistakes);
    var before = C.summarize(store.runs, S.lang);
    var isBest = S.mode !== 'lesson' && wpm > before.best && acc >= 85 && S.ks >= 10;
    var counted = S.ks >= 10;
    var stars = 0;
    if (counted) {
      store.runs.push({ t: Date.now(), wpm: wpm, acc: acc, chars: ev.correct, sec: Math.round(ms / 1000), mode: S.mode, lang: S.lang });
      if (store.runs.length > 500) store.runs = store.runs.slice(-500);
      Object.keys(S.weakNow).forEach(function (k) { store.weak[k] = (store.weak[k] || 0) + S.weakNow[k]; });
      if (S.lessonKey) {
        stars = C.lessonStars(acc, wpm);
        if (stars > (store.lessons[S.lessonKey] || 0)) store.lessons[S.lessonKey] = stars;
      }
      save();
    }
    showResult({ wpm: wpm, acc: acc, correct: ev.correct, wrong: S.mistakes, best: before.best, isBest: isBest, stars: stars, counted: counted, lesson: !!S.lessonKey });
  }

  function showResult(r) {
    var rk = C.rankFor(r.wpm), dlg = $('dlgResult'), body = $('resultBody');
    body.innerHTML = '';
    body.appendChild(el('h3', null, t('resTitle')));
    if (r.isBest) body.appendChild(el('div', 'badge-best', t('resBest')));
    var big = el('div', 'res-big'); big.appendChild(el('b', null, String(r.wpm))); big.appendChild(el('span', null, t('wpm'))); body.appendChild(big);
    var grid = el('div', 'res-grid');
    [[t('resAcc'), r.acc + '%'], [t('resChars'), String(r.correct)], [t('resErr'), String(r.wrong)], [t('resVsBest'), r.best ? String(r.best) : '-']].forEach(function (x) {
      var d = el('div'); d.appendChild(el('span', null, x[0])); d.appendChild(el('b', null, x[1])); grid.appendChild(d);
    });
    body.appendChild(grid);
    var rank = el('div', 'res-rank');
    rank.appendChild(el('span', 'rank-pill r' + rk.index, t('rank_' + rk.id)));
    if (rk.next) rank.appendChild(el('small', null, t('nextRank', t('rank_' + rk.next), rk.toNext)));
    body.appendChild(rank);
    if (r.lesson) body.appendChild(el('div', 'res-stars', '\u2605'.repeat(r.stars) + '\u2606'.repeat(3 - r.stars)));
    if (!r.counted) body.appendChild(el('p', 'hint', ui === 'ar' ? 'محاولة قصيرة جدا، لم تُسجّل.' : 'Too short to count, not saved.'));
    var row = el('div', 'res-actions');
    var again = el('button', 'go', t('again')); again.type = 'button';
    again.addEventListener('click', function () { dlg.close(); startSession(S.spec); });
    var home = el('button', 'ghost-btn', t('home')); home.type = 'button';
    home.addEventListener('click', function () { dlg.close(); if (view === 'race') { abortSession(); showSetup(); } else location.hash = '#race'; });
    var copy = el('button', 'ghost-btn', t('copy')); copy.type = 'button';
    copy.addEventListener('click', function () {
      var msg = t('resShare', r.wpm, r.acc, t('rank_' + rk.id));
      var done = function () { copy.textContent = t('copied'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(msg).then(done, done); else done();
    });
    row.appendChild(again); row.appendChild(copy); row.appendChild(home);
    body.appendChild(row);
    dlg.dataset.wpm = r.wpm; dlg.dataset.acc = r.acc;
    if (!dlg.open) dlg.showModal();
  }
  function beep() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      var o = audio.createOscillator(), g = audio.createGain();
      o.type = 'square'; o.frequency.value = 170; g.gain.value = 0.04;
      o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.07);
    } catch (e) { /* no audio */ }
  }

  /* ---------- drills ---------- */
  function renderDrills() {
    drillLang = drillLang || textLang();
    chips($('drillLang'), [{ value: 'ar', label: t('langAr') }, { value: 'en', label: t('langEn') }], drillLang, function (v) { drillLang = v; renderDrills(); });
    var weak = C.topWeak(weakFor(drillLang), 6, 2);
    var wc = $('weakCard'); wc.innerHTML = '';
    wc.appendChild(el('h3', null, t('weakTitle')));
    if (!weak.length) wc.appendChild(el('p', 'hint', t('weakNone')));
    else {
      var row = el('div', 'weak-chips');
      weak.forEach(function (w) { var c = el('span', 'wchip'); c.appendChild(el('b', null, w.ch)); c.appendChild(el('small', null, String(w.n))); row.appendChild(c); });
      wc.appendChild(row);
      var go = el('button', 'go small', t('weakGo')); go.type = 'button';
      go.addEventListener('click', function () {
        store.setup.lang = drillLang; store.setup.mode = 'weak'; save();
        goRace(route2start);
      });
      wc.appendChild(go);
    }
    var host = $('lessonList'); host.innerHTML = '';
    var L = C.LESSONS[drillLang];
    var all = [].concat.apply([], L);
    var lessons = L.concat([all]);
    lessons.forEach(function (letters, i) {
      var key = drillLang + i, stars = store.lessons[key] || 0;
      var card = el('div', 'lesson' + (stars ? ' done' : ''));
      var head = el('div', 'l-head');
      head.appendChild(el('b', null, t('lesson') + ' ' + (i + 1)));
      head.appendChild(el('span', 'l-stars', '\u2605'.repeat(stars) + '\u2606'.repeat(3 - stars)));
      card.appendChild(head);
      var lt = el('div', 'l-letters'); lt.dir = 'ltr';
      (i === lessons.length - 1 ? letters.slice(0, 8).concat(['\u2026']) : letters).forEach(function (ch) { lt.appendChild(el('span', null, ch)); });
      card.appendChild(lt);
      var b = el('button', 'go small', t('begin')); b.type = 'button';
      b.addEventListener('click', function () {
        var lg = drillLang;
        goRace(function () { startLesson(lg, i, letters, i === lessons.length - 1 ? [] : [].concat.apply([], L.slice(0, i))); });
      });
      card.appendChild(b);
      host.appendChild(card);
    });
    host.appendChild(el('p', 'hint', t('lessonGoal')));
  }
  function route2start() {
    if (store.setup.mode === 'weak') startWeak(store.setup.lang);
  }
  function startLesson(lang, i, letters, older) {
    var r = C.rng((Date.now() + i) & 0xffffffff);
    var text = C.drillText(letters, older, r, 26);
    startSession({ lang: lang, text: text, mode: 'lesson', lessonKey: lang + i });
  }

  /* ---------- progress ---------- */
  function renderProgress() {
    progLang = progLang || textLang();
    var host = $('cards');
    var wrap = $('progLangHost');
    if (!wrap) { wrap = el('div', 'chips'); wrap.id = 'progLangHost'; host.parentNode.insertBefore(wrap, host); }
    chips(wrap, [{ value: 'ar', label: t('langAr') }, { value: 'en', label: t('langEn') }], progLang, function (v) { progLang = v; renderProgress(); });
    var runs = store.runs.filter(function (r) { return r.lang === progLang; });
    var sum = C.summarize(store.runs, progLang);
    host.innerHTML = '';
    var mins = Math.round(sum.seconds / 60);
    [[t('cardBest'), sum.best || '-'], [t('cardAvg'), sum.avg10 || '-'], [t('cardRuns'), sum.runs], [t('cardTime'), mins + ' ' + t('min')], [t('cardStreak'), sum.streak]].forEach(function (x) {
      var c = el('div', 'card'); c.appendChild(el('span', null, x[0])); c.appendChild(el('b', null, String(x[1]))); host.appendChild(c);
    });
    drawChart($('chart'), runs.filter(function (r) { return r.mode !== 'lesson'; }).slice(-30), sum.best);
    var wk = weakFor(progLang);
    buildKb($('heatKb'), progLang, false);
    var max = 0; Object.keys(wk).forEach(function (k) { max = Math.max(max, wk[k]); });
    var heat = {};
    Object.keys(wk).forEach(function (k) {
      var inf = C.keyFor(k, progLang); if (!inf || inf.space) return;
      heat[inf.key] = (heat[inf.key] || 0) + wk[k];
    });
    var hmax = 0; Object.keys(heat).forEach(function (k) { hmax = Math.max(hmax, heat[k]); });
    $('heatKb').querySelectorAll('.key').forEach(function (k) {
      var v = heat[k.dataset.k] || 0;
      if (v) { k.style.setProperty('--h', (0.25 + 0.75 * v / hmax).toFixed(2)); k.classList.add('hot'); k.title = String(v); }
    });
    $('heatHint').textContent = hmax ? t('heatHas') : t('heatNone');
    var bars = $('weakBars'); bars.innerHTML = '';
    C.topWeak(wk, 5, 1).forEach(function (w) {
      var r = el('div', 'wbar'); r.appendChild(el('b', null, w.ch));
      var tr = el('span', 'wb-track'); var f = el('span', 'wb-fill'); f.style.width = (w.n / max * 100) + '%'; tr.appendChild(f); r.appendChild(tr);
      r.appendChild(el('small', null, String(w.n))); bars.appendChild(r);
    });
    var tb = $('runsTable'); tb.innerHTML = '';
    if (!runs.length) { var tr0 = el('tr'); var td0 = el('td', null, t('noRuns')); td0.colSpan = 4; tr0.appendChild(td0); tb.appendChild(tr0); return; }
    var hr = el('tr'); ['thDate', 'thWpm', 'thAcc', 'thMode'].forEach(function (k) { hr.appendChild(el('th', null, t(k))); }); tb.appendChild(hr);
    runs.slice(-15).reverse().forEach(function (r) {
      var tr = el('tr');
      var d = new Date(r.t);
      tr.appendChild(el('td', null, d.toLocaleDateString(ui === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short' }) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')));
      tr.appendChild(el('td', null, String(r.wpm)));
      tr.appendChild(el('td', null, r.acc + '%'));
      tr.appendChild(el('td', null, r.mode === 'lesson' ? t('lesson') : t('m_' + r.mode)));
      tb.appendChild(tr);
    });
  }
  function drawChart(host, runs, best) {
    host.innerHTML = '';
    var NS = 'http://www.w3.org/2000/svg';
    if (!runs.length) { host.appendChild(el('p', 'hint', t('noRuns'))); return; }
    var W = 320, H = 150, pl = 28, pr = 8, pt = 10, pb = 18;
    var max = Math.max(30, Math.ceil(Math.max.apply(null, runs.map(function (r) { return r.wpm; })) * 1.15 / 10) * 10);
    var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'chart-svg'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', t('chartTitle'));
    function X(i) { return pl + (runs.length === 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (runs.length - 1)); }
    function Y(v) { return pt + (1 - v / max) * (H - pt - pb); }
    function add(tag, attrs, txt) { var e = document.createElementNS(NS, tag); Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); }); if (txt !== undefined) e.textContent = txt; svg.appendChild(e); return e; }
    [0, 0.5, 1].forEach(function (f) {
      var v = Math.round(max * f);
      add('line', { x1: pl, x2: W - pr, y1: Y(v), y2: Y(v), class: 'grid' });
      add('text', { x: pl - 4, y: Y(v) + 3, class: 'axis', 'text-anchor': 'end' }, String(v));
    });
    if (best) add('line', { x1: pl, x2: W - pr, y1: Y(best), y2: Y(best), class: 'bestline' });
    add('polyline', { points: runs.map(function (r, i) { return X(i) + ',' + Y(r.wpm); }).join(' '), class: 'line', fill: 'none' });
    runs.forEach(function (r, i) {
      var c = add('circle', { cx: X(i), cy: Y(r.wpm), r: 3.5, class: r.acc < 90 ? 'dot low' : 'dot' });
      var tt = document.createElementNS(NS, 'title'); tt.textContent = r.wpm + ' / ' + r.acc + '%'; c.appendChild(tt);
    });
    host.appendChild(svg);
  }

  /* ---------- library ---------- */
  function renderLibrary() {
    libLang = libLang || textLang();
    chips($('libLang'), [{ value: 'ar', label: t('langAr') }, { value: 'en', label: t('langEn') }], libLang, function (v) { libLang = v; renderLibrary(); });
    var host = $('libList'); host.innerHTML = '';
    allPassages().filter(function (p) { return p.lang === libLang; }).forEach(function (p) {
      var item = el('div', 'lib-item');
      var info = el('div', 'li-info');
      var title = el('b', null, p.title); info.appendChild(title);
      var meta = [p.author, t('c_' + p.cat) === 'c_' + p.cat ? t('custom') : t('c_' + p.cat), C.cleanText(p.text).length + ' ' + t('chars')].filter(Boolean).join(' · ');
      info.appendChild(el('small', null, meta));
      var snip = el('p', 'li-snip', C.cleanText(p.text).slice(0, 80) + (p.text.length > 80 ? '\u2026' : '')); snip.dir = libLang === 'ar' ? 'rtl' : 'ltr'; info.appendChild(snip);
      item.appendChild(info);
      var acts = el('div', 'li-acts');
      var go = el('button', 'go small', t('libStart')); go.type = 'button';
      go.addEventListener('click', function () {
        store.setup.lang = p.lang; save();
        goRace(function () { startSession({ lang: p.lang, text: p.text, mode: 'passage', title: p.title }); });
      });
      acts.appendChild(go);
      if (p.custom) {
        var del = el('button', 'ghost-btn', t('libDelete')); del.type = 'button';
        del.addEventListener('click', function () { store.custom = store.custom.filter(function (c) { return c.id !== p.id; }); save(); renderLibrary(); });
        acts.appendChild(del);
      }
      item.appendChild(acts); host.appendChild(item);
    });
  }
  function onAdd(e) {
    e.preventDefault();
    var txt = C.cleanText($('addBody').value), err = $('addErr');
    err.textContent = '';
    if (txt.length < 20) { err.textContent = t('errShort'); return; }
    var re = libLang === 'ar' ? /[\u0600-\u06FF]/g : /[A-Za-z]/g;
    var letters = (txt.match(re) || []).length, nonSpace = txt.replace(/\s/g, '').length;
    if (letters / nonSpace < 0.6) { err.textContent = t('errLang'); return; }
    var now = Date.now();
    store.custom.push({ id: 'c' + now, lang: libLang, title: $('addTitle').value.trim().slice(0, 60), text: txt.slice(0, 2000), t: now });
    save(); $('addBody').value = ''; $('addTitle').value = ''; $('addCount').textContent = '';
    err.textContent = t('added'); err.classList.add('okmsg');
    renderLibrary();
  }

  /* ---------- settings ---------- */
  function openSettings() {
    var s = store.settings;
    $('sTheme').value = s.theme; $('sLenient').checked = s.lenient; $('sKb').checked = s.kb; $('sGhost').checked = s.ghost;
    $('sTarget').value = s.target; $('sTargetOut').textContent = s.target; $('sSound').checked = s.sound;
    $('dataMsg').textContent = '';
    $('dlgSettings').showModal();
  }
  function bindSettings() {
    var s = store.settings;
    $('sTheme').addEventListener('change', function () { s.theme = this.value; save(); applyTheme(); });
    $('sLenient').addEventListener('change', function () { s.lenient = this.checked; save(); });
    $('sKb').addEventListener('change', function () { s.kb = this.checked; save(); });
    $('sGhost').addEventListener('change', function () { s.ghost = this.checked; save(); });
    $('sTarget').addEventListener('input', function () { s.target = +this.value; $('sTargetOut').textContent = this.value; save(); });
    $('sSound').addEventListener('change', function () { s.sound = this.checked; save(); });
    $('btnCloseSettings').addEventListener('click', function () { $('dlgSettings').close(); });
    $('btnExport').addEventListener('click', function () {
      var data = { app: 'ser3a', version: 1, exported: new Date().toISOString(), runs: store.runs, weak: store.weak, lessons: store.lessons, custom: store.custom };
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ser3a-backup.json';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      $('dataMsg').textContent = t('exportDone');
    });
    $('btnImport').addEventListener('click', function () { $('fileImport').click(); });
    $('fileImport').addEventListener('change', function () {
      var f = this.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        var v = null;
        try { v = C.validateImport(JSON.parse(rd.result)); } catch (e) { v = null; }
        if (!v) { $('dataMsg').textContent = t('importBad'); return; }
        store.runs = v.runs; store.weak = v.weak; store.lessons = v.lessons; store.custom = v.custom; save();
        $('dataMsg').textContent = t('importOk') + ': ' + v.runs.length; renderView();
      };
      rd.readAsText(f); this.value = '';
    });
    $('btnReset').addEventListener('click', function () {
      if (!window.confirm(t('resetAsk'))) return;
      store.runs = []; store.weak = {}; store.lessons = {}; store.custom = []; save();
      $('dataMsg').textContent = t('resetDone'); renderView();
    });
  }

  /* ---------- init ---------- */
  function init() {
    var navLang = (navigator.language || 'ar').toLowerCase();
    ui = store.settings.ui || (navLang.indexOf('ar') === 0 ? 'ar' : navLang.indexOf('en') === 0 ? 'en' : 'ar');
    applyTheme(); applyI18n(); bindSettings();
    $('btnLang').addEventListener('click', function () {
      ui = ui === 'ar' ? 'en' : 'ar'; store.settings.ui = ui; save();
      store.setup.lang = ui; save();
      var wasRunning = !!S; abortSession(); applyI18n(); renderView(); if (wasRunning) { /* session dropped on language switch */ }
    });
    $('btnTheme').addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme');
      var dark = cur ? cur === 'dark' : (matchMedia('(prefers-color-scheme: dark)').matches);
      store.settings.theme = dark ? 'light' : 'dark'; save(); applyTheme();
    });
    $('btnSettings').addEventListener('click', openSettings);
    $('btnStart').addEventListener('click', startFromSetup);
    $('btnRestart').addEventListener('click', function () { if (S) startSession(S.spec); });
    $('btnQuit').addEventListener('click', function () { abortSession(); showSetup(); });
    $('addForm').addEventListener('submit', onAdd);
    $('addBody').addEventListener('input', function () { $('addCount').textContent = this.value.length + '/2000'; $('addErr').textContent = ''; $('addErr').classList.remove('okmsg'); });
    var inp = $('input');
    inp.addEventListener('input', onInput);
    inp.addEventListener('compositionend', onInput);
    inp.addEventListener('paste', function (e) { e.preventDefault(); });
    inp.addEventListener('drop', function (e) { e.preventDefault(); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault();
      if (e.key === 'Tab' && S) { e.preventDefault(); startSession(S.spec); return; }
      if (e.key === 'Escape') { abortSession(); showSetup(); }
    });
    inp.addEventListener('focus', function () { $('textbox').classList.add('focus'); if (S && !S.start) $('tapHint').hidden = true; });
    inp.addEventListener('blur', function () { $('textbox').classList.remove('focus'); if (S && !S.start && !S.done) $('tapHint').hidden = false; });
    $('textbox').addEventListener('pointerdown', function (e) { e.preventDefault(); inp.focus(); });
    window.addEventListener('hashchange', route);
    route();
  }
  window.Ser3aApp = { state: function () { return { store: store, session: S }; } };
  init();
})();
