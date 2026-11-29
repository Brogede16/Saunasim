// Modal cards: end of day, gus reveal, menu, settings and confirmations.
import { h, icon, clear, stars, swipeDown } from './dom.js';
import { fmtMoney, DAYS } from '../core/util.js';
import { fmtAway, fmtGameSpan } from '../core/clock.js';
import { STANDINGS, BUILDINGS } from '../data/buildings.js';
import { dayAdvice } from './advice.js';
import { TIER_ORDER } from '../data/gus.js';
import { Sound } from '../core/audio.js';
import { portrait } from './thumbs.js';

let current = null;
const queue = [];

// Story moments (day summary, reveals) wait their turn instead of replacing each other.
export function queueModal(fn) {
  if (current) queue.push(fn);
  else fn();
}

// On phones a modal rises from the bottom like a sheet (and can be pulled down);
// celebrations stay centred.
export function modal(app, content, { onClose, dismissable = true, cls = '', center = false } = {}) {
  const previousFocus = document.activeElement;
  closeModal(true);
  const grab = dismissable && !center ? h('div', { class: 'grab', style: { margin: '-14px -20px 4px' }, 'aria-hidden': 'true' }) : null;
  const box = h('div', { class: 'modal ' + cls, role: 'dialog', 'aria-modal': 'true', tabindex: '-1' }, grab, content);
  const wrap = h('div', { class: 'modal-wrap' + (center ? ' center' : ''), onclick: e => { if (e.target === wrap && dismissable) closeModal(); } }, box);
  if (grab) swipeDown(box, grab, () => { if (current?.wrap === wrap) closeModal(); });
  app.ui.appendChild(wrap);
  const heading = box.querySelector('h1, h2, h3');
  if (heading) { heading.id ||= 'dialog-title-' + Math.random().toString(36).slice(2,9); box.setAttribute('aria-labelledby', heading.id); }
  const focusable = () => [...box.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex="0"]')].filter(el => el.getClientRects().length > 0);
  const onKey = e => {
    if (current?.wrap !== wrap) return;
    if (e.key === 'Escape' && dismissable) { e.preventDefault(); e.stopImmediatePropagation(); closeModal(); return; }
    if (e.key !== 'Tab') return;
    const list = focusable(), first = list[0] || box, last = list[list.length - 1] || box;
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box || !box.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !box.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
  };
  current = { wrap, onClose, onKey, previousFocus };
  document.addEventListener('keydown', onKey, true);
  requestAnimationFrame(() => { if (current?.wrap === wrap) box.focus({ preventScroll: true }); });
  return { box, close: closeModal };
}

export function closeModal(replacing = false) {
  if (!current) return;
  const c = current;
  current = null;
  document.removeEventListener('keydown', c.onKey, true);
  c.wrap.remove();
  c.onClose?.();
  if (!replacing && !current && c.previousFocus?.isConnected) c.previousFocus.focus({ preventScroll: true });
  if (!replacing && queue.length) setTimeout(() => { if (!current && queue.length) queue.shift()(); }, 250);
}

export function clearModalQueue() { queue.length = 0; }

export function modalOpen() { return !!current; }

export function showCampaignComplete(app) {
  const game = app.game, s = game.state;
  Sound.play('complete');
  modal(app, h('div', {},
    h('div', { class: 'label' }, 'Every milestone completed'),
    h('h2', {}, 'Your sauna empire is legendary'),
    h('p', { class: 'sub' }, 'From your first little sauna to a thriving empire. You have completed the campaign. Your parks stay open and you can keep building.'),
    h('div', { class: 'stat-grid' },
      h('div', { class: 'stat' }, h('small', {}, 'Venues'), h('b', {}, s.venues.length)),
      h('div', { class: 'stat' }, h('small', {}, 'Guests welcomed'), h('b', {}, s.lifetime.guests)),
      h('div', { class: 'stat' }, h('small', {}, 'Empire value'), h('b', { style: {fontSize:'20px'} }, fmtMoney(game.empireValue()))),
      h('div', { class: 'stat' }, h('small', {}, 'Completed on day'), h('b', {}, s.campaign.completedDay))),
    h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: () => closeModal() }, 'Keep building'))
  ), { center: true });
}

export function confirmDialog(app, { title, text = '', ok = 'OK', danger = false }, fn) {
  const m = modal(app, h('div', {}, h('h2', {}, title), text ? h('p', { class: 'sub' }, text) : null,
    h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => closeModal() }, 'Cancel'), h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onclick: () => { closeModal(); fn(); } }, ok))));
  return m;
}

export function showDaySummary(app, rec) {
  const game = app.game;
  if (!game) return;
  const v = game.venue;
  const prev = v.days[v.days.length - 2];
  const best = rec.gusRuns.slice().sort((a, b) => b.stars - a.stars)[0];
  const stand = STANDINGS[rec.standing];
  const lines = [dayAdvice(rec, v)];
  const kv = (k, val, cls = '') => h('div', { class: 'kv' }, h('span', {}, k), h('b', { class: cls }, val));
  const delta = prev ? rec.guests - prev.guests : 0;
  modal(app, h('div', {},
    h('div', { class: 'row' }, h('span', { class: 'portrait sm', style: { color: 'var(--sky)' } }, icon('moon')), h('div', {}, h('h2', { style: { margin: 0 } }, `${DAYS[rec.dow]} is over`), h('p', { class: 'sub', style: { margin: 0 } }, `Day ${rec.day} at ${v.name}`))),
    h('div', { class: 'stat-grid', style: { marginTop: '16px' } },
      h('div', { class: 'stat' }, h('small', {}, 'Guests'), h('b', {}, rec.guests), prev ? h('em', { class: delta >= 0 ? 'up' : 'down' }, `${delta >= 0 ? '+' : ''}${delta}`) : null),
      h('div', { class: 'stat' }, h('small', {}, 'Profit'), h('b', { style: { color: rec.profit >= 0 ? 'var(--green)' : '#b24a32' } }, fmtMoney(rec.profit, { sign: true }))),
      h('div', { class: 'stat' }, h('small', {}, 'Happiness'), h('b', {}, rec.stars ? rec.stars.toFixed(1) : '–'), h('em', {}, '★ today')),
      h('div', { class: 'stat' }, h('small', {}, 'Reputation'), h('b', { style: { fontSize: '17px' } }, stand.name))),
    h('div', { class: 'card', style: { marginTop: '10px' } },
      kv('Earned', fmtMoney(rec.revenue, { sign: true }), 'pos'),
      kv('Rent, wages & upkeep', fmtMoney(-(rec.rent + rec.wages + rec.upkeep)), 'neg'),
      kv('Materials, stock & building', fmtMoney(-(rec.materials + rec.cogs + rec.other)), 'neg'),
      rec.loan ? kv('Loan repayment', fmtMoney(-rec.loan), 'neg') : null,
      best ? kv('Best gus', `${best.name} ${'★'.repeat(best.stars)}`) : null),
    ...lines.map(l => h('div', { class: 'insight ' + l.tone }, icon(l.tone === 'good' ? 'heart' : 'sparkle'), l.text)),
    game.state.cash < 0 ? h('div', { class: 'insight' }, icon('bank'), 'You are in the red. Borrow in Business › Today, or cut costs.') : null,
    h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: () => closeModal() }, icon('moon'), 'Good night'))));
}

export function showReveal(app, { program, result, master, guests }) {
  const tier = result.comp;
  Sound.play('reveal');
  const ult = tier === 'Ultimate';
  const weakest = [['Recipe', result.comp], ['Delivery', result.exec], ['Venue fit', result.fit]].sort((a, b) => TIER_ORDER.indexOf(a[1]) - TIER_ORDER.indexOf(b[1]))[0];
  const tip = weakest[0] === 'Recipe' ? 'Try changing a few parts of the recipe so they support one clear idea.'
    : weakest[0] === 'Delivery' ? (result.tired ? `${master?.name || 'Your master'} was tired. Spread sessions across more masters.` : `A course or better gear for ${master?.name || 'your master'} would help.`)
    : (result.fitReasons.find(r => !r.good)?.text || 'Facilities that match the finish and a fitting sauna help a lot.');
  const box = h('div', { class: 'reveal' },
    ult ? h('div', { class: 'rays' }) : null,
    h('div', { style: { position: 'relative' } },
      h('div', { class: 'label' }, ult ? 'Ultimate discovered!' : 'First session · the recipe is revealed'),
      h('h2', { style: { margin: '8px 0 2px' } }, program.name),
      h('div', { class: 'tier tier-' + tier }, tier),
      h('div', { class: 'three' },
        h('div', {}, h('small', {}, 'Recipe'), h('b', {}, result.comp)),
        h('div', {}, h('small', {}, 'Delivery'), h('b', {}, result.exec)),
        h('div', {}, h('small', {}, 'Venue fit'), h('b', {}, result.fit))),
      h('div', { class: 'bigstars' }, stars(result.stars)),
      h('p', { class: 'sub' }, `${guests} guests · led by ${master?.name || 'your master'}`),
      result.stars < 5 ? h('div', { class: 'insight', style: { textAlign: 'left' } }, icon('sparkle'), h('span', {}, h('b', {}, `To improve the ${weakest[0].toLowerCase()}: `), tip)) : h('div', { class: 'insight good', style: { textAlign: 'left' } }, icon('heart'), 'A perfect gus. Guests will talk about this one.'),
      h('p', { class: 'hint', style: { marginTop: '12px' } }, 'The recipe rating never changes. Delivery and venue fit can change every time it runs.'),
      h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: () => closeModal() }, ult ? 'Legendary!' : 'Nice!'))));
  modal(app, box, { cls: 'reveal-modal', center: true });
}

export function showPauseMenu(app) {
  modal(app, h('div', {},
    h('h2', {}, 'Menu'),
    h('p', { class: 'sub' }, 'Your sauna keeps running while you look around.'),
    h('div', { class: 'menu-buttons', style: { marginTop: '10px', width: '100%' } },
      h('button', { class: 'btn primary', onclick: () => closeModal() }, icon('play'), 'Back to the sauna'),
      h('button', { class: 'btn', onclick: () => showHowTo(app) }, icon('book'), 'How to play'),
      h('button', { class: 'btn', onclick: () => showSettings(app) }, icon('gear'), 'Settings'),
      h('button', { class: 'btn', onclick: () => { closeModal(); app.toMenu(); } }, icon('door'), 'Save and quit to title'))));
}

export function showHowTo(app) {
  const item = (ic, t, d) => h('div', { class: 'row', style: { alignItems: 'flex-start', marginBottom: '12px' } }, h('span', { class: 'portrait sm', style: { color: 'var(--green)' } }, icon(ic)), h('div', {}, h('b', {}, t), h('div', { class: 'hint', style: { margin: '2px 0 0' } }, d)));
  modal(app, h('div', {},
    h('h2', {}, 'How to play'),
    h('p', { class: 'sub' }, 'Build a sauna park people love, then grow it.'),
    item('hammer', 'Build', 'Saunas for the heat, places to cool off and somewhere to rest. Drag buildings anywhere on your plot. Paths grow by themselves.'),
    item('gus', 'Gus', 'Design gus programmes. Each recipe has a hidden rating that is revealed after its first session. Six legendary Ultimates are waiting.'),
    item('team', 'Team', 'Hire gus masters, hosts and caretakers. Train them and buy them gear.'),
    item('business', 'Business', 'Watch money and reviews, set your price and opening hours, and promote yourself.'),
    item('user', 'Guests', 'Tap anyone to hear what they think. Reviews tell you what to fix.'),
    item('clock', 'Time', 'The clock runs in real time: a game day takes about 3½ hours and a game week one real day. Your team keeps the sauna running while the game is closed, for up to a week of game time.'),
    h('p', { class: 'hint' }, 'Drag with one finger to look around. Pinch to zoom and twist two fingers to turn. Pull a card down to close it.'),
    h('p', { class: 'hint only-mouse' }, 'With a mouse: drag to look around, scroll to zoom, right-drag to turn. Keys: B build, G gus, T team, R rotates while placing.'),
    h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: () => closeModal() }, 'Got it'))));
}

export function showSettings(app) {
  const s = app.settings;
  const toggle = (key, on) => h('button', { class: 'toggle' + (on ? ' on' : ''), role: 'switch', 'aria-checked': on, onclick: e => { s[key] = !s[key]; e.currentTarget.classList.toggle('on', s[key]); app.applySettings(); } });
  const vol = key => h('input', { type: 'range', class: 'slider', min: 0, max: 1, step: 0.05, value: s[key], style: { width: '140px', margin: 0 }, oninput: e => { s[key] = +e.target.value; app.applySettings(); } });
  const seg = (key, opts) => h('div', { class: 'seg' }, ...opts.map(([v, l]) => h('button', { class: s[key] === v ? 'on' : '', onclick: e => { s[key] = v; [...e.currentTarget.parentNode.children].forEach(c => c.classList.remove('on')); e.currentTarget.classList.add('on'); app.applySettings(); } }, l)));
  const row = (t, d, ctl) => h('div', { class: 'setting' }, h('div', { class: 'grow' }, h('b', {}, t), d ? h('small', {}, d) : null), ctl);
  modal(app, h('div', {},
    h('h2', {}, 'Settings'),
    row('Music', null, vol('music')),
    row('Sounds', null, vol('sfx')),
    row('Nature sounds', null, vol('ambience')),
    row('Graphics', 'Lower this on older phones', seg('quality', [['high', 'Pretty'], ['low', 'Fast']])),
    row('Calm camera', 'Fewer automatic camera moves', toggle('calmCamera', s.calmCamera)),
    row('Tips', 'Show hints from your gus master', toggle('tips', s.tips)),
    app.game ? null : row('Start over', 'Deletes your saved game', h('button', { class: 'btn small danger', onclick: () => confirmDialog(app, { title: 'Delete your saved game?', text: 'This cannot be undone.', ok: 'Delete', danger: true }, () => app.deleteSave()) }, 'Delete')),
    h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: () => closeModal() }, 'Done'))));
}

// What the team did while you were away. `away` is the log from Game.passTime: the same simulation
// ran while the game was closed, so these are real guests, sessions and reviews.
export function showWelcomeBack(app, away) {
  const game = app.game;
  if (!game) return;
  const v = game.venue;
  const list = (xs, n = 3) => xs.length <= n ? xs.join(', ') : `${xs.slice(0, n).join(', ')} and ${xs.length - n} more`;
  const kv = (k, val, cls = '') => h('div', { class: 'kv' }, h('span', {}, k), h('b', { class: cls }, val));
  const profit = away.days.reduce((a, d) => a + d.profit, 0);
  const notes = [];
  if (away.closedDays) notes.push(['moon', '', `After a week your team closed up and has waited ${away.closedDays} day${away.closedDays > 1 ? 's' : ''} for you. No guests came and nothing was paid.`]);
  for (const { booking, venueName } of away.visits || []) notes.push(['team', booking.result.bonus ? 'good' : '', `${venueName}: group visit finished, ${booking.result.satisfied}/${booking.members.length} satisfied, ${fmtMoney(booking.result.bonus)} bonus. Details are in Business > Visits.`]);
  const best = away.gus.slice().sort((a, b) => b.stars - a.stars)[0];
  if (away.gus.length) notes.push(['gus', 'good', away.gus.length > 1 ? `${away.gus.length} gus sessions ran. The best was ${best.name}, ${'★'.repeat(best.stars)}.` : `One gus session ran: ${best.name}, ${'★'.repeat(best.stars)}.`]);
  if (away.built.length) notes.push(['hammer', 'good', `Finished: ${list(away.built.map(b => (b.upgrade ? 'upgraded ' : '') + BUILDINGS[b.type].name))}.`]);
  for (const g of away.goals) notes.push(['target', 'good', `Goal reached: ${g.title} (+${fmtMoney(g.reward)}).`]);
  for (const l of away.levels.slice(0, 2)) notes.push(['sparkle', 'good', `${l.name} got better at ${{ heat: 'heat', aroma: 'aroma', perf: 'performance' }[l.craft]} (now ${l.level}).`]);
  // the advice of the last full day, since its summary was not shown
  const last = away.days[away.days.length - 1];
  if (last) { const a = dayAdvice(last, v); notes.push([a.tone === 'good' ? 'heart' : 'sparkle', a.tone, `${DAYS[last.dow]}: ${a.text}`]); }
  if (!notes.length) notes.push(['moon', '', away.guests ? 'A calm stretch. Everything ran smoothly.' : 'All quiet. The doors were closed the whole time.']);
  const rating = away.rating ? away.rating.toFixed(1) + (away.rating0 && Math.abs(away.rating - away.rating0) >= 0.05 ? ` (was ${away.rating0.toFixed(1)})` : '') : '–';
  modal(app, h('div', {},
    h('div', { class: 'row' }, h('span', { class: 'portrait sm', style: { color: 'var(--green)' } }, icon('clock')), h('div', {},
      h('h2', { style: { margin: 0 } }, 'Welcome back!'),
      h('p', { class: 'sub', style: { margin: 0 } }, `You were away ${fmtAway(away.seconds)}. At ${away.venue}, ${fmtGameSpan(away.minutes)} went by.`))),
    h('div', { class: 'stat-grid', style: { marginTop: '16px' } },
      h('div', { class: 'stat' }, h('small', {}, 'Guests'), h('b', {}, away.guests)),
      h('div', { class: 'stat' }, h('small', {}, 'Money'), h('b', { style: { color: away.cash >= 0 ? 'var(--green)' : '#b24a32' } }, fmtMoney(away.cash, { sign: true }))),
      h('div', { class: 'stat' }, h('small', {}, 'Rating'), h('b', {}, rating)),
      h('div', { class: 'stat' }, h('small', {}, 'New reviews'), h('b', {}, away.reviews))),
    away.days.length ? h('div', { class: 'card', style: { marginTop: '10px' } },
      kv(away.days.length > 1 ? `Profit over ${away.days.length} full days` : 'Profit on the day that ended', fmtMoney(profit, { sign: true }), profit >= 0 ? 'pos' : 'neg'),
      kv('Busiest day', `${Math.max(...away.days.map(d => d.guests))} guests`)) : null,
    ...notes.map(([ic, tone, text]) => h('div', { class: 'insight ' + tone }, icon(ic), text)),
    game.state.cash < 0 ? h('div', { class: 'insight' }, icon('bank'), 'You are in the red. Borrow in Business › Today, or cut costs.') : null,
    h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: () => closeModal() }, 'Back to work'))));
}

export { portrait };
