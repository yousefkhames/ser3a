// Renders assets/logo.svg to PNG icons.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const svg = fs.readFileSync('assets/logo.svg', 'utf8');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
for (const n of [192, 512]) {
  await page.setViewport({ width: n, height: n });
  await page.setContent(`<body style="margin:0;background:#17120e">${svg.replace('<svg ', `<svg width="${n}" height="${n}" `)}</body>`);
  await page.screenshot({ path: `assets/icon-${n}.png` });
}
await browser.close();
