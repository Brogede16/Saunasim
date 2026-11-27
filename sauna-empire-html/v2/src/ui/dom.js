// Tiny DOM helpers and the icon set.

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || (v === false && !k.startsWith('aria-'))) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (v === true && !k.startsWith('aria-')) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.appendChild(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export function icon(name, cls = '') {
  const span = document.createElement('span');
  span.className = 'ic ' + cls;
  span.innerHTML = ICONS[name] || ICONS.dot;
  return span;
}

export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

// The layout is phone-first; this matches the CSS breakpoint for the roomier layout.
export const isPhone = () => window.innerWidth < 720;
export const coarsePointer = () => window.matchMedia('(pointer: coarse)').matches;

// Drag a bottom card down to close it. Only on the phone layout, where cards sit at the bottom.
export function swipeDown(el, handles, onClose, { threshold = 80 } = {}) {
  let s = null;
  const down = e => {
    if (!isPhone() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.target.closest('button, input, select, a, .tabs')) return;
    s = { id: e.pointerId, y: e.clientY, t: performance.now(), dy: 0, h: e.currentTarget };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    el.style.transition = 'none';
  };
  const move = e => {
    if (!s || e.pointerId !== s.id) return;
    const raw = e.clientY - s.y;
    s.dy = raw > 0 ? raw : raw * 0.15; // a little give upwards
    el.style.transform = `translateY(${s.dy}px)`;
  };
  const up = e => {
    if (!s || e.pointerId !== s.id) return;
    const { dy, t } = s;
    s = null;
    const v = dy / Math.max(1, performance.now() - t);
    el.style.transition = 'transform .2s ease';
    if (dy > threshold || (v > 0.45 && dy > 24)) {
      el.style.transform = `translateY(${el.offsetHeight + 60}px)`;
      setTimeout(onClose, 170);
    } else {
      el.style.transform = '';
      setTimeout(() => { el.style.transition = ''; }, 220);
    }
  };
  for (const hd of [handles].flat().filter(Boolean)) {
    hd.addEventListener('pointerdown', down);
    hd.addEventListener('pointermove', move);
    hd.addEventListener('pointerup', up);
    hd.addEventListener('pointercancel', up);
  }
}

// A short buzz on phones that support it (Android). Silently ignored elsewhere.
export function haptic(pattern = 12) {
  try { if (navigator.vibrate && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(pattern); } catch (e) { /* not supported */ }
}

export function esc(s) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

export function stars(n, max = 5) {
  const full = Math.round(n);
  return h('span', { class: 'stars', 'aria-label': `${n} out of ${max} stars` }, ...Array.from({ length: max }, (_, i) => h('i', { class: i < full ? 'on' : '' }, '★')));
}

const S = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;

export const ICONS = {
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>', 
  build: S('<path d="M14.5 4.5l5 5-2 2-5-5z"/><path d="M12.5 6.5L4 15l5 5 8.5-8.5"/><path d="M7 17l-2.5 2.5"/>'),
  hammer: S('<path d="M15 4l5 5"/><path d="M12 7l5 5-2 2-5-5z"/><path d="M11 10L4 17l3 3 7-7"/>'),
  gus: S('<path d="M7 20c0-3 3-3 3-6s-3-3-3-6"/><path d="M12 20c0-3 3-3 3-6s-3-3-3-6"/><path d="M17 20c0-3 3-3 3-6s-3-3-3-6"/>'),
  team: S('<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c2.3.2 4.2 1.8 4.8 4.8"/>'),
  business: S('<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M21 20H3"/>'),
  menu: S('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  close: S('<path d="M6 6l12 12M18 6L6 18"/>'),
  check: S('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  rotate: S('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>'),
  plus: S('<path d="M12 5v14M5 12h14"/>'),
  minus: S('<path d="M5 12h14"/>'),
  star: S('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" fill="currentColor" stroke="none"/>'),
  coin: S('<circle cx="12" cy="12" r="8"/><path d="M9.5 9.5h4a1.8 1.8 0 0 1 0 3.6h-3.2a1.8 1.8 0 0 0 0 3.6h4"/><path d="M12 7.5v1.8M12 16.7v1.8"/>'),
  sun: S('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'),
  moon: S('<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>'),
  target: S('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="0.8" fill="currentColor"/>'),
  flame: S('<path d="M12 21c-3.6 0-6-2.4-6-5.6 0-3.4 2.6-5 3.4-8.4 2.4 1.4 3.4 3.6 3.2 5.6 1-.6 1.8-1.8 2-3.2 1.8 1.6 3.4 3.6 3.4 6 0 3.2-2.4 5.6-6 5.6z"/>'),
  drop: S('<path d="M12 3.5c3 4 6 7.2 6 10.5a6 6 0 0 1-12 0c0-3.3 3-6.5 6-10.5z"/>'),
  leaf: S('<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l7-7"/>'),
  cup: S('<path d="M5 8h12v5a6 6 0 0 1-12 0z"/><path d="M17 9.5h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 3.5c0 1 1 1.5 1 2.5M12 3.5c0 1 1 1.5 1 2.5"/>'),
  flower: S('<circle cx="12" cy="9" r="2.2"/><path d="M12 6.8c0-2.2 1-3.3 2-3.3s1.8 1.4 1 3c1.6-.8 3-.2 3 .9s-1.2 2-3.3 2c2.2 0 3.3 1 3.3 2s-1.4 1.8-3 1c.8 1.6.2 3-.9 3"/><path d="M12 11.2V21M12 17c-2-2.5-4.5-2.5-6-2"/>'),
  lock: S('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  info: S('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
  sparkle: S('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>'),
  gear: S('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v2.2M12 19.3v2.2M4.2 6.5l1.9 1.1M17.9 16.4l1.9 1.1M2.5 12h2.2M19.3 12h2.2M4.2 17.5l1.9-1.1M17.9 7.6l1.9-1.1"/><circle cx="12" cy="12" r="6.5"/>'),
  sound: S('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
  mute: S('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>'),
  trash: S('<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>'),
  move: S('<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>'),
  up: S('<path d="M12 19V6M6 11.5L12 5.5l6 6"/>'),
  axe: S('<path d="M14 4l6 6"/><path d="M15.5 5.5c-3 0-5 2-5.5 5l3.5 3.5c3-.5 5-2.5 5-5.5"/><path d="M11 13l-7 7"/>'),
  arrowRight: S('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  arrowLeft: S('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  dice: S('<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.1" fill="currentColor"/><circle cx="15" cy="15" r="1.1" fill="currentColor"/><circle cx="15" cy="9" r="1.1" fill="currentColor"/><circle cx="9" cy="15" r="1.1" fill="currentColor"/>'),
  map: S('<path d="M9 4.5L3.5 7v12.5L9 17l6 2.5 5.5-2.5V4.5L15 7z"/><path d="M9 4.5V17M15 7v12.5"/>'),
  bell: S('<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
  music: S('<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>'),
  towel: S('<path d="M6 4h12v4H6z"/><path d="M7 8v10a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>'),
  heat: S('<path d="M12 21a4 4 0 0 0 2-7.5V5a2 2 0 0 0-4 0v8.5A4 4 0 0 0 12 21z"/><path d="M12 15v-4"/>'),
  aroma: S('<path d="M12 21c-4 0-6-3-6-6 4 0 6 2 6 6zM12 21c4 0 6-3 6-6-4 0-6 2-6 6zM12 15c0-5 2-8 0-12-2 4 0 7 0 12z"/>'),
  perf: S('<path d="M4 15c3-6 6-8 8-8s2 3 0 5 3 3 8-4"/><path d="M4 19h16"/>'),
  clock: S('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  user: S('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-4 3.6-6 7-6s6.2 2 7 6"/>'),
  door: S('<path d="M6 20V4.5h10V20"/><path d="M4 20h16"/><path d="M13 12h.01"/>'),
  heart: S('<path d="M12 20s-7-4.4-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5C19 15.6 12 20 12 20z"/>'),
  play: S('<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>'),
  book: S('<path d="M5 4.5h6a2 2 0 0 1 2 2V20a2 2 0 0 0-2-2H5z"/><path d="M19 4.5h-4a2 2 0 0 0-2 2V20a2 2 0 0 1 2-2h4z"/>'),
  dot: S('<circle cx="12" cy="12" r="3" fill="currentColor"/>'),
  camera: S('<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  expand: S('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  bank: S('<path d="M3.5 9.5L12 4.5l8.5 5"/><path d="M5 10v7M9.5 10v7M14.5 10v7M19 10v7"/><path d="M3.5 19.5h17"/>'),
  megaphone: S('<path d="M4 10v4h3l7 4V6l-7 4z"/><path d="M17.5 9.5a3.5 3.5 0 0 1 0 5"/>'),
  ticket: S('<path d="M4 8a2 2 0 0 0 0 4v0a2 2 0 0 0 0 4v2h16v-2a2 2 0 0 1 0-4 2 2 0 0 1 0-4V6H4z"/><path d="M14 6v12" stroke-dasharray="2 2"/>'),
};
