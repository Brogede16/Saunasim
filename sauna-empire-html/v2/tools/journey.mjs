// Plays the first minutes of a fresh game in real browsers (Chromium and WebKit) at phone and
// desktop sizes: setup, tutorial, building, every panel and tab, the gus editor, the menu, the rest
// of day 1 with a gus reveal and a day summary (moving the real-time clock on with the
// window.advanceTime test hook), and a night with the game closed, ending on the welcome-back card.
// Fails on console errors, page errors and pages that scroll sideways. Build first (node build.mjs).
//   node tools/journey.mjs [chromium|webkit|all] [screenshot folder]
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pw = createRequire(import.meta.url)('playwright'); // resolved from a parent node_modules
const which = process.argv[2] || 'all';
const out = process.argv[3] || path.join(os.tmpdir(), 'sauna-journey');
fs.mkdirSync(out, { recursive: true });
const url = pathToFileURL(path.join(root, 'dist/Sauna Empire.html')).href;

const SIZES = [
  { tag: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { tag: 'desktop', viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false, scale: 1 },
];

async function journey(type, size) {
  const browser = await pw[type].launch();
  const ctx = await browser.newContext({ viewport: size.viewport, deviceScaleFactor: size.scale || 2, isMobile: size.isMobile, hasTouch: size.hasTouch });
  const page = await ctx.newPage();
  const phone = size.tag === 'phone';
  const problems = [], notes = [];
  page.on('pageerror', e => problems.push(`page error: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') problems.push(`console error: ${m.text()}`); });

  const shot = name => page.screenshot({ path: path.join(out, `${type}-${size.tag}-${name}.png`) });
  const visible = loc => loc.isVisible().catch(() => false);
  // story moments (a gus reveal, the day summary) can pop up at any time once the game runs
  let inGame = false;
  const STORY = ['Nice!', 'Legendary!', 'Good night', 'Back to work'];
  const story = async () => {
    for (const label of STORY) {
      const b = page.getByRole('button', { name: label, exact: true });
      if (await visible(b)) { if (phone) await b.tap(); else await b.click(); await page.waitForTimeout(400); }
    }
  };
  const press = async (loc, timeout = 20000) => {
    await loc.waitFor({ state: 'visible', timeout });
    for (let attempt = 0; ; attempt++) {
      if (inGame) await story();
      try { if (phone) await loc.tap({ timeout: 8000 }); else await loc.click({ timeout: 8000 }); return; }
      catch (e) { if (attempt >= 2) throw e; }
    }
  };
  const pause = ms => page.waitForTimeout(ms);
  const sideways = async name => {
    const [sw, w] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    if (sw > w + 1) problems.push(`${name}: the page scrolls sideways (${sw}px wide in a ${w}px window)`);
  };
  const button = name => page.getByRole('button', { name, exact: true });
  const dock = id => page.locator(`.dock button[data-id="${id}"]`);
  const closeSheet = () => press(page.locator('.sheet').getByRole('button', { name: 'Close' }));
  const step = async (name, fn) => {
    try { await fn(); notes.push(name); }
    catch (e) { problems.push(`${name} failed: ${e.message.split('\n')[0]}`); await shot('failed-' + name).catch(() => {}); throw e; }
  };

  const t0 = Date.now();
  try {
    await step('boot', async () => {
      await page.goto(url);
      await page.getByText('Tap to begin').waitFor({ timeout: 60000 });
      await shot('1-boot');
      await press(page.getByText('Tap to begin'));
    });
    await step('menu', async () => {
      await page.locator('.menu-buttons').waitFor();
      await pause(1200);
      await shot('2-menu');
      await sideways('menu');
      await press(button('New game'));
    });
    await step('choose a site', async () => {
      const take = page.getByRole('button', { name: /^Take / });
      await take.waitFor();
      await pause(1500);
      await shot('3-site');
      await sideways('site');
      await press(take);
    });
    await step('name it', async () => {
      await page.getByRole('textbox', { name: 'Sauna name' }).fill('Journey Sauna');
      await pause(600);
      await shot('4-name');
      await press(button('Next'));
    });
    await step('hire a master', async () => {
      await pause(800);
      await shot('5-master');
      await sideways('master');
      await press(button('Open the doors'));
    });
    await step('intro', async () => {
      await page.locator('.dock').waitFor({ timeout: 30000 });
      inGame = true;
      await press(button('Hello!'), 30000);
      await pause(400);
      await shot('6-play');
    });
    await step('tutorial: build', async () => {
      await press(dock('build'));
      await pause(900);
      await shot('7-build');
      await sideways('build bar');
      await press(page.locator('.buildbar .item:not(.locked):not(.poor)').first());
      const ok = page.getByRole('button', { name: 'Build here' });
      await ok.waitFor();
      for (let i = 0; i < 6 && !(await ok.isEnabled()); i++) { await press(page.getByRole('button', { name: 'Rotate' })); await pause(300); }
      await pause(500);
      await shot('8-placing');
      await press(ok);
      await pause(1000);
      if (await visible(page.locator('.buildbar'))) await page.keyboard.press('Escape');
    });
    await step('tutorial: gus and the rest', async () => {
      await press(dock('gus'));
      await pause(1000);
      await shot('9-gus');
      await closeSheet();
      for (let i = 0; i < 6; i++) {
        await pause(900);
        const next = [button('Got it'), button('Later'), button("Let's go")];
        let pressed = false;
        for (const b of next) if (await visible(b)) { await press(b); pressed = true; break; }
        if (!pressed) break;
      }
      if (await visible(page.locator('.coach'))) problems.push('the tutorial coach is still showing after its last step');
    });
    for (const [id, tabs] of [['team', ['Your team', 'Hire']], ['business', ['Today', 'Reviews', 'Prices', 'Promote']], ['gus', ['Programmes', 'Gus Journal']]]) {
      await step(`panel ${id}`, async () => {
        await press(dock(id));
        await pause(700);
        for (const t of tabs) {
          await press(page.getByRole('tab', { name: t, exact: true }));
          await pause(400);
          await shot(`10-${id}-${t.replace(/\s+/g, '-').toLowerCase()}`);
          await sideways(`${id} › ${t}`);
        }
        await closeSheet();
        await pause(400);
      });
    }
    await step('gus editor', async () => {
      await press(dock('gus'));
      await press(button('New'));
      await pause(700);
      await shot('11-editor');
      await sideways('gus editor');
      await press(page.getByRole('button', { name: /Save programme/ }));
      await pause(600);
      await closeSheet();
    });
    await step('goals and empire', async () => {
      await press(page.locator('.goal-pill'));
      await pause(600);
      await shot('12-goals');
      await closeSheet();
      await press(page.locator('.venue-pill'));
      await pause(600);
      await shot('13-empire');
      await closeSheet();
    });
    await step('menu, settings and help', async () => {
      await press(button('Menu'));
      await pause(500);
      await shot('14-pause');
      await press(button('Settings'));
      await pause(500);
      await shot('15-settings');
      await press(button('Done'));
      await press(button('Menu'));
      await press(button('How to play'));
      await pause(500);
      await shot('16-howto');
      await press(button('Got it'));
    });
    await step('tap a guest', async () => {
      let picked = false;
      for (let i = 0; i < 8 && !picked; i++) {
        const p = await page.evaluate(i => {
          const { game, rig } = window.SaunaEmpire;
          const gs = game.guests.filter(g => g.pose !== 'hidden' && g.mode !== 'inside');
          const g = gs[i % Math.max(1, gs.length)];
          if (!g) return null;
          const s = rig.project(g.x, (g.y || 0) + 0.9, g.z);
          return s && s.x > 20 && s.y > 120 && s.x < innerWidth - 20 && s.y < innerHeight - 140 ? s : null;
        }, i);
        if (p) {
          if (phone) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y);
          await pause(500);
          picked = await visible(page.locator('.ctx'));
        } else await pause(1500);
      }
      if (!picked) { notes.push('(no guest card opened: guests were hard to hit or not around)'); return; }
      await story();
      await shot('17-guest');
      await press(page.locator('.ctx').getByRole('button', { name: 'Close' }));
    });
    // Story moments as they come: screenshot each kind once, then tap it away.
    const seen = new Set();
    const moments = async () => {
      for (const [label, kind] of [['Back to work', 'welcome'], ['Nice!', 'reveal'], ['Legendary!', 'reveal'], ['Good night', 'summary']]) {
        const b = button(label);
        if (await visible(b)) {
          if (!seen.has(kind)) { await pause(500); await shot(`18-${kind}`); await sideways(kind); }
          seen.add(kind);
          if (phone) await b.tap(); else await b.click();
          await pause(350);
        }
      }
    };
    await step('the rest of the day', async () => {
      // the test hook moves the wall clock on; under three minutes at a time it plays as if watched
      const end = Date.now() + 240000;
      while (Date.now() < end) {
        await page.evaluate(() => window.advanceTime(170000));
        await pause(700);
        await moments();
        const day = await page.evaluate(() => window.SaunaEmpire.game.day);
        if (day >= 2 && seen.has('summary')) break;
      }
      if (!seen.has('reveal')) problems.push('no gus reveal appeared during the first day');
      if (!seen.has('summary')) problems.push('no day summary appeared');
      await pause(800);
      await shot('19-day2');
    });
    await step('closed for a night', async () => {
      // quit to the title (it saves), wind the saved clock back 9 hours as if the game had been
      // closed that long, and continue: the team ran the place meanwhile
      await page.evaluate(() => window.SaunaEmpire.toMenu());
      await page.locator('.menu-buttons').waitFor();
      const day0 = await page.evaluate(() => {
        const s = JSON.parse(localStorage.getItem('saunaEmpireV2'));
        s.clock.at -= 9 * 3600 * 1000;
        localStorage.setItem('saunaEmpireV2', JSON.stringify(s));
        return s.time.day;
      });
      await pause(800);
      await press(page.getByRole('button', { name: /^Continue/ }));
      const back = button('Back to work');
      await back.waitFor({ state: 'visible', timeout: 20000 });
      await pause(600);
      await shot('20-welcome-back');
      await sideways('welcome back');
      const day1 = await page.evaluate(() => window.SaunaEmpire.game.day);
      if (day1 < day0 + 2) problems.push(`after 9 hours away it is only day ${day1} (was ${day0})`);
      const text = await page.locator('.modal').innerText();
      if (!/You were away 9 hours/.test(text)) problems.push('the welcome-back card does not say how long you were away');
      await moments(); // taps Back to work, then any gus reveals that waited behind it
      await pause(600);
      await moments();
      if (await visible(back)) problems.push('the welcome-back card did not close');
      await shot('21-after-the-night');
    });
  } catch (e) { /* already recorded */ }
  const stats = await page.evaluate(() => { const g = window.SaunaEmpire?.game; return g ? { day: g.day, cash: Math.round(g.state.cash), guestsToday: g.venue.today.guests, goals: g.state.goalIndex ?? null } : null; }).catch(() => null);
  await browser.close();
  return { run: `${type} ${size.tag}`, seconds: Math.round((Date.now() - t0) / 1000), stats, problems, steps: notes };
}

const types = which === 'all' ? ['chromium', 'webkit'] : [which];
let failed = 0;
for (const type of types) {
  for (const size of SIZES) {
    const r = await journey(type, size);
    failed += r.problems.length ? 1 : 0;
    console.log(`\n${r.problems.length ? '✗' : '✓'} ${r.run} (${r.seconds}s) ${JSON.stringify(r.stats)}`);
    console.log('  steps: ' + r.steps.join(' → '));
    for (const p of r.problems) console.log('  ! ' + p);
  }
}
console.log(`\nScreenshots: ${out}`);
process.exit(failed ? 1 : 0);
