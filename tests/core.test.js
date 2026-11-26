const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/core.js');
global.window = {};
require('../js/data.js');
const P = global.window.PASSAGES;

test('cleanText strips diacritics, tatweel and extra spaces', () => {
  assert.equal(C.cleanText('  مَرْحَباً   بـكم '), 'مرحبا بكم');
});
test('evaluate marks correct, wrong and pending chars', () => {
  const r = C.evaluate('سلام', 'سلق');
  assert.deepEqual(r.states, [1, 1, 2, 0]);
  assert.equal(r.correct, 2); assert.equal(r.wrong, 1); assert.equal(r.typed, 3);
});
test('lenient mode folds hamza and alef maqsura only', () => {
  assert.equal(C.isMatch('أ', 'ا', true), true);
  assert.equal(C.isMatch('أ', 'ا', false), false);
  assert.equal(C.isMatch('ى', 'ي', true), true);
  assert.equal(C.isMatch('ب', 'ت', true), false);
});
test('wpm uses 5 chars per word and net correct chars', () => {
  assert.equal(C.calcWpm(150, 60000), 30);
  assert.equal(C.calcWpm(0, 60000), 0);
  assert.equal(C.calcWpm(100, 0), 0);
});
test('accuracy counts keystrokes', () => {
  assert.equal(C.calcAcc(100, 5), 95);
  assert.equal(C.calcAcc(0, 0), 100);
  assert.equal(C.calcAcc(10, 20), 0);
});
test('ranks and distance to next', () => {
  assert.equal(C.rankFor(5).id, 'turtle');
  assert.equal(C.rankFor(25).id, 'horse');
  assert.equal(C.rankFor(25).toNext, 5);
  assert.equal(C.rankFor(80).next, null);
});
test('keyFor maps Arabic and English keys', () => {
  assert.deepEqual(C.keyFor('ش', 'ar'), { row: 2, col: 0, key: 'ش', shift: false });
  assert.equal(C.keyFor('إ', 'ar').key, 'ا'); assert.equal(C.keyFor('إ', 'ar').shift, true);
  assert.equal(C.keyFor('Q', 'en').shift, true);
  assert.equal(C.keyFor(' ', 'ar').space, true);
  assert.equal(C.keyFor('!', 'en'), null);
});
test('every character in every passage can be typed or is punctuation', () => {
  P.forEach(p => {
    const t = C.cleanText(p.text);
    assert.ok(t.length >= 20, p.id);
    Array.from(t).forEach(ch => {
      if (/\p{L}/u.test(ch)) assert.ok(C.keyFor(ch, p.lang), p.id + ' ' + ch);
    });
    assert.ok(!/[\u064B-\u065F]/.test(t), p.id);
  });
});
test('passage ids are unique and languages valid', () => {
  assert.equal(new Set(P.map(p => p.id)).size, P.length);
  P.forEach(p => assert.ok(p.lang === 'ar' || p.lang === 'en'));
  assert.ok(P.filter(p => p.lang === 'ar').length >= 15);
});
test('arabic passages contain only Arabic letters and punctuation', () => {
  P.filter(p => p.lang === 'ar').forEach(p => {
    assert.ok(!/[A-Za-z]/.test(p.text), p.id);
  });
});
test('buildTimedText is long enough and deterministic with a seed', () => {
  const pool = P.filter(p => p.lang === 'ar');
  const a = C.buildTimedText(pool, C.rng(7), 1000), b = C.buildTimedText(pool, C.rng(7), 1000);
  assert.ok(a.length >= 1000); assert.equal(a, b);
});
test('weakWords returns real words that contain the weak letters', () => {
  const pool = P.filter(p => p.lang === 'ar');
  const out = C.weakWords(pool, ['ض'], C.rng(3), 10).split(' ');
  assert.ok(out.length > 0);
  out.forEach(w => assert.ok(w.includes('ض'), w));
});
test('drillText uses only given letters', () => {
  const t = C.drillText(['ش', 'س'], ['ي'], C.rng(1), 20);
  assert.ok(/^[شسي ]+$/.test(t));
});
test('streak counts consecutive days and survives an unplayed today', () => {
  const day = 86400000, now = new Date(2026, 5, 10, 15).getTime();
  const runs = [now - 2 * day, now - day].map(t => ({ t }));
  assert.equal(C.streak(runs, now), 2);
  assert.equal(C.streak(runs.concat([{ t: now }]), now), 3);
  assert.equal(C.streak([{ t: now - 3 * day }], now), 0);
});
test('summarize ignores lessons and low-accuracy runs for best', () => {
  const runs = [
    { t: 1, wpm: 30, acc: 95, sec: 60, mode: 'passage', lang: 'ar' },
    { t: 2, wpm: 80, acc: 60, sec: 60, mode: 'passage', lang: 'ar' },
    { t: 3, wpm: 90, acc: 99, sec: 30, mode: 'lesson', lang: 'ar' },
    { t: 4, wpm: 50, acc: 99, sec: 30, mode: 't30', lang: 'en' }
  ];
  const s = C.summarize(runs, 'ar', 10 * 86400000);
  assert.equal(s.best, 30); assert.equal(s.runs, 3); assert.equal(s.seconds, 150);
});
test('topWeak sorts and filters', () => {
  assert.deepEqual(C.topWeak({ ب: 5, ت: 1, ث: 9 }, 2, 2).map(x => x.ch), ['ث', 'ب']);
});
test('validateImport rejects junk and sanitises', () => {
  assert.equal(C.validateImport(null), null);
  assert.equal(C.validateImport({ runs: 'x' }), null);
  const v = C.validateImport({ runs: [{ t: 1, wpm: 20, acc: 90, lang: 'ar' }, { t: 'x' }, { t: 2, wpm: 1, acc: 1, lang: 'fr' }], weak: { 'ب': 3, 'abc': 4 }, lessons: { ar1: 9, bad: 1 }, custom: [{ lang: 'en', text: 'short' }, { lang: 'en', title: 'T', text: 'A long enough custom text here.' }] });
  assert.equal(v.runs.length, 1); assert.deepEqual(v.weak, { 'ب': 3 }); assert.deepEqual(v.lessons, { ar1: 3 });
  assert.equal(v.custom.length, 1);
});
test('lessonStars thresholds', () => {
  assert.equal(C.lessonStars(80, 50), 0); assert.equal(C.lessonStars(91, 5), 1);
  assert.equal(C.lessonStars(96, 5), 2); assert.equal(C.lessonStars(99, 25), 3);
});
test('lessons cover the whole Arabic keyboard', () => {
  const letters = new Set([].concat(...C.LESSONS.ar));
  C.KB.ar.flat().filter(k => k.length === 1).forEach(k => assert.ok(letters.has(k), k));
});

test('validateImport drops absurd speeds, accuracy over 100 and bad timestamps', () => {
  const C = require('../js/core.js');
  const v = C.validateImport({ runs: [
    { t: 1700000000000, wpm: 40, acc: 95, lang: 'ar' },
    { t: 1700000000001, wpm: 99999, acc: 95, lang: 'ar' },
    { t: 1700000000002, wpm: 40, acc: 250, lang: 'en' },
    { t: -5, wpm: 40, acc: 90, lang: 'en' }] });
  assert.equal(v.runs.length, 1);
});
