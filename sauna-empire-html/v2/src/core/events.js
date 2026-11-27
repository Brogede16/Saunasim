// A tiny event bus shared by simulation, world and UI.
const listeners = new Map();
// While time passes unseen, every event goes to this one listener instead (see bus.quietly).
let quiet = null;

export const bus = {
  on(name, fn) {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(fn);
    return () => listeners.get(name)?.delete(fn);
  },
  // Run fn with the world and the interface not listening; `capture` sees every event instead.
  quietly(fn, capture = () => {}) {
    const prev = quiet;
    quiet = capture;
    try { return fn(); } finally { quiet = prev; }
  },
  emit(name, payload) {
    if (quiet) { quiet(name, payload); return; }
    const set = listeners.get(name);
    if (!set) return;
    for (const fn of [...set]) {
      try { fn(payload); } catch (e) { console.error(`[bus:${name}]`, e); }
    }
  },
};
