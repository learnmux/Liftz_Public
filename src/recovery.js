// The app's own recovery rule (muscle-groups.ts), so the page can never promise something the app doesn't do:
// a muscle you trained needs 48 hours, one that only helped needs 24, and a group is ready again at 85%.
export const GROUPS = {
  chest: { label: 'Chest', muscles: { CHEST: 1 } },
  back: { label: 'Back', muscles: { LATS: 0.35, UPPER_BACK: 0.3, TRAPS: 0.2, LOWER_BACK: 0.15 } },
  shoulders: { label: 'Shoulders', muscles: { SHOULDERS: 1 } },
  arms: { label: 'Arms', muscles: { BICEPS: 0.45, TRICEPS: 0.45, FOREARMS: 0.1 } },
  core: { label: 'Core', muscles: { ABS: 0.7, OBLIQUES: 0.3 } },
  legs: { label: 'Legs', muscles: { QUADS: 0.3, HAMSTRINGS: 0.25, GLUTES: 0.25, CALVES: 0.1, TIBIALIS: 0.1 } },
};
export const IDS = Object.keys(GROUPS);
const MAIN = 48, SIDE = 24, SIDE_LOAD = 0.5, READY = 85;

/** What a normal session for each group works: the main muscles, and the ones that help. */
export const SESSION = {
  chest: { main: ['CHEST'], side: ['SHOULDERS', 'TRICEPS'] },
  back: { main: ['LATS', 'UPPER_BACK', 'TRAPS', 'LOWER_BACK'], side: ['BICEPS', 'FOREARMS', 'GLUTES', 'HAMSTRINGS'] },
  shoulders: { main: ['SHOULDERS'], side: ['TRICEPS', 'TRAPS'] },
  arms: { main: ['BICEPS', 'TRICEPS', 'FOREARMS'], side: [] },
  core: { main: ['ABS', 'OBLIQUES'], side: [] },
  legs: { main: ['QUADS', 'HAMSTRINGS', 'GLUTES', 'CALVES', 'TIBIALIS'], side: ['LOWER_BACK'] },
};
export const PLANS = {
  'Leg day': { main: ['legs'], extra: ['core'] },
  'Pull day': { main: ['back'], extra: ['arms'] },
  'Push day': { main: ['chest', 'shoulders'], extra: ['arms'] },
};
/** Days since each group was last trained, before yesterday's session: an ordinary week. */
export const WEEK = { legs: 5, back: 4, chest: 3, shoulders: 3, arms: 3, core: 5 };

/** hits: [{ h: hours ago, id: group }]. Returns how tired each muscle is, 1 to 0. */
export function fatigue(hits) {
  const f = {};
  for (const { h, id } of hits) {
    if (h < 0) continue;
    for (const m of SESSION[id].main) f[m] = Math.max(f[m] || 0, 1 - h / MAIN);
    for (const m of SESSION[id].side) f[m] = Math.max(f[m] || 0, SIDE_LOAD * (1 - h / SIDE));
  }
  return f;
}
export function groupPct(f, id) {
  let t = 0;
  for (const [m, w] of Object.entries(GROUPS[id].muscles)) t += w * Math.max(0, f[m] || 0);
  return Math.round((1 - Math.min(1, t)) * 100);
}
export const isReady = (pct) => pct >= READY;
/** Hours from now until a group is ready again. */
export function hoursLeft(hits, id) {
  for (let q = 0; q <= MAIN * 4; q++) if (isReady(groupPct(fatigue(hits.map((x) => ({ ...x, h: x.h + q / 4 }))), id))) return q / 4;
  return MAIN;
}
const join = (l) => (l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
export const names = (ids) => join(ids.map((id, i) => (i ? GROUPS[id].label.toLowerCase() : GROUPS[id].label)));
export const be = (ids) => (ids.length > 1 || /s$/.test(GROUPS[ids[0]].label) ? 'are' : 'is');

/** Today's plan, picked the way Home picks it. trained: groups done yesterday; hits as above. */
export function plan(trained, hits) {
  const f = fatigue(hits), ready = IDS.filter((id) => isReady(groupPct(f, id)));
  const rested = (id) => (trained.includes(id) ? 1 : WEEK[id]);
  let best = null;
  for (const [title, s] of [['Push day', PLANS['Push day']], ['Pull day', PLANS['Pull day']], ['Leg day', PLANS['Leg day']]]) {
    if (!s.main.every((id) => ready.includes(id))) continue;
    const days = Math.min(...s.main.map(rested));
    if (!best || days > best.days) best = { title, days, main: s.main, focus: [...s.main, ...s.extra.filter((id) => ready.includes(id))] };
  }
  if (best) return best;
  const l = ready.sort((a, b) => rested(b) - rested(a)).slice(0, 3);
  if (!l.length) return { title: 'Rest day', days: 0, main: [], focus: [] };
  return { title: l.length > 2 ? (l.includes('legs') ? 'Full body' : 'Upper body') : names(l), days: rested(l[0]), main: l, focus: l };
}
