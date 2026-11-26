// Takes the README screenshots with clean sample data. Usage: BASE_URL=... node tools/screenshots.mjs docs/screens
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE_URL || 'http://localhost:18731/';
const OUT = process.argv[2] || 'docs/screens';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
await page.setViewport({ width: 390, height: 800, deviceScaleFactor: 2, isMobile: true });
// sample history: 14 days of practice, improving
const now = Date.now(), runs = [];
const trend = [14, 16, 15, 18, 19, 21, 20, 23, 22, 25, 24, 27, 26, 29, 28, 31];
trend.forEach((w, i) => runs.push({ t: now - (trend.length - i) * 86400000 * 0.9, wpm: w, acc: 91 + (i * 7) % 8, chars: w * 5, sec: 60, mode: i % 3 ? 'passage' : 't60', lang: 'ar' }));
const seed = { settings: { ui: 'ar', theme: 'dark', kb: true, target: 30, ghost: true }, runs, lessons: { ar0: 3, ar1: 3, ar2: 2, ar3: 1 }, custom: [],
  weak: { 'ض': 9, 'ظ': 7, 'ث': 6, 'ق': 5, 'ذ': 4, 'ع': 4, 'ك': 3, 'ئ': 3, 'ج': 2 }, setup: { lang: 'ar', mode: 'passage', cat: 'poetry' } };
await page.goto(BASE, { waitUntil: 'networkidle0' });
await page.evaluate(s => localStorage.setItem('ser3a.v1', JSON.stringify(s)), seed);
await page.reload({ waitUntil: 'networkidle0' });
const shot = n => page.screenshot({ path: `${OUT}/${n}.png` });
const startPassage = title => page.evaluate(t => { location.hash = '#library'; setTimeout(() => {
  [...document.querySelectorAll('.lib-item')].find(i => i.querySelector('b').textContent === t).querySelector('.go').click(); }, 100); }, title);
await sleep(300); await shot('home');
await startPassage('على قدر أهل العزم'); await sleep(600);
const text = await page.evaluate(() => window.Ser3aApp.state().session.text);
for (const ch of Array.from(text).slice(0, 30)) await page.keyboard.type(ch, { delay: 400 });
await sleep(200); await shot('race');
await page.keyboard.press('Escape');
await startPassage('كن جميلا'); await sleep(600);
const t2 = await page.evaluate(() => window.Ser3aApp.state().session.text);
for (const ch of Array.from(t2)) await page.keyboard.type(ch, { delay: 380 });
await page.waitForSelector('#dlgResult[open]'); await sleep(300); await shot('result');
await page.evaluate(() => document.querySelector('#resultBody .ghost-btn:last-child').click());
await page.evaluate(() => { location.hash = '#progress'; }); await sleep(500);
await page.evaluate(() => window.scrollTo(0, 0)); await shot('progress');
await page.evaluate(() => window.scrollTo(0, 700)); await sleep(200); await shot('progress-heatmap');
await page.evaluate(() => { location.hash = '#drills'; }); await sleep(400); await shot('drills');
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('ser3a.v1')); s.settings.ui = 'en'; s.setup.lang = 'en'; localStorage.setItem('ser3a.v1', JSON.stringify(s)); location.hash = '#race'; location.reload(); });
await sleep(800);
await page.evaluate(() => { location.hash = '#library'; setTimeout(() => { [...document.querySelectorAll('.lib-item')].find(i => i.querySelector('b').textContent === 'A Tale of Two Cities').querySelector('.go').click(); }, 100); }); await sleep(600);
const t3 = await page.evaluate(() => window.Ser3aApp.state().session.text);
for (const ch of Array.from(t3).slice(0, 26)) await page.keyboard.type(ch, { delay: 400 });
await sleep(200); await shot('race-english');
await browser.close();
