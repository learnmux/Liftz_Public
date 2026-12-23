import { GROUPS, IDS, SESSION, WEEK, PLANS, fatigue, groupPct, hoursLeft, isReady, names, be, plan } from './recovery.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wide = matchMedia('(min-width: 960px)');
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// ---- the first screen: what you trained yesterday decides what today is
const MORNING = 6 + 40 / 60; // the page's day is a Wednesday and starts at 6:40 am
const trained = new Set(['chest']);
/** Everything trained so far, as hours before a moment. extra: hours after this morning. */
const hits = (extra = 0) => [...[...trained].map((id) => ({ id, h: 12 + extra })), ...IDS.map((id) => ({ id, h: WEEK[id] * 24 + 1 + extra }))];
const dayName = (t) => { const d = Math.floor(t / 24); return ['Wednesday', 'Thursday', 'Friday'][d]; };
const clock = (t) => { const m = Math.round((((t % 24) + 24) % 24) * 60) % 1440, h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const levels = (f) => { const o = {}; for (const id of IDS) for (const m of Object.keys(GROUPS[id].muscles)) o[m] = 1 - Math.max(0, f[m] || 0); return o; };
const groupOf = Object.fromEntries(IDS.flatMap((id) => Object.keys(GROUPS[id].muscles).map((m) => [m, id])));

const chips = Object.fromEntries($$('.chip').map((b) => [b.dataset.id, b]));
let today = plan([...trained], hits()), body = null, where = null;

const HEAD = [$('#rest'), $('#day')];
function fit() { for (const e of HEAD) { e.style.setProperty('--fit', 1); const k = e.clientWidth / e.scrollWidth; if (k < 1) e.style.setProperty('--fit', (k * .99).toFixed(3)); } }
function paintMorning(first) {
  const list = IDS.filter((id) => trained.has(id)), f = fatigue(hits());
  for (const id of IDS) {
    const b = chips[id], pct = groupPct(f, id), left = isReady(pct) ? 0 : hoursLeft(hits(), id);
    b.setAttribute('aria-pressed', trained.has(id)); b.style.setProperty('--p', pct);
    $('small', b).textContent = !left ? 'Ready' : MORNING + left < 24 ? 'Later today' : 'Tomorrow';
  }
  today = plan(list, hits());
  const t = today.title, own = t in PLANS;
  $('#rest').textContent = !list.length ? 'Everything is rested.' : list.length === IDS.length ? 'Everything is resting.' : list.length > 3 ? 'Most of you is resting.' : `${names(list)} ${be(list)} resting.`;
  $('#day').textContent = t === 'Rest day' ? 'Rest day.' : `It's ${t.toLowerCase()}${/day$/.test(t) ? '' : ' day'}.`;
  fit();
  $('#plan-h').textContent = own ? `${t}, already built.` : t === 'Rest day' ? "Tomorrow's workout, already built." : 'Your workout, already built.';
  const many = own && be(today.main) === 'are';
  $('#plan-why').textContent = `${list.length ? `${list.length > 3 ? 'Almost everything' : names(list)} ${list.length > 3 || be(list) === 'is' ? 'was' : 'were'} yesterday.` : 'Nothing yesterday, so everything is fresh.'} ${own ? `${names(today.main)} ${many ? 'have' : 'has'} rested ${today.days} days, so ${many ? 'they go' : 'it goes'} first. ` : ''}Liftz picks the exercises, sets and reps.`;
  showPlan(own ? t : 'Leg day');
  if (!first) $('#live').textContent = `${$('#rest').textContent} ${$('#day').textContent}`;
  if (where === 'hero') { body?.set(levels(f), groupOf); if (body) { measure(); draw(); } }
  else if (!body) $('[data-stage=hero] .still').src = `assets/home/body-${list.length === 1 ? list[0] : 'chest'}.webp`;
  resetNight();
}
const PLAN = {
  'Pull day': ['pull', 'Pull day in Liftz: Deadlift, Lat Pulldown, Barbell Row, Face Pull and Dumbbell Curl, with sets, reps and the weights from last time.'],
  'Push day': ['push', 'Push day in Liftz: Bench Press, Incline Dumbbell Press, Overhead Press, Seated Cable Lateral Raise and Triceps Pushdown, with sets, reps and the weights from last time.'],
};
function showPlan(t) {
  const p = $('#plan-phone'); let i = $(`[data-plan="${t}"]`, p);
  if (!i) { i = new Image(640, 1391); i.dataset.plan = t; i.src = `assets/home/plan_${PLAN[t][0]}.webp`; i.alt = PLAN[t][1]; p.append(i); }
  const on = () => $$('img', p).forEach((e) => { e.classList.toggle('on', e === i); e.ariaHidden = e !== i; });
  i.decode ? i.decode().then(on, on) : on();
}
let tapped = false;
function toggle(id, from) {
  tapped = true;
  trained.has(id) ? trained.delete(id) : trained.add(id);
  if (body && where === 'hero' && trained.has(id) && from !== 'body') body.turn(id === 'back' ? nearest(Math.PI) : nearest(0));
  paintMorning();
}
const nearest = (a) => { const y = body.yaw; return a + Math.round((y - a) / (2 * Math.PI)) * 2 * Math.PI; };
for (const id of IDS) {
  chips[id].addEventListener('click', () => toggle(id, 'chip'));
  chips[id].addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && body?.hover(id));
  chips[id].addEventListener('pointerleave', () => body?.hover(null));
}

// ---- thin lines from each label to its muscle, following the body as it turns
// x, y, z on the figure, and whether the group can be seen from both sides
const SPOT = { shoulders: [137, 366, 30, 1], chest: [66, 318, 42], arms: [258, 186, 24, 1], back: [118, 232, -20], legs: [92, -70, 36, 1], core: [92, 92, 26] };
const SIDE = { shoulders: -1, arms: -1, legs: -1, chest: 1, back: 1, core: 1 };
const svg = $('.lines'), line = {};
for (const id of IDS) { svg.insertAdjacentHTML('beforeend', '<g><path/><circle r="3.5"/></g>'); const g = svg.lastElementChild; line[id] = { g, p: g.firstChild, c: g.lastChild }; }
let box = null, lastYaw = 9;
const measure = () => { const r = $('#plate').getBoundingClientRect(), s = $('[data-stage=hero]').getBoundingClientRect(); box = { sx: s.left - r.left, sy: s.top - r.top, sw: s.width, sh: s.height, at: {} }; for (const id of IDS) { const c = chips[id].getBoundingClientRect(); const L = c.left - r.left, T = c.top - r.top; box.at[id] = id === 'arms' ? [L + c.width * .42, T, 0] : L < r.width / 2 ? [L + c.width, T + c.height / 2, 1] : [L, T + c.height / 2, -1]; } lastYaw = 9; };
function draw() {
  if (!body || where !== 'hero' || !box || Math.abs(body.shown - lastYaw) < .004) return; lastYaw = body.shown;
  const cos = Math.cos(lastYaw), sin = Math.sin(lastYaw);
  for (const id of IDS) {
    // always the half of the body on the label's own side, so no line crosses the figure
    const [x, y, z, both] = SPOT[id], depth = both ? z * Math.max(-1, Math.min(1, cos * 3)) : z, half = x * cos * SIDE[id] >= 0 ? 1 : -1;
    const [u, v] = body.at(half * x, y, depth), away = !both && cos * z < 4;
    const X = box.sx + u * box.sw, Y = box.sy + v * box.sh, [a, b, d] = box.at[id], l = line[id];
    l.p.setAttribute('d', `M${a} ${b}${d ? `h${d * 10}` : 'v-10'}L${X.toFixed(1)} ${Y.toFixed(1)}`); l.c.setAttribute('cx', X); l.c.setAttribute('cy', Y); l.g.classList.toggle('far', away);
  }
}

// ---- the body: one canvas that moves to whichever stage is on screen
const canvas = document.createElement('canvas'); canvas.setAttribute('role', 'img');
const stages = $$('.stage'), seen = new Map();
function place() {
  if (!body) return;
  const best = stages.filter((s) => seen.get(s)).sort((a, b) => seen.get(b) - seen.get(a))[0];
  if (!best) return body.pause();
  if (canvas.parentNode !== best) {
    canvas.parentNode?.classList.remove('live'); best.append(canvas); where = best.dataset.stage;
    canvas.setAttribute('aria-label', where === 'hero' ? 'Muscle map. Orange is ready, grey is resting. Use the buttons around it to change what you trained.' : 'Muscle map recovering over two days.');
    if (where === 'hero') { body.set(levels(fatigue(hits())), groupOf, true); body.turn(0, true); measure(); } else { body.turn(-.42, true); paintNight(true); }
    body.draw(); requestAnimationFrame(() => best.classList.add('live'));
  }
  body.play();
}
function webgl() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } }
/** Without 3D the night still works: a lit picture fades in over the resting one. */
function flat() { const i = new Image(800, 1000); i.alt = ''; i.className = 'still glow'; i.loading = 'lazy'; i.src = 'assets/home/body-ready.webp'; stages[1].append(i); }
async function wake() {
  if (navigator.connection?.saveData || !webgl()) return flat();
  try {
    const m = await import(root.dataset.body || new URL('assets/home/body3d.js', document.baseURI).href);
    const hero = stages[0]; hero.append(canvas); where = 'hero'; measure();
    body = await m.mount(canvas, { fine: wide.matches, still: calm });
    body.onFrame(draw);
    // lights come on one body part at a time, once; not if the visitor has been looking at the lit picture for a while
    const quick = !calm && performance.now() < 1800 && !tapped;
    const to = levels(fatigue(hits())), dark = Object.fromEntries(Object.keys(groupOf).map((k) => [k, 0]));
    body.set(quick ? dark : to, groupOf, true); body.draw(); draw(); hero.classList.add('live');
    if (quick) ['legs', 'core', 'back', 'arms', 'shoulders', 'chest'].forEach((id, i) => setTimeout(() => { for (const k in to) if (groupOf[k] === id) dark[k] = to[k]; if (where === 'hero') body.set(i > 4 ? levels(fatigue(hits())) : { ...dark }, groupOf); }, 200 + i * 130));
    const io = new IntersectionObserver((l) => { for (const e of l) seen.set(e.target, e.isIntersecting ? e.intersectionRatio + .01 : 0); place(); }, { threshold: [0, .25, .5, .75] });
    stages.forEach((s) => io.observe(s)); root.dataset.body3d = 'on';
    // half a minute with nobody touching the page: stand still and save the battery
    let idle; const wakeUp = () => { clearTimeout(idle); body.rest(false); idle = setTimeout(() => body.rest(), 30000); }; for (const e of ['pointerdown', 'scroll', 'keydown']) addEventListener(e, wakeUp, { passive: true }); wakeUp();
  } catch (e) { canvas.remove(); body = null; where = null; flat(); }
}
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, yaw: body.yaw, moved: false }; });
addEventListener('pointermove', (e) => {
  if (!down) { if (e.target === canvas && e.pointerType === 'mouse' && where === 'hero') { const r = canvas.getBoundingClientRect(), g = body.pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); body.hover(g); canvas.style.cursor = g ? 'pointer' : 'grab'; } return; }
  const dx = e.clientX - down.x; if (!down.moved && Math.abs(dx) > 7) { down.moved = true; body.hold(true); }
  if (down.moved) body.turn(down.yaw + dx * .011);
}, { passive: true });
const lift = (e) => {
  if (!down) return; const d = down; down = null; body?.hold(false);
  if (d.moved || e.type === 'pointercancel' || where !== 'hero' || Math.abs(e.clientY - d.y) > 7) return;
  const r = canvas.getBoundingClientRect(), g = body.pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); if (g) toggle(g, 'body');
};
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
addEventListener('resize', () => { fit(); if (body) { measure(); draw(); } });

// ---- the night: two days in one slider
const EVE = 22.75, range = $('#time'), leftList = $('#left');
leftList.innerHTML = IDS.map((id) => `<li data-id="${id}"><i></i><b>${GROUPS[id].label}</b><small></small></li>`).join('');
/** Hits at t hours after 10:45 pm: this morning's session, yesterday's, and the week before. */
const nightHits = (t) => { const s = EVE - MORNING + t; return [...today.focus.map((id) => ({ id, h: EVE - 9.75 + t })), ...hits(s)]; };
let touched = false, run = 0;
function paintNight(now) {
  const t = +range.value, h = nightHits(t), f = fatigue(h), at = EVE + t, text = `${dayName(at)}, ${clock(at)}`;
  $('#when').textContent = text; range.setAttribute('aria-valuetext', text); range.style.setProperty('--v', `${t / 32 * 100}%`);
  let all = true;
  for (const li of leftList.children) {
    const id = li.dataset.id, pct = groupPct(f, id), ok = isReady(pct); all &&= ok; li.style.setProperty('--p', pct);
    const when = at + (ok ? 0 : hoursLeft(h, id));
    li.lastChild.textContent = ok ? 'Ready' : `${dayName(when) === dayName(at) ? '' : `${dayName(when).slice(0, 3)} `}${clock(when)}`;
  }
  $('#night-h').classList.toggle('done', all); $('#night').style.setProperty('--t', (t / 32).toFixed(3)); $('#night').style.setProperty('--sun', Math.max(0, (t - 27) / 5).toFixed(3));
  if (where === 'night') body?.set(levels(f), groupOf, now);
  if (nightOn) $('#clock').textContent = clock(at);
}
function resetNight() { cancelAnimationFrame(run); touched = false; range.value = 0; paintNight(); }
range.addEventListener('input', () => { touched = true; cancelAnimationFrame(run); paintNight(); });
let nightOn = false;
new IntersectionObserver(([e]) => {
  if (!e.isIntersecting || touched || calm || +range.value) return; const t0 = performance.now() + 700; touched = true;
  const step = (n) => { const k = Math.min(1, Math.max(0, (n - t0) / 6500)); range.value = 32 * (k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2); paintNight(); if (k < 1) run = requestAnimationFrame(step); }; run = requestAnimationFrame(step);
}, { threshold: .6, rootMargin: '0px 0px -96px 0px' }).observe(range);

// ---- name that move
const MOVES = [
  { say: 'Good morning', opts: ['Polite bow', 'Good morning', 'Lost a coin'], yes: 'Yes, really.', no: "Nice try. It's called a good morning.", next: 'Next one', label: 'someone bends forward at the hips with their hands behind their head' },
  { say: 'Skullcrusher', opts: ['Sleepy press', 'Forehead dip', 'Skullcrusher'], yes: 'Correct, and a little worrying.', no: "It's a skullcrusher. A little worrying.", next: 'One more', label: 'someone lies on a bench and lowers a bar towards their forehead' },
  { say: 'Dead bug', opts: ['Dead bug', 'Dizzy turtle', 'Slow panic'], yes: 'Yep. Who names these?', no: 'Dead bug. Who names these?', next: 'So how do I find it?', label: 'someone lies on their back, moving opposite arms and legs' },
];
let round = 0; const card = $('#card video'), next = $('#next'), tag = $('#tag');
function ask() {
  const m = MOVES[round]; card.poster = `assets/home/move_${round + 1}.webp`; card.src = `assets/home/move_${round + 1}.mp4`; card.setAttribute('aria-label', `An exercise clip: ${m.label}.`); if (!calm && round) card.play().catch(() => {});
  tag.firstChild.textContent = '?'; $('#verdict').textContent = ''; next.hidden = true;
  $('#answers').innerHTML = m.opts.map((o) => `<button>${o}</button>`).join('');
}
$('#answers').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const m = MOVES[round], ok = b.textContent === m.say;
  for (const x of $('#answers').children) { x.disabled = true; if (x.textContent === m.say) x.className = 'yes'; } if (!ok) b.className = 'no';
  tag.firstChild.textContent = m.say; tag.classList.remove('flip'); void tag.offsetWidth; tag.classList.add('flip');
  $('#verdict').textContent = ok ? m.yes : m.no; next.textContent = m.next; next.hidden = false; next.focus({ preventScroll: true });
});
next.addEventListener('click', () => { if (round < MOVES.length - 1) { round++; ask(); $('#answers button').focus({ preventScroll: true }); } else $('#find').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); });
ask();

// ---- the Pictures loop and its four steps
const fv = $('#find-v'), beats = $$('#beats li'), T = beats.map((l) => +l.firstChild.dataset.t);
let shown = 0; const mark = () => { const i = T.filter((t) => fv.currentTime >= t - .05).length - 1; if (i !== shown && i >= 0) { shown = i; beats.forEach((l, j) => l.classList.toggle('on', j === i)); } };
fv.addEventListener('timeupdate', mark); fv.addEventListener('seeked', mark);
beats.forEach((l, i) => l.firstChild.addEventListener('click', () => { fv.currentTime = T[i]; fv.play().catch(() => {}); }));

// ---- log a set on the real screen
const log = $('#log'), tick = $('#tick'), ROW = [512.3, 565.3, 618.3, 671.3]; let set = 0;
const sit = () => { tick.style.top = `calc(${(ROW[set] + 15) / 9.56}% - ${tick.offsetHeight / 2 || 10}px)`; tick.setAttribute('aria-label', `Tick set ${set + 1}`); };
const shot = (i) => { let e = $$('img', log)[i]; if (!e) { e = new Image(640, 1391); e.alt = ''; e.src = `assets/home/log_${i}.webp`; tick.before(e); } return e; };
const says = $('#log-say'), SAY = ['Go on, tap the box.', '1 of 4. Rest: one minute.', 'Two more.', 'Last one.', 'Done. 2,100 kg lifted. '];
function log_(i) { set = i; const e = shot(i), on = () => $$('img', log).forEach((x) => x.classList.toggle('on', x === e)); e.decode ? e.decode().then(on, on) : on(); says.textContent = SAY[i]; tick.hidden = i > 3; if (i < 4) sit(); else { const b = document.createElement('button'); b.textContent = 'Do it again'; b.onclick = () => { log_(0); tick.focus({ preventScroll: true }); }; says.append(b); } }
tick.addEventListener('click', () => log_(set + 1)); tick.addEventListener('pointerenter', () => { for (let i = 1; i < 5; i++) shot(i); }, { once: true });
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { sit(); for (let i = 1; i < 5; i++) shot(i); o.disconnect(); } }, { rootMargin: '200px' }).observe(log);

// ---- send it
const pair = $('#pair'), send = () => { if (pair.classList.contains('sent')) return; pair.classList.add('sent'); const [a, b] = $$('.a img', pair); a.classList.remove('on'); b.classList.add('on'); };
$('#go').addEventListener('click', send);
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); setTimeout(send, calm ? 0 : 1500); } }, { threshold: .55 }).observe(pair);

// ---- clips play only while you can see them
const watch = new IntersectionObserver((l) => { for (const { target: v, isIntersecting: on } of l) { if (on && !calm) v.play().catch(() => {}); else v.pause(); } }, { threshold: .3 });
[card, fv].forEach((v) => { if (calm) v.controls = true; watch.observe(v); });

// ---- the film
const cinema = $('#cinema'), film = $('video', cinema);
for (const b of $$('[data-film]')) b.addEventListener('click', () => { if (!film.src) film.src = 'assets/home/film.mp4'; cinema.showModal ? cinema.showModal() : cinema.setAttribute('open', ''); film.play().catch(() => {}); });
const shut = () => { film.pause(); cinema.close?.(); }; $('.x', cinema).addEventListener('click', shut); cinema.addEventListener('click', (e) => e.target === cinema && shut()); cinema.addEventListener('close', () => film.pause());

// ---- the bar with the page's clock
const dock = $('#dock'), last = { hero: true, end: false, quiet: false }; const bar = () => { const up = !last.hero && !last.end && !last.quiet; dock.classList.toggle('up', up); dock.ariaHidden = !up; };
new IntersectionObserver(([e]) => { last.hero = e.isIntersecting || e.boundingClientRect.top > 0; bar(); }).observe($('.hero .stores'));
new IntersectionObserver(([e]) => { last.end = e.isIntersecting; bar(); }).observe($('.end .stores'));
const paper = $('meta[name=theme-color]'), times = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { paper.content = getComputedStyle(e.target).backgroundColor; nightOn = e.target.id === 'night'; last.quiet = 'quiet' in e.target.dataset; bar(); if (nightOn) paintNight(); else if (e.target.dataset.time) $('#clock').textContent = e.target.dataset.time; } }, { rootMargin: '-50% 0px -50% 0px' });
$$('section').forEach((s) => times.observe(s));

// ---- the right store for this phone
const inApp = /Instagram|FBAN|FBAV|FB_IAB/.test(navigator.userAgent), ref = encodeURIComponent('utm_source=liftz-web&utm_medium=web&utm_campaign=web');
const PLAY = `https://play.google.com/store/apps/details?id=com.linkesh.liftz&referrer=${ref}`, APPLE = 'https://apps.apple.com/app/apple-store/id6779775357';
const playLink = root.classList.contains('android') && inApp ? `intent://details?id=com.linkesh.liftz&referrer=${ref}#Intent;scheme=market;package=com.android.vending;S.browser_fallback_url=${encodeURIComponent(PLAY)};end` : PLAY;
$$('[data-store=android]').forEach((a) => { a.href = playLink; }); $$('[data-store=ios]').forEach((a) => { a.href = APPLE; });
if (root.classList.contains('android')) $('[data-get]').href = playLink; if (root.classList.contains('ios')) $('[data-get]').href = APPLE;

paintMorning(true); document.fonts?.ready.then(fit);
const soon = window.requestIdleCallback || ((f) => setTimeout(f, 200));
document.readyState === 'complete' ? soon(wake) : addEventListener('load', () => soon(wake));
