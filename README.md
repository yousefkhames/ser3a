<p align="center"><img src="assets/logo.svg" width="96" alt="Ser3a logo"></p>

<h1 align="center">سرعة · Ser3a</h1>

<p align="center"><b>An Arabic typing speed trainer that uses real Arabic texts.</b><br>
Race classical poetry, proverbs and short facts. Beat your own best. Find the keys that slow you down.</p>

<p align="center"><a href="https://yousefkhames.github.io/ser3a/"><b>Open the live app</b></a> · Arabic and English · RTL · works on a phone · no account, no server</p>

<p align="center">
<img src="docs/screens/race.png" width="230" alt="Racing a verse by Al-Mutanabbi with the speed dial and lanes">
<img src="docs/screens/result.png" width="230" alt="Result card with WPM, accuracy and rank">
<img src="docs/screens/progress-heatmap.png" width="230" alt="Mistake heat map on the Arabic keyboard">
</p>

## Screenshots

Captured from the live site (https://yousefkhames.github.io/ser3a/).

<p>
  <img src="docs/screenshots/live-desktop.png" alt="ser3a desktop view" width="640">
  <img src="docs/screenshots/live-mobile.png" alt="ser3a mobile view" width="200">
</p>

## Why

Most typing trainers are English-first and hand you random words. Ser3a is built around Arabic: real verses and sayings, the Arabic keyboard layout, and Arabic letters that people actually mix up. It runs entirely in your browser.

## Features

- **Real texts.** 9 classical verses (Al-Mutanabbi, Shawqi, Hafez Ibrahim, Al-Shabi, Al-Shafi'i, Abu Madi), 5 sets of proverbs, 6 short factual paragraphs about Egypt and Arab scholars, plus 9 English passages (Franklin, Bacon, Lincoln, Dickens, Carroll, Austen and more).
- **Five modes.** Full text, 30 seconds, 1 minute, 2 minutes, and a weak-keys mode built from real words that contain your worst letters.
- **Race lanes.** A speed dial plus three lanes: you, your personal best, and a target speed you choose.
- **Keyboard guide.** Shows the next key on the standard Arabic 101 layout (or QWERTY), including the Shift hint for أ إ آ.
- **Mistake heat map.** Every wrong key is counted by the letter you should have typed, then drawn on the keyboard.
- **9 drill lessons** for Arabic and 8 for English, with 0 to 3 stars based on accuracy and speed.
- **Hamza forgiveness (optional).** Accept ا for أ إ آ and ي for ى while you learn.
- **Progress.** Best speed, average of the last 10, practice time, day streak, a chart of your last 30 runs and a history table. Animal ranks from Turtle to Cheetah.
- **Your own texts.** Paste any Arabic or English text (up to 2000 characters) and race it.
- **Backup.** Export and import your data as JSON.
- **Arabic and English interface**, light and dark themes, offline after the first visit, installable as an app.
- Keyboard shortcuts: `Tab` restarts a race, `Esc` leaves it.

| Drills | Library | English |
|---|---|---|
| <img src="docs/screens/drills.png" width="200" alt="Drill lessons"> | <img src="docs/screens/progress.png" width="200" alt="Progress screen"> | <img src="docs/screens/race-english.png" width="200" alt="English race"> |

## How speed is measured

WPM = (correct characters / 5) / minutes. Only characters that match count, so mistakes lower your speed. Accuracy = 1 - mistakes / keystrokes, where a mistake is counted when you press the key, even if you fix it later. A personal best only counts when accuracy is 85% or more, and drill lessons are not counted as bests.

## Tech

Plain HTML, CSS and JavaScript. No framework, no build step, no network calls, no fonts to download.

- `js/core.js`: pure logic (comparison, WPM, ranks, keyboard maps, drills, import validation). Runs in the browser and in Node.
- `js/data.js`: the texts. `js/i18n.js`: Arabic and English strings. `js/app.js`: the interface.
- Data lives in `localStorage` under one key (`ser3a.v1`).
- `sw.js` caches the files for offline use (network first).

## Run it

Open `index.html` through any static server, for example `python3 -m http.server`.

## Tests

```
npm test            # 19 unit tests for the core logic (Node's built-in runner)
npm install         # once, for the browser test (puppeteer-core, uses your Chrome)
./run-e2e.sh        # 41 checks in a real Chrome: races, drills, library, settings, import, layout
```

The browser test types into the live page with a real keyboard, makes deliberate mistakes, finishes races, and checks the saved data. Set `BASE_URL` to run it against the deployed site.

## Honest limits

- **Your data stays in one browser.** It is not synced. Clearing site data erases it, so use Export for a backup.
- **GitHub Pages is a demo host.** It is fine for trying the app, with no uptime promise.
- **Built for a physical keyboard.** Phone keyboards with predictive text or autocorrect can interfere with typing tests. The layout works on a phone, but I only tested it in an emulated mobile Chrome, not on real devices.
- **Tested in Chrome only.** Other browsers should work but have not been checked.
- **The keyboard guide assumes the standard Arabic 101 layout.** Other Arabic layouts differ. The ذ key sits on the number row in the real layout and is shown on its own row.
- **Texts have no diacritics (tashkeel)** so they match a normal keyboard. There are no Quran verses on purpose.
- **The "best" lane is a pace, not a replay.** It moves at your best speed, not the way you typed that run.
- **Arabic and English WPM are not directly comparable.** Arabic words are longer on average, and this app counts 5 characters per word for both.
- The factual paragraphs were written for this app from general knowledge. Check them before you quote them.

## License

MIT. See [LICENSE](LICENSE). The verses and sayings come from poets who died long ago (the latest, Abu Madi, in 1957). Copyright terms differ by country, so check before reusing them elsewhere.


## Demo / portfolio project

Static GitHub Pages site. Data stays in your browser. Sample data is fictional and results are not professional, legal, medical or financial advice.

By Yousef Khames · من تطوير يوسف خميس
