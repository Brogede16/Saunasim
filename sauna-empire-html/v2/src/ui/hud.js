// The in-game interface: a calm top bar, a four-button dock, toasts, context cards and the coach.
// Everything else lives behind those buttons.
import { h, icon, clear, stars, esc, isPhone, swipeDown, haptic } from './dom.js';
import { bus } from '../core/events.js';
import { fmtMoney, fmtClock, DAYS, DAYS_SHORT, clamp } from '../core/util.js';
import { fmtWait,fmtCountdown } from '../core/clock.js';
import {seasonAt} from '../core/seasons.js';
import { BUILDINGS, buildingName, levelInfo, STANDINGS } from '../data/buildings.js';
import { BUILDING_MODULES, moduleUpkeep } from '../data/building-modules.js';
import { showDevelopment } from './development.js';
import { MOTIVES, ACTIVITY_WORDS, GOALS } from '../data/text.js';
import { buildingThumb, portrait } from './thumbs.js';
import { Sound } from '../core/audio.js';
import { VISIT_TYPES } from '../sim/visits.js';
import { BuildBar, GusPanel, TeamPanel, BusinessPanel, GoalsPanel, EmpirePanel } from './panels.js';
import { showDaySummary, showReveal, showPauseMenu, showCampaignComplete, confirmDialog, queueModal, modalOpen } from './modals.js';

export class HUD {
  constructor(app) {
    this.app = app;
    this.root = h('div', { class: 'hud' });
    app.ui.appendChild(this.root);
    this.panel = null;
    this.ctx = null;
    this.toastQueue = [];
    this.lastToast = 0;
    this.unsub = [];
    this.pending = new Set();
    this.build();
    this.bind();
    this.refreshT = 0;
  }

  destroy() {
    for (const u of this.unsub) u();
    for (const timer of this.pending) clearTimeout(timer);
    this.pending.clear();
    this.closePanel(true);
    this.app.placement.stop();
    this.root.remove();
  }

  build() {
    const app = this.app;
    // top left: menu + venue + goal
    this.menuBtn = h('button', { class: 'iconbtn menu-btn', 'aria-label': 'Menu', onclick: () => { Sound.play('click'); showPauseMenu(app); } }, icon('menu'));
    this.venueName = h('span', { class: 'name' });
    this.venueTime = h('span', { class: 'time' });
    this.venuePhase = h('span', { class: 'phase' });
    this.dayIcon = h('span', { class: 'bub' }, icon('sun'));
    const venuePill = h('button', { class: 'pill venue-pill', onclick: () => this.togglePanel('empire') }, this.dayIcon, h('span', { class: 'stack' }, this.venueName, h('span', { class: 'time' }, this.venueTime, this.venuePhase)));
    this.goalText = h('span');
    this.goalPill = h('button', { class: 'pill goal-pill', onclick: () => this.openPanel('goals') }, h('span', { class: 'bub' }, icon('target')), h('span', { class: 'gt' }, h('small', {}, 'Next goal'), this.goalText));
    this.root.appendChild(h('div', { class: 'hud-tl' }, h('div', { class: 'row', style: { gap: '8px' } }, this.menuBtn, venuePill), this.goalPill));
    // top right: cash + rating
    this.cashText = h('span');
    this.cashPill = h('button', { class: 'pill cash-pill', onclick: () => this.openPanel('business', 'today') }, h('span', { class: 'bub' }, icon('coin')), h('span', { class: 'metric-stack' }, h('small', {}, 'Cash'), this.cashText));
    this.rateText = h('span');
    this.rateSmall = h('small');
    this.ratePill = h('button', { class: 'pill rate-pill', onclick: () => this.openPanel('business', 'reviews') }, h('span', { class: 'bub' }, icon('star')), this.rateText, this.rateSmall);
    this.workText=h('span');
    this.workPill=h('button',{class:'pill work-pill hidden',onclick:()=>{
      const next=this.app.game.venue.buildings.filter(b=>!b.built||b.upgrading).sort((a,b)=>a.progress-b.progress)[0];
      if(next)this.select({kind:'building',ref:next});
    }},h('span',{class:'bub'},icon('hammer')),this.workText);
    this.root.appendChild(h('div', { class: 'hud-tr' }, this.cashPill, this.ratePill,this.workPill));
    // dock
    const dockBtn = (id, label, ic) => {
      const b = h('button', { 'data-id': id, onclick: () => { Sound.play('click'); if (id === 'build') this.toggleBuild(); else this.togglePanel(id); } }, icon(ic), h('span', { class: 'lbl' }, label));
      b.badge = h('span', { class: 'badge-dot hidden' });
      b.appendChild(b.badge);
      return b;
    };
    this.dockBtns = { build: dockBtn('build', 'Build', 'hammer'), gus: dockBtn('gus', 'Gus', 'gus'), team: dockBtn('team', 'Team', 'team'), business: dockBtn('business', 'Business', 'business') };
    this.dock = h('nav', { class: 'dock', 'aria-label': 'Main' }, ...Object.values(this.dockBtns));
    this.root.appendChild(this.dock);
    this.toasts = h('div', { class: 'toasts', 'aria-live': 'polite' });
    this.root.appendChild(this.toasts);
    // while the doors are closed, say when they open (a real-time night is long)
    this.nightTitle = h('b');
    this.nightSub = h('small');
    this.nightNote = h('div', { class: 'night-note hidden', role: 'status' }, h('span', { class: 'ti' }, icon('moon')), h('div', {}, this.nightTitle, this.nightSub));
    this.root.appendChild(this.nightNote);
  }

  bind() {
    const on = (e, f) => this.unsub.push(bus.on(e, f));
    const app = this.app;
    const later = (fn, ms) => {
      const game = app.game, venueId = game.venue.id;
      const timer = setTimeout(() => {
        this.pending.delete(timer);
        if (app.hud === this && app.game === game && game.venue.id === venueId)
          queueModal(() => { if (app.hud === this && app.game === game && game.venue.id === venueId) fn(); });
      }, ms);
      this.pending.add(timer);
    };
    on('visitArrived', ({ booking, venueId }) => {
      if (venueId !== app.game.venue.id) return;
      this.toast({ icon: 'team', tone: 'green', title: VISIT_TYPES[booking.type].name + ' has arrived', sub: 'Your team is welcoming the group.', onclick: () => this.openPanel('business', 'visits') });
    });
    on('visitEnd', ({ booking, venueId, venueName }) => {
      this.toast({ icon: 'team', tone: booking.result.bonus ? 'green' : 'clay', title: `${VISIT_TYPES[booking.type].name}: ${booking.result.satisfied}/${booking.members.length} satisfied`, sub: `${venueName} · ${fmtMoney(booking.result.bonus)} experience bonus`, onclick: () => {
        const i = app.game.state.venues.findIndex(v => v.id === venueId);
        if (i < 0) return;
        app.game.switchVenue(i); this.openPanel('business', 'visits');
      } });
    });
    on('review', r => {
      this.unseenReviews = (this.unseenReviews || 0) + 1;
      // bad news gets through sooner, but never as a flood (e.g. at closing time)
      const since = performance.now() - (this.lastReviewToast || 0);
      if (!modalOpen() && (since > 9000 || (r.stars <= 2 && since > 3500))) {
        this.lastReviewToast = performance.now();
        this.toast({ icon: 'star', tone: r.stars >= 4 ? 'sun' : r.stars <= 2 ? 'clay' : '', title: h('span', {}, stars(r.stars), ' ', r.name.split(' ')[0]), sub: `“${r.text.length > 70 ? r.text.slice(0, 68) + '…' : r.text}”`, onclick: () => this.openPanel('business', 'reviews') });
        Sound.play('review');
      }
    });
    on('built', ({ b, upgrade, moduleId }) => {
      const def = BUILDINGS[b.type];
      if (def.build > 0 || upgrade) { this.toast({ icon: 'check', tone: 'green', title: upgrade ? `${def.name} upgraded` : `${def.name} is ready`, sub: moduleId ? BUILDING_MODULES[moduleId].name+' is ready' : upgrade ? def.levels[b.level - 1]?.label : 'Guests can use it now.' }); Sound.play('complete'); haptic(14); }
    });
    on('placed', () => { this.refreshDock(); });
    on('gusAnnounce', ({ program, slot }) => {
      this.toast({ icon: 'gus', tone: 'sun', title: `Gus soon: ${program.name}`, sub: `Starts at ${fmtClock(slot.t)}. Tap to watch.`, onclick: () => this.watchSauna(slot.saunaId) });
    });
    on('gusStart', ({ fac }) => { if (this.isNear(fac.b)) Sound.play('gus'); });
    on('goal', g => {
      this.toast({ icon: 'target', tone: 'green', title: `Goal reached: ${g.title}`, sub: `+${fmtMoney(g.reward)} bonus` });
      Sound.play('goal');
      haptic([12, 60, 18]);
      this.goalPill.classList.remove('flash'); void this.goalPill.offsetWidth; this.goalPill.classList.add('flash');
    });
    on('turnedAway', () => {
      if (performance.now() - (this.lastFull || 0) < 25000) return;
      this.lastFull = performance.now();
      this.toast({ icon: 'door', tone: 'clay', title: 'Full! A guest had to leave.', sub: 'You are out of lockers. A Changing House adds more.', onclick: () => this.toggleBuild('service') });
    });
    on('doorsOpen', () => { this.toast({ icon: 'sun', tone: 'sun', title: 'Doors open!', sub: `${DAYS[app.game.dow()]}, day ${app.game.day}` }); Sound.play('morning'); });
    on('doorsClose', () => { this.toast({ icon: 'moon', title: 'Closing time', sub: 'The last guests are heading home.' }); });
    on('dayEnd', rec => { Sound.play('night'); later(() => showDaySummary(app, rec), 600); });
    on('reveal', e => { later(() => showReveal(app, e), 400); });
    on('masterLevel', ({ master, craft }) => this.toast({ icon: 'sparkle', tone: 'green', title: `${master.name} got better`, sub: `${{ heat: 'Heat', aroma: 'Aroma', perf: 'Performance' }[craft]} craft is now ${master[craft]}.` }));
    on('fx', e => { if (e.type === 'splash' && Math.random() < 0.5 && this.isNear({ x: e.x, z: e.z })) Sound.play('splash'); });
    on('money', e => { if (e.kind !== 'entry' && Math.random() < 0.3) Sound.play('coin'); });
    on('layout', () => { if (this.ctx?.kind === 'building' && !app.game.venue.buildings.includes(this.ctx.ref)) this.select(null); });
    on('venueChanged', () => { this.select(null); this.closePanel(true); this.closeBuild(); this.unseenReviews = 0; });
  }

  isNear(p) {
    const r = this.app.rig;
    return Math.hypot(p.x - r.target.x, p.z - r.target.z) < r.cur.dist * 0.6;
  }

  // ————— toasts —————
  toast({ icon: ic = 'info', tone = '', title, sub, onclick }) {
    const el = h('div', { class: 'toast', onclick: () => { onclick?.(); dismiss(); } }, h('span', { class: 'ti ' + tone }, icon(ic)), h('div', {}, h('div', {}, title), sub ? h('small', {}, sub) : null));
    if (onclick) el.style.cursor = 'pointer';
    this.toasts.appendChild(el);
    while (this.toasts.children.length > (isPhone() ? 2 : 3)) this.toasts.firstChild.remove();
    const dismiss = () => { el.classList.add('out'); setTimeout(() => el.remove(), 350); };
    setTimeout(dismiss, 4600);
  }

  // ————— camera helpers —————
  watchSauna(id) {
    const b = this.app.game.venue.buildings.find(q => q.id === id);
    if (!b) return;
    this.closePanel();
    this.app.rig.flyTo({ x: b.x, z: b.z + 2, dist: 34 }, 1.4);
  }

  watchGuest(id) {
    const g = this.app.game.guests.find(g => g.id === id && !['gone', 'exit'].includes(g.mode));
    if (!g) return;
    this.closePanel(true);
    if (g.mode === 'inside' && g.fac?.kind === 'sauna') {
      this.app.lookInside(g.fac.b.id);
    } else {
      this.app.rig.flyTo({ x: g.x, z: g.z, dist: 23 }, 1.15);
    }
    this.select({ kind: 'guest', ref: g });
  }

  watchNextGus() {
    const slot = this.nextSlot();
    if (slot) this.watchSauna(slot.saunaId);
    else this.openPanel('gus');
  }

  nextSlot() {
    const g = this.app.game;
    if (g.schedule.day !== g.day) return null;
    return g.schedule.slots.find(s => s.state === 'running') || g.schedule.slots.find(s => s.state !== 'done');
  }

  // ————— panels —————
  togglePanel(id, tab) {
    if (this.panel?.id === id) this.closePanel();
    else this.openPanel(id, tab);
  }

  openPanel(id, tab) {
    const app = this.app;
    if(this.panel?.hasDraftChanges?.() && this.panel.id!==id) {
      confirmDialog(app,{title:'Discard programme changes?',text:'Save your programme before switching panels to keep these changes.',ok:'Discard changes',danger:true},()=>{this.panel.editing=null;this.openPanel(id,tab);});
      return;
    }
    if (this.buildBar) this.closeBuild();
    // phones show one thing at the bottom at a time
    if (isPhone() && this.ctx) this.select(null);
    if (this.panel?.id === id) { if (tab) this.panel.setTab(tab); return; }
    this.closePanel(true);
    const Cls = { gus: GusPanel, team: TeamPanel, business: BusinessPanel, goals: GoalsPanel, empire: EmpirePanel }[id];
    if (!Cls) return;
    this.panel = new Cls(app, this, tab);
    this.panel.id = id;
    this.root.appendChild(this.panel.el);
    Sound.play('open');
    if (id === 'business' && (!tab || tab === 'reviews')) this.unseenReviews = 0;
    this.refreshDock();
    bus.emit('panelOpen', id);
  }

  closePanel(instant = false) {
    if (!this.panel) return;
    if(!instant && this.panel.hasDraftChanges?.()) {
      confirmDialog(this.app,{title:'Discard programme changes?',text:'Your saved programme will stay as it was.',ok:'Discard changes',danger:true},()=>{this.panel.editing=null;this.closePanel();});
      return;
    }
    const p = this.panel;
    this.panel = null;
    p.destroy?.();
    if (instant) p.el.remove();
    else { p.el.classList.add('out'); setTimeout(() => p.el.remove(), 220); Sound.play('close'); }
    this.refreshDock();
  }

  toggleBuild(cat) {
    if(this.panel?.hasDraftChanges?.()) {
      confirmDialog(this.app,{title:'Discard programme changes?',text:'Save your programme before opening the building catalogue to keep these changes.',ok:'Discard changes',danger:true},()=>{this.panel.editing=null;this.toggleBuild(cat);});
      return;
    }
    if (this.buildBar && !cat) { this.closeBuild(); return; }
    this.closePanel(true);
    this.select(null);
    if (this.buildBar) { if (cat) this.buildBar.setCat(cat); return; }
    this.buildBar = new BuildBar(this.app, this, cat);
    this.root.appendChild(this.buildBar.el);
    Sound.play('open');
    this.refreshDock();
    bus.emit('panelOpen', 'build');
  }

  closeBuild() {
    if (!this.buildBar) return;
    this.app.placement.stop();
    this.buildBar.destroy();
    this.buildBar = null;
    this.refreshDock();
  }

  refreshDock() {
    for (const [id, b] of Object.entries(this.dockBtns)) {
      const selected = (id === 'build' && !!this.buildBar) || this.panel?.id === id;
      b.classList.toggle('on', selected);
      b.setAttribute('aria-pressed', String(selected));
    }
    const app = this.app, g = app.game;
    if (!g) return;
    const setBadge = (id, n) => { const b = this.dockBtns[id].badge; b.classList.toggle('hidden', !n); b.textContent = n === true ? '!' : n; };
    setBadge('business', this.unseenReviews ? Math.min(9, this.unseenReviews) : 0);
    const unproven = g.venue.programs.some(p => !p.proven);
    const nothing = g.venue.programs.every(p => p.sessions === 0) || !g.venue.staff.some(s => s.role === 'master');
    setBadge('gus', nothing ? true : 0);
    setBadge('team', !g.venue.staff.some(s => s.role === 'master') ? true : 0);
    void unproven;
  }

  // ————— selection & context cards —————
  select(sel) {
    const app = this.app;
    app.world.select(sel);
    if (this.ctxEl) { this.ctxEl.remove(); this.ctxEl = null; }
    this.ctx = sel;
    if (!sel) return;
    if (isPhone()) this.closePanel(true);
    if (this.buildBar && !app.placement.active) this.closeBuild();
    const el = this.ctxEl = h('div', { class: 'ctx', onpointerdown: () => { this.ctxPress = performance.now(); }, onpointerenter: e => { if (e.pointerType === 'mouse') this.ctxHover = true; }, onpointerleave: () => { this.ctxHover = false; } });
    this.ctxHover = false;
    // the grab bar lives outside the redrawn content so a drag survives a refresh
    this.ctxBody = h('div');
    const grab = h('div', { class: 'grab', 'aria-hidden': 'true' });
    el.append(grab, this.ctxBody);
    swipeDown(el, grab, () => { if (this.ctxEl === el) this.select(null); });
    this.root.appendChild(el);
    this.renderCtx();
    Sound.play('click');
    bus.emit('selected', sel);
  }

  renderCtx() {
    const sel = this.ctx, live = this.ctxBody, app = this.app, game = app.game;
    if (!sel || !live || !this.ctxEl) return;
    // draw into a spare node and only swap it in when something visible changed, so the
    // buttons a player is reaching for are not replaced every refresh
    const el = h('div');
    const close = h('button', { class: 'iconbtn close', 'aria-label': 'Close', onclick: () => this.select(null) }, icon('close'));
    if (sel.kind === 'building') {
      const b = sel.ref, def = BUILDINGS[b.type];
      const info = levelInfo(def, b.level);
      const f = game.facilities.get(b.id);
      const lv = def.levels.length > 1 ? `Level ${b.level} of ${def.levels.length}` : def.cat === 'decor' ? 'Decoration' : '';
      el.appendChild(h('div', { class: 'ctx-head' }, h('img', { class: 'th', src: buildingThumb(b.type,b.level,b.modules||[]), alt: '' }), h('div', {}, h('h3', {}, buildingName(b)), h('small', {}, lv)), close));
      const stats = [];
      if (!b.built) stats.push(h('span', { class: 'chip sun','data-construction-timer':true }, icon('hammer'), `Being built · ${fmtCountdown(b.progress)}`));
      if (b.upgrading) stats.push(h('span', { class: 'chip sun','data-construction-timer':true }, icon('up'), `Upgrading · ${fmtCountdown(b.progress)}`));
      for(const id of b.modules||[])stats.push(h('span',{class:'chip green'},BUILDING_MODULES[id]?.name||id));
      if(b.upgradeModule)stats.push(h('span',{class:'chip sun'},'Adding '+BUILDING_MODULES[b.upgradeModule].name));
      if (def.kind === 'sauna') stats.push(h('span', { class: 'chip green' }, icon('user'), `${f ? f.inside.size : 0}/${info.seats} seats`));
      if (def.lockers) stats.push(h('span', { class: 'chip green' }, icon('door'), `${info.lockers} lockers`));
      if (f?.visible) stats.push(h('span', { class: 'chip green' }, icon('user'), `${f.slots.filter(Boolean).length}/${f.slots.length} in use`));
      if (f) stats.push(h('span', { class: 'chip' }, `${f.usedToday} visits today`));
      if (def.spend) stats.push(h('span', { class: 'chip sun' }, icon('coin'), `~${info.spend} kr per guest`));
      if (f?.queue?.length) stats.push(h('span', { class: 'chip clay' }, `${f.queue.length} waiting`));
      if (def.kind === 'sauna' && game.schedule.day === game.day) {
        const next = game.schedule.slots.find(s => s.saunaId === b.id && s.state !== 'done');
        const p = next && game.venue.programs.find(q => q.id === next.programId);
        if (p) stats.push(h('span', { class: 'chip sky' }, icon('gus'), `${next.state === 'running' ? 'Gus now' : 'Gus ' + fmtClock(next.t)}: ${p.name}`));
      }
      el.appendChild(h('div', { class: 'chips' }, ...stats));
      el.appendChild(h('p', {}, def.desc));
      if (def.upkeep) el.appendChild(h('div', { class: 'hint upkeep-note' }, 'Daily upkeep · ' + fmtMoney(Math.round(def.upkeep * 1.5 * (1 + 0.25 * (b.level - 1)) + moduleUpkeep(b)))));
      const actions = h('div', { class: 'actions' });
      const rush=game.rushQuote(b.id);
      if(rush.ok){
        el.appendChild(h('p',{class:'hint'},'Construction continues while you are away. Finishing early uses game cash and does not change the shared clock.'));
        actions.appendChild(h('button',{class:'btn small',disabled:game.state.cash<rush.cost,onclick:()=>{
          confirmDialog(app,{title:'Finish this job now?',text:`Spend ${fmtMoney(rush.cost)} in game cash. Other building jobs and the world clock stay on schedule.`,ok:'Finish now'},()=>{
            const result=game.rushConstruction(b.id);
            if(result.ok){Sound.play('build');this.renderCtx();}
            else this.toast({icon:'info',title:result.reason});
          });
        }},icon('hammer'),'Finish now',h('span',{class:'price'},fmtMoney(rush.cost))));
      }
      const next = def.levels[b.level];
      if (next && b.built && !b.upgrading) {
        el.appendChild(h('div', { class: 'upgrade-summary' }, h('b', {}, 'Next: ' + next.label), h('small', {}, next.note || 'Improve this facility'), game.state.cash < next.cost ? h('small', { class: 'funding-gap' }, 'Need ' + fmtMoney(next.cost - game.state.cash) + ' more') : null));
        actions.appendChild(h('button', { class: 'btn small primary', disabled: game.state.cash < next.cost, onclick: () => { const r = game.upgrade(b.id); if (r.ok) { Sound.play('build'); this.renderCtx(); } else this.toast({ icon: 'info', title: r.reason }); } }, icon('up'), `${next.label}`, h('span', { class: 'price' }, fmtMoney(next.cost))));
      }
      if (!def.fixed) actions.appendChild(h('button', { class: 'btn small', onclick: () => { this.select(null); this.toggleBuild(); this.buildBar?.startMove(b.id); } }, icon('move'), 'Move'));
      else actions.appendChild(h('button', { class: 'btn small', onclick: () => { this.select(null); this.toggleBuild(); this.buildBar?.startMove(b.id); } }, icon('move'), 'Move'));
      if (!def.fixed) {
        actions.appendChild(h('button', { class: 'btn small danger', onclick: () => {
          confirmDialog(app, { title: `Remove ${def.name}?`, text: `You get about half of what you spent back.`, ok: 'Remove', danger: true }, () => {
            const r = game.remove(b.id);
            if (r.ok) { this.select(null); this.toast({ icon: 'trash', title: `${def.name} removed`, sub: `+${fmtMoney(r.refund)} back` }); }
            else this.toast({ icon: 'info', tone: 'clay', title: r.reason });
          });
        } }, icon('trash')));
      }
      if(def.kind==='sauna')actions.appendChild(h('button',{class:'btn small primary',onclick:()=>showDevelopment(app,b.id)},icon('up'),'Develop'));
      if (def.kind === 'sauna') actions.appendChild(h('button', { class: 'btn small', onclick: () => this.openPanel('gus') }, icon('gus'), 'Gus'));
      if(def.kind==='sauna' && b.built && !b.upgrading) actions.appendChild(h('button',{class:'btn small primary',onclick:()=>this.app.lookInside(b.id)},icon('eye'),'Look inside'));
      el.appendChild(actions);
    } else if (sel.kind === 'guest') {
      const g = sel.ref;
      const mood = clamp(g.sat, 0, 100);
      const act = g.mode === 'exit' ? 'leaving' : g.mode === 'queue' ? 'queue' : g.dest?.purpose === 'gus' ? (g.mode === 'inside' ? 'gus' : 'gusWait') : g.dest?.purpose === 'cool' && g.inWater ? 'dip' : g.dest?.purpose === 'checkin' && g.mode === 'walk' ? 'arriving' : (g.dest?.purpose || 'walking');
      el.appendChild(h('div', { class: 'ctx-head' }, h('div', { class: 'portrait' }, h('img', { src: portrait(g.look, g.id, { robe: g.robe }), alt: '' })), h('div', {}, h('h3', {}, g.name), h('small', {}, `${g.age} · ${g.visitId ? VISIT_TYPES[this.app.game.visitMember(g)?.b.type]?.name || 'Group guest' : MOTIVES[g.motive].label}`)), close));
      el.appendChild(h('div', { class: 'quote' }, g.thought ? `“${g.thought}”` : `“${MOTIVES[g.motive].line}”`));
      el.appendChild(h('div', { class: 'mood', style: { marginTop: '10px' } }, 'Mood', h('div', { class: 'bar' }, h('i', { style: { width: mood + '%' } }))));
      const good = g.notes.filter(n => n.w > 0).slice(-2).map(n => noteLine(n, game));
      const bad = g.notes.filter(n => n.w < 0).slice(-1).map(n => noteLine(n, game));
      el.appendChild(h('div', { class: 'chips' }, h('span', { class: 'chip' }, ACTIVITY_WORDS[act] || 'Walking'), g.paid ? h('span', { class: 'chip sun' }, `Paid ${fmtMoney(g.paid)}`) : null));
      if (good.length || bad.length) el.appendChild(h('div', {}, ...good.map(t => h('div', { class: 'reason good' }, icon('heart'), t)), ...bad.map(t => h('div', { class: 'reason bad' }, icon('info'), t))));
    } else if (sel.kind === 'staff') {
      const a = sel.ref, st = a.staff;
      const role = st.role === 'master' ? `Gus master · ${st.style}` : st.role === 'host' ? 'Host' : 'Caretaker';
      el.appendChild(h('div', { class: 'ctx-head' }, h('div', { class: 'portrait' }, h('img', { src: portrait(st.look, st.id), alt: '' })), h('div', {}, h('h3', {}, st.name), h('small', {}, role)), close));
      el.appendChild(h('p', {}, st.quirk));
      if (st.role === 'master') el.appendChild(h('div', { class: 'chips' }, h('span', { class: 'chip green' }, `${st.sessionsToday || 0} gus today`), a.task ? h('span', { class: 'chip sun' }, 'Heading to a gus') : h('span', { class: 'chip' }, 'Taking a breather')));
      el.appendChild(h('div', { class: 'actions' }, h('button', { class: 'btn small', onclick: () => this.openPanel('team') }, icon('team'), 'Team')));
    } else if (sel.kind === 'tree') {
      el.appendChild(h('div', { class: 'ctx-head' }, h('div', { class: 'portrait', style: { color: 'var(--green)' } }, icon('leaf')), h('div', {}, h('h3', {}, 'A tree on your plot'), h('small', {}, 'Trees give shade and feel lovely')), close));
      el.appendChild(h('p', {}, 'Clear it if you need the space for a building. You can always plant new trees from Build › Nature.'));
      el.appendChild(h('div', { class: 'actions' }, h('button', { class: 'btn small', onclick: () => {
        const r = game.clearTree(sel.ref.id);
        if (r.ok) { Sound.play('chop'); this.select(null); } else this.toast({ icon: 'info', tone: 'clay', title: r.reason });
      } }, icon('axe'), 'Clear tree', h('span', { class: 'price' }, '150 kr'))));
    }
    if (el.innerHTML !== live.innerHTML) live.replaceChildren(...el.childNodes);
  }

  // ————— update —————
  update(dt) {
    const app = this.app, game = app.game;
    if (!game) return;
    const campaign = game.state.campaign;
    if (campaign && !campaign.announced && !modalOpen()) {
      campaign.announced = true;
      queueModal(() => showCampaignComplete(this.app));
    }
    const v = game.venue;
    // pills
    const jobs=v.buildings.filter(b=>!b.built||b.upgrading).sort((a,b)=>a.progress-b.progress);
    this.workPill.classList.toggle('hidden',!jobs.length);
    if(jobs.length){
      const work=`${jobs.length} ${jobs.length===1?'job':'jobs'} · ${fmtCountdown(jobs[0].progress)}`;
      if(this.workText.textContent!==work)this.workText.textContent=work;
      this.workPill.setAttribute('aria-label',`Building work: ${work}. View the next job.`);
    }
    const name = v.name;
    if (this.venueName.textContent !== name) this.venueName.textContent = name;
    const season=seasonAt(game.day);
    const t = `Day ${game.day} · ${isPhone()?'':season.name+' · '}${DAYS_SHORT[game.dow()]} ${fmtClock(game.minute)}`;
    this.venueTime.title=season.name;
    if (this.venueTime.firstChild?.textContent !== t) { this.venueTime.firstChild ? (this.venueTime.firstChild.textContent = t) : this.venueTime.appendChild(document.createTextNode(t)); }
    const ph = game.phase();
    // in real time a night is long, so say when the doors open, in real minutes
    const phText = ph === 'open' ? 'Open' : ph === 'closing' ? 'Closing' : `Opens in ${fmtWait(game.untilOpen())}`;
    if (this.venuePhase.textContent !== phText) { this.venuePhase.textContent = phText; this.venuePhase.classList.toggle('closed', ph !== 'open'); }
    const closed = ph === 'night' || ph === 'prep';
    const covered = this.ctxEl || app.placement.active || (isPhone() && (this.panel || this.buildBar)) || (app.coach?.el && app.coach.el.style.display !== 'none');
    this.nightNote.classList.toggle('hidden', !closed || !!covered);
    if (closed) {
      const title = ph === 'prep' ? 'Opening soon' : 'Closed for the night';
      const sub = `Doors open at ${fmtClock(game.hours.open * 60)}, in ${fmtWait(game.untilOpen())}.`;
      if (this.nightTitle.textContent !== title) this.nightTitle.textContent = title;
      if (this.nightSub.textContent !== sub) this.nightSub.textContent = sub;
    }
    const night = game.minute < season.sunrise * 60 || game.minute > season.sunset * 60;
    if (this.isNight !== night) { this.isNight = night; clear(this.dayIcon).appendChild(icon(night ? 'moon' : 'sun')); }
    const cash = Math.round(game.state.cash);
    if (cash !== this.lastCash) {
      this.lastCash = cash;
      this.cashText.textContent = fmtMoney(cash);
      this.cashPill.setAttribute('aria-label', 'Cash: ' + fmtMoney(cash) + '. Open business accounts.');
      this.cashPill.classList.toggle('neg', cash < 0);
    }
    const r = game.rating();
    const rt = r ? r.toFixed(1) : '–';
    if (this.rateText.textContent !== rt) this.rateText.textContent = rt;
    this.ratePill.setAttribute('aria-label', r ? 'Guest rating: ' + rt + ' out of 5. Open reviews.' : 'No guest rating yet. Open reviews.');
    const st = game.standing().name;
    if (this.rateSmall.textContent !== st) this.rateSmall.textContent = st;
    const goal = game.currentGoal();
    const gt = goal ? goal.title : 'All goals done. Legendary!';
    if (this.goalText.textContent !== gt) this.goalText.textContent = gt;
    // the Gus button doubles as a clock for the next session
    const slot = this.nextSlot();
    const gb = this.dockBtns.gus;
    const label = slot && (ph === 'open' || ph === 'prep') ? (slot.state === 'running' ? 'Gus now' : 'Gus ' + fmtClock(slot.t)) : 'Gus';
    const lbl = gb.querySelector('.lbl');
    if (lbl.textContent !== label) lbl.textContent = label;
    gb.classList.toggle('live', slot?.state === 'running');
    // periodic refresh
    this.refreshT -= dt;
    if (this.refreshT <= 0) {
      this.refreshT = 0.6;
      this.refreshDock();
      this.liveT = (this.liveT || 0) + 1;
      if (this.panel?.live && this.liveT % 2 === 0 && !this.panel.hover) this.panel.refresh();
      // never redraw the card under a finger: it would swallow the tap
      if (this.ctx && (this.ctx.kind === 'guest' || this.ctx.kind === 'building' || this.ctx.kind === 'staff') && !this.ctxHover && performance.now() - (this.ctxPress || 0) > 700) {
        if (this.ctx.kind === 'guest' && this.ctx.ref.mode === 'gone') this.select(null);
        else this.renderCtx();
      }
      this.buildBar?.refresh();
    }
  }
}

function noteLine(n, game) {
  const map = {
    gus_great: `Loved the gus${n.ctx.p ? ': ' + n.ctx.p : ''}`, gus_good: 'Enjoyed the gus', natural_dip: `The dip in the ${game.loc.waterWord}`, cool: 'A good cold plunge', rest: 'A nice place to rest',
    social: 'Good company', premium: 'Felt a bit luxurious', sauna: 'Good sauna heat', treat: 'Tasty snacks', value: 'Good value', atmosphere: 'Beautiful place', clean: 'Spotless',
    gus_bad: 'The gus felt messy', gus_full: 'Missed a full gus', no_gus: 'Hoped for a gus', queue_sauna: 'Waited for the sauna', queue_cool: 'Waited to cool off', no_cool: 'Nowhere to cool off',
    no_rest: 'Nowhere to rest', crowded: 'Too crowded', pricey: 'A bit pricey', dirty: 'Not very clean', queue_entry: 'Long wait at the door', bored: 'Not much to do',
  };
  return map[n.key] || n.key;
}

export { noteLine };
