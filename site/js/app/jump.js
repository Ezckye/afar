// Jumping on other worlds: the film in which somebody jumps, on six of them at once or on one, and the jump that a phone has measured. The sums are in
// ../jump.js, and scene/jump.js draws it.
import { state, scene, changed, narrow, onChange, store, $ } from './state.js';
import { time, goLive, showSpeeds } from './time.js';
import { choose, fly, openCard } from './navigate.js';
import { learn, known } from './know.js';
import * as radio from '../radio.js';
import { LEAP } from '../scene/jump.js';
import { SIX, WORLDS, filmAt, gone, jumpOn, readJump, standing, worldOf } from '../jump.js';
import { clamp, lerp, smooth } from '../math.js';
import { moment } from '../moment.js';

/** How long somebody gets ready in the film: down, and up again. It goes on for a while after the last landing, and if there is none, it takes so long. */
const READY = 1.15,
  RESTS = 3,
  LONGEST = 21,
  /** How long they wait before it begins. */
  STANDS = 0.9;
/** How high one can jump at home, to choose from, in meters. */
export const HEIGHTS = [0.2, 0.3, 0.4, 0.6];
const USUAL = 0.4;
/** The camera stays where it is. Whatever moves is worked out in scene/jump.js. */
const POSE = { mode: 'world', focus: LEAP, up: 'sun', lon: 62, lat: 4, dist: 3e4, fov: 42, k: 1, aside: 0, roll: 0, turn: 0, tilt: 0, inside: false };

/** What a phone has measured, and what has been chosen. */
const kept = store.get('jump');
let own = kept?.own > 0.03 && kept.own < 1.3 ? kept.own : null,
  home = kept?.home > 0.03 && kept.home < 1.3 ? kept.home : USUAL;
export const ownHeight = () => own;
export const heightNow = () => home;

// --- The page --------------------------------------------------------------------------------------------------------------------------

export function showJump(what) {
  const was = state.jump,
    all = what === 'all';
  if (!all && !WORLDS.some(w => w.key === what)) return choose({ jump: 'all' });
  if (!known.about) learn().then(() => known.about && state.jump && changed());
  if (was?.what === what) return;
  if (was?.phone) hangUp();
  if (time.borrowed) goLive();
  const j = (state.jump = { what, all, s: 0, phase: 'ready', ready: false, runs: false, over: false, waits: 0, phone: null, found: null, speeds: [] });
  plan(j);
  show(j);
  if (was) Object.assign(j, { ready: true, runs: !scene.calm });
  else fly(POSE, scene.calm ? 0 : 3.4);
  showSpeeds();
}
/** `kind` is what comes next. */
export function leaveJump(kind) {
  if (!state.jump || kind === 'jump') return;
  hangUp();
  state.jump = null;
  scene.leaps.show = null;
}
/** Work out all the jumps of the film. */
function plan(j) {
  j.home = home;
  j.lanes = (j.all ? SIX : [j.what]).map(key => {
    const w = worldOf(key);
    return { key, w, flight: jumpOn(w, home), up: 0, best: 0, down: false };
  });
  const last = Math.max(...j.lanes.map(l => (Number.isFinite(l.flight.seconds) ? filmAt(l.flight.seconds) : 0))) || LONGEST;
  j.takes = READY + last + RESTS;
}

// --- The film --------------------------------------------------------------------------------------------------------------------------

/** From nothing to one, without any sudden start or end. */
const gently = x => x * x * (3 - 2 * x);
/** When somebody is down again in the film, or null. */
export const landsAt = l => (Number.isFinite(l.flight.seconds) ? READY + filmAt(l.flight.seconds) : null);
/** How many seconds have gone by for whoever jumps, after so many of the film. */
export const since = s => (s <= READY ? 0 : gone(s - READY));
/** How they hold themselves after so many seconds of the film. */
function poseAt({ flight }, s) {
  const on = s - READY,
    sway = Math.sin(s * 1.7);
  if (on <= 0) {
    const x = clamp(s / READY);
    return { crouch: x < 0.68 ? gently(x / 0.68) : 1 - ((x - 0.68) / 0.32) ** 2, air: 0, loose: 0, sway: 0 };
  }
  const lands = filmAt(flight.seconds),
    after = on - lands;
  if (after >= 0) {
    // The knees give way, more for whoever comes from higher up, and then stand up again.
    const deep = 0.5;
    return { crouch: deep * (after < 0.16 ? Math.sin((after / 0.16) * (Math.PI / 2)) : 1 - gently(clamp((after - 0.16) / 0.6))), air: 0, loose: 0, sway: 0 };
  }
  const long = smooth(1.6, 4, flight.seconds) || +(flight.seconds === Infinity); // there is time to spread the arms
  return { crouch: 0, air: Math.min(1, on / 0.12, (lands - on) / 0.1), loose: long * smooth(0.5, 1.7, on) * smooth(0.1, 0.9, lands - on), sway: long * sway };
}
/** Put this second of the film on the screen. */
function show(j) {
  const t = since(j.s);
  let most = 0;
  for (const l of j.lanes) {
    const { high, seconds, at } = l.flight;
    l.up = j.s > READY ? at(t) : 0;
    l.best = t >= seconds / 2 ? high : l.up;
    l.down = t >= seconds;
    if (Number.isFinite(high)) most = Math.max(most, l.best);
  }
  j.t = t;
  // There is room for the highest of those who come down again. It never gets closer again.
  scene.leaps.show = {
    lanes: j.lanes.map(l => ({ key: l.key, r: l.w.r, high: l.up, pose: poseAt(l, j.s) })),
    top: 1.12 * most + 2.6,
    along: !j.all,
  };
  scene.touch();
}

// --- The heartbeat ---------------------------------------------------------------------------------------------------------------------

let told = '';
/** Once a frame. Returns true when the sentence on the picture should be read again. */
export function followJump(dt, fingers) {
  const j = state.jump;
  if (!j) return false;
  const { camera } = scene;
  if (fingers && !camera.flying) camera.go(POSE, { seconds: 0, ms: time.ms }); // there is nowhere else to look from
  if (!j.ready) {
    if (camera.flying || scene.leaps.on < 1) return false;
    Object.assign(j, { ready: true, runs: !scene.calm && j.phase === 'ready' }); // somebody may have pressed for their own jump already
    changed();
  }
  if (j.phone) listen(j);
  if (j.phase === 'found' && moment() > j.goes) {
    j.phase = 'ready';
    play(j);
  }
  if (j.runs) step(j, dt);
  const now = stageOf(j);
  if (now === told) return false;
  told = now;
  return true;
}
function step(j, dt) {
  if (j.waits < STANDS && j.s === 0) {
    j.waits += dt;
    return;
  }
  const down = j.lanes.filter(l => l.down).length;
  j.s = Math.min(j.takes, j.s + dt);
  show(j);
  if (j.loud && j.lanes.filter(l => l.down).length > down) thud();
  if (j.s < j.takes) return;
  Object.assign(j, { runs: false, over: true, loud: false });
  changed();
}
/** What there is to say changes with this. On one world, that is how high somebody is. */
export function stageOf(j) {
  const { lanes, s, phase } = j,
    [l] = lanes,
    going = s <= READY ? 'stands' : lanes.every(x => x.down) ? 'down' : 'air';
  return [j.what, phase, j.home, going, j.over, j.all ? lanes.filter(x => x.down).length + (lanes[4].best === lanes[4].flight.high ? 0.5 : 0) : going === 'air' ? Math.round(l.up * (l.up < 10 ? 10 : 1)) + (l.best === l.flight.high ? 'top' : '') : ''].join();
}

/** From the beginning. */
function play(j, wait = 0.3) {
  Object.assign(j, { s: 0, runs: true, over: false, waits: STANDS - wait });
  show(j);
  changed();
}
/** The button next to the strip, and the space bar. */
export function pressJump() {
  const j = state.jump;
  if (!j?.ready || j.phone) return;
  if (j.over || j.s >= j.takes || (!j.runs && !j.s)) return play(j);
  j.runs = !j.runs;
  scene.touch();
  changed();
}
/** A hand on the strip. */
export function turnJump(at) {
  const j = state.jump;
  if (!j?.ready || j.phone) return;
  Object.assign(j, { s: clamp(at, 0, j.takes), runs: false, over: at >= j.takes });
  show(j);
  changed();
}
/** So many seconds, short: "4.2 s", "24 s", "23 min", "1 h 35 min". */
export function shortly(s) {
  if (s < 9.95) return `${s.toFixed(1)} s`;
  if (s < 99.5) return `${Math.round(s)} s`;
  const m = Math.round(s / 60);
  return m < 90 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}
export const jumpClock = () => (state.jump ? { at: state.jump.s, text: `${shortly(state.jump.t)} in the air` } : null);
/** What the strip shows: from standing on the ground until everybody is down again who comes down. */
export function stripOfJump() {
  const { takes, lanes, all } = state.jump,
    who = lanes.findLast(l => Number.isFinite(l.flight.high)) ?? lanes[0],
    top = who.flight.high === Infinity ? who.flight.at(since(takes)) : who.flight.high;
  return {
    fixed: [0, takes],
    clock: { full: at => `${shortly(since(at))} in the air` },
    ticks: [[READY, 'Jump', true], ...lanes.filter(l => landsAt(l) !== null).map(l => [landsAt(l), all ? l.w.name : 'Down again', true])],
    light: { at: at => 0.04 + 0.9 * Math.sqrt(clamp(who.flight.at(since(at)) / top)), color: '#9fb4cf' },
  };
}
onChange(() => {
  const j = state.jump;
  document.body.classList.toggle('leaping', !!j);
  if (!j) return;
  const button = $('.play');
  button.hidden = !j.ready || !!j.phone;
  button.textContent = j.over ? 'Again' : j.runs ? 'Stop' : 'Play';
});

// --- Where everything is -----------------------------------------------------------------------------------------------------------------

/** How far up the feet are, so that the names of the worlds, the sentence and the bar have room below them. Once a frame, before the picture. */
export function makeGround(dt) {
  if (!state.jump) return;
  const h = $('#view').clientHeight,
    small = narrow(),
    bar = $('#tour').getBoundingClientRect(),
    card = $('#card'),
    open = small && card.classList.contains('open'),
    says = $('#says').getBoundingClientRect(),
    foot = open ? card.getBoundingClientRect().top - 60 : Math.min((bar.height ? bar.top : h - 160) - (small ? 128 : 118), says.height ? says.top - 50 : h),
    low = clamp(1 - foot / h, 0.1, 0.62),
    head = clamp(1 - (small ? 170 : 96) / h, low + 0.15, 0.96),
    { leaps } = scene,
    share = scene.calm || leaps.on < 0.05 ? 1 : Math.min(1, dt * 6);
  if (Math.abs(low - leaps.low) + Math.abs(head - leaps.head) > 0.001) scene.touch();
  leaps.low = lerp(leaps.low, low, share);
  leaps.head = lerp(leaps.head, head, share);
}

// --- With a phone ------------------------------------------------------------------------------------------------------------------------

/** Whether this is something one can hold to the chest and jump with. */
export const handy = () => 'DeviceMotionEvent' in globalThis && matchMedia('(pointer: coarse)').matches;
/** How long they have to get it to the chest, how long we wait for them to stand still, and then for the jump, and for the first reading at all. */
const LIFTS = 3.2,
  STILL = 20,
  WAITS = 12,
  DEAF = 1.5;
const turnTo = (j, phase) => {
  j.phase = phase;
  scene.touch();
  changed();
};
function feel(e) {
  const p = state.jump?.phone,
    a = e.accelerationIncludingGravity;
  if (!p || typeof a?.x !== 'number') return;
  p.list.push([e.timeStamp / 1000, a.x, a.y, a.z]);
  if (p.list.length > 1500) p.list.splice(0, 500);
}
/** The phone is not listened to any more. */
function hangUp() {
  removeEventListener('devicemotion', feel);
  if (state.jump) state.jump.phone = null;
  document.body.classList.remove('measuring');
}
async function begin() {
  const j = state.jump;
  if (j.phone || j.phase === 'asking') {
    hangUp();
    return turnTo(j, 'ready');
  }
  // Both of these have to be asked for right after the press, or the browser won't have it.
  const awake = radio.wake().catch(() => {}),
    ask = globalThis.DeviceMotionEvent?.requestPermission,
    allowed = ask ? ask.call(DeviceMotionEvent).catch(() => 'denied') : 'granted';
  Object.assign(j, { s: 0, runs: false, over: false, found: null });
  show(j);
  if (narrow()) openCard(false);
  turnTo(j, 'asking');
  const answer = await allowed;
  await Promise.race([awake, new Promise(go => setTimeout(go, 800))]); // it works without the tones as well
  if (state.jump !== j || j.phase !== 'asking') return;
  if (answer !== 'granted') return turnTo(j, 'denied');
  radio.speaker();
  j.phone = { list: [], from: performance.now(), stood: null };
  addEventListener('devicemotion', feel);
  document.body.classList.add('measuring'); // nothing on the screen should be pressed by a sleeve
  turnTo(j, 'still');
}
/** A tone, and where a phone can do that, a shake. Nobody sees the screen while the phone is at their chest. */
function call(hertz, seconds, shake) {
  if (radio.awake()) radio.beep(hertz, radio.now() + 0.02, seconds, 0.16);
  navigator.vibrate?.(shake);
}
function thud() {
  if (!radio.awake()) return;
  const rate = 24000;
  radio.play(Float32Array.from({ length: rate * 0.22 }, (_, i) => Math.sin((2 * Math.PI * (70 - (i / rate) * 110) * i) / rate) * Math.exp((-i / rate) * 22)), rate, radio.now() + 0.01, 0.5);
}
function fail(j, phase) {
  hangUp();
  call(220, 0.35, [60, 60, 60]);
  turnTo(j, phase);
}
function listen(j) {
  const p = j.phone,
    waited = (performance.now() - p.from) / 1000;
  if (!p.list.length) return waited > DEAF && fail(j, 'deaf');
  if (j.phase === 'still') {
    const stood = waited > LIFTS && standing(p.list);
    if (stood) {
      Object.assign(p, { stood, from: performance.now(), list: p.list.slice(-60) });
      call(880, 0.4, 250);
      turnTo(j, 'go');
    } else if (waited > STILL) fail(j, 'restless');
    return;
  }
  const jump = readJump(p.list, p.stood);
  if (!jump) return waited > WAITS && fail(j, 'none');
  if (jump.thrown) return fail(j, 'thrown');
  hangUp();
  call(1320, 0.18, 120);
  own = home = Math.round(jump.high * 100) / 100;
  store.set('jump', { own, home });
  Object.assign(j, { found: jump, goes: moment() + 4200, loud: true });
  plan(j);
  turnTo(j, 'found');
}

// --- What the visitor does ---------------------------------------------------------------------------------------------------------------

/** For what there is to see: on a phone, the card would cover it. */
const seeing =
  act =>
  (...of) => {
    if (narrow()) openCard(false);
    act(...of);
  };
export const ON_JUMP = {
  open: what => choose({ jump: what }),
  play: seeing(() => {
    const j = state.jump;
    if (!j.ready) return;
    hangUp();
    j.phase = 'ready';
    play(j);
  }),
  phone: () => void begin(),
  /** How high the visitor jumps at home. */
  high(m) {
    const j = state.jump;
    home = clamp(+m, 0.05, 1.2);
    store.set('jump', { own, home });
    hangUp();
    j.phase = 'ready';
    plan(j);
    if (j.ready) play(j);
    else changed();
  },
};
