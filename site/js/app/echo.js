// Calling the Moon, the planets and far spacecraft with your own voice: listening, sending it off, and playing it again when light would be back.
// Nothing leaves the browser, and what is due much later is kept there. The numbers are in ../echo.js, the sound in ../radio.js, and scene/echo.js draws it.
import { state, scene, changed, narrow, store, toast } from './state.js';
import { time, clock, setTime, goLive, MIN } from './time.js';
import { choose, fly, openCard, sideView } from './navigate.js';
import { CALLED, KEPT, PLAYED, STEPS, byDelay, callTo, dueAt, evenOut, hissOf, keepOnly, knock, loudnessOf, pack, received, sane, unpack, wave } from '../echo.js';
import * as radio from '../radio.js';
import { UPS } from '../camera.js';
import { BODIES, earth } from '../astro.js';
import { add, cross, dot, len, mul, sub, unit } from '../math.js';

const FIRST = 'moon';
export const isEcho = key => CALLED.includes(key);
const NAMES = { moon: 'the Moon', sun: 'the Sun', webb: 'Webb' };
/** What it is called in a sentence. */
export const nameOf = key => NAMES[key] ?? BODIES[key]?.name ?? scene.signals.fleet?.byKey.get(key)?.name ?? key;
/** Whether it is worth staying for: the Moon and Webb. For the others, the echo is kept. */
export const quick = call => call.all < 90;
/** Whoever is called is in the middle of the Earth's sky, or among the planets. */
const nearby = key => key === 'moon' || key === 'webb';

// --- What is kept ------------------------------------------------------------------------------------------------------------------------
let kept = sane(store.get('echoes'));
/** Returns whether the browser lets us keep anything. */
const save = () => store.set('echoes', kept.map(({ to, at, out, back, from, home, knock, sound, heard, told }) => ({ to, at, out, back, from, home, knock, sound, heard, told })));
/** Its samples, and how loud it is from step to step. Only worked out when somebody wants them. */
const soundOf = v => (v.samples ??= unpack(v.sound));
const drawable = v => Object.assign(v, { loud: v.loud ?? loudnessOf(soundOf(v), KEPT) });
/** Those that are not back yet, or have not been heard, the next one first. `ready` says whether it can be heard. */
export const waiting = key => kept.filter(v => !v.heard && (!key || v.to === key)).sort((a, b) => dueAt(a) - dueAt(b)).map(v => ({ v, due: dueAt(v), ready: Date.now() >= dueAt(v) }));

// --- How to stand ------------------------------------------------------------------------------------------------------------------------
/** From the side, with home and the one we call at the two ends of the picture. */
function standFor(key) {
  const near = nearby(key),
    { ms } = time,
    k = near ? 0.42 : state.trueDistances ? 1 : 0.42,
    home = earth(ms),
    way = sub(scene.where(key, ms, k), home),
    along = unit(way),
    level = unit(cross(UPS.sun, along)),
    // Near home, from the side of the Sun, so that we see what it shines on. Farther out from the one where home is on the right, clear of the words.
    side = near && dot(level, unit(mul(home, -1))) < 0 ? mul(level, -1) : level,
    over = unit(sub(UPS.sun, mul(along, dot(UPS.sun, along))));
  return sideView(key, unit(add(side, mul(over, near ? 0.3 : 0.62))), (len(way) / 2) * (narrow() ? 1.1 : 1), k); // on a phone, the words are long
}

// --- The page ----------------------------------------------------------------------------------------------------------------------------
/** How long it takes at this moment, from where, and to where. */
function tune(e, ms = Date.now()) {
  e.asked = ms;
  e.call = callTo(e.key, state.place, ms, scene.signals.fleet) ?? e.call;
}
/** Give the picture what there is to draw. */
function draw() {
  const { echo } = scene,
    e = state.echo;
  echo.call = e?.call ? { to: e.key, ...e.call } : null;
  echo.voices = [...(e?.voice && !kept.includes(e.voice) ? [e.voice] : []), ...kept.filter(v => !v.heard || v === e?.voice).map(drawable)];
  echo.live = !!e && ['asking', 'open', 'voice', 'back'].includes(e.phase);
  scene.touch();
}
function turnTo(e, phase) {
  if (state.echo !== e) return;
  e.phase = phase;
  draw();
  changed();
}
export function showEcho(key) {
  const was = state.echo;
  if (was?.key === key) {
    if (['ready', 'heard', 'deaf', 'silent'].includes(was.phase)) tune(was); // it may be another city now
    draw();
    return fly(standFor(key), 1.6);
  }
  silence();
  if (!time.live) goLive();
  const e = (state.echo = { key, phase: 'ready', call: null, voice: null, film: false });
  tune(e);
  if (!e.call) return choose({ echo: FIRST }); // nobody knows where that is
  const [next] = waiting(key);
  if (next) Object.assign(e, { voice: next.v, phase: next.ready ? 'due' : 'away' });
  draw();
  fly(standFor(key), was ? 2.6 : 4);
}
/** The microphone goes off, and whatever is heard ends. */
function silence() {
  state.echo?.ear?.close();
  radio.rest();
}
export function leaveEcho(kind) {
  if (!state.echo || kind === 'echo') return;
  silence();
  state.echo = null;
  draw();
}
document.addEventListener('visibilitychange', () => {
  const e = state.echo;
  if (!document.hidden || !e?.ear) return;
  e.ear.close(); // nobody should be listened to who isn't looking
  Object.assign(e, { ear: null, voice: null });
  turnTo(e, 'ready');
});

// --- Speaking ----------------------------------------------------------------------------------------------------------------------------
/** The two tones with which Houston once switched the antennas of Apollo on and off. */
const ON = 2525,
  OFF = 2475;
/** How strong the hiss is. The farther, the weaker the signal. */
const hissFor = all => 0.013 + 0.0045 * Math.log10(all);
/** So long may someone speak. To the Moon, that ends just before the echo begins, or the microphone would hear it. */
export const mostFor = call => Math.min(6, call.all - 0.45);

/** What somebody said, or knocked, sets out. `at` is when it began, on the clock for sound. */
function send(e, { sound, at, knock }, loud) {
  const ms = radio.onTheClock(at),
    call = callTo(e.key, state.place, ms, scene.signals.fleet) ?? e.call,
    even = evenOut(sound),
    v = { to: e.key, at: ms, out: call.out, back: call.back, from: call.from, home: call.home, knock, samples: even, loud };
  Object.assign(e, { call, asked: ms, voice: v, film: false, ear: null });
  if (quick(call)) expect(e, at);
  else {
    v.sound = pack(even);
    kept = keepOnly([...kept, v]);
    e.lost = !save();
    radio.speaker();
  }
  turnTo(e, 'away');
}
/** The echo of something that set out at `at` is heard when light would be back. */
function expect(e, at) {
  const { voice: v } = e,
    due = at + v.out + v.back;
  radio.speaker();
  radio.openChannel(radio.now() + 0.05, due + v.samples.length / KEPT + 0.2, hissFor(v.out + v.back));
  e.over = radio.play(received(v.samples, { ball: !!BODIES[v.to] }), PLAYED, due);
  e.due = due;
}
async function speak() {
  const e = state.echo;
  if (e.phase === 'voice') return e.ear?.stop(); // that was all
  if (e.phase === 'open') {
    silence(); // never mind
    Object.assign(e, { ear: null, voice: null });
    return turnTo(e, 'ready');
  }
  if (e.phase === 'asking') return;
  silence();
  goLive();
  tune(e);
  Object.assign(e, { voice: null, film: false });
  turnTo(e, 'asking');
  const { from, home, out, back } = e.call,
    live = { to: e.key, from, home, out, back, at: 0, loud: [] };
  try {
    const ear = await radio.openEar({
      most: mostFor(e.call),
      patience: 9,
      from() {
        if (state.echo !== e) return Infinity; // they have left while the browser was asking
        const over = radio.beep(ON, radio.now() + 0.05 + radio.late(), 0.25);
        turnTo(e, 'open');
        return over + 0.1;
      },
      step(loud, at) {
        if (!live.loud.length) {
          live.at = radio.onTheClock(at);
          e.voice = live;
          draw();
        }
        live.loud.push(loud);
      },
      turn: () => turnTo(e, 'voice'),
      over(said) {
        if (state.echo !== e) return;
        e.ear = null;
        if (!said) {
          e.voice = null;
          radio.speaker();
          return turnTo(e, 'silent');
        }
        radio.beep(OFF, radio.now() + 0.02, 0.25);
        send(e, said, live.loud.slice(said.step, said.step + Math.ceil((said.sound.length / KEPT) * STEPS)));
      },
    });
    if (state.echo === e && e.phase !== 'away') e.ear = ear;
    else if (state.echo !== e) ear.close();
  } catch (error) {
    e.why = error.name;
    turnTo(e, 'deaf');
  }
}
/** Without a microphone: "HI" in Morse code. */
async function tap() {
  const e = state.echo;
  silence();
  goLive();
  await radio.wake();
  tune(e);
  const sound = knock(),
    at = radio.now() + 0.15;
  radio.play(received(sound), PLAYED, at, 0.5);
  send(e, { sound, at, knock: true }, loudnessOf(sound, KEPT));
}

// --- Hearing it --------------------------------------------------------------------------------------------------------------------------
/** The echo comes in. The clock stands at the moment when light is back, whether that is long ago or still to come. */
async function hear(e, v, early) {
  silence();
  Object.assign(e, { voice: v, film: early, phase: 'back', over: Infinity });
  await radio.wake();
  if (state.echo !== e) return;
  radio.speaker();
  setTime(dueAt(v) - (early ? 0 : 900), 1, null, 'echo');
  const at = radio.now() + (early ? 0.25 : 0.9),
    samples = soundOf(v);
  radio.openChannel(radio.now() + 0.05, at + samples.length / KEPT + 0.2, hissFor(v.out + v.back));
  e.over = radio.play(received(samples, { ball: !!BODIES[v.to] }), PLAYED, at);
  if (!early) {
    v.heard = true;
    save();
  }
  turnTo(e, 'back');
}
/** What was said and what came back, with the time between them if nobody has to wait for it. For a file. */
function both(v) {
  const samples = soundOf(v),
    all = v.out + v.back,
    gap = all < 90 ? all : samples.length / KEPT + 1,
    echo = received(samples, { ball: !!BODIES[v.to] }),
    said = received(samples),
    out = new Float32Array(Math.ceil((gap + 0.8) * PLAYED) + echo.length),
    hiss = hissOf(3, hissFor(all));
  said.forEach((x, i) => (out[i] += x));
  echo.forEach((x, i) => (out[Math.round(gap * PLAYED) + i] += x));
  const from = said.length,
    fade = PLAYED * 0.15;
  for (let i = from; i < out.length; i++) out[i] += hiss[i % hiss.length] * Math.min(1, (i - from) / fade, (out.length - i) / fade / 3);
  return wave(out);
}

let checked = 0;
/** Look now and then whether an echo has come back, on whatever page we are. */
function watch() {
  const now = Date.now();
  if (now - checked < 1000) return;
  checked = now;
  const back = kept.filter(v => !v.heard && !v.told && now >= dueAt(v));
  if (!back.length) return;
  for (const v of back) v.told = true;
  save();
  const e = state.echo,
    mine = e && !e.ear && back.find(v => v === e.voice);
  if (mine && !document.hidden && radio.awake()) return void hear(e, mine, false); // somebody waited for it
  if (e && ['ready', 'away', 'heard'].includes(e.phase) && back.some(v => v.to === e.key)) {
    e.voice = back.find(v => v.to === e.key);
    turnTo(e, 'due');
  } else {
    toast(`Your echo from ${nameOf(back[0].to)} is back.`);
    changed();
  }
}
/** Once a frame. */
export function followEcho() {
  watch();
  const e = state.echo;
  if (!e) return;
  if (['ready', 'heard', 'deaf', 'silent'].includes(e.phase) && time.live && Date.now() - e.asked > 3000) {
    tune(e); // the Moon moves a kilometer a second, and the ground half as fast
    draw();
  }
  if (e.phase === 'away' && e.film) {
    if (time.borrowed !== 'echo') e.film = false; // somebody took the clock
    else if (!time.rate && !time.until) hear(e, e.voice, true);
  } else if (e.phase === 'away' && e.due && radio.now() >= e.due) turnTo(e, 'back');
  if (e.phase === 'back' && radio.now() >= e.over) {
    e.due = null;
    if (e.voice.heard) goLive();
    turnTo(e, 'heard');
  }
}

/** What the buttons do, by the second part of their name. */
export const ON_ECHO = {
  open: (key = FIRST) => choose({ echo: key }),
  speak() {
    if (narrow()) openCard(false); // there is something to see
    return speak();
  },
  knock() {
    if (narrow()) openCard(false);
    return tap();
  },
  /** The whole of it once more, this time with what was said. */
  again() {
    const e = state.echo,
      { voice: v } = e;
    if (!quick(e.call)) return hear(e, v, !v.heard);
    silence();
    radio.wake().then(() => {
      if (state.echo !== e) return;
      goLive();
      const at = radio.now() + 0.4;
      e.voice = { ...v, at: radio.onTheClock(at) };
      radio.play(received(v.samples), PLAYED, at, 0.6);
      expect(e, at);
      turnTo(e, 'away');
    });
  },
  /** Let the clock run until it is back. */
  ahead() {
    const e = state.echo,
      v = e.voice,
      due = dueAt(v),
      from = time.live ? Date.now() : Math.min(time.ms, due - MIN);
    radio.wake(); // the press is now, and the sound comes later
    if (narrow()) openCard(false);
    if (scene.calm) return hear(e, v, true);
    e.film = true;
    setTime(from, Math.max(1, (due - from) / 15e3), due, 'echo');
    fly(standFor(e.key), 1.6);
    turnTo(e, 'away');
  },
  /** One that is back. */
  hear(key) {
    radio.wake();
    const [next] = waiting(key);
    if (!next) return;
    if (state.echo?.key !== next.v.to) choose({ echo: next.v.to });
    if (narrow()) openCard(false);
    return hear(state.echo, next.v, !next.ready);
  },
  /** As a file to keep. */
  save() {
    const { voice: v } = state.echo,
      a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([both(v)], { type: 'audio/wav' }));
    a.download = `echo-${v.to}.wav`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3e4);
  },
  /** Never mind. */
  forget(at) {
    kept = kept.filter(v => Math.round(v.at) !== +at);
    save();
    const e = state.echo;
    if (e?.voice && Math.round(e.voice.at) === +at) Object.assign(e, { voice: null, phase: 'ready', film: false });
    draw();
    changed();
  },
};
/** All that can be called, by how long it takes at this moment. Worked out anew every ten minutes. */
let lined = { at: 0 };
export function lineUp() {
  const now = Date.now(),
    { place } = state,
    { fleet } = scene.signals;
  if (now - lined.at > 10 * MIN || lined.place !== place || lined.fleet !== fleet) lined = { at: now, place, fleet, list: byDelay(place, now, fleet) };
  return lined.list;
}
/** When something is back: "this morning at 2:52 AM". */
export const backAt = v => clock.soon(dueAt(v));
