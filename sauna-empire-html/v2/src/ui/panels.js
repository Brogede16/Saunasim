// The panels behind the dock buttons. One open at a time.
import { h, icon, clear, stars, esc, swipeDown, haptic } from './dom.js';
import { bus } from '../core/events.js';
import { fmtMoney, fmtClock, DAYS_SHORT, clamp } from '../core/util.js';
import { fmtWait } from '../core/clock.js';
import { BUILDINGS, buildingName, BUILD_LIST, CATEGORIES, STANDINGS, levelInfo, FINISH_FACILITY } from '../data/buildings.js';
import { INTENTS, HEATS, FORMATS, PERFORMANCES, MUSIC, FINISHES, MATERIALS, DELIVERIES, MATERIAL_COST, EQUIPMENT, PRESETS, ULTIMATES, TIER_COLORS, MASTER_STYLES,
  coherence, coherenceLabel, readiness, preview, suggestName, signature, normalizeProgram } from '../data/gus.js';
import { HOURS, MARKETING, GOALS, MOTIVES } from '../data/text.js';
import { TAG_LABELS, TAG_ADVICE } from '../sim/reviews.js';
import { finishAvailable, saunasOf } from '../sim/gussim.js';
import { buildingThumb, portrait } from './thumbs.js';
import { Sound } from '../core/audio.js';
import { confirmDialog, modalOpen } from './modals.js';
import { STYLE_LINES, TOWEL_COLORS } from '../data/people.js';
import { LOCATIONS } from '../data/locations.js';
import { VISIT_TYPES, NEED_NAMES } from '../sim/visits.js';
import { saveGame } from '../sim/state.js';

// ————— shared sheet —————
class Sheet {
  constructor(app, hud, { title, ic, tabs = null, tab = null }) {
    this.app = app; this.hud = hud;
    this.tabs = tabs;
    this.tab = tab || tabs?.[0]?.id;
    this.body = h('div', { class: 'sheet-body' });
    this.previousFocus = document.activeElement;
    this.titleEl = h('h2', { tabindex: '-1' }, title);
    this.tabsEl = tabs ? h('div', { class: 'tabs', role: 'tablist' }) : null;
    const grab = h('div', { class: 'grab', 'aria-hidden': 'true' });
    const head = h('div', { class: 'sheet-head' }, h('span', { class: 'hi' }, icon(ic)), this.titleEl, h('button', { class: 'iconbtn', 'aria-label': 'Close', onclick: () => hud.closePanel() }, icon('close')));
    this.el = h('aside', { class: 'sheet', role: 'dialog', 'aria-label': title }, grab, head, this.tabsEl, this.body);
    // phones: pull the sheet down by its top to close it
    swipeDown(this.el, [grab, head], () => { if (hud.panel === this) hud.closePanel(true); });
    this.unsub = [];
    // never redraw under a finger or a mouse button: it would swallow the click
    this.lastPress = 0;
    this.el.addEventListener('pointerdown', () => { this.pressed = true; this.lastPress = performance.now(); });
    this.body.addEventListener('scroll', () => { this.lastPress = performance.now(); }, { passive: true });
    window.addEventListener('pointerup', this.onUp = () => { this.pressed = false; this.lastPress = performance.now(); });
    this.el.addEventListener('pointerover', () => { this.hover = true; });
    this.el.addEventListener('pointerout', () => { this.hover = false; });
    this.onKey = e => {
      if (e.key !== 'Escape' || hud.panel !== this || modalOpen()) return;
      e.preventDefault(); e.stopPropagation();
      if (this.editing) this.closeEditor(); else hud.closePanel();
    };
    this.el.addEventListener('keydown', this.onKey);
    this.renderTabs();
    requestAnimationFrame(() => { if (hud.panel === this && this.el.isConnected) this.titleEl.focus({ preventScroll: true }); });
  }
  renderTabs() {
    if (!this.tabsEl) return;
    clear(this.tabsEl);
    for (const [index,t] of this.tabs.entries()) this.tabsEl.appendChild(h('button', {
      class: t.id === this.tab ? 'on' : '', role: 'tab', 'aria-selected': String(t.id === this.tab),
      tabindex: t.id === this.tab ? '0' : '-1',
      onkeydown: e => {
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
        e.preventDefault();
        const n=this.tabs.length, next=e.key==='Home'?0:e.key==='End'?n-1:(index+(e.key==='ArrowRight'?1:-1)+n)%n;
        this.setTab(this.tabs[next].id); this.tabsEl.children[next].focus();
      },
      onclick: () => { Sound.play('click'); this.setTab(t.id); }
    }, t.label));
  }
  setTab(id) { this.tab = id; this.renderTabs(); this.body.scrollTop = 0; this.render(); }
  refresh(force = false) {
    if (!force && (this.pressed || performance.now() - this.lastPress < 700)) return;
    const s = this.body.scrollTop; this.render(); this.body.scrollTop = s;
  }
  on(e, f) { this.unsub.push(bus.on(e, f)); }
  destroy() { for (const u of this.unsub) u(); window.removeEventListener('pointerup', this.onUp); this.el.removeEventListener('keydown', this.onKey); if (this.previousFocus?.isConnected) this.previousFocus.focus({ preventScroll: true }); }
}

const toast = (hud, title, tone = 'clay', ic = 'info') => hud.toast({ icon: ic, tone, title });

// ————— build bar —————
export class BuildBar {
  constructor(app, hud, cat) {
    this.app = app; this.hud = hud;
    this.cat = cat || 'heat';
    this.el = h('div', { class: 'build-wrap' });
    this.bar = h('div', { class: 'buildbar' });
    this.placeEl = h('div', { class: 'placebar hidden' });
    this.el.append(this.bar, this.placeEl);
    this.grab = h('div', { class: 'grab', 'aria-hidden': 'true' });
    swipeDown(this.bar, this.grab, () => { if (hud.buildBar === this) hud.closeBuild(); });
    this.offPlace = () => this.renderPlace();
    app.placement.onChange(this.offPlace);
    this.lastPress = 0;
    this.bar.addEventListener('pointerdown', () => { this.lastPress = performance.now(); });
    this.render();
    this.keyFn = e => {
      if (!app.placement.active) return;
      if (e.key === 'r' || e.key === 'R') app.placement.rotate(e.shiftKey ? -1 : 1);
      if (e.key === 'Enter') this.confirm();
      if (e.key === 'Escape') this.cancelPlace();
    };
    window.addEventListener('keydown', this.keyFn);
  }
  destroy() {
    window.removeEventListener('keydown', this.keyFn);
    const L = this.app.placement.listeners; const i = L.indexOf(this.offPlace); if (i >= 0) L.splice(i, 1);
    this.el.remove();
  }
  setCat(c) { this.cat = c; this.render(); }

  // Runs every 0.6 s. It only touches what changed, so a finger on a card never loses its tap
  // and a swipe through the row keeps its momentum.
  refresh() {
    if (this.app.placement.active || !this.itemsEl) return;
    const game = this.app.game;
    if (this.cat === 'land') {
      const btn = this.itemsEl.querySelector('button'), cost = game.expandCost();
      if (btn) btn.disabled = cost == null || game.state.cash < cost;
      return;
    }
    if (this.itemKey(this.itemDefs()) !== this.structKey) {
      if (performance.now() - this.lastPress > 900) this.renderItems();
      return;
    }
    for (const { def, el } of this.itemRefs) el.classList.toggle('poor', game.state.cash < def.cost);
  }

  itemDefs() {
    const game = this.app.game, standing = game.standing().level;
    return BUILD_LIST.filter(b => b.cat === this.cat).sort((a, b) => a.unlock - b.unlock || a.cost - b.cost)
      .map(def => ({ def, locked: def.unlock > standing, owned: !!def.unique && game.venue.buildings.some(b => b.type === def.id) }));
  }

  itemKey(list) { return this.cat + ':' + list.map(x => x.def.id + (x.locked ? 'L' : '') + (x.owned ? 'O' : '')).join(','); }

  render() {
    const app = this.app;
    clear(this.bar);
    this.bar.appendChild(this.grab);
    const cats = h('div', { class: 'cats', role: 'tablist' });
    for (const c of CATEGORIES) cats.appendChild(h('button', { class: c.id === this.cat ? 'on' : '', role: 'tab', 'aria-selected': c.id === this.cat ? 'true' : 'false', onclick: () => { Sound.play('click'); this.setCat(c.id); } }, icon(c.icon), h('span', {}, c.name)));
    cats.appendChild(h('button', { class: 'land' + (this.cat === 'land' ? ' on' : ''), role: 'tab', 'aria-selected': this.cat === 'land' ? 'true' : 'false', onclick: () => { Sound.play('click'); this.setCat('land'); } }, icon('expand'), h('span', {}, 'Land')));
    this.bar.appendChild(cats);
    this.hint = h('div', { class: 'build-hint' });
    this.bar.appendChild(this.hint);
    this.itemsEl = h('div', { class: 'items' });
    this.itemsEl.addEventListener('scroll', () => { this.lastPress = performance.now(); }, { passive: true });
    this.bar.appendChild(this.itemsEl);
    this.renderItems();
    this.itemsEl.scrollLeft = 0;
  }

  renderItems() {
    const app = this.app, game = app.game;
    const el = this.itemsEl;
    if (!el) return;
    const prevScroll = el.scrollLeft;
    clear(el);
    if (this.cat === 'land') {
      this.hint.textContent = 'Make your plot bigger to fit more. Trees on the new land can be cleared.';
      const cost = game.expandCost();
      const card = h('div', { class: 'card land-card' },
        h('b', {}, cost == null ? 'Your plot is as big as it gets.' : `Expand your plot (step ${game.venue.plotLevel + 1} of 3)`),
        h('p', { class: 'hint', style: { margin: '6px 0 10px' } }, cost == null ? 'Lovely and roomy.' : 'Adds a wide ring of new land around the edge.'),
        cost != null ? h('button', { class: 'btn small primary', disabled: game.state.cash < cost, onclick: () => {
          confirmDialog(app, { title: 'Expand your plot?', text: `This costs ${fmtMoney(cost)}.`, ok: 'Expand' }, () => {
            const r = game.expandPlot();
            if (r.ok) { Sound.play('complete'); this.hud.toast({ icon: 'expand', tone: 'green', title: 'Your plot got bigger!' }); app.rig.flyTo({ dist: Math.min(app.rig.maxDist, app.rig.cur.dist * 1.25) }, 1.2); this.renderItems(); }
            else toast(this.hud, r.reason);
          });
        } }, icon('expand'), 'Expand', h('span', { class: 'price' }, fmtMoney(cost))) : null);
      el.appendChild(card);
      return;
    }
    const cat = CATEGORIES.find(c => c.id === this.cat);
    this.hint.textContent = cat.hint;
    const list = this.itemDefs();
    this.structKey = this.itemKey(list);
    this.itemRefs = [];
    for (const { def, locked, owned } of list) {
      const poor = game.state.cash < def.cost;
      const needsWater = (def.place === 'water' || def.place === 'shore') && !game.site.loc.water;
      const meta = def.seats ? `${def.seats} seats` : def.lockers ? `${def.lockers} lockers` : def.slots ? `${def.slots.length} spots` : def.kind === 'decor' ? `+${def.atmosphere} charm` : '';
      const item = h('button', { class: 'item' + (locked || owned ? ' locked' : '') + (poor ? ' poor' : ''), title: def.desc, onclick: () => {
        if (locked) { toast(this.hud, `Unlocks when you are ${STANDINGS[def.unlock].name}.`, 'sun', 'lock'); return; }
        if (owned) { toast(this.hud, `You already have a ${def.name}.`); return; }
        if (game.state.cash < def.cost) { toast(this.hud, 'Need ' + fmtMoney(def.cost - game.state.cash) + ' more to build this.', 'clay', 'coin'); return; }
        if (needsWater) { toast(this.hud, 'This site has no water for that.'); return; }
        Sound.play('click');
        app.placement.start(def.id);
        bus.emit('placeStart', def.id);
      } },
        h('img', { src: buildingThumb(def.id), alt: '', loading: 'lazy' }),
        locked ? h('div', { class: 'lock' }, icon('lock'), STANDINGS[def.unlock].name) : owned ? h('div', { class: 'lock' }, icon('check'), 'Built') : null,
        h('div', { class: 'nm' }, def.name),
        h('div', { class: 'pr' }, fmtMoney(def.cost), h('span', {}, meta)),
        h('div', { class: 'item-upkeep' }, def.upkeep ? fmtMoney(Math.round(def.upkeep * 1.5)) + '/day' : 'No daily upkeep'));
      el.appendChild(item);
      this.itemRefs.push({ def, el: item });
    }
    el.scrollLeft = prevScroll;
  }

  startMove(id) { this.app.placement.start(this.app.game.venue.buildings.find(b => b.id === id).type, id); }

  renderPlace() {
    const P = this.app.placement;
    this.bar.classList.toggle('hidden', P.active);
    this.placeEl.classList.toggle('hidden', !P.active);
    if (!P.active) { this.renderItems(); return; }
    clear(this.placeEl);
    const def = P.def;
    const msg = P.valid ? (P.moveId ? 'Position is clear. Confirm to move.' : 'Position is clear. Confirm to build.') : P.reason;
    this.placeEl.append(
      h('div', { class: 'place-tip' }, P.moveId ? 'Drag the ghost or tap where it should go' : 'Drag the ghost, or tap the ground to move it'),
      h('div', { class: 'place-info' }, h('img', { src: buildingThumb(def.id), alt: '' }), h('div', {}, h('div', {}, def.name, P.moveId ? '' : ' · ' + fmtMoney(def.cost)), !P.moveId ? h('small', { class: 'place-budget' }, 'Cash after building: ' + fmtMoney(this.app.game.state.cash - def.cost)) : null, h('div', { class: 'msg' + (P.valid ? '' : ' bad') }, msg))),
      h('div', { class: 'place-btns' },
        h('button', { class: 'iconbtn', 'aria-label': 'Cancel', onclick: () => this.cancelPlace() }, icon('close')),
        h('button', { class: 'iconbtn', 'aria-label': 'Rotate', onclick: () => P.rotate(1) }, icon('rotate')),
        h('button', { class: 'iconbtn ok', 'aria-label': P.moveId ? 'Move here' : 'Build here', disabled: !P.valid, onclick: () => this.confirm() }, icon('check'))));
  }

  confirm() {
    const P = this.app.placement;
    const wasMove = !!P.moveId;
    const def = P.def;
    const r = P.confirm();
    if (r.ok) {
      haptic(10);
      if (!wasMove && def.build > 0) this.hud.toast({ icon: 'hammer', tone: 'sun', title: `Building ${def.name}`, sub: `Ready in about ${fmtWait(def.build)}.` });
      bus.emit('placedByPlayer', def.id);
      if (!r.keep) this.renderItems();
    }
  }

  cancelPlace() { this.app.placement.stop(); Sound.play('close'); }
}

// ————— gus panel —————
const tierChip = tier => h('span', { class: 'tierchip tier-' + (tier || 'Unproven'), style: { color: tier === 'Ultimate' ? '#6b5520' : '#fff' } }, tier || '? Unproven');

export class GusPanel extends Sheet {
  constructor(app, hud, tab) {
    super(app, hud, { title: 'Gus', ic: 'gus', tabs: [{ id: 'programs', label: 'Programmes' }, { id: 'journal', label: 'Gus Journal' }], tab });
    this.live = true;
    this.editing = null;
    this.render();
    this.on('gusEnd', () => this.refresh());
  }

  render() {
    if (this.editing) return;
    const b = clear(this.body);
    if (this.tab === 'journal') return this.renderJournal(b);
    const app = this.app, game = app.game, v = game.venue;
    const masters = v.staff.filter(s => s.role === 'master');
    b.appendChild(h('p', { class: 'hint' }, 'A gus is a guided sauna session: your gus master pours scented water on the hot stones and waves the heat around with a towel. Guests plan their visit around it.'));
    // today's timeline
    b.appendChild(h('div', { class: 'section-title' }, icon('clock'), 'Today'));
    b.appendChild(this.timeline());
    if (!masters.length) b.appendChild(h('div', { class: 'insight' }, icon('info'), h('span', {}, 'No gus master on your team. ', h('a', { href: '#', onclick: e => { e.preventDefault(); this.hud.openPanel('team', 'hire'); } }, 'Hire one in Team.'))));
    else if (game.schedule.unscheduled > 0) b.appendChild(h('div', { class: 'insight' }, icon('info'), `${game.schedule.unscheduled} session${game.schedule.unscheduled > 1 ? 's' : ''} did not fit today. Each master runs up to 5 a day, and each sauna one gus at a time.`));
    b.appendChild(h('div', { class: 'section-title' }, 'Programmes', h('span', { class: 'grow' }), h('button', { class: 'btn tiny primary', onclick: () => this.openEditor(null) }, icon('plus'), 'New')));
    for (const p of v.programs) b.appendChild(this.programCard(p));
    if (!v.programs.length) b.appendChild(h('p', { class: 'hint' }, 'No programmes yet. Make one!'));
  }

  timeline() {
    const game = this.app.game;
    const H = HOURS[game.venue.hours];
    const open = H.open * 60, close = H.close * 60, span = close - open;
    const tl = h('div', { class: 'timeline' });
    const pct = m => clamp(((m - open) / span) * 100, 0, 100) + '%';
    if (game.schedule.day === game.day) {
      for (const s of game.schedule.slots) {
        const p = game.venue.programs.find(q => q.id === s.programId);
        tl.appendChild(h('div', { class: 'slot ' + (s.state === 'done' ? 'done' : s.state === 'running' ? 'running' : ''), style: { left: pct(s.t), width: Math.max(2.5, (s.room / span) * 100) + '%' }, title: `${fmtClock(s.t)} ${p?.name || ''}` }, (s.room / span) * 100 > 6 ? fmtClock(s.t) : ''));
      }
    }
    if (game.minute >= open && game.minute <= close) tl.appendChild(h('div', { class: 'now', style: { left: pct(game.minute) } }));
    const hours = h('div', { class: 'hours' });
    for (let hh = H.open; hh <= H.close; hh += 3) hours.appendChild(h('span', {}, String(hh).padStart(2, '0')));
    tl.appendChild(hours);
    return tl;
  }

  programCard(p) {
    const app = this.app, game = app.game;
    const pv = preview(p);
    const avg = p.runs ? p.starsSum / p.runs : null;
    const mats = p.rounds.map(r => MATERIALS[r.material].short).join(' → ');
    const card = h('div', { class: 'card prog' },
      h('div', { class: 'prog-top' }, h('h4', {}, p.name), tierChip(p.proven ? p.tier : null)),
      h('div', { class: 'prog-sum' }, `${INTENTS[p.intent].short} · ${p.format} · ${mats} · ${MUSIC[p.music].short || p.music}`),
      p.last ? h('div', { class: 'row' }, stars(p.last.stars), h('small', { style: { color: 'var(--muted)', fontWeight: 700, fontSize: '12px' } }, `Last time · ${p.last.guests} guests · ${p.runs} run${p.runs > 1 ? 's' : ''} so far`)) : h('small', { style: { color: 'var(--muted)', fontWeight: 700, fontSize: '12px' } }, 'Its secret rating is revealed after the first session.'),
      h('div', { class: 'prog-bottom' },
        h('span', { class: 'stepper' },
          h('button', { 'aria-label': 'Fewer', onclick: () => { game.setSessions(p.id, p.sessions - 1); Sound.play('click'); this.refresh(); } }, icon('minus')),
          h('b', {}, `${p.sessions}× a day`),
          h('button', { 'aria-label': 'More', onclick: () => { game.setSessions(p.id, p.sessions + 1); Sound.play('click'); this.refresh(); } }, icon('plus'))),
        h('span', { class: 'stepper', title: 'Extra price on top of entry' },
          h('button', { 'aria-label': 'Lower extra price', onclick: () => { p.supplement = Math.max(0, p.supplement - 10); Sound.play('click'); this.refresh(); } }, icon('minus')),
          h('b', {}, p.supplement ? `+${p.supplement} kr` : 'Included'),
          h('button', { 'aria-label': 'Raise extra price', onclick: () => { p.supplement = Math.min(150, p.supplement + 10); Sound.play('click'); this.refresh(); } }, icon('plus'))),
        h('span', { class: 'grow' }),
        h('button', { class: 'btn tiny', onclick: () => this.openEditor(p) }, 'Edit')),
      h('small', { style: { color: 'var(--muted)', fontWeight: 700, fontSize: '12px' } }, `${pv.room} min in the sauna · ${pv.cost} kr in materials each time`));
    if (!finishAvailable(game.venue, p.finish)) card.appendChild(h('div', { class: 'reason bad' }, icon('info'), `Needs a place for the ${FINISHES[p.finish].short.toLowerCase()} finish.`));
    return card;
  }

  renderJournal(b) {
    const game = this.app.game;
    const found = Object.values(game.state.journal.found);
    const count = t => found.filter(f => f.tier === t).length;
    b.appendChild(h('p', { class: 'hint' }, 'Every combination you run is noted here. The rarest ones are legendary: six Ultimate gus exist, and you can only find them by trying.'));
    b.appendChild(h('div', { class: 'stat-grid' },
      ...['Normal', 'Rare', 'Iconic', 'Ultimate'].map(t => h('div', { class: 'stat' }, h('small', {}, t), h('b', {}, count(t))))));
    b.appendChild(h('div', { class: 'section-title' }, icon('sparkle'), 'The six Ultimates'));
    for (const u of ULTIMATES) {
      const got = game.state.journal.ultimates.includes(u.name);
      b.appendChild(h('div', { class: 'journal-slot' + (got ? ' found' : '') }, h('span', { class: 'ult' }, icon(got ? 'sparkle' : 'lock')), h('div', {}, h('b', {}, got ? u.name : '???'), h('small', {}, u.hint))));
    }
    if (found.length) {
      b.appendChild(h('div', { class: 'section-title' }, 'Your discoveries'));
      const order = { Ultimate: 0, Iconic: 1, Rare: 2, Normal: 3, Bad: 4 };
      for (const f of found.sort((a, c) => order[a.tier] - order[c.tier]).slice(0, 14)) b.appendChild(h('div', { class: 'row', style: { padding: '6px 4px' } }, tierChip(f.tier), h('b', { class: 'grow', style: { fontSize: '14px' } }, f.name), h('small', { style: { color: 'var(--muted)', fontWeight: 700 } }, `Day ${f.day}`)));
    }
  }

  // ——— editor ———
  openEditor(p) {
    this.editing = p ? { id: p.id, data: normalizeProgram(JSON.parse(JSON.stringify(p))) } : { id: null, data: normalizeProgram(JSON.parse(JSON.stringify({ ...PRESETS[1], sessions: 2, supplement: 0 }))) };
    if (!p) this.editing.data.name = suggestName(this.editing.data);
    this.editing.autoName = !p;
    this.editing.original = JSON.stringify(this.editing.data);
    this.live = false;
    this.titleEl.textContent = p ? 'Edit programme' : 'New programme';
    if (this.tabsEl) this.tabsEl.classList.add('hidden');
    Sound.play('open');
    this.renderEditor();
    bus.emit('editorOpen');
  }

  hasDraftChanges() { return !!this.editing && JSON.stringify(this.editing.data) !== this.editing.original; }

  closeEditor(discard = false) {
    if (!discard && this.hasDraftChanges()) {
      confirmDialog(this.app, { title: 'Discard programme changes?', text: 'Your saved programme will stay as it was. Save the draft to keep your changes.', ok: 'Discard changes', danger: true }, () => this.closeEditor(true));
      return;
    }
    this.editing = null;
    this.live = true;
    this.titleEl.textContent = 'Gus';
    if (this.tabsEl) this.tabsEl.classList.remove('hidden');
    this.render();
  }

  renderEditor() {
    const scroll = this.body.scrollTop;
    const b = clear(this.body);
    const app = this.app, game = app.game, v = game.venue;
    const E = this.editing, d = E.data;
    const set = (k, val) => { d[k] = val; if (E.autoName) d.name = suggestName(d); Sound.play('click'); this.renderEditor(); };
    const masters = v.staff.filter(s => s.role === 'master');
    const best = masters.slice().sort((a, c) => readiness(d, c).score - readiness(d, a).score)[0];
    const coh = coherence(d);
    const ready = readiness(d, best, { finishMissing: !finishAvailable(v, d.finish), maxSeats: Math.max(0, ...saunasOf(v).map(s => levelInfo(BUILDINGS[s.type], s.level).seats)) });
    const pv = preview(d);

    b.appendChild(h('div', { class: 'row', style: { margin: '2px 0 10px' } }, h('button', { class: 'btn tiny', onclick: () => this.closeEditor() }, icon('arrowLeft'), 'Back')));
    // presets for new programmes
    if (!E.id) {
      b.appendChild(h('div', { class: 'section-title' }, 'Start from an idea'));
      b.appendChild(h('div', { class: 'chips' }, ...PRESETS.map(pr => h('button', { class: 'chip', onclick: () => { const keep = { sessions: d.sessions, supplement: d.supplement }; E.data = normalizeProgram(JSON.parse(JSON.stringify({ ...pr, ...keep }))); E.autoName = false; Sound.play('click'); this.renderEditor(); } }, pr.name))));
    }
    // name
    const nameIn = h('input', { value: d.name, maxlength: 28, 'aria-label': 'Programme name', oninput: e => { d.name = e.target.value; E.autoName = false; } });
    b.appendChild(h('div', { class: 'section-title' }, 'Name'));
    b.appendChild(h('div', { class: 'namefield' }, nameIn, h('button', { class: 'iconbtn', title: 'Suggest a name', onclick: () => { E.autoName = true; d.name = suggestName(d); this.renderEditor(); } }, icon('dice'))));

    // meters
    const meter = (label, score, sub, color) => h('div', { class: 'meter' }, h('div', { class: 'mrow' }, label, h('span', {}, `${score} · ${sub}`)), h('div', { class: 'bar' }, h('i', { style: { width: score + '%', background: color } })));
    const cohColor = coh.score < 40 ? 'var(--clay)' : coh.score < 60 ? 'var(--sun)' : 'var(--green-2)';
    const rdColor = ready.score < 40 ? 'var(--clay)' : ready.score < 60 ? 'var(--sun)' : 'var(--green-2)';
    const sum = h('div', { class: 'card' },
      meter('How well it fits together', coh.score, coherenceLabel(coh.score), cohColor),
      h('div', { style: { height: '8px' } }),
      meter(best ? `Can ${best.name} deliver it?` : 'Can your team deliver it?', ready.score, coherenceLabel(ready.score), rdColor),
      h('div', { style: { marginTop: '8px' } }, ...[...coh.reasons, ...ready.reasons].slice(0, 4).map(r => h('div', { class: 'reason ' + (r.good ? 'good' : 'bad') }, icon(r.good ? 'check' : 'info'), r.text))),
      h('div', { class: 'chips', style: { marginBottom: 0 } }, h('span', { class: 'chip' }, icon('clock'), `${pv.room} min`), h('span', { class: 'chip' }, icon('coin'), `${pv.cost} kr per session`)));
    b.appendChild(sum);

    const grid = (key, table, cols = 2, extra = () => '') => {
      const g = h('div', { class: 'opt-grid' + (cols === 3 ? ' three' : '') });
      for (const [name, info] of Object.entries(table)) {
        const off = key === 'finish' && !finishAvailable(v, name);
        g.appendChild(h('button', { class: 'opt' + (d[key] === name ? ' on' : '') + (off ? ' off' : ''), 'aria-pressed': d[key] === name, 'aria-disabled': off, onclick: () => {
          if (off) { toast(this.hud, `Build a ${FINISH_FACILITY[name].map(t => BUILDINGS[t].name).slice(0, 2).join(' or ')} first.`, 'sun', 'lock'); return; }
          set(key, name);
        } }, h('b', {}, info.short && key !== 'intent' ? (key === 'music' ? name : info.short === 'None' ? 'No finish' : name) : name), h('small', {}, off ? `Needs: ${FINISH_FACILITY[name].map(t => BUILDINGS[t].name).slice(0, 2).join(' or ')}` : info.line), extra(name, info)));
      }
      return g;
    };
    b.appendChild(h('div', { class: 'section-title' }, '1 · The promise'));
    b.appendChild(grid('intent', INTENTS));
    b.appendChild(h('div', { class: 'section-title' }, '2 · Heat'));
    b.appendChild(grid('heat', HEATS));
    b.appendChild(h('div', { class: 'section-title' }, '3 · Length'));
    b.appendChild(grid('format', FORMATS, 3));
    // rounds
    b.appendChild(h('div', { class: 'section-title' }, '4 · Aroma rounds', h('span', { class: 'grow' }),
      d.rounds.length < 3 ? h('button', { class: 'btn tiny', onclick: () => { d.rounds.push({ material: 'Lemon', delivery: 'Water Pour' }); if (E.autoName) d.name = suggestName(d); this.renderEditor(); } }, icon('plus'), 'Round') : null));
    d.rounds.forEach((r, i) => {
      const matSel = h('select', { 'aria-label': 'Aroma', onchange: e => { r.material = e.target.value; if (E.autoName) d.name = suggestName(d); this.renderEditor(); } },
        ...['Everyday', 'Craft', 'Premium', 'Event'].map(cls => h('optgroup', { label: `${cls} · ${MATERIAL_COST[cls]} kr` }, ...Object.entries(MATERIALS).filter(([, m]) => m.cls === cls).map(([name]) => h('option', { value: name, selected: name === r.material }, name)))));
      const delSel = h('select', { 'aria-label': 'Delivery', onchange: e => { r.delivery = e.target.value; this.renderEditor(); } }, ...Object.keys(DELIVERIES).map(name => h('option', { value: name, selected: name === r.delivery }, name)));
      b.appendChild(h('div', { class: 'round' },
        h('span', { class: 'n', style: { background: MATERIALS[r.material].color } }, i + 1),
        h('div', {}, h('div', { class: 'sel2' }, matSel, delSel), h('small', { style: { display: 'block', fontSize: '11px', color: 'var(--muted)', fontWeight: 700, marginTop: '4px' } }, MATERIALS[r.material].line)),
        d.rounds.length > 1 ? h('button', { class: 'iconbtn', style: { width: '34px', height: '34px' }, 'aria-label': 'Remove round', onclick: () => { d.rounds.splice(i, 1); this.renderEditor(); } }, icon('close')) : h('span')));
    });
    b.appendChild(h('div', { class: 'section-title' }, '5 · Performance'));
    b.appendChild(grid('performance', PERFORMANCES));
    b.appendChild(h('div', { class: 'section-title' }, '6 · Music'));
    b.appendChild(grid('music', MUSIC));
    b.appendChild(h('div', { class: 'section-title' }, '7 · Finish'));
    b.appendChild(h('p', { class: 'hint' }, 'Where guests go straight after the gus.'));
    b.appendChild(grid('finish', FINISHES));
    // where
    const saunas = saunasOf(v);
    if (saunas.length > 1) {
      b.appendChild(h('div', { class: 'section-title' }, 'Where'));
      const choice = h('div', { class: 'chips' });
      choice.appendChild(h('button', { class: 'chip' + (d.saunaId === 'auto' ? ' green' : ''), onclick: () => { d.saunaId = 'auto'; this.renderEditor(); } }, 'Best sauna'));
      for (const s of saunas) choice.appendChild(h('button', { class: 'chip' + (d.saunaId === s.id ? ' green' : ''), onclick: () => { d.saunaId = s.id; this.renderEditor(); } }, buildingName(s)));
      b.appendChild(choice);
    }
    const proven = E.id && game.venue.programs.find(q => q.id === E.id)?.proven;
    const changed = E.id && signature(game.venue.programs.find(q => q.id === E.id)) !== signature(d);
    if (proven && changed) b.appendChild(h('div', { class: 'insight' }, icon('info'), 'Changing the recipe makes this a new, unproven gus. Its rating is revealed after the next session.'));
    b.appendChild(h('div', { class: 'sticky-foot' },
      E.id ? h('button', { class: 'btn danger', 'aria-label': 'Delete programme', onclick: () => confirmDialog(app, { title: 'Delete this programme?', ok: 'Delete', danger: true }, () => { const r = game.deleteProgram(E.id); if (r.ok) this.closeEditor(true); else toast(this.hud, r.reason); }) }, icon('trash')) : null,
      h('button', { class: 'btn primary', onclick: () => {
        if (!d.name.trim()) d.name = suggestName(d);
        const r = game.saveProgram(d, E.id);
        if (!r.ok) { toast(this.hud, r.reason); return; }
        Sound.play('complete');
        this.hud.toast({ icon: 'gus', tone: 'green', title: `${d.name} saved`, sub: 'It joins today\'s schedule.' });
        bus.emit('programSaved');
        this.closeEditor(true);
      } }, icon('check'), 'Save programme')));
    this.body.scrollTop = scroll;
  }
}

// ————— team —————
const craftRow = (ic, label, val, extra = null) => h('div', { class: 'craft' }, icon(ic), label, h('span', { class: 'pips' }, ...Array.from({ length: 10 }, (_, i) => h('i', { class: i < val ? 'on' : '' }))), h('b', {}, val), extra);

export class TeamPanel extends Sheet {
  constructor(app, hud, tab) {
    super(app, hud, { title: 'Team', ic: 'team', tabs: [{ id: 'team', label: 'Your team' }, { id: 'hire', label: 'Hire' }], tab });
    this.live = false;
    this.render();
  }

  render() {
    const b = clear(this.body);
    const app = this.app, game = app.game, v = game.venue;
    if (this.tab === 'hire') {
      b.appendChild(h('p', { class: 'hint' }, 'New people are looking for work every morning. Hiring costs a one-off fee of 1.5 days\' wages.'));
      for (const c of v.candidates) b.appendChild(this.personCard(c, true));
      b.appendChild(h('button', { class: 'btn wide', onclick: () => { const r = game.refreshCandidates(true); if (r.ok) { Sound.play('click'); this.render(); } else toast(this.hud, r.reason); } }, icon('dice'), 'See new faces', h('span', { class: 'price' }, '300 kr')));
      return;
    }
    if (!v.staff.length) b.appendChild(h('p', { class: 'hint' }, 'Nobody yet. Hire a gus master to start running sessions.'));
    const wages = v.staff.reduce((a, s) => a + s.wage, 0);
    b.appendChild(h('p', { class: 'hint' }, `${v.staff.length} on the team · ${fmtMoney(wages)} in wages per day.`));
    for (const s of v.staff) b.appendChild(this.personCard(s, false));
  }

  personCard(s, hiring) {
    const app = this.app, game = app.game;
    const roleLine = s.role === 'master' ? `Gus master · ${s.style}` : s.role === 'host' ? 'Host · faster check-in, friendlier welcome' : 'Caretaker · keeps everything clean';
    const card = h('div', { class: 'card' },
      h('div', { class: 'cand-head' }, h('div', { class: 'portrait' }, h('img', { src: portrait(s.look, s.id), alt: '' })),
        h('div', { class: 'grow' }, h('b', { style: { fontFamily: 'var(--display)', fontWeight: 600, fontSize: '18px' } }, s.name), h('div', { style: { fontSize: '12px', fontWeight: 800, color: 'var(--green-2)' } }, roleLine), h('div', { style: { fontSize: '12px', fontWeight: 700, color: 'var(--muted)' } }, `${fmtMoney(s.wage)} a day`))));
    if (s.role === 'master') {
      const course = craft => hiring || s[craft] >= 10 ? null : h('button', { class: 'btn tiny', title: 'Send on a course', onclick: () => { const r = game.train(s.id, craft); if (r.ok) { Sound.play('complete'); this.render(); } else toast(this.hud, r.reason); } }, icon('plus'), fmtMoney(game.courseCost(s, craft)));
      card.appendChild(h('div', { class: 'crafts' }, craftRow('heat', 'Heat', s.heat, course('heat')), craftRow('aroma', 'Aroma', s.aroma, course('aroma')), craftRow('perf', 'Performance', s.perf, course('perf'))));
      card.appendChild(h('div', { class: 'chips' }, h('span', { class: 'chip green' }, STYLE_LINES[s.style]), ...s.music.map(m => h('span', { class: 'chip sky' }, icon('music'), MUSIC[m].short || m))));
      if (!hiring) {
        const eq = h('div', { class: 'chips' });
        for (const [id, e] of Object.entries(EQUIPMENT)) {
          eq.appendChild(s.equipment[id] ? h('span', { class: 'chip sun', title: e.line }, icon('check'), e.name)
            : h('button', { class: 'chip', title: e.line, onclick: () => { const r = game.buyEquipment(s.id, id); if (r.ok) { Sound.play('coin'); this.render(); } else toast(this.hud, r.reason); } }, icon('plus'), `${e.name} · ${fmtMoney(e.cost)}`));
        }
        card.appendChild(h('div', { class: 'section-title', style: { margin: '10px 0 4px' } }, 'Gear'));
        card.appendChild(eq);
      }
    } else {
      card.appendChild(h('div', { class: 'crafts' }, craftRow('star', 'Skill', s.skill * 3)));
    }
    card.appendChild(h('p', { style: { fontSize: '13px', fontStyle: 'italic', color: 'var(--ink-2)', margin: '8px 0' } }, s.quirk));
    if (hiring) {
      const fee = Math.round(s.wage * 1.5);
      card.appendChild(h('button', { class: 'btn small primary wide', disabled: game.state.cash < fee, onclick: () => {
        const r = game.hire(s.id);
        if (r.ok) { Sound.play('complete'); this.hud.toast({ icon: 'team', tone: 'green', title: `${s.name} joined the team!`, sub: s.role === 'master' ? 'They will pick up gus sessions from now on.' : '' }); this.setTab('team'); }
        else toast(this.hud, r.reason);
      } }, icon('plus'), `Hire ${s.name.split(' ')[0]}`, h('span', { class: 'price' }, fmtMoney(fee))));
    } else {
      card.appendChild(h('div', { class: 'row' }, h('span', { class: 'grow', style: { fontSize: '12px', fontWeight: 800, color: 'var(--muted)' } }, s.role === 'master' ? `${s.sessionsToday || 0} gus today` : ''),
        h('button', { class: 'btn tiny danger', onclick: () => confirmDialog(app, { title: `Let ${s.name} go?`, text: 'They leave right away.', ok: 'Let go', danger: true }, () => { const r = game.fire(s.id); if (r.ok) this.render(); else toast(this.hud, r.reason); }) }, 'Let go')));
    }
    return card;
  }
}

// ————— business —————
export class BusinessPanel extends Sheet {
  constructor(app, hud, tab) {
    super(app, hud, { title: 'Business', ic: 'business', tabs: [{ id: 'today', label: 'Today' }, { id: 'visits', label: 'Visits' }, { id: 'reviews', label: 'Reviews' }, { id: 'prices', label: 'Prices' }, { id: 'promote', label: 'Promote' }], tab: tab || 'today' });
    this.live = ['today', 'visits'].includes(this.tab);
    this.on('visitChanged', () => this.refresh());
    this.on('visitEnd', () => this.refresh());
    this.render();
  }
  setTab(id) { super.setTab(id); this.live = ['today', 'visits'].includes(id); }

  render() {
    const b = clear(this.body);
    ({ today: () => this.today(b), visits: () => this.visits(b), reviews: () => this.reviews(b), prices: () => this.prices(b), promote: () => this.promote(b) })[this.tab]();
  }

  today(b) {
    const game = this.app.game, v = game.venue, t = v.today, s = game.state;
    const revenue = t.entry + t.gus + t.shop;
    const varCost = t.materials + t.cogs + t.other;
    const st = game.standing();
    const next = STANDINGS[st.level + 1];
    const score = game.standingScore();
    const yday = v.days[v.days.length - 1];
    b.appendChild(h('div', { class: 'stat-grid' },
      h('div', { class: 'stat' }, h('small', {}, 'Cash'), h('b', {}, fmtMoney(s.cash))),
      h('div', { class: 'stat' }, h('small', {}, 'Guests today'), h('b', {}, t.guests), yday ? h('em', { class: t.guests >= yday.guests ? 'up' : '' }, `yesterday ${yday.guests}`) : null),
      h('div', { class: 'stat' }, h('small', {}, 'Earned today'), h('b', {}, fmtMoney(revenue))),
      h('div', { class: 'stat' }, h('small', {}, 'Inside now'), h('b', {}, `${game.guestsInside()}/${game.lockers()}`), h('em', {}, 'lockers'))));
    b.appendChild(h('button', { class: 'visit-invitation', onclick: () => this.setTab('visits') }, icon('team'), h('span', {}, h('b', {}, 'Welcome a group'), h('small', {}, 'Real visitors, a shared experience and a bonus for looking after them.')), icon('arrowRight')));
    // standing
    b.appendChild(h('div', { class: 'section-title' }, icon('star'), 'Reputation'));
    b.appendChild(h('div', { class: 'card' }, h('div', { class: 'row' }, h('b', { class: 'grow', style: { fontFamily: 'var(--display)', fontWeight: 600, fontSize: '20px' } }, st.name), next ? h('small', { style: { fontWeight: 800, color: 'var(--muted)' } }, `Next: ${next.name}`) : null),
      h('div', { class: 'bar', style: { margin: '8px 0 6px' } }, h('i', { style: { width: (next ? clamp((score - st.min) / (next.min - st.min) * 100, 3, 100) : 100) + '%' } })),
      h('small', { style: { color: 'var(--muted)', fontWeight: 700 } }, `${st.blurb} Grows with happy guests, good reviews and promotion.`)));
    // money
    b.appendChild(h('div', { class: 'section-title' }, icon('coin'), 'Money today'));
    const kv = (k, val, cls = '') => h('div', { class: 'kv' }, h('span', {}, k), h('b', { class: cls }, val));
    const wages = v.staff.reduce((a, x) => a + x.wage, 0);
    let upkeep = 0;
    for (const bb of v.buildings) if (bb.built) upkeep += (BUILDINGS[bb.type].upkeep || 0) * 1.5 * (1 + 0.25 * (bb.level - 1));
    b.appendChild(h('div', { class: 'card' },
      kv('Entry tickets', fmtMoney(t.entry, { sign: true }), 'pos'), kv('Gus extras', fmtMoney(t.gus, { sign: true }), 'pos'), kv('Snacks & drinks', fmtMoney(t.shop, { sign: true }), 'pos'),
      kv('Building, gear & courses', fmtMoney(-t.other), 'neg'), kv('Gus materials & stock', fmtMoney(-(t.materials + t.cogs)), 'neg'),
      kv('At closing: rent, wages, upkeep', fmtMoney(-(v.offer.rent + wages + Math.round(upkeep) + (s.loan ? s.loan.perDay : 0))), 'neg')));
    // chart
    const days = v.days.slice(-7);
    if (days.length) {
      b.appendChild(h('div', { class: 'section-title' }, icon('business'), 'Profit, last days'));
      const max = Math.max(1, ...days.map(d => Math.abs(d.profit)));
      b.appendChild(h('div', { class: 'card' }, h('div', { class: 'chart' }, ...days.map((d, i) => h('div', { class: 'col', title: fmtMoney(d.profit) }, h('i', { class: (d.profit < 0 ? 'neg' : '') + (i === days.length - 1 ? ' today' : ''), style: { height: Math.max(3, Math.abs(d.profit) / max * 70) + 'px' } }), h('span', {}, DAYS_SHORT[d.dow]))))));
    }
    // cleanliness
    b.appendChild(h('div', { class: 'section-title' }, icon('sparkle'), 'Cleanliness'));
    b.appendChild(h('div', { class: 'card' }, h('div', { class: 'bar' }, h('i', { style: { width: v.clean + '%', background: v.clean < 60 ? 'var(--clay)' : 'var(--green-2)' } })), h('small', { style: { display: 'block', marginTop: '6px', color: 'var(--muted)', fontWeight: 700 } }, v.clean < 60 ? 'Guests notice the mess. A caretaker would help.' : 'Nice and tidy.')));
    // bank
    b.appendChild(h('div', { class: 'section-title' }, icon('bank'), 'Bank'));
    if (s.loan) b.appendChild(h('div', { class: 'card soft' }, `You owe ${fmtMoney(s.loan.remaining)}. ${fmtMoney(s.loan.perDay)} is paid back every evening.`));
    else {
      const row = h('div', { class: 'chips' });
      for (const amt of [15000, 40000, 90000]) row.appendChild(h('button', { class: 'chip', onclick: () => confirmDialog(this.app, { title: `Borrow ${fmtMoney(amt)}?`, text: `You pay back ${fmtMoney(Math.round(amt * 1.12))} over 20 days (${fmtMoney(Math.ceil(amt * 1.12 / 20))} each evening).`, ok: 'Borrow' }, () => { this.app.game.takeLoan(amt); Sound.play('coin'); this.render(); }) }, `Borrow ${fmtMoney(amt)}`));
      b.appendChild(h('div', { class: 'card soft' }, h('small', { style: { display: 'block', marginBottom: '8px', fontWeight: 700, color: 'var(--muted)' } }, 'Short on cash? A loan is paid back automatically over 20 days.'), row));
    }
  }

  visits(body) {
    const game = this.app.game, v = game.venue;
    const bookings = v.visits?.bookings || [], active = bookings.find(b => b.stage !== 'done');
    const at = total => `Day ${Math.floor(total / 1440)} · ${fmtClock(total % 1440)}`;
    const save = () => saveGame(game.state);
    const kv = (label, value, cls = '') => h('div', { class: 'kv' }, h('span', {}, label), h('b', { class: cls }, value));
    body.appendChild(h('p', { class: 'hint' }, 'Groups share your facilities with other guests. Your team welcomes them, even while you are away.'));
    const history = bookings.filter(b => b.stage === 'done').slice().reverse();
    const resultCard = b => {
      const def = VISIT_TYPES[b.type], r = b.result;
      const missing = def.needs.filter(n => b.members.some(m => !m.activities[n]));
      const advice = r.satisfied === def.size ? 'Everyone got the experience they came for. A group worth welcoming again.' : missing.length ? `Some guests missed: ${missing.map(n => NEED_NAMES[n].toLowerCase()).join(', ')}. Check availability, queues and the gus timetable before the next visit.` : 'Some guests left unhappy or could not finish. Better facilities, shorter queues and a tidy venue will help.';
      return h('article', { class: 'card visit-result' }, h('div', { class: 'visit-kicker' }, icon(r.satisfied === def.size ? 'heart' : 'info'), `${r.satisfied}/${def.size} satisfied · ${at(b.start)}`), h('h3', {}, def.name),
        kv('Guests checked in', `${r.arrived}/${def.size}`), kv('Group tickets', fmtMoney(r.tickets)), kv('Experience bonus received', fmtMoney(r.bonus), 'pos'), kv('Preparation', fmtMoney(-def.fee), 'neg'), kv('Group income after preparation', fmtMoney(r.tickets + r.bonus - def.fee, { sign: true })),
        h('p', { class: 'hint' }, 'Gus supplements, materials, purchases and daily operating costs appear in Today.'),
        h('div', { class: 'visit-needs' }, ...def.needs.map(n => h('span', { class: 'visit-need' }, `${NEED_NAMES[n]} ${b.members.filter(m => m.activities[n]).length}/${def.size}`))),
        h('p', { class: 'visit-description' }, advice),
        r.attention ? h('small', { class: 'visit-attention' }, `Word of mouth: +${r.attention.toFixed(2)} awareness`) : null);
    };
    const latestResult = () => {
      if (history[0]) body.append(h('div', { class: 'section-title' }, icon('book'), 'Latest group visit'), resultCard(history[0]));
    };
    if (active) {
      const def = VISIT_TYPES[active.type], done = active.members.filter(m => m.done).length;
      body.appendChild(h('div', { class: 'card visit-booked' },
        h('div', { class: 'visit-kicker' }, icon('clock'), active.stage === 'booked' ? 'Accepted request' : 'Your group is here'),
        h('h3', {}, def.name),
        h('p', { class: 'visit-time' }, `${at(active.start)} - ${fmtClock(active.end % 1440)}`),
        h('p', { class: 'hint' }, active.stage === 'booked' ? `Arrives in about ${fmtWait(active.start - game.totalMinutes())} real time. Prepare the facilities, then let your team take over.` : `${active.members.filter(m => m.checkedIn).length}/${def.size} checked in · ${done}/${def.size} finished. Time left: about ${fmtWait(active.end - game.totalMinutes())}.`),
        h('div', { class: 'visit-needs' }, ...def.needs.map(need => {
          const n = active.members.filter(m => m.activities[need]).length;
          return h('span', { class: 'visit-need ' + (n === def.size ? 'ready' : '') }, icon(n === def.size ? 'check' : 'clock'), `${NEED_NAMES[need]} ${n}/${def.size}`);
        })),
        ...active.members.filter(m => m.snapshot || m.done).map(m => {
          const guest = game.guests.find(g => g.visitId === active.id && g.visitIndex === m.index && !['gone', 'exit'].includes(g.mode));
          const name = m.name || m.snapshot?.name || `Guest ${m.index + 1}`;
          return h('button', { class: 'visit-member', disabled: !guest || m.done, 'aria-label': guest && !m.done ? `Find ${name} in the park` : `${name}, visit finished`, onclick: () => this.hud.watchGuest(guest?.id) },
            m.snapshot ? h('img', { src: portrait(m.snapshot.look, active.id + m.index, { robe: m.checkedIn }), alt: '' }) : icon('check'),
            h('span', {}, name), h('small', {}, m.done ? (m.stars ? `${m.stars} ★ · finished` : 'Could not finish') : 'Find in park'), m.done ? null : icon('camera'));
        }),
        h('p', { class: 'hint' }, `Ticket price agreed: ${fmtMoney(active.entryPrice)} each. Preparation already paid. Bonus up to ${fmtMoney(def.bonus)}, paid automatically.`)));
    } else {
      latestResult();
      body.appendChild(h('div', { class: 'section-title' }, icon('team'), 'New requests'));
      for (const offer of game.visitOffers()) {
        const affordable = game.canAfford(offer.fee), ready = !offer.missing.length;
        body.appendChild(h('article', { class: 'card visit-offer' },
          h('div', { class: 'visit-kicker' }, icon(offer.type === 'ritual' ? 'gus' : 'team'), `${offer.size} guests · one-off visit`),
          h('h3', {}, offer.name), h('p', { class: 'visit-description' }, offer.line),
          h('div', { class: 'visit-needs' }, ...offer.needs.map(n => h('span', { class: 'visit-need' }, NEED_NAMES[n]))),
          h('div', { class: 'visit-account' },
            kv('Tickets if everyone checks in', fmtMoney(v.price * offer.size)),
            kv('Experience bonus, up to', fmtMoney(offer.bonus), 'pos'),
            kv('Preparation, paid now', fmtMoney(offer.fee), 'neg')),
          offer.start !== null ? h('p', { class: 'visit-time' }, icon('clock'), `${at(offer.start)} · in about ${fmtWait(offer.wait)} real time`) : null,
          ...offer.missing.map(reason => h('p', { class: 'visit-missing' }, icon('hammer'), reason)),
          h('p', { class: 'hint' }, 'Bonus per guest: complete the requested activities and leave with 3+ stars.'),
          h('div', { class: 'actions' },
            h('button', { class: 'btn ghost small', onclick: () => { game.declineVisit(offer.id); save(); this.render(); } }, 'Pass'),
            h('button', { class: 'btn primary small', disabled: !ready || !affordable, onclick: () => {
              const r = game.acceptVisit(offer.id);
              if (!r.ok) { toast(this.hud, r.reason); return; }
              save(); Sound.play('complete'); this.render();
              this.hud.toast({ icon: 'team', tone: 'green', title: 'Group visit booked', sub: `${offer.name} · ${at(r.booking.start)}` });
            } }, ready ? (affordable ? 'Accept request' : 'More cash needed') : 'Prepare facilities'))));
      }
    }
    if (active) latestResult();
    if (history.length > 1) body.appendChild(h('div', { class: 'section-title' }, icon('book'), 'Earlier group visits'));
    for (const previous of history.slice(1)) body.appendChild(resultCard(previous));
  }

  reviews(b) {
    const game = this.app.game, v = game.venue;
    const r = game.rating();
    const list = v.reviews.slice(0, 40);
    const dist = [5, 4, 3, 2, 1].map(n => list.filter(x => x.stars === n).length);
    b.appendChild(h('div', { class: 'card row' }, h('div', {}, h('div', { class: 'big-number' }, r ? r.toFixed(1) : '–'), stars(r || 0), h('small', { style: { display: 'block', color: 'var(--muted)', fontWeight: 700, fontSize: '12px', marginTop: '4px' } }, `${v.totals.reviews} reviews`)),
      h('div', { class: 'grow', style: { display: 'grid', gap: '4px' } }, ...dist.map((n, i) => h('div', { class: 'row', style: { gap: '6px', fontSize: '12px', fontWeight: 800 } }, h('span', { style: { width: '12px' } }, 5 - i), h('div', { class: 'bar grow', style: { height: '8px' } }, h('i', { style: { width: (list.length ? n / list.length * 100 : 0) + '%', background: 'var(--sun)' } })))))));
    // what guests talk about
    const counts = {};
    for (const x of list) for (const tg of x.tags) counts[tg] = (counts[tg] || 0) + 1;
    const top = Object.entries(counts).sort((a, c) => c[1] - a[1]);
    const pos = top.filter(([k]) => k.startsWith('+')).slice(0, 4), neg = top.filter(([k]) => k.startsWith('-')).slice(0, 4);
    if (top.length) {
      b.appendChild(h('div', { class: 'section-title' }, 'What guests talk about'));
      b.appendChild(h('div', { class: 'talk' }, ...pos.map(([k, n]) => h('span', { class: 'chip green' }, icon('heart'), `${TAG_LABELS[k] || k} · ${n}`)), ...neg.map(([k, n]) => h('span', { class: 'chip clay' }, icon('info'), `${TAG_LABELS[k] || k} · ${n}`))));
      if (neg[0] && TAG_ADVICE[neg[0][0]]) b.appendChild(h('div', { class: 'insight' }, icon('sparkle'), h('span', {}, h('b', {}, 'Tip: '), TAG_ADVICE[neg[0][0]])));
    }
    b.appendChild(h('div', { class: 'section-title' }, 'Latest'));
    if (!list.length) b.appendChild(h('p', { class: 'hint' }, 'No reviews yet. Happy (and unhappy) guests write them on their way home.'));
    for (const x of list.slice(0, 25)) {
      b.appendChild(h('div', { class: 'review' }, h('div', { class: 'who' }, h('span', { class: 'portrait sm' }, h('img', { src: portrait(x.look, x.id), alt: '' })), h('span', {}, x.name, h('br'), h('small', {}, `${MOTIVES[x.motive]?.short || ''} · day ${x.day}, ${fmtClock(x.minute)}`)), stars(x.stars)), h('p', {}, x.text)));
    }
  }

  prices(b) {
    const app = this.app, game = app.game, v = game.venue;
    b.appendChild(h('div', { class: 'section-title' }, icon('ticket'), 'Entry price'));
    const out = h('div');
    const valEl = h('div', { class: 'big-number' }, fmtMoney(v.price));
    const slider = h('input', { type: 'range', class: 'slider', min: 40, max: 400, step: 5, value: v.price, 'aria-label': 'Entry price', oninput: e => { game.setPrice(+e.target.value); valEl.textContent = fmtMoney(v.price); upd(); } });
    const upd = () => {
      const acc = game.priceOutlook(v.price);
      const words = acc > 0.72 ? 'Most interested people will happily pay this.' : acc > 0.55 ? 'A fair price. Some will find it a bit steep.' : acc > 0.38 ? 'Feels expensive. Many will turn around.' : 'Very expensive. Only a few will come.';
      clear(out).append(h('div', { class: 'bar', style: { height: '10px', margin: '6px 0' } }, h('i', { style: { width: acc * 100 + '%', background: acc > 0.55 ? 'var(--green-2)' : acc > 0.38 ? 'var(--sun)' : 'var(--clay)' } })),
        h('small', { style: { fontWeight: 800, color: 'var(--ink-2)' } }, `About ${Math.round(acc * 10)} in 10 people who come by will buy a ticket. ${words}`));
    };
    upd();
    b.appendChild(h('div', { class: 'card' }, valEl, slider, out, h('p', { class: 'hint', style: { margin: '8px 0 0' } }, `Yesterday ${v.days.length ? v.days[v.days.length - 1].tooPricey : 0} people thought it was too pricey. Better facilities and a higher rating let you charge more.`)));
    b.appendChild(h('div', { class: 'section-title' }, icon('clock'), 'Opening hours'));
    const ch = h('div', { class: 'choice' });
    for (const [id, o] of Object.entries(HOURS)) ch.appendChild(h('button', { class: v.hours === id ? 'on' : '', 'aria-pressed': v.hours === id, onclick: () => { const r = game.setHours(id); if (!r.ok) toast(this.hud, r.reason); else { Sound.play('click'); this.render(); } } }, h('b', {}, o.label), h('small', {}, o.line)));
    b.appendChild(ch);
    b.appendChild(h('p', { class: 'hint' }, `${game.loc.hours} Changes apply from the next opening.`));
  }

  promote(b) {
    const app = this.app, game = app.game, v = game.venue;
    b.appendChild(h('p', { class: 'hint' }, 'Promotion brings more people to your door. It works best when you have the space and a good gus to show them.'));
    for (const m of MARKETING) {
      const running = v.marketing.find(x => x.id === m.id && x.until >= game.day);
      b.appendChild(h('div', { class: 'card' }, h('div', { class: 'row' }, h('span', { class: 'portrait sm', style: { color: 'var(--green)' } }, icon('megaphone')), h('div', { class: 'grow' }, h('b', {}, m.name), h('div', { style: { fontSize: '12px', color: 'var(--muted)', fontWeight: 700 } }, m.line))),
        h('div', { class: 'row', style: { marginTop: '10px' } }, h('span', { class: 'grow', style: { fontSize: '12px', fontWeight: 800, color: 'var(--muted)' } }, running ? `Running until day ${running.until}` : `${m.days} day${m.days > 1 ? 's' : ''}`),
          h('button', { class: 'btn small ' + (running ? '' : 'primary'), disabled: !!running || game.state.cash < m.cost, onclick: () => { const r = game.runMarketing(m.id); if (r.ok) { Sound.play('coin'); this.hud.toast({ icon: 'megaphone', tone: 'green', title: `${m.name} is live!` }); this.render(); } else toast(this.hud, r.reason); } }, running ? 'Running' : fmtMoney(m.cost)))));
    }
    // venue name
    b.appendChild(h('div', { class: 'section-title' }, 'Your sauna'));
    const nameIn = h('input', { value: v.name, maxlength: 28, 'aria-label': 'Venue name' });
    b.appendChild(h('div', { class: 'namefield' }, nameIn, h('button', { class: 'btn small', onclick: () => { if (nameIn.value.trim()) { game.renameVenue(nameIn.value.trim()); Sound.play('click'); this.hud.toast({ icon: 'check', tone: 'green', title: 'Renamed!' }); } } }, 'Rename')));
  }
}

// ————— goals —————
export class GoalsPanel extends Sheet {
  constructor(app, hud) {
    super(app, hud, { title: 'Goals', ic: 'target' });
    this.render();
  }
  render() {
    const b = clear(this.body);
    const game = this.app.game;
    const done = new Set(game.state.goals.done);
    const cur = game.currentGoal();
    b.appendChild(h('p', { class: 'hint' }, 'Goals point the way. Each one comes with a cash bonus.'));
    for (const g of GOALS) {
      const isDone = done.has(g.id);
      b.appendChild(h('div', { class: 'goal' + (isDone ? ' done' : '') + (cur?.id === g.id ? ' cur' : '') }, h('span', { class: 'gi' }, icon(isDone ? 'check' : cur?.id === g.id ? 'target' : 'dot')), h('div', { class: 'grow' }, h('b', {}, g.title), h('small', {}, g.hint)), h('span', { class: 'rw' }, `+${fmtMoney(g.reward)}`)));
    }
  }
}

// ————— empire —————
export class EmpirePanel extends Sheet {
  constructor(app, hud) {
    super(app, hud, { title: 'Your saunas', ic: 'map' });
    this.live = false;
    this.render();
    this.on('dayEnd', () => this.refresh());
  }
  render() {
    const b = clear(this.body);
    const app = this.app, game = app.game, s = game.state;
    const value = game.empireValue();
    const ratings = s.venues.map(v => game.rating(v)).filter(Boolean);
    b.appendChild(h('div', { class: 'stat-grid' },
      h('div', { class: 'stat' }, h('small', {}, 'Empire value'), h('b', {}, fmtMoney(value))),
      h('div', { class: 'stat' }, h('small', {}, 'Average rating'), h('b', {}, ratings.length ? (ratings.reduce((a, x) => a + x, 0) / ratings.length).toFixed(1) + ' ★' : '–'))));
    b.appendChild(h('p', { class: 'hint' }, 'Empire value is your cash plus what your saunas are worth. Saunas you are not looking at keep running on their own.'));
    s.venues.forEach((v, i) => {
      const loc = LOCATIONS[v.offer.locationId];
      const last = v.days[v.days.length - 1];
      const here = i === s.active;
      const r = game.rating(v);
      b.appendChild(h('div', { class: 'card' },
        h('div', { class: 'row' }, h('span', { class: 'portrait sm', style: { color: 'var(--green)' } }, icon(loc.id === 'forest' ? 'leaf' : loc.id === 'beach' ? 'sun' : 'map')),
          h('div', { class: 'grow' }, h('b', { style: { fontFamily: 'var(--display)', fontWeight: 600, fontSize: '18px' } }, v.name), h('div', { style: { fontSize: '12px', fontWeight: 800, color: 'var(--muted)' } }, `${v.offer.name} · ${loc.kicker}`)),
          here ? h('span', { class: 'chip green' }, 'You are here') : h('button', { class: 'btn tiny primary', onclick: () => { Sound.play('click'); this.hud.closePanel(true); game.switchVenue(i); } }, 'Visit', icon('arrowRight'))),
        h('div', { class: 'chips', style: { marginBottom: 0 } },
          h('span', { class: 'chip sun' }, icon('star'), r ? r.toFixed(1) : '–'),
          h('span', { class: 'chip' }, game.standing(v).name),
          last ? h('span', { class: 'chip' }, `${last.guests} guests yesterday`) : null,
          last ? h('span', { class: 'chip ' + (last.profit >= 0 ? 'green' : 'clay') }, `${fmtMoney(last.profit, { sign: true })}/day`) : null)));
    });
    const can = game.canExpand();
    b.appendChild(h('div', { class: 'section-title' }, icon('plus'), 'Grow your empire'));
    b.appendChild(h('div', { class: 'card soft' },
      h('b', {}, can ? 'Open a new sauna' : 'Open a second sauna'),
      h('p', { class: 'hint', style: { margin: '6px 0 10px' } }, can ? 'Pick a new plot, give it a name and hire its first gus master. You pay the plot\'s deposit plus 6,000 kr to set it up.' : 'When one of your saunas becomes a Local favourite, people will trust your name in a new place.'),
      h('button', { class: 'btn small ' + (can ? 'sun' : ''), disabled: !can, onclick: () => { Sound.play('click'); this.hud.closePanel(true); app.startExpansion(); } }, icon(can ? 'map' : 'lock'), can ? 'Find a new plot' : 'Locked')));
  }
}

export { tierChip };
