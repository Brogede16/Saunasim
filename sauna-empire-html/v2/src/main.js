// Sauna Empire: boot → title → setup → play.
import { Renderer } from './render/renderer.js';
import { CameraRig } from './render/camera.js';
import { World } from './render/world.js';
import { Game, QUIET_AFTER } from './sim/game.js';
import { REAL_RATE } from './core/clock.js';
import {seasonAt} from './core/seasons.js';
import { newGame, saveGame, loadGame, deleteSave, makeProgram } from './sim/state.js';
import { makeOffer } from './data/locations.js';
import { makeMaster } from './data/people.js';
import { PRESETS } from './data/gus.js';
import { BUILDINGS } from './data/buildings.js';
import { validate } from './world/placement.js';
import { bus } from './core/events.js';
import { Sound } from './core/audio.js';
import { RNG } from './core/rng.js';
import { fmtMoney, DAYS } from './core/util.js';
import { initThumbs, prewarmThumbs } from './ui/thumbs.js';
import { bootScreen, menuScreen, SetupFlow, titleCard } from './ui/screens.js';
import { HUD } from './ui/hud.js';
import { Coach } from './ui/tutorial.js';
import { Placement } from './ui/placement.js';
import { closeModal, modalOpen, showWelcomeBack, showReveal, queueModal, clearModalQueue } from './ui/modals.js';

const SETTINGS_KEY = 'saunaEmpireSettings';
// phones (either way up) start on the lighter graphics setting
const phoneLike = Math.min(screen.width || innerWidth, screen.height || innerHeight) <= 500;
const defaults = { music: 0.45, sfx: 0.8, ambience: 0.7, quality: phoneLike ? 'low' : 'high', calmCamera: false, tips: true };
function loadSettings() {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch (e) { return { ...defaults }; }
}

const canvas = document.getElementById('gl');
const settings = loadSettings();
const R = new Renderer(canvas, settings.quality);
const rig = new CameraRig(R.camera, canvas);
const world = new World(R, rig, document.getElementById('world-ui'));
initThumbs(R);

const app = {
  R, rig, world, settings,
  ui: document.getElementById('ui'),
  mode: 'boot',
  game: null,      // the game being played
  scene: null,     // the game being shown (play, menu showcase or setup preview)
  hud: null,
  coach: null,
  menu: null,
  setup: null,
  saveTimer: 0,
};
app.placement = new Placement(app);
app.lookInside = id => {
  const b=app.game?.venue.buildings.find(b=>b.id===id);
  if(!b||!b.built||BUILDINGS[b.type].kind!=='sauna')return;
  app.hud.closePanel(true);app.hud.select(null);
  rig.flyTo({x:b.x,z:b.z,dist:Math.max(17,Math.min(26,rig.fitDist(Math.max(...BUILDINGS[b.type].fp)*.7,{t:100,r:20,b:100,l:20})))},1.15);
};
window.SaunaEmpire = app;

// ————— phone niceties —————
// iOS Safari ignores user-scalable=no: keep pinches and double taps for the game, not page zoom.
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
// Keep bottom cards above the on-screen keyboard, and undo the page shift iOS leaves behind.
if (window.visualViewport) {
  const vv = window.visualViewport;
  const onVV = () => {
    const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    document.documentElement.style.setProperty('--kb', kb > 60 ? kb + 'px' : '0px');
  };
  vv.addEventListener('resize', onVV);
  vv.addEventListener('scroll', onVV);
}
document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) window.scrollTo(0, 0); }, 60));

// A home-screen icon and web-app manifest, drawn at runtime so the game stays one file.
function installIcon() {
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 192;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 192);
    bg.addColorStop(0, '#2d4a3c');
    bg.addColorStop(1, '#14211b');
    g.fillStyle = bg;
    g.fillRect(0, 0, 192, 192);
    g.strokeStyle = '#e3b24c'; g.lineWidth = 3.4; g.lineCap = 'round'; g.lineJoin = 'round';
    g.translate(96 - 32 * 2.3, 96 - 28 * 2.3);
    g.scale(2.3, 2.3);
    for (const d of ['M10 50h44', 'M14 50V32l18-12 18 12v18', 'M26 50V38h12v12', 'M22 14c0-4 4-4 4-8M32 12c0-4 4-4 4-8M42 14c0-4 4-4 4-8']) g.stroke(new Path2D(d));
    const url = c.toDataURL('image/png');
    for (const rel of ['icon', 'apple-touch-icon']) document.head.appendChild(Object.assign(document.createElement('link'), { rel, href: url }));
    if (location.protocol.startsWith('http')) {
      const base = location.href.split('#')[0].split('?')[0];
      const manifest = { name: 'Sauna Empire', short_name: 'Sauna Empire', start_url: base, scope: base.replace(/[^/]*$/, ''), display: 'fullscreen', background_color: '#142019', theme_color: '#1f2d27', icons: [{ src: url, sizes: '192x192', type: 'image/png' }] };
      document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'manifest', href: URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' })) }));
    }
  } catch (e) { /* only cosmetic */ }
}
installIcon();

// ————— framing —————
// How much of the screen the interface covers right now. The camera keeps what it looks at
// in the middle of the rest, so a bottom sheet on a phone never hides the action.
function measureInsets() {
  const W = window.innerWidth, H = window.innerHeight;
  const ins = { t: 0, r: 0, b: 0, l: 0 };
  if (app.mode === 'menu') {
    const logo = document.querySelector('.menu .logo'), btns = document.querySelector('.menu-buttons');
    if (logo && btns) {
      const a = logo.getBoundingClientRect(), b = btns.getBoundingClientRect();
      if (W < 720) ins.b = H - a.top + 12;
      else ins.l = Math.max(a.right, b.right) + 24;
    }
    return ins;
  }
  let sel = '';
  if (app.mode === 'setup') {
    sel = '.setup-bottom';
    const t = document.querySelector('.setup-title');
    if (t) ins.t = t.getBoundingClientRect().bottom + 6;
  } else if (app.mode === 'play' && app.hud && app.hud.root.style.display !== 'none') {
    sel = '.hud .dock, .buildbar, .placebar, .sheet, .ctx';
    const tl = document.querySelector('.hud-tl');
    if (tl) ins.t = tl.getBoundingClientRect().top + 44;
  }
  if (!sel) return ins;
  for (const el of document.querySelectorAll(sel)) {
    if (!el.offsetParent) continue; // hidden
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.top >= H) continue;
    if (r.left < W * 0.3 && r.right > W * 0.7) ins.b = Math.max(ins.b, H - r.top); // across the bottom
    else if (r.left > W * 0.45) ins.r = Math.max(ins.r, W - r.left); // a side panel
  }
  ins.b = Math.min(ins.b, H * 0.78);
  ins.r = Math.min(ins.r, W * 0.6);
  return ins;
}

// Distance that fits a circle of this radius into the visible part of the screen (and starts easing there).
function fit(radius) {
  const ins = measureInsets();
  rig.setInsets(ins);
  return rig.fitDist(radius, ins);
}

app.applySettings = () => {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* storage blocked */ }
  Sound.setVolumes(settings);
  if (R.quality !== settings.quality) R.setQuality(settings.quality);
};

function show(game) {
  document.getElementById('world-ui').style.display = app.mode === 'play' ? '' : 'none';
  app.scene = game;
  world.attach(game);
  Sound.ambience(game.site.kind);
}

// ————— the living backdrop for the title screen —————
function autoPlace(game, type, near, rng, spread = 9) {
  const v = game.venue;
  for (let i = 0; i < 300; i++) {
    const a = rng.next() * Math.PI * 2, r = rng.next() * spread;
    const x = near.x + Math.cos(a) * r, z = near.z + Math.sin(a) * r;
    const rot = Math.atan2(game.site.entry.x - x, game.site.entry.z - z) + rng.range(-0.6, 0.6);
    const res = validate(game.site, type, x, z, rot, v.buildings, game.trees());
    if (!res.ok) continue;
    game.state.cash = 1e6;
    const p = game.place(type, x, z, rot);
    if (p.ok) { p.b.built = true; p.b.progress = 0; return p.b; }
  }
  return null;
}

function makeShowcase() {
  const offer = makeOffer('forest', 424242);
  offer.sauna = 'cabin';
  offer.extras = ['jetty', 'firepit'];
  const state = newGame(offer, 'Birch & Ember', makeMaster(4242, 2));
  state.tutorial.done = true;
  const game = new Game(state);
  game.showcase = true; // scenery: a quick clock instead of the wall clock
  const rng = new RNG(99);
  const c = { x: 0, z: -2 };
  for (const t of ['barrel', 'hottub', 'deck', 'plunge', 'kiosk', 'hammock', 'changing']) autoPlace(game, t, c, rng, game.site.plotRadius * 0.8);
  for (let i = 0; i < 8; i++) autoPlace(game, rng.pick(['lantern', 'flowers', 'lantern', 'birch', 'bunting']), c, rng, game.site.plotRadius * 0.85);
  game.venue.programs.push(makeProgram(PRESETS[3], 3));
  game.venue.awareness = 70;
  game.venue.staff.push({ ...makeMaster(777, 2), hiredDay: 1, sessionsToday: 0 });
  game.syncStaff();
  game.rebuild();
  game.state.time.minute = 17 * 60;
  game.ensureSchedule(true);
  // let the place fill up a little (about two game hours)
  for (let i = 0; i < 1300; i++) game.tick(0.05);
  game.clockScale = 0.18;
  return game;
}

// ————— screens —————
async function boot() {
  const b = bootScreen(app);
  const steps = [
    () => { app.showcase = makeShowcase(); },
    () => prewarmThumbs(),
    () => { show(app.showcase); rig.set({ x: -2, z: 4, dist: fit(19), yaw: -0.5 }, true); },
  ];
  for (let i = 0; i < steps.length; i++) {
    await new Promise(r => setTimeout(r, 60));
    try { steps[i](); } catch (e) { console.error(e); }
    b.progress((i + 1) / steps.length);
  }
  R.fade = 1;
  // developer shortcut: ?quick=forest|beach|harbour jumps straight into a new game
  const quick = new URLSearchParams(location.search).get('quick');
  if (quick) {
    document.querySelector('.boot')?.remove();
    app.mode = 'setup';
    app.beginGame(makeOffer(quick, 12345), 'Test Sauna', makeMaster(77, 1));
    return;
  }
  b.ready(() => toMenu(true));
}

function toMenu(first = false) {
  if (app.game) saveNow();
  teardownPlay();
  app.setup?.destroy(); app.setup = null;
  closeModal();
  app.mode = 'menu';
  if (!app.showcase) app.showcase = makeShowcase();
  if (app.scene !== app.showcase) show(app.showcase);
  rig.enabled = false;
  app.menu?.destroy();
  app.menu = menuScreen(app);
  rig.flyTo({ x: -2, z: 4, dist: fit(19), yaw: rig.cur.yaw }, first ? 0.1 : 1.6);
  rig.autoOrbit = settings.calmCamera ? 0.015 : 0.035;
  Sound.music(true);
}
app.toMenu = toMenu;

app.startSetup = () => {
  app.menu?.destroy(); app.menu = null;
  app.mode = 'setup';
  app.setup = new SetupFlow(app);
};

// Show an offer's plot in the background while choosing.
app.previewOffer = (offer, name) => {
  const state = newGame(offer, name, null);
  const game = new Game(state);
  game.showcase = true;
  game.state.time.minute = 11 * 60;
  game.ensureSchedule(true);
  for (let i = 0; i < 120; i++) game.tick(0.05);
  game.clockScale = 0.5;
  app.preview = game;
  show(game);
  rig.enabled = false;
  rig.autoOrbit = settings.calmCamera ? 0.01 : 0.03;
  rig.flyTo({ x: 0, z: 2, dist: fit(game.site.plotRadius * 0.92), yaw: rig.cur.yaw }, 1.2);
};

app.previewName = name => {
  if (!app.preview) return;
  app.preview.venue.name = name;
  clearTimeout(app.nameTimer);
  app.nameTimer = setTimeout(() => {
    bus.emit('renamed');
    const rec = app.preview.venue.buildings.find(b => b.type === 'reception');
    if (rec) rig.flyTo({ x: rec.x + Math.sin(rec.rot) * 1.5, z: rec.z + Math.cos(rec.rot) * 1.5, dist: Math.max(22, fit(6)), yaw: rec.rot }, 1.4);
    rig.autoOrbit = 0;
  }, 250);
};

app.beginGame = (offer, name, master) => {
  const state = newGame(offer, name, master);
  deleteSave();
  startPlay(state, true);
};

// Opening another sauna: the setup flow runs over the current game.
app.startExpansion = () => {
  if (!app.game) return;
  saveNow();
  app.placement.stop();
  app.hud.root.style.display = 'none';
  app.coach?.el && (app.coach.el.style.display = 'none');
  document.getElementById('world-ui').style.display = 'none';
  app.mode = 'setup';
  app.setup = new SetupFlow(app, { expand: true });
};

function backToPlay() {
  app.setup?.destroy(); app.setup = null;
  app.preview = null;
  app.mode = 'play';
  show(app.game);
  app.hud.root.style.display = '';
  rig.enabled = true;
  rig.autoOrbit = 0;
}

app.cancelExpansion = () => {
  backToPlay();
  const rec = app.game.venue.buildings.find(b => b.type === 'reception') || { x: 0, z: 0 };
  rig.flyTo({ x: rec.x * 0.6, z: rec.z * 0.6, dist: fit(app.game.site.plotRadius * 0.75) }, 1.2);
};

app.finishExpansion = (offer, name, master) => {
  // the sauna you were in kept running behind the setup screens: catch it up before you move on
  const away = app.game.syncClock(Date.now(), { quiet: true });
  const r = app.game.openVenue(offer, name, master);
  backToPlay();
  if (!r.ok) { app.hud.toast({ icon: 'info', tone: 'clay', title: r.reason }); return; }
  const game = app.game;
  const rec = game.venue.buildings.find(b => b.type === 'reception') || { x: 0, z: 0 };
  const d = fit(game.site.plotRadius * 0.75);
  rig.set({ x: 0, z: -6, dist: d * 2.2, yaw: -1.2 }, true);
  rig.flyTo({ x: rec.x * 0.6, z: rec.z * 0.6, dist: d, yaw: -0.25 }, settings.calmCamera ? 1.5 : 4);
  titleCard(app, 'A new sauna', game.venue.name, `${game.venue.offer.name} · ${game.loc.kicker}`);
  saveNow();
  if (away && worthTelling(away)) welcomeBack(away, 3200);
};

bus.on('venueChanged', () => {
  if (app.mode !== 'play' || !app.game) return;
  show(app.game);
  const rec = app.game.venue.buildings.find(b => b.type === 'reception') || { x: 0, z: 0 };
  rig.flyTo({ x: rec.x * 0.6, z: rec.z * 0.6, dist: fit(app.game.site.plotRadius * 0.75), yaw: rig.cur.yaw }, 0.01);
  titleCard(app, app.game.loc.kicker, app.game.venue.name, `Day ${app.game.day}`);
});

app.continueGame = () => {
  const state = loadGame();
  if (!state) { app.startSetup(); return; }
  startPlay(state, false);
};

app.deleteSave = () => { deleteSave(); toMenu(); };

function teardownPlay() {
  clearModalQueue();
  app.coach?.destroy(); app.coach = null;
  app.hud?.destroy(); app.hud = null;
  app.placement.stop();
  app.game = null;
}

function startPlay(state, fresh) {
  app.menu?.destroy(); app.menu = null;
  app.setup?.destroy(); app.setup = null;
  teardownPlay();
  closeModal();
  const game = new Game(state);
  // the park starts with a natural crowd (on opening day they have just paid); the first frame then
  // catches a saved game up with the clock (quietly, with a welcome-back card, after a break)
  bus.quietly(() => game.warmStart({ paid: fresh }));
  app.game = game;
  app.mode = 'play';
  show(game);
  Sound.music(false);
  rig.autoOrbit = 0;
  rig.enabled = true;
  rig.minDist = 16;
  rig.maxDist = 140;
  const rec = game.venue.buildings.find(b => b.type === 'reception') || { x: 0, z: 0, rot: 0 };
  const yaw = Math.atan2(rec.x * 0.3, 1) * 0.6 - 0.25;
  if (fresh) {
    const d = fit(game.site.plotRadius * 0.72);
    rig.set({ x: 0, z: -6, dist: d * 2.2, yaw: yaw - 1.1 }, true);
    rig.flyTo({ x: rec.x * 0.6, z: rec.z * 0.6, dist: d, yaw }, settings.calmCamera ? 1.5 : 4.2);
    titleCard(app, game.loc.kicker, game.venue.name, `${game.venue.offer.name} · Day 1 · ${DAYS[game.dow()]}`);
    setTimeout(() => mountHud(true), settings.calmCamera ? 1200 : 3600);
  } else {
    mountHud(false);
    rig.set({ x: rec.x * 0.6, z: rec.z * 0.6, dist: fit(game.site.plotRadius * 0.75), yaw }, true);
    rig.setInsets(measureInsets(), true);
  }
}

function mountHud(fresh) {
  if (!app.game) return;
  app.hud = new HUD(app);
  app.coach = new Coach(app, app.hud);
  if (fresh || !app.game.state.tutorial.done) setTimeout(() => app.coach?.start(), 400);
  saveNow();
}

// ————— time away —————
// What happened while the game was closed (or the phone asleep, or the tab hidden) is played by the
// simulation itself (Game.passTime). Here it is told: a welcome-back card, then any gus reveals.
function worthTelling(away) {
  return away.seconds > QUIET_AFTER || away.days.length || away.reveals.length || away.goals.length || away.built.length;
}

function welcomeBack(away, delay = 500) {
  setTimeout(() => {
    if (!app.game || app.mode !== 'play') return;
    queueModal(() => showWelcomeBack(app, away));
    for (const e of away.reveals) queueModal(() => showReveal(app, e));
  }, delay);
}

// Test hooks, as in the earlier version: move the clock this many real milliseconds ahead and catch
// up. Up to three minutes is played as if you watched; more is caught up quietly, as after a break.
window.advanceTime = ms => {
  const game = app.game;
  if (game) {
    game.skipAhead((Math.max(0, ms) / 1000) * REAL_RATE);
    const away = game.syncClock(Date.now());
    if (away) welcomeBack(away, 0);
  }
  return Promise.resolve();
};
app.advance = window.advanceTime;
window.render_game_to_text=()=>{
  const g=app.game||app.scene;
  return JSON.stringify({mode:app.mode,coordinates:'metres; x right, z forward, y up',
    clock:g?{day:g.day,minute:g.minute,season:seasonAt(g.day).id,rate:REAL_RATE}:null,
    cash:g?.state.cash,
    visits:g?.venue.visits?.bookings.map(b=>({id:b.id,type:b.type,stage:b.stage,start:b.start,end:b.end,checkedIn:b.members.filter(m=>m.checkedIn).length,done:b.members.filter(m=>m.done).length,result:b.result})),
    buildings:g?.venue.buildings.map(b=>({id:b.id,type:b.type,level:b.level,built:b.built,upgrading:!!b.upgrading,modules:b.modules||[],x:b.x,z:b.z,remainingSeconds:Math.ceil((b.progress||0)/REAL_RATE)})),
    guests:g?.guests.slice(0,32).map(a=>({id:a.id,x:a.x,z:a.z,pose:a.pose,activity:a.dest?.purpose||a.mode,visitId:a.visitId})),
  });
};

function saveNow() {
  if (!app.game) return;
  if (!saveGame(app.game.state) && !app.warnedSave) {
    app.warnedSave = true;
    app.hud?.toast({ icon: 'info', tone: 'clay', title: 'Could not save', sub: 'Your browser is blocking storage here.' });
  }
}

// ————— input —————
rig.on('tap', (sx, sy) => {
  if (app.mode !== 'play' || !app.hud || modalOpen()) return;
  if (app.placement.active) { app.placement.tapAt(sx, sy); return; }
  const pick = world.pick(sx, sy, rig.lastPointer !== 'mouse');
  app.hud.select(pick);
  // tapping empty ground on a phone tidies away whatever is open at the bottom
  if (!pick && innerWidth < 720) { app.hud.closePanel(); app.hud.closeBuild(); }
});

// desktop: show a hand over things you can tap
let hoverT = 0;
rig.on('hover', (sx, sy) => {
  const now = performance.now();
  if (now - hoverT < 90) return;
  hoverT = now;
  if (app.mode !== 'play' || !app.hud || app.placement.active) { canvas.style.cursor = app.placement.active ? 'crosshair' : ''; return; }
  canvas.style.cursor = world.pick(sx, sy) ? 'pointer' : '';
});

window.addEventListener('keydown', e => {
  if (app.mode !== 'play' || !app.hud) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
  if (e.key === 'Escape') {
    if (modalOpen()) closeModal();
    else if (app.placement.active) app.placement.stop();
    else if (app.hud.ctx) app.hud.select(null);
    else if (app.hud.panel) app.hud.closePanel();
    else if (app.hud.buildBar) app.hud.closeBuild();
  }
  if (modalOpen() || app.placement.active) return;
  if (e.key === 'b') app.hud.toggleBuild();
  if (e.key === 'g') app.hud.togglePanel('gus');
  if (e.key === 't') app.hud.togglePanel('team');
});

document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
window.addEventListener('beforeunload', () => saveNow());

// ————— loop —————
let last = performance.now();
let insetT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  const g = app.scene;
  try {
    // follow the interface as cards and sheets come and go (a few times a second is plenty)
    insetT -= dt;
    if (insetT <= 0) {
      insetT = 0.15;
      rig.setInsets(measureInsets());
      if (app.mode === 'play' && g) rig.maxDist = Math.min(260, Math.max(140, rig.fitDist(g.site.plotRadius + 6) * 1.05));
    }
    if (g) {
      if (app.mode === 'play' && app.game) {
        const away = app.game.syncClock(Date.now(), { budget: 240 });
        if (away) welcomeBack(away);
        app.hud?.update(dt);
        app.coach?.update(dt);
        app.saveTimer += dt;
        if (app.saveTimer > 20) { app.saveTimer = 0; saveNow(); }
      } else if (app.mode === 'menu' || app.mode === 'boot') {
        g.tick(dt);
        // keep the backdrop in the golden hours
        if (g.minute > 20.7 * 60) { g.state.time.minute = 18.5 * 60; }
      } else if (app.mode === 'setup') {
        g.tick(dt * 0.8);
        if (g.minute > 18 * 60) g.state.time.minute = 11 * 60;
      }
      rig.update(dt);
      R.applyLighting(g.site.kind, g.minute / 60,seasonAt(g.day));
      R.updateShadowFrame(rig.target, Math.min(70, rig.cur.dist * 0.8));
      R.setFog(rig.cur.dist * 0.72, rig.cur.dist * 2.2 + 40);
      world.allowCutaway = app.mode === 'play' && !app.placement.active;
      world.update(dt);
      app.placement.update(dt, world.time);
    }
    if (R.fade > 0 && app.mode !== 'boot') R.fade = Math.max(0, R.fade - dt * 0.8);
    R.render(world.time);
  } catch (e) {
    console.error(e);
  }
}
R.fade = 1;
requestAnimationFrame(frame);
boot();
