// A light first-day guide, voiced by your own gus master. Every step can be skipped.
import { h, icon, clear } from './dom.js';
import { bus } from '../core/events.js';
import { portrait } from './thumbs.js';
import { Sound } from '../core/audio.js';
import { modalOpen } from './modals.js';

const STEPS = [
  { id: 'hello', text: a => `Hi, I'm ${a.master}! Welcome to ${a.venue}. It's opening day, and the first guests are already here.`, button: 'Hello!' },
  { id: 'needs', text: () => 'Guests want three things: heat, a cold dip and somewhere to rest. Tap Build to see what you can add.', highlight: 'build', wait: 'panelOpen', match: x => x === 'build' },
  { id: 'place', text: () => 'Pick something, drag it where you like, turn it, then tap ✓. Paths grow on their own.', wait: 'placedByPlayer', skip: 'Later' },
  { id: 'gus', text: () => 'Now the heart of it all: the gus. Tap Gus to see today\'s sessions.', highlight: 'gus', wait: 'panelOpen', match: x => x === 'gus' },
  { id: 'recipe', text: () => 'Every programme has a secret rating that shows after its first session. Make your own with New when you feel brave.', button: 'Got it' },
  { id: 'guest', text: () => 'Tap any guest to hear what they think of the place.', wait: 'selected', match: s => s.kind === 'guest', skip: 'Later' },
  { id: 'end', text: () => 'Money and reviews live in Business, and your next goal is always at the top left. Have fun!', button: 'Let\'s go' },
];

export class Coach {
  constructor(app, hud) {
    this.app = app; this.hud = hud;
    this.el = null;
    this.unsub = [];
    this.state = app.game.state.tutorial;
  }

  start() {
    if (this.state.done || !this.app.settings.tips) return;
    this.show();
  }

  destroy() { this.clearListen(); this.el?.remove(); this.unhighlight(); }

  clearListen() { for (const u of this.unsub) u(); this.unsub = []; clearTimeout(this.nextTimer); this.nextTimer = null; }

  unhighlight() { document.querySelectorAll('.pulse-ring').forEach(e => e.classList.remove('pulse-ring')); }

  show() {
    this.clearListen();
    this.unhighlight();
    const step = STEPS[this.state.step];
    if (!step) { this.finish(); return; }
    const game = this.app.game;
    const master = game.venue.staff.find(s => s.role === 'master');
    const args = { master: master?.name.split(' ')[0] || 'your gus master', venue: game.venue.name };
    if (!this.el) { this.el = h('div', { class: 'coach' }); this.hud.root.appendChild(this.el); }
    clear(this.el);
    const actions = h('div', { class: 'row' });
    if (step.button) actions.appendChild(h('button', { class: 'btn tiny primary', onclick: () => this.next() }, step.button));
    if (step.skip) actions.appendChild(h('button', { class: 'btn tiny', onclick: () => this.next() }, step.skip));
    actions.appendChild(h('button', { class: 'btn tiny', style: { background: 'transparent', color: 'var(--muted)' }, onclick: () => this.finish() }, 'Hide tips'));
    this.el.append(
      h('div', { class: 'portrait' }, master ? h('img', { src: portrait(master.look, master.id), alt: '' }) : icon('user')),
      h('div', { class: 'bubble' }, h('b', {}, args.master), step.text(args), actions));
    if (step.highlight) this.hud.dockBtns[step.highlight]?.classList.add('pulse-ring');
    if (step.wait) this.unsub.push(bus.on(step.wait, x => {
      if (this.nextTimer || (step.match && !step.match(x))) return;
      const index = this.state.step;
      this.nextTimer = setTimeout(() => { this.nextTimer = null; if (!this.state.done && this.state.step === index) this.next(); }, step.wait === 'panelOpen' ? 600 : 300);
    }));
    this.el.style.display = '';
    this.posT = 0;
    this.update();
  }

  next() {
    if (this.state.done) return;
    Sound.play('click');
    this.state.step++;
    if (this.state.step >= STEPS.length) this.finish();
    else this.show();
  }

  finish() {
    this.state.done = true;
    this.clearListen();
    this.unhighlight();
    this.el?.remove();
    this.el = null;
  }

  // Keep the coach out of the way: hidden while a card, a phone sheet or a placement is up,
  // otherwise sitting just above whatever is open at the bottom of the screen.
  update(dt = 0) {
    if (!this.el) return;
    const phone = window.innerWidth < 720;
    const crowded = modalOpen() || !!this.hud.ctxEl || (phone && this.hud.panel) || this.app.placement.active;
    this.el.style.display = crowded ? 'none' : '';
    if (crowded) return;
    this.posT = (this.posT || 0) - dt;
    if (this.posT > 0) return;
    this.posT = 0.2;
    let top = this.hud.dock.getBoundingClientRect().top;
    const bar = this.hud.buildBar?.bar;
    if (bar && bar.offsetParent) top = Math.min(top, bar.getBoundingClientRect().top);
    const bottom = Math.round(window.innerHeight - top + 10) + 'px';
    if (this.el.style.bottom !== bottom) this.el.style.bottom = bottom;
  }
}
