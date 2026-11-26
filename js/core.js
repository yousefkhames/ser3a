/* Ser3a core: pure logic, no DOM. Works in browser (window.Ser3a) and Node (module.exports). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TASHKEEL = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, r) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* Clean a passage: NFC, drop tatweel and diacritics, collapse spaces. */
  function cleanText(s) {
    return String(s).normalize('NFC').replace(/\u0640/g, '').replace(TASHKEEL, '')
      .replace(/[\u200B-\u200F\u202A-\u202E]/g, '').replace(/\s+/g, ' ').trim();
  }

  var LENIENT = { '\u0623': '\u0627', '\u0625': '\u0627', '\u0622': '\u0627', '\u0671': '\u0627', '\u0649': '\u064A' };
  function fold(c, lenient) {
    if (!lenient) return c;
    return LENIENT[c] || c;
  }
  function isMatch(expected, typed, lenient) {
    if (expected === typed) return true;
    return fold(expected, lenient) === fold(typed, lenient);
  }

  /* states: 0 pending, 1 correct, 2 wrong */
  function evaluate(target, typed, lenient) {
    var t = Array.from(target), u = Array.from(typed);
    var states = new Array(t.length), correct = 0, wrong = 0;
    for (var i = 0; i < t.length; i++) {
      if (i >= u.length) states[i] = 0;
      else if (isMatch(t[i], u[i], lenient)) { states[i] = 1; correct++; }
      else { states[i] = 2; wrong++; }
    }
    return { states: states, correct: correct, wrong: wrong, typed: Math.min(u.length, t.length) };
  }

  function calcWpm(correctChars, ms) {
    if (!ms || ms <= 0) return 0;
    return Math.round((correctChars / 5) / (ms / 60000) * 10) / 10;
  }
  function calcAcc(keystrokes, mistakes) {
    if (!keystrokes) return 100;
    return Math.max(0, Math.round((1 - mistakes / keystrokes) * 1000) / 10);
  }

  var RANKS = [
    { id: 'turtle', min: 0 }, { id: 'camel', min: 10 }, { id: 'horse', min: 20 },
    { id: 'gazelle', min: 30 }, { id: 'falcon', min: 42 }, { id: 'cheetah', min: 55 }
  ];
  function rankFor(wpm) {
    var r = RANKS[0], i = 0;
    for (var k = 0; k < RANKS.length; k++) if (wpm >= RANKS[k].min) { r = RANKS[k]; i = k; }
    var next = RANKS[i + 1] || null;
    return { id: r.id, index: i, next: next ? next.id : null, toNext: next ? Math.round((next.min - wpm) * 10) / 10 : 0 };
  }

  /* Endless text for timed modes: shuffled passages joined until long enough. */
  function buildTimedText(passages, r, minChars) {
    var out = [], len = 0, pool = [];
    if (!passages.length) return '';
    while (len < minChars) {
      if (!pool.length) pool = shuffle(passages, r);
      var p = cleanText(pool.pop().text);
      out.push(p); len += p.length + 1;
    }
    return out.join(' ');
  }

  function wordsOf(text) { return cleanText(text).split(' ').filter(Boolean); }

  /* Practice words from real passages that contain the weak letters. */
  function weakWords(passages, weakChars, r, count) {
    var seen = {}, words = [];
    passages.forEach(function (p) {
      wordsOf(p.text).forEach(function (w) {
        w = w.replace(/[.,;:!?،؛؟"'()\-\u2014]/g, '');
        if (w.length < 2 || seen[w]) return;
        var hits = 0;
        for (var i = 0; i < weakChars.length; i++) if (w.indexOf(weakChars[i]) >= 0) hits++;
        if (hits) { seen[w] = 1; words.push({ w: w, hits: hits }); }
      });
    });
    words.sort(function (a, b) { return b.hits - a.hits; });
    var top = words.slice(0, Math.max(count * 2, 40)).map(function (x) { return x.w; });
    return shuffle(top, r).slice(0, count).join(' ');
  }

  /* Letter-group drills for lessons. Mixes new letters (70%) with earlier ones. */
  function drillText(newLetters, oldLetters, r, groups) {
    var out = [];
    function pick(set) { return set[Math.floor(r() * set.length)]; }
    for (var g = 0; g < groups; g++) {
      var n = 2 + Math.floor(r() * 3), s = '';
      for (var i = 0; i < n; i++) {
        s += (oldLetters.length && r() > 0.7) ? pick(oldLetters) : pick(newLetters);
      }
      out.push(s);
    }
    return out.join(' ');
  }

  var LESSONS = {
    ar: [
      ['\u0634\u0633\u064A\u0628'], ['\u0644\u0627\u062A\u0646'], ['\u0645\u0643\u0637'],
      ['\u0636\u0635\u062B\u0642'], ['\u0641\u063A\u0639\u0647'], ['\u062E\u062D\u062C\u062F\u0630'],
      ['\u0626\u0621\u0624\u0631'], ['\u0649\u0629\u0648\u0632\u0638']
    ].map(function (a) { return a[0].split(''); }),
    en: [
      ['a', 's', 'd', 'f'], ['j', 'k', 'l', 'o'], ['g', 'h', 'e', 'i'],
      ['r', 't', 'u', 'y'], ['w', 'q', 'p', 'n'], ['c', 'v', 'b', 'm'], ['x', 'z']
    ]
  };

  /* Keyboard layouts (letters only, unshifted). */
  var KB = {
    ar: [
      ['\u0630'],
      '\u0636\u0635\u062B\u0642\u0641\u063A\u0639\u0647\u062E\u062D\u062C\u062F'.split(''),
      '\u0634\u0633\u064A\u0628\u0644\u0627\u062A\u0646\u0645\u0643\u0637'.split(''),
      ['\u0626', '\u0621', '\u0624', '\u0631', '\u0644\u0627', '\u0649', '\u0629', '\u0648', '\u0632', '\u0638']
    ],
    en: ['qwertyuiop'.split(''), 'asdfghjkl'.split(''), 'zxcvbnm'.split('')]
  };
  /* The Arabic layout has no key for these: they sit on the alef key with Shift. */
  var ALT = { '\u0623': '\u0627', '\u0625': '\u0627', '\u0622': '\u0627', '\u0671': '\u0627' };
  var SPACE = ' ';

  function keyFor(ch, lang) {
    if (ch === ' ') return { space: true };
    var c = (lang === 'en') ? ch.toLowerCase() : ch;
    var shift = (lang === 'en' && ch !== c);
    if (lang === 'ar' && ALT[c]) { c = ALT[c]; shift = true; }
    var rows = KB[lang] || KB.en;
    for (var r = 0; r < rows.length; r++) {
      var i = rows[r].indexOf(c);
      if (i >= 0) return { row: r, col: i, key: c, shift: shift };
    }
    return null;
  }

  function dayKey(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function streak(runs, now) {
    var days = {};
    runs.forEach(function (r) { days[dayKey(r.t)] = 1; });
    var n = 0, d = new Date(now);
    if (!days[dayKey(d)]) d.setDate(d.getDate() - 1); /* today not done yet: streak still alive */
    while (days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  function summarize(runs, lang, now) {
    var rs = lang ? runs.filter(function (r) { return r.lang === lang; }) : runs;
    var best = 0, secs = 0;
    rs.forEach(function (r) { if (r.mode !== 'lesson' && r.wpm > best && r.acc >= 85) best = r.wpm; secs += r.sec || 0; });
    var last = rs.filter(function (r) { return r.mode !== 'lesson'; }).slice(-10);
    var avg = last.length ? Math.round(last.reduce(function (s, r) { return s + r.wpm; }, 0) / last.length * 10) / 10 : 0;
    return { runs: rs.length, best: best, avg10: avg, seconds: Math.round(secs), streak: streak(runs, now || Date.now()) };
  }

  function topWeak(weak, n, minCount) {
    return Object.keys(weak).map(function (k) { return { ch: k, n: weak[k] }; })
      .filter(function (x) { return x.n >= (minCount || 1) && x.ch.trim(); })
      .sort(function (a, b) { return b.n - a.n; }).slice(0, n);
  }

  function validateImport(obj) {
    if (!obj || typeof obj !== 'object' || !Array.isArray(obj.runs)) return null;
    var runs = obj.runs.filter(function (r) {
      return r && isFinite(r.t) && isFinite(r.wpm) && isFinite(r.acc) && r.wpm >= 0 && r.wpm <= 500 && r.acc >= 0 && r.acc <= 100 && r.t > 0 && (r.lang === 'ar' || r.lang === 'en');
    }).map(function (r) {
      return { t: +r.t, wpm: +r.wpm, acc: +r.acc, chars: +r.chars || 0, sec: +r.sec || 0, mode: String(r.mode || 'passage').slice(0, 20), lang: r.lang };
    }).slice(-500);
    var weak = {};
    if (obj.weak && typeof obj.weak === 'object') Object.keys(obj.weak).forEach(function (k) {
      if (k.length <= 2 && isFinite(obj.weak[k])) weak[k] = Math.max(0, Math.floor(obj.weak[k]));
    });
    var lessons = {};
    if (obj.lessons && typeof obj.lessons === 'object') Object.keys(obj.lessons).forEach(function (k) {
      if (/^(ar|en)\d$/.test(k)) lessons[k] = Math.min(3, Math.max(0, Math.floor(+obj.lessons[k] || 0)));
    });
    var custom = (Array.isArray(obj.custom) ? obj.custom : []).filter(function (c) {
      return c && typeof c.text === 'string' && (c.lang === 'ar' || c.lang === 'en');
    }).map(function (c, i) {
      return { id: 'c' + (c.t || i), lang: c.lang, title: String(c.title || '').slice(0, 60), text: cleanText(c.text).slice(0, 2000), t: +c.t || 0 };
    }).filter(function (c) { return c.text.length >= 20; }).slice(0, 50);
    return { runs: runs, weak: weak, lessons: lessons, custom: custom };
  }

  function lessonStars(acc, wpm) {
    if (acc < 90) return 0;
    if (acc >= 98 && wpm >= 20) return 3;
    if (acc >= 95) return 2;
    return 1;
  }

  return {
    rng: rng, shuffle: shuffle, cleanText: cleanText, isMatch: isMatch, evaluate: evaluate,
    calcWpm: calcWpm, calcAcc: calcAcc, rankFor: rankFor, RANKS: RANKS, buildTimedText: buildTimedText,
    wordsOf: wordsOf, weakWords: weakWords, drillText: drillText, LESSONS: LESSONS, KB: KB, keyFor: keyFor,
    streak: streak, summarize: summarize, topWeak: topWeak, validateImport: validateImport,
    lessonStars: lessonStars, dayKey: dayKey, SPACE: SPACE
  };
});
