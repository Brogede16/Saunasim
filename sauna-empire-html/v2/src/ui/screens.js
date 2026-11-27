// The sequence before play: boot, title menu, and the three-step setup (site, name, gus master).
import { h, icon, clear, coarsePointer } from './dom.js';
import { fmtMoney, DAYS } from '../core/util.js';
import { BUILDINGS } from '../data/buildings.js';
import { LOCATIONS } from '../data/locations.js';
import { makeOffers } from '../data/locations.js';
import { makeMaster, TOWEL_COLORS, STYLE_LINES } from '../data/people.js';
import { MUSIC } from '../data/gus.js';
import { portrait } from './thumbs.js';
import { Sound } from '../core/audio.js';
import { showSettings, showHowTo } from './modals.js';
import { hasSave, loadGame } from '../sim/state.js';

export const LOGO_SVG = `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 50h44"/><path d="M14 50V32l18-12 18 12v18"/><path d="M26 50V38h12v12"/><path d="M22 14c0-4 4-4 4-8M32 12c0-4 4-4 4-8M42 14c0-4 4-4 4-8"/></svg>`;

const LOAD_LINES = ['Heating the stones…', 'Raking the gravel paths…', 'Folding the towels…', 'Filling the cold plunge…', 'Waking the gus master…'];

export function bootScreen(app) {
  const bar = h('i');
  const msg = h('div', { class: 'loadmsg' }, LOAD_LINES[0]);
  const tap = h('div', { class: 'tapstart hidden' }, 'Tap to begin');
  const wisps = h('div', { class: 'wisps' }, ...Array.from({ length: 9 }, (_, i) => h('div', { class: 'wisp', style: { left: `${5 + i * 11}%`, animationDelay: `${(i * 1.3) % 9}s`, width: `${140 + (i % 3) * 60}px`, height: `${140 + (i % 3) * 60}px` } })));
  const el = h('div', { class: 'screen boot' }, wisps,
    h('div', { class: 'logo' }, h('div', { class: 'mark', html: LOGO_SVG }), h('h1', {}, 'Sauna Empire', h('span', {}, 'STEAM · STONE · STORY')), h('p', {}, 'Build a sauna park people love.')),
    h('div', { class: 'loadbar' }, bar), msg, tap);
  app.ui.appendChild(el);
  let i = 0;
  const timer = setInterval(() => { i = (i + 1) % LOAD_LINES.length; msg.textContent = LOAD_LINES[i]; }, 900);
  // a tap during loading counts: we start as soon as everything is ready
  let wants = false, start = null;
  const go = () => {
    if (!start) { wants = true; Sound.init(); tap.textContent = 'Starting…'; tap.classList.remove('hidden'); return; }
    el.removeEventListener('pointerdown', go);
    window.removeEventListener('keydown', go);
    Sound.init();
    Sound.play('morning');
    el.classList.add('fade');
    setTimeout(() => el.remove(), 1000);
    start();
  };
  el.addEventListener('pointerdown', go);
  window.addEventListener('keydown', go);
  return {
    progress(p) { bar.style.width = Math.round(p * 100) + '%'; },
    ready(onStart) {
      clearInterval(timer);
      msg.textContent = '';
      tap.classList.remove('hidden');
      start = onStart;
      if (wants) go();
    },
  };
}

export function menuScreen(app) {
  const saved = hasSave() ? loadGame() : null;
  const buttons = h('div', { class: 'menu-buttons' });
  if (saved) {
    const v = saved.venues[saved.active];
    buttons.appendChild(h('button', { class: 'btn primary', onclick: () => { Sound.play('click'); app.continueGame(); } }, icon('play'), 'Continue', h('span', { class: 'continue-meta' }, `${v.name} · day ${saved.time.day}`)));
  }
  buttons.appendChild(h('button', { class: 'btn ' + (saved ? 'ghost' : 'primary'), onclick: () => { Sound.play('click'); app.startSetup(); } }, icon('plus'), 'New game'));
  buttons.appendChild(h('button', { class: 'btn ghost', onclick: () => { Sound.play('click'); showHowTo(app); } }, icon('book'), 'How to play'));
  buttons.appendChild(h('button', { class: 'btn ghost', onclick: () => { Sound.play('click'); showSettings(app); } }, icon('gear'), 'Settings'));
  const el = h('div', { class: 'screen menu' },
    h('div', { class: 'logo' }, h('div', { class: 'mark', html: LOGO_SVG }), h('h1', {}, 'Sauna Empire', h('span', {}, 'STEAM · STONE · STORY'))),
    buttons,
    h('div', { class: 'menu-foot' }, 'A cosy sauna tycoon · v2'));
  app.ui.appendChild(el);
  return { el, destroy() { el.remove(); } };
}

const NAME_IDEAS = {
  forest: ['Birch & Ember', 'Stillwater Steam', 'The Mossy Bench', 'Pinecone Sauna', 'Lakeside Löyly', 'Fern & Fire'],
  beach: ['Salt & Steam', 'Dune Löyly', 'The Sandy Bench', 'Sunset Sweat', 'Seagull Sauna', 'Driftwood Heat'],
  harbour: ['Harbour Heat', 'Rope & Steam', 'The Copper Ladle', 'Quay Löyly', 'Anchor Sauna', 'Dockside Steam'],
};

export class SetupFlow {
  constructor(app, { expand = false } = {}) {
    this.app = app;
    this.expand = expand;
    this.step = 0;
    this.offers = makeOffers(Math.floor(Math.random() * 2 ** 30));
    this.sel = 0;
    this.name = '';
    this.masters = this.makeMasters();
    this.masterSel = 0;
    this.el = h('div', { class: 'screen setup' });
    app.ui.appendChild(this.el);
    this.render();
    app.previewOffer(this.offers[this.sel], this.name || 'Your Sauna');
  }

  makeMasters() {
    const seed = Math.floor(Math.random() * 2 ** 30);
    const styles = new Set();
    const list = [];
    for (let i = 0; list.length < 3 && i < 40; i++) {
      const m = makeMaster(seed + i * 977, 1);
      if (styles.has(m.style)) continue;
      styles.add(m.style);
      list.push(m);
    }
    return list;
  }

  destroy() { this.el.remove(); }

  steps() {
    const names = ['Choose a site', 'Name it', 'Your gus master'];
    // phones show the current step in words and the others as numbers
    return h('div', { class: 'steps', 'aria-label': `Step ${this.step + 1} of 3: ${names[this.step]}` }, ...names.map((n, i) => h('span', { class: 'st' + (i === this.step ? ' on' : i < this.step ? ' done' : '') }, `${i + 1}`, h('span', { class: 'lbl' }, ` · ${n}`))));
  }

  render() {
    const el = clear(this.el);
    el.appendChild(h('div', { class: 'setup-top' }, h('button', { class: 'iconbtn', style: { background: 'var(--glass)' }, 'aria-label': 'Back', onclick: () => this.back() }, icon('arrowLeft')), this.steps()));
    if (this.step === 0) this.renderSites(el);
    if (this.step === 1) this.renderName(el);
    if (this.step === 2) this.renderMaster(el);
  }

  back() {
    Sound.play('click');
    if (this.step === 0) { if (this.expand) this.app.cancelExpansion(); else this.app.toMenu(); return; }
    this.step--;
    this.render();
  }

  renderSites(el) {
    el.appendChild(h('div', { class: 'setup-title' }, h('h2', {}, this.expand ? 'Where will your next sauna be?' : 'Where will you build?'), h('p', {}, this.expand ? `Three plots are for sale. Opening one costs its deposit plus 6,000 kr. You have ${fmtMoney(this.app.game.state.cash)}.` : 'Three plots are for sale. Each comes with a few buildings already standing.')));
    const row = h('div', { class: 'offer-row' });
    const dots = h('div', { class: 'dots' });
    const takeLbl = h('span', {}, `Take ${this.offers[this.sel].name}`);
    // swiping to a card picks it, just like tapping it
    const pick = i => {
      if (i === this.sel) return;
      this.sel = i;
      Sound.play('click');
      [...row.children].forEach((c, k) => c.classList.toggle('on', k === i));
      [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
      takeLbl.textContent = `Take ${this.offers[i].name}`;
      this.app.previewOffer(this.offers[i], 'Your Sauna');
    };
    const car = carousel(row, () => this.sel, pick);
    this.offers.forEach((o, i) => {
      const loc = LOCATIONS[o.locationId];
      const comes = [o.sauna, ...o.extras].map(t => BUILDINGS[t].name);
      row.appendChild(h('button', { class: 'offer' + (i === this.sel ? ' on' : ''), onclick: () => { pick(i); car.scrollTo(i); } },
        h('div', { class: 'kicker' }, icon(o.locationId === 'forest' ? 'leaf' : o.locationId === 'beach' ? 'sun' : 'map'), loc.kicker),
        h('h3', {}, o.name),
        h('p', { class: 'blurb' }, loc.blurb),
        h('div', { class: 'chips' }, h('span', { class: 'chip' }, 'Comes with:'), ...comes.map(n => h('span', { class: 'chip green' }, n))),
        h('ul', { class: 'clues' }, ...o.clues.slice(0, 3).map(c => h('li', {}, c))),
        h('div', { class: 'money-row' }, h('span', {}, 'Deposit ', h('b', {}, fmtMoney(o.deposit))), h('span', {}, 'Rent ', h('b', {}, `${fmtMoney(o.rent)}/day`)))));
      dots.appendChild(h('button', { class: i === this.sel ? 'on' : '', 'aria-label': `${loc.kicker}: ${o.name}`, onclick: () => { pick(i); car.scrollTo(i); } }));
    });
    el.appendChild(h('div', { class: 'setup-bottom' }, row, dots,
      h('div', { class: 'setup-actions' },
        h('button', { class: 'btn', style: { background: 'var(--glass)' }, 'aria-label': 'Other plots', onclick: () => { Sound.play('click'); this.offers = makeOffers(Math.floor(Math.random() * 2 ** 30)); this.sel = 0; this.app.previewOffer(this.offers[0], 'Your Sauna'); this.render(); } }, icon('dice'), h('span', { class: 'only-wide' }, 'Other plots')),
        h('button', { class: 'btn primary', onclick: () => { Sound.play('click'); this.step = 1; if (!this.name) this.name = this.randomName(); this.app.previewName(this.name); this.render(); } }, takeLbl, icon('arrowRight')))));
    requestAnimationFrame(() => car.scrollTo(this.sel, false));
  }

  randomName() {
    const list = NAME_IDEAS[this.offers[this.sel].locationId];
    return list[Math.floor(Math.random() * list.length)];
  }

  renderName(el) {
    el.appendChild(h('div', { class: 'setup-title' }, h('h2', {}, 'Name your sauna'), h('p', {}, 'It goes on the sign above the door.')));
    const input = h('input', { value: this.name, maxlength: 28, 'aria-label': 'Sauna name', oninput: e => { this.name = e.target.value; this.app.previewName(this.name || 'Your Sauna'); } });
    const ideas = NAME_IDEAS[this.offers[this.sel].locationId];
    el.appendChild(h('div', { class: 'setup-bottom' },
      h('div', { class: 'setup-card' },
        h('div', { class: 'name-input' }, input, h('button', { class: 'iconbtn', title: 'Surprise me', onclick: () => { this.name = this.randomName(); input.value = this.name; this.app.previewName(this.name); Sound.play('click'); } }, icon('dice'))),
        h('div', { class: 'suggest' }, ...ideas.map(n => h('button', { onclick: () => { this.name = n; input.value = n; this.app.previewName(n); Sound.play('click'); } }, n)))),
      h('div', { class: 'setup-actions' }, h('button', { class: 'btn primary', onclick: () => { if (!this.name.trim()) this.name = this.randomName(); Sound.play('click'); this.step = 2; this.render(); } }, 'Next', icon('arrowRight')))));
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { input.blur(); } });
    // on touch screens the keyboard would cover the sign, so let people tap the field themselves
    if (!coarsePointer()) setTimeout(() => input.focus(), 50);
  }

  renderMaster(el) {
    el.appendChild(h('div', { class: 'setup-title' }, h('h2', {}, 'Hire your first gus master'), h('p', {}, 'They run the gus sessions: water on the hot stones, a towel, and a lot of heart.')));
    const row = h('div', { class: 'cand-row' });
    const dots = h('div', { class: 'dots' });
    const pick = i => {
      if (i === this.masterSel) return;
      this.masterSel = i;
      Sound.play('click');
      [...row.children].forEach((c, k) => c.classList.toggle('on', k === i));
      [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
    };
    const car = carousel(row, () => this.masterSel, pick);
    this.masters.forEach((m, i) => {
      const pips = v => h('span', { class: 'pips' }, ...Array.from({ length: 10 }, (_, k) => h('i', { class: k < v ? 'on' : '' })));
      const face = h('img', { src: portrait(m.look, m.id + m.look.towel), alt: '' });
      const card = h('button', { class: 'cand' + (i === this.masterSel ? ' on' : ''), onclick: () => { pick(i); car.scrollTo(i); } },
        h('div', { class: 'cand-head' }, h('div', { class: 'portrait lg' }, face), h('div', {}, h('h3', {}, m.name), h('div', { class: 'style' }, m.style), h('div', { style: { fontSize: '12px', fontWeight: 700, color: 'var(--muted)' } }, `${fmtMoney(m.wage)} a day`))),
        h('div', { class: 'quirk' }, `“${m.quirk}”`),
        h('div', { class: 'crafts' },
          h('div', { class: 'craft' }, icon('heat'), 'Heat', pips(m.heat), h('b', {}, m.heat)),
          h('div', { class: 'craft' }, icon('aroma'), 'Aroma', pips(m.aroma), h('b', {}, m.aroma)),
          h('div', { class: 'craft' }, icon('perf'), 'Performance', pips(m.perf), h('b', {}, m.perf))),
        h('div', { class: 'chips', style: { marginBottom: 0 } }, h('span', { class: 'chip green' }, STYLE_LINES[m.style]), ...m.music.map(x => h('span', { class: 'chip sky' }, icon('music'), MUSIC[x].short || x))));
      // every card has its towel colours, so swiping never changes the card's height
      const sw = h('div', { class: 'swatches', onclick: e => e.stopPropagation() }, h('span', {}, 'Towel'));
      for (const c of TOWEL_COLORS) sw.appendChild(h('button', { class: m.look.towel === c ? 'on' : '', style: { background: c }, 'aria-label': 'Towel colour', onclick: e => {
        m.look.towel = c;
        Sound.play('click');
        [...sw.querySelectorAll('button')].forEach(b => b.classList.toggle('on', b === e.currentTarget));
        face.src = portrait(m.look, m.id + m.look.towel);
        pick(i); car.scrollTo(i);
      } }));
      card.appendChild(sw);
      row.appendChild(card);
      dots.appendChild(h('button', { class: i === this.masterSel ? 'on' : '', 'aria-label': m.name, onclick: () => { pick(i); car.scrollTo(i); } }));
    });
    el.appendChild(h('div', { class: 'setup-bottom' }, row, dots,
      h('div', { class: 'setup-actions' },
        h('button', { class: 'btn', style: { background: 'var(--glass)' }, 'aria-label': 'Other people', onclick: () => { this.masters = this.makeMasters(); this.masterSel = 0; Sound.play('click'); this.render(); } }, icon('dice'), h('span', { class: 'only-wide' }, 'Other people')),
        h('button', { class: 'btn sun', onclick: () => {
          Sound.play('complete');
          const args = [this.offers[this.sel], this.name.trim() || this.randomName(), this.masters[this.masterSel]];
          if (this.expand) this.app.finishExpansion(...args); else this.app.beginGame(...args);
        } }, icon('door'), this.expand ? `Open for ${fmtMoney(this.offers[this.sel].deposit + 6000)}` : 'Open the doors'))));
    requestAnimationFrame(() => car.scrollTo(this.masterSel, false));
  }
}

// A row of cards you swipe through on a phone; the card that settles in the middle is the choice.
// On wide screens every card fits, nothing scrolls and this stays quiet.
function carousel(row, getSel, onPick) {
  const cards = () => [...row.children];
  const centred = () => {
    const mid = row.scrollLeft + row.clientWidth / 2;
    let best = 0, bd = Infinity;
    cards().forEach((c, i) => { const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  let t = null;
  row.addEventListener('scroll', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      if (row.scrollWidth <= row.clientWidth + 4) return;
      const i = centred();
      if (i !== getSel()) onPick(i);
    }, 120);
  }, { passive: true });
  return {
    scrollTo(i, smooth = true) {
      const c = cards()[i];
      if (!c || row.scrollWidth <= row.clientWidth + 4) return;
      row.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - row.clientWidth / 2, behavior: smooth ? 'smooth' : 'auto' });
    },
  };
}

export function titleCard(app, kicker, title, sub) {
  const el = h('div', { class: 'titlecard' }, h('div', { class: 'k' }, kicker), h('h2', {}, title), h('p', {}, sub));
  app.ui.appendChild(el);
  setTimeout(() => el.remove(), 4300);
}

export { DAYS };
