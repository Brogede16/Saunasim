// Real time: one game week passes in 24 real hours. A game day then lasts about 3 h 26 min and a
// game minute about 8.6 real seconds. The game follows the wall clock, so time also passes while it
// is closed, and one shared clock could later run a multiplayer world.
export const REAL_RATE = (7 * 1440) / (24 * 3600); // game minutes per real second

export function fmtCountdown(gameMinutes){
  const s=Math.max(0,Math.ceil(gameMinutes/REAL_RATE));
  const h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=s%60;
  return h?`${h}h ${m}m ${r}s`:m?`${m}m ${r}s`:`${r}s`;
}

// How long a stretch of game minutes takes in real time, in plain words: "1 min", "1 h 12 min".
export function fmtWait(gameMinutes, speed = 1) {
  const rate = Number.isFinite(speed) ? Math.max(1, speed) : 1;
  const seconds = Math.max(1, Math.ceil(Math.max(0, gameMinutes) / REAL_RATE / rate));
  if (rate > 1 && seconds < 60) return `${seconds} sec`;
  const mins = Math.max(1, Math.ceil(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60), m = mins % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

// A real stretch of time, for the welcome-back card: "40 seconds", "12 minutes", "9 hours", "3 days".
export function fmtAway(seconds) {
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  if (seconds < 90) return plural(Math.max(1, Math.round(seconds)), 'second');
  const mins = Math.round(seconds / 60);
  if (mins < 90) return plural(mins, 'minute');
  const hours = Math.round(seconds / 3600);
  if (hours < 48) return plural(hours, 'hour');
  return plural(Math.round(seconds / 86400), 'day');
}

// Game time in words: "5 hours", "2 days and 15 hours".
export function fmtGameSpan(gameMinutes) {
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const total = Math.round(gameMinutes);
  if (total < 90) return plural(Math.max(1, total), 'minute');
  const allHours = Math.round(total / 60), days = Math.floor(allHours / 24), hours = allHours % 24;
  if (!days) return plural(hours, 'hour');
  return hours ? `${plural(days, 'day')} and ${plural(hours, 'hour')}` : plural(days, 'day');
}
