// Your own voice, there and back at the speed of light. The numbers behind it: how long that takes at this moment, who can send and who can hear it,
// when someone speaks, how loud that is, how the voice is kept until it is due, and what a radio makes of it. The page is in app/echo.js.
import { C, BODIES, PLANETS, earth, earthTurn, ground, lookFrom, moon, planet } from './astro.js';
import { SITES } from './dsn.js';
import { add, apply, clamp, len, lerp, sub } from './math.js';

/** Whom one can call. They are shown by how long that takes, which for the planets changes from month to month. */
export const CALLED = ['moon', 'webb', 'venus', 'mars', 'sun', 'mercury', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'voyager2', 'voyager1'];

// --- There and back ----------------------------------------------------------------------------------------------------------------------
/** Where something is at any time. Of a spacecraft whose path is only known up to some day, it is the last known place. */
function wayOf(key, fleet) {
  if (key === 'moon') return moon;
  if (key === 'sun') return () => [0, 0, 0];
  if (PLANETS[key]) return ms => planet(key, ms);
  const craft = fleet?.byKey.get(key);
  let last = null;
  return ms => (last = craft?.where(ms) ?? last);
}
/** A place on the ground, among the planets. */
const standing = site => ms => add(earth(ms), apply(earthTurn(ms), ground(site.lat, site.lon, site.height ?? 0)));

/**
 * From one thing that moves to another and back to a third, at the speed of light: how many seconds each way takes, and the kilometers of both.
 * `near` is how far the ground over there is from its middle: that is where the signal turns round.
 */
export function thereAndBack(from, to, home, ms, near = 0) {
  const start = from(ms);
  let out = 0,
    back = 0;
  for (let i = 0; i < 8; i++) out = (len(sub(to(ms + out * 1000), start)) - near) / C;
  const turn = to(ms + out * 1000);
  for (let i = 0; i < 8; i++) back = (len(sub(home(ms + (out + back) * 1000), turn)) - near) / C;
  return { out, back, all: out + back, km: (out + back) * C };
}
/** Radio does not go through the Earth. So the call goes out from the visitor's city if that is on the right side, or else from the antenna that sees it best. */
export function whoSees(place, at, ms) {
  if (place && lookFrom(place, at, ms).el > 3) return { name: place.name, lat: place.lat, lon: place.lon, city: true };
  const [best] = Object.values(SITES)
    .map(site => ({ site, el: lookFrom(site, at, ms).el }))
    .sort((a, b) => b.el - a.el);
  const { key, name, lat, lon, height } = best.site;
  return { key, name, lat, lon, height };
}
/** A call that begins at a moment: how long it takes, where it leaves from, and where it comes back to, since the Earth turns meanwhile. Null if nobody knows where the other one is. */
export function callTo(key, place, ms, fleet) {
  const to = wayOf(key, fleet),
    at = to(ms);
  if (!at) return null;
  const from = whoSees(place, at, ms),
    near = BODIES[key]?.r ?? 0,
    rough = thereAndBack(standing(from), to, standing(from), ms, near),
    then = ms + rough.all * 1000,
    home = whoSees(place, to(then), then);
  return { ...thereAndBack(standing(from), to, standing(home), ms, near), from, home };
}
/** Whom to call, from the nearest at this moment to the farthest: { key, call }. */
export const byDelay = (place, ms, fleet) =>
  CALLED.map(key => ({ key, call: callTo(key, place, ms, fleet) }))
    .filter(c => c.call)
    .sort((a, b) => a.call.all - b.call.all);

/** "2.4 s", "16 min", "2.6 h", "48 h" */
export function shortly(s) {
  if (s < 9.95) return `${s.toFixed(1)} s`;
  if (s < 99.5) return `${Math.round(s)} s`;
  const m = Math.round(s / 60);
  if (m < 100) return `${m} min`;
  const h = s / 3600;
  return `${h < 9.95 ? +h.toFixed(1) : Math.round(h)} h`;
}

// --- How loud it is ----------------------------------------------------------------------------------------------------------------------
/** So many times a second. In that time, light goes as far as from one end of the Earth to about the middle of it. */
export const STEPS = 100;
/** How strong a sound is on average. */
export function strength(sound, from = 0, to = sound.length) {
  let sum = 0;
  for (let i = from; i < to; i++) sum += sound[i] ** 2;
  return Math.sqrt(sum / Math.max(1, to - from));
}
/** The same as our ears judge it: 0 for a quiet room, 1 for someone who speaks up. */
export const loudness = strong => clamp((20 * Math.log10(strong + 1e-7) + 50) / 38);
/** A whole sound, step by step. */
export const loudnessOf = (sound, rate) =>
  Array.from({ length: Math.ceil((sound.length / rate) * STEPS) }, (_, i) => loudness(strength(sound, Math.round((i * rate) / STEPS), Math.min(sound.length, Math.round(((i + 1) * rate) / STEPS)))));
/** Fewer steps for the same sound, each as loud as the loudest that it stands for. */
export const fewer = (loud, n) => Array.from({ length: n }, (_, i) => Math.max(0, ...loud.slice(Math.floor((i * loud.length) / n), Math.max(Math.floor((i * loud.length) / n) + 1, Math.floor(((i + 1) * loud.length) / n)))));

/**
 * Waits for a voice, and notices when it is over. Tell it how strong the sound is, a hundred times a second. It goes from "quiet" to "voice" and on to
 * "over", after a pause or when there have been `most` steps. `began` and `ended` are the steps between which somebody spoke.
 */
export function hark(most, pause = 65) {
  const lately = [];
  let now = 0,
    steps = 0,
    above = 0,
    below = 0,
    top = 0,
    room = 0;
  const ear = {
    phase: 'quiet',
    began: -1,
    ended: -1,
    hear(strong) {
      const step = steps++;
      now = step ? lerp(now, strong, 0.45) : strong;
      if (ear.phase === 'quiet') {
        lately.push(now);
        if (lately.length > 150) lately.shift();
        room = Math.min(...lately); // there is always a moment without a word in a second and a half
        above = now > Math.max(3.2 * room, 0.006) ? above + 1 : 0;
        if (above < 4) return ear.phase;
        ear.phase = 'voice';
        ear.began = Math.max(0, step - above - 9); // the first sound of a word is often a soft one
      }
      if (ear.phase === 'voice') {
        top = Math.max(top, now);
        below = now < Math.max(2 * room, 0.004, 0.07 * top) ? below + 1 : 0;
        const full = step - ear.began >= most;
        if (below >= pause || full) {
          ear.phase = 'over';
          ear.ended = full ? ear.began + most : step - below + 14;
        }
      }
      return ear.phase;
    },
    /** Someone says so before that. */
    stop() {
      if (ear.phase === 'voice') Object.assign(ear, { phase: 'over', ended: Math.min(ear.began + most, steps) });
      return ear.phase;
    },
  };
  return ear;
}

/** Where each step of a voice is, `since` seconds after it began to leave: { way, at, loud }, with `at` from 0 at home to 1 over there, on the way "out" or "back". */
export function onTheWay(loud, since, { out, back }) {
  const list = [];
  for (let i = Math.max(0, Math.ceil((since - out - back) * STEPS)); i < loud.length; i++) {
    const s = since - i / STEPS;
    if (s < 0) break;
    list.push(s < out ? { way: 'out', at: s / out, loud: loud[i] } : { way: 'back', at: 1 - (s - out) / back, loud: loud[i] });
  }
  return list;
}

// --- The sound ---------------------------------------------------------------------------------------------------------------------------
/** A voice is kept at this many samples a second, as on the telephone, and played at that. */
export const KEPT = 8000,
  PLAYED = 24000;

const FINE = 2048;
/** How much the neighbors of a sample count when nothing above `cut` Hz may be left, from the middle outward. */
function lowpass(cut) {
  const weights = new Float32Array(FINE + 2);
  for (let i = 0; i <= FINE; i++) {
    const x = (i / FINE) * 20 * Math.PI, // ten swings to each side
      w = (i / FINE) * Math.PI;
    weights[i] = (x ? Math.sin(x) / x : 1) * (0.42 + 0.5 * Math.cos(w) + 0.08 * Math.cos(2 * w));
  }
  return { reach: 10 / cut, weights };
}
/** A sound at another number of samples a second, without anything above `cut` Hz. */
export function resample(sound, from, to, cut = 0.45 * Math.min(from, to)) {
  const { reach, weights } = lowpass(cut),
    half = reach * from,
    gain = (2 * cut) / from,
    out = new Float32Array(Math.floor((sound.length * to) / from));
  for (let n = 0; n < out.length; n++) {
    const middle = (n * from) / to,
      last = Math.min(sound.length - 1, Math.floor(middle + half));
    let sum = 0;
    for (let i = Math.max(0, Math.ceil(middle - half)); i <= last; i++) {
      const at = (Math.abs(i - middle) / half) * FINE,
        j = at | 0;
      sum += sound[i] * (weights[j] + (weights[j + 1] - weights[j]) * (at - j));
    }
    out[n] = sum * gain;
  }
  return out;
}
/** Without anything below `cut` Hz: two filters of the usual kind, one after the other. */
export function highpass(sound, rate, cut) {
  const w = (2 * Math.PI * cut) / rate,
    c = Math.cos(w);
  let out = sound;
  for (const q of [0.5412, 1.3066]) {
    const a = Math.sin(w) / (2 * q),
      [b0, b1, a1, a2] = [(1 + c) / 2 / (1 + a), -(1 + c) / (1 + a), (-2 * c) / (1 + a), (1 - a) / (1 + a)],
      from = out;
    let [x1, x2, y1, y2] = [0, 0, 0, 0];
    out = from.map(x => {
      const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
      [x2, x1, y2, y1] = [x1, x, y1, y];
      return y;
    });
  }
  return out;
}

/** Numbers from 0 to 1 that look like chance, but are the same every time. */
export function chance(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}
/** What is heard when nobody speaks: the hiss of a receiver, as strong as asked for. Its end fits its beginning, so that it can go on and on. */
export function hissOf(seconds, strong, rate = PLAYED, seed = 7) {
  const next = chance(seed),
    n = Math.round(seconds * rate),
    lap = Math.min(n >> 2, Math.round(0.1 * rate)),
    raw = Float32Array.from({ length: n + lap }, () => next() + next() - 1),
    soft = highpass(resample(raw, rate, rate, 2700), rate, 300),
    out = soft.slice(0, n);
  for (let i = 0; i < lap; i++) out[i] = soft[i] * Math.sqrt(i / lap) + soft[n + i] * Math.sqrt(1 - i / lap);
  const gain = strong / strength(out);
  return out.map(x => x * gain);
}

/** Bring a voice to the same strength, whoever speaks and however far from the microphone. What is much louder than the rest is held back. */
export function evenOut(sound, strong = 0.14) {
  const steps = [];
  for (let i = 0; i < sound.length; i += 80) steps.push(strength(sound, i, Math.min(i + 80, sound.length)));
  steps.sort((a, b) => b - a);
  const loud = steps.slice(0, Math.max(1, Math.ceil(steps.length * 0.4))).reduce((sum, s) => sum + s, 0) / Math.max(1, Math.ceil(steps.length * 0.4)),
    gain = Math.min(60, strong / Math.max(loud, 1e-6));
  return sound.map(x => 0.9 * Math.tanh((x * gain) / 0.9));
}
/**
 * What a radio makes of a voice that has been out there: thin, because only the middle of the sound gets through, slowly swelling and fading, and from the
 * Moon a little blurred, because the edge of the ball answers up to 11.6 thousandths of a second after its middle.
 */
export function received(voice, { ball = false, seed = 3 } = {}) {
  const next = chance(seed),
    thin = resample(highpass(voice, KEPT, 300), KEPT, PLAYED, 2700),
    out = new Float32Array(thin.length + (ball ? Math.round(0.0116 * PLAYED) : 0));
  out.set(thin);
  if (ball)
    for (let i = 0; i < 16; i++) {
      const late = Math.round((0.0004 + 0.0112 * next() ** 1.7) * PLAYED),
        much = (next() < 0.5 ? -1 : 1) * 0.16 * Math.exp((-late / PLAYED) * 260);
      for (let j = 0; j < thin.length; j++) out[j + late] += thin[j] * much;
    }
  // It swells and fades about twice a second.
  const swell = Array.from({ length: Math.ceil((out.length / PLAYED) * 2.4) + 2 }, () => next());
  for (let i = 0; i < out.length; i++) {
    const t = (i / PLAYED) * 2.4,
      j = t | 0,
      s = (1 - Math.cos((t - j) * Math.PI)) / 2;
    out[i] *= 0.58 + 0.42 * lerp(swell[j], swell[j + 1], s);
  }
  return evenOut(out);
}

// --- Without a microphone ----------------------------------------------------------------------------------------------------------------
const MORSE = { H: '....', I: '..' };
/** "HI" in Morse code, as short and long tones. That was all that the first satellite of the radio amateurs ever said. */
export function knock(text = 'HI', rate = KEPT, unit = 0.085, hertz = 700) {
  const marks = [];
  let t = 0;
  for (const letter of text) {
    for (const mark of MORSE[letter]) {
      const long = mark === '-' ? 3 : 1;
      marks.push([t, long]);
      t += long + 1;
    }
    t += 2; // with the one after each mark, three between letters
  }
  const out = new Float32Array(Math.round((t - 3) * unit * rate));
  for (const [from, long] of marks) {
    const a = Math.round(from * unit * rate),
      n = Math.round(long * unit * rate),
      ramp = 0.006 * rate; // without this, it clicks
    for (let i = 0; i < n && a + i < out.length; i++) out[a + i] = 0.4 * Math.sin((2 * Math.PI * hertz * i) / rate) * Math.min(1, i / ramp, (n - i) / ramp);
  }
  return out;
}

// --- Kept until it is due ----------------------------------------------------------------------------------------------------------------
/** One byte for each sample, finer where it is quiet, as the telephone has done it since the sixties. */
export function pack(sound) {
  let text = '';
  for (const x of sound) {
    const y = (Math.sign(x) * Math.log1p(255 * Math.min(1, Math.abs(x)))) / Math.log(256);
    text += String.fromCharCode(Math.round(y * 127) + 128);
  }
  return btoa(text);
}
export function unpack(text) {
  return Float32Array.from(atob(text), c => {
    const y = (c.charCodeAt(0) - 128) / 127;
    return (Math.sign(y) * (256 ** Math.abs(y) - 1)) / 255;
  });
}
/** So many are kept. Those that have been heard go first, and then the oldest. */
const MOST = 12;
export function keepOnly(list, most = MOST) {
  const by = [...list].sort((a, b) => !!a.heard - !!b.heard || b.at - a.at).slice(0, most);
  return list.filter(e => by.includes(e));
}
/** What was kept, as long as it makes sense: people can change what their browser remembers. */
export const sane = list =>
  (Array.isArray(list) ? list : []).filter(
    e => e && CALLED.includes(e.to) && [e.at, e.out, e.back].every(Number.isFinite) && e.out > 0 && e.back > 0 && typeof e.sound === 'string' && /^[A-Za-z0-9+/]+=*$/.test(e.sound) && [e.from, e.home].every(p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon)),
  );
/** When an echo is due. */
export const dueAt = e => e.at + (e.out + e.back) * 1000;

/** A sound as a file that every player knows. */
export function wave(sound, rate = PLAYED) {
  const bytes = new DataView(new ArrayBuffer(44 + sound.length * 2)),
    word = (at, text) => [...text].forEach((c, i) => bytes.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF');
  bytes.setUint32(4, 36 + sound.length * 2, true);
  word(8, 'WAVEfmt ');
  bytes.setUint32(16, 16, true);
  bytes.setUint16(20, 1, true); // plain samples
  bytes.setUint16(22, 1, true); // one channel
  bytes.setUint32(24, rate, true);
  bytes.setUint32(28, rate * 2, true);
  bytes.setUint16(32, 2, true);
  bytes.setUint16(34, 16, true);
  word(36, 'data');
  bytes.setUint32(40, sound.length * 2, true);
  sound.forEach((x, i) => bytes.setInt16(44 + i * 2, Math.round(clamp(x, -1, 1) * 32767), true));
  return bytes.buffer;
}
