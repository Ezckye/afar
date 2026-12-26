// Makes a clip of what is on the picture. While that goes on, the page behind it stands still, and Afar goes from one picture of the clip to the next at
// its own pace: move everything on by a thirtieth of a second, wait until all the maps are there, draw, write the names and the words on it, and hand it to
// the browser's own video encoder. See ../film.js for the plan, and ../mp4.js for the file.
import { changed, frameIs, narrow, reading, scene, state, $ } from './state.js';
import { goLive, showSpeeds, time } from './time.js';
import { lifted, limits } from './navigate.js';
import { busy, passBy } from './seat.js';
import { besideLadder } from './loose.js';
import { nameOf } from './cards/beside.js';
import { brighten } from './keep.js';
import { holdAt, letRun, moment } from '../moment.js';
import { namesOf, own } from '../settings.js';
import { CODECS, FPS, LOOKS_BACK, LOW, SHAPES, bitsFor, digits, firstOf, frameOf, gently, highAt, landing, lightFor, midGalaxy, midway, plainly, rowsOf, starves, underWords, unsqueezed, wayHome, wholeAt, wider } from '../film.js';
import { AU, BODIES, EARTH_R, earth } from '../astro.js';
import { RAD, TAU, clamp, dot, len, smooth, sub } from '../math.js';
import { standing } from '../camera.js';
import { listOf, mp4 } from '../mp4.js';

const view = $('#view'),
  /** Seconds before a clip begins, in which the names on its first picture come up. */
  BEFORE = 0.8,
  /** How long to wait for maps that are still on their way, in ms: for one picture, and for all of them. */
  PATIENCE = { one: 2500, all: 40e3 };

/** What the heart of the page lends us: the names on the picture, the clock, and all that runs by itself. See main.js. */
let heart = null;
export const lend = parts => (heart = parts);

let clip = null, // the one that is being shown or made
  halted = false; // whether the page behind stands still, because somebody is choosing how the clip should be
/** Whether the picture belongs to a clip now, and not to the page. */
export const filming = () => !!clip || halted;
/** The page stands still until it is told to go on. */
export function halt() {
  if (!halted) holdAt(moment());
  halted = true;
}
export function goOn() {
  halted = false;
  if (!clip) letRun();
}

/** What the page calls what it shows. */
export const nameNow = () => $('#card .grip').textContent;
/** What there is to say about it: the sentence on the picture, or if there is none, how its card begins. */
function say() {
  const lines = $('#says').dataset.text;
  if (lines) return lines.split('\n').map(plainly);
  return [state.pick ? firstOf($('#card .inside p:not(.back)')?.textContent ?? '') : ''];
}
/**
 * What a way can lead to: one thing with a name, that the camera is really next to. Some pages show many at once. And satellites, asteroids, comets and spacecraft on
 * their way are only a dot in a picture of the whole Earth or the planets. Their distance would be another one.
 */
const GOALS = new Set(['world', 'landmark', 'star', 'shape', 'site', 'berg', 'beside', 'hole', 'exo', 'small', 'galaxy']),
  MANY = /^(all|earth|zoom|slice|photos.*|milky-way)$/;
export function goalHere() {
  const [kind, what] = Object.entries(state.pick ?? {})[0] ?? [];
  if (!GOALS.has(kind) || (typeof what === 'string' && MANY.test(what)) || reading()) return null; // next to the news, the card is about them
  return (kind === 'galaxy' ? midGalaxy : midway)(kind === 'beside' ? nameOf(what.id) : nameNow());
}
/** What the way from somebody's own city is called. */
export const wayName = (place = state.place, goal = goalHere()) => (goal ? `From ${place.name} to ${goal}` : `Out from ${place.name}`);

/* ---------- Where the camera is ---------- */

/** The ways the camera can move here. */
export function movesHere() {
  const { view: v } = scene.camera,
    free = !busy() || (state.galaxies && !state.galaxies.waiting),
    r = v.mode === 'world' ? scene.sizeOf(v.focus) : 0;
  return [
    heart.film() && 'film',
    free && v.mode === 'world' && !/^(hole|row):/.test(v.focus) && 'home', // those are not drawn where they are
    free && v.mode === 'sky' && 'closer',
    free && (v.mode === 'ground' || (v.mode === 'world' && !v.inside && (!r || v.dist > r * 1.6))) && 'around',
    'runs',
  ].filter(Boolean);
}
/** A world that the Sun lights has a dark side. There, the camera only swings from side to side. The night of the Earth is full of lights, so it goes around that one. */
export const swings = v => v.mode === 'world' && ((!!BODIES[v.focus] && !['sun', 'earth'].includes(v.focus)) || /^(small|guest):/.test(v.focus));
const SWING = 50; // degrees to each side
/** The same view for a picture of another shape. What we look at fills as much of it, across whichever side is narrower. */
function fitted(v, shape) {
  const card = $('#card').getBoundingClientRect(),
    by = wider({ w: narrow() ? innerWidth : card.left, h: innerHeight }, frameOf(shape));
  if (v.mode === 'sky') return { ...v, fov: clamp(v.fov * by, 0.004, 95) };
  if (v.mode === 'ground') return { ...v, fov: clamp(v.fov * by, 9, 84) };
  const r = scene.sizeOf(v.focus),
    fills = r ? Math.tan(Math.asin(clamp(r / v.dist))) / Math.tan((v.fov * RAD) / 2) : 0, // half of the height is 1
    much = 1 - smooth(0.85, 1.6, fills), // close to a world, only a part of it is in the picture anyway
    [least, most] = limits().dist ?? [0, Infinity];
  return { ...v, dist: clamp(v.dist * by ** much, Math.min(least, v.dist), Math.max(most, v.dist)), aside: 1 };
}

const at = v => scene.camera.go(v, { seconds: 0, ms: time.ms });
/** Above somebody's own city, so many km up. */
const overHome = high =>
  scene.camera.go({ mode: 'world', focus: 'earth', up: 'earth', dist: EARTH_R + high, fov: 42, k: 1, aside: 1, roll: 0 }, { seconds: 0, ms: time.ms, onto: standing(clip.place, time.ms).up });
/** Where to look from after `t` seconds, for each way the camera can move. The world stands still in the meantime. */
const LEAD = {
  home(t) {
    const { up, on } = clip.way;
    if (t < up) return overHome(highAt(t, up, clip.low, clip.top));
    if (!clip.left) {
      overHome(clip.top);
      scene.camera.go(clip.view, { seconds: on, now: clip.from + up * 1000, ms: time.ms, pace: landing });
      clip.left = true;
    }
    if (t > up + on) drift(t - up - on);
  },
  /** All the way around, or from side to side. Either way the last picture leads to the first again. */
  around(t) {
    const share = Math.max(0, t) / clip.long,
      { view: v } = clip;
    if (v.mode === 'ground') at({ ...v, az: (v.az + 360 * share) % 360 });
    else at({ ...v, lon: v.lon + (swings(v) ? SWING * Math.sin(TAU * share) : 360 * share) });
  },
  /** From a wide view of the sky down to what we look at. */
  closer(t) {
    const x = gently(t / (clip.long * 0.8)),
      wide = Math.max(clip.view.fov, 78);
    at({ ...clip.view, fov: Math.exp(Math.log(wide) + x * (Math.log(clip.view.fov) - Math.log(wide))) });
  },
};
/** Slowly around what we have come to, so that it doesn't look like a photo. It takes `s` seconds to get going. */
function drift(s) {
  const r = scene.sizeOf(clip.view.focus),
    pace = 2.6 * (r ? Math.min(1, (clip.view.dist / r - 1) * 1.5) : 1); // degrees a second
  at({ ...clip.view, lon: clip.view.lon + pace * (s < 1 ? (s * s) / 2 : s - 0.5) });
}
/** Whatever the page shows by itself goes on. If nothing moves the view, let it go by, as in the window seat. */
function run(dt) {
  if (!dt) return;
  const was = scene.camera.view;
  heart.goOn(dt);
  heart.follow(dt);
  scene.camera.step(dt, view.clientHeight, 0);
  if (!busy() && !scene.camera.flying && scene.camera.view === was) passBy(dt * 3, clip.n / FPS);
}

/* ---------- One picture ---------- */

/** The pages with a film of their own keep here what it has come to. */
const FILMS = ['ride', 'hole', 'galaxies', 'crash', 'swap', 'suns', 'jump', 'mine', 'words', 'ripples', 'toss', 'elsewhere', 'through', 'life', 'rings', 'lights', 'burst', 'umbra', 'boost', 'eyes', 'sunless', 'loose', 'aboard', 'postcard', 'outward', 'spotted', 'fulls', 'heart', 'mirror', 'grains', 'visitor', 'echo', 'eclipse', 'shower', 'days', 'shake', 'born', 'exo', 'rocks', 'flybys', 'comets', 'small', 'tour', 'news', 'replay', 'pass'],
  LAYERS = ['toss', 'pairs', 'elsewhere', 'holes', 'galaxies', 'ripples', 'words', 'worlds', 'suns', 'through', 'life', 'rings', 'lights', 'burst', 'umbra', 'boost', 'eyes', 'sunless', 'loose', 'adrift', 'aboard', 'postcard', 'outward', 'spotted', 'fulls', 'heart', 'voyage', 'leaps', 'mine', 'echo', 'ascent', 'wake'];
/** Whether the page is still getting something ready: what an address has asked for, or its film. */
export const pending = () => FILMS.some(key => state[key]?.waiting === true || state[key]?.ready === false);
/** Remember where the page stands, before a clip of what runs there. Gives a way back to it. */
function remember() {
  const was = Object.fromEntries([...FILMS, 'pick', 'view', 'years'].map(key => [key, state[key]])),
    things = [...FILMS.map(key => state[key]), ...LAYERS.map(key => scene[key]?.show)].filter(o => o && typeof o === 'object' && !Array.isArray(o)),
    copies = things.map(o => [o, { ...o }]),
    then = { ...time };
  return () => {
    Object.assign(state, was);
    for (const [thing, copy] of copies) Object.assign(thing, copy);
    Object.assign(time, then);
    changed();
  };
}
/** Give the picture to a clip. `ratio` pixels are one of the page's. */
export function begin({ shape, move, long, words, title, place = null }, ratio = SHAPES[shape].ratio) {
  const { w, h } = frameOf(shape),
    { camera, look, cover } = scene,
    runs = move === 'runs' || move === 'film',
    was = { view: camera.view, look, cover, live: time.live, place: scene.place, back: runs ? remember() : null },
    start = place ?? state.place;
  clip = { shape, move, long, words, ratio, runs, w, h, was, from: moment() + BEFORE * 1000, n: 0, place: start, title: title ?? (move === 'home' ? wayName(start) : nameNow()), tells: !!(state.outward || state.spotted || state.fulls) && !title && move !== 'home', left: false, patience: PATIENCE.all, said: say(), alpha: 1 };
  clip.view = fitted(camera.view, shape); // before the frame changes, because it compares the two
  frameIs({ w, h, names: words !== 'none' });
  Object.assign(view.style, { transition: 'none', width: `${w}px`, height: `${h}px` }); // at once, also where everything on the page takes a hundredth of a second
  if (move === 'home') {
    scene.place = start; // so that it is the one with a mark
    if (clip.view.focus === 'sun' && clip.view.k < 1 && clip.view.dist < 1000 * AU) clip.view.dist = unsqueezed(clip.view.dist, clip.view.k, Math.tan((clip.view.fov * RAD) / 2) * Math.min(1, w / h));
    clip.view.k = 1; // true distances, or the way would be too short
    clip.way = wayHome(long);
    clip.low = LOW[dot(standing(clip.place, time.ms).up, earth(time.ms)) < 0 ? 'day' : 'night']; // the Sun is at the origin
    clip.top = wholeAt(EARTH_R, 0.72, 42, clip) - EARTH_R;
    clip.far = Infinity;
  }
  at(clip.view);
  if (runs && time.live) Object.assign(time, { live: false, ms: Date.now(), rate: 1, behind: false });
  clip.room = runs ? SHAPES[shape].words + (clip.tells ? 10 : 0) : layOut(paper).high;
  scene.look = { ratio, detail: Math.max(1, look.detail) };
  scene.cover = { right: words === 'none' ? 0 : besideLadder(), bottom: words === 'all' ? underWords(shape, clip.room) : 0, side: shape === 'upright' ? SHAPES.upright.clear.right * 0.8 : 0 }; // at the side are the buttons of the app that will play it
  clip.view = lifted(clip.view);
  at(clip.view);
  scene.resize();
  heart.labels.forget();
  if (move === 'home') {
    const { eye } = camera.pose(time.ms);
    clip.far = len(sub(eye, standing(clip.place, time.ms).site)); // as far as it goes in the end
  }
  if (move === 'film') {
    heart.rewind();
    run(0.001); // so that it says what belongs to the beginning
    clip.said = say();
  }
}
/** Give it back. */
export function end() {
  if (!clip) return;
  const { was } = clip;
  clip = null;
  frameIs(null);
  view.style.width = view.style.height = '';
  void view.clientWidth; // now it has its own size again, and may take its time with the next one
  view.style.transition = '';
  Object.assign(scene, { look: was.look, cover: was.cover, place: was.place });
  scene.resize();
  at(was.view);
  was.back?.();
  if (was.live) goLive();
  else showSpeeds();
  heart.labels.forget();
  scene.touch();
  if (!halted) letRun();
}
/** How long the film of this page is, in seconds. For that it runs through once, without a picture. Null if it takes longer than `most`. */
export function filmLength(most = 150) {
  if (clip) return null;
  begin({ shape: 'upright', move: 'film', long: most, words: 'none' }, 0.1);
  let s = 0;
  while (s < most && heart.film()?.runs) {
    s += 0.1;
    holdAt(clip.from + s * 1000);
    run(0.1);
    scene.camera.pose(time.ms); // some films wait until the camera is there
  }
  end();
  return s < most ? s : null;
}
/** What names have to stay out of, in pixels of the page. */
function edges() {
  const { w, h, shape, words, room } = clip,
    { clear } = SHAPES[shape];
  return [
    [0, -h, w, clear.top * 0.55],
    [0, h - clear.bottom * 0.5, w, h * 2],
    ...(shape === 'upright' ? [[w - scene.cover.side, h * 0.45, w * 2, h]] : []),
    ...(words === 'all' ? [[0, h - clear.bottom - room, shape === 'wide' ? clear.left + textRoom() : w, h * 2]] : []),
  ];
}
const textRoom = () => {
  const { w, shape } = clip,
    { clear } = SHAPES[shape];
  return Math.min(w - clear.left - clear.right, 470);
};
const pause = ms => new Promise(done => setTimeout(done, ms));
/**
 * Move everything to `t` seconds after the beginning, and draw it there. `dt` is how long after the picture before. `early` says how long before that the names
 * are: they need a moment to come up. Gives false if somebody has taken the picture back in the meantime.
 */
async function shoot(t, dt = 0, { early = 0, patient = true } = {}) {
  const mine = clip,
    now = clip.from + t * 1000,
    draw = () => scene.render(time.ms, clip.runs ? time.rate : 0, now / 1000);
  holdAt(now);
  if (clip.runs) run(dt);
  else LEAD[clip.move](t);
  if (patient) scene.ripen();
  draw();
  if (patient && !(await settled(mine, draw))) return false;
  if (clip.runs) sayOn(dt);
  if (clip.words !== 'none')
    heart.labels.show(namesOf(scene.last.labels, { ...own, names: own.names === 'none' ? 'few' : own.names }), { avoid: edges(), width: clip.w, now: now - early * 1000, rushing: false });
  return true;
}
/** Wait until the maps are there that the picture needs. If none of them arrives, there may be no connection, and the clip has to do with what we have. */
async function settled(mine, draw) {
  const wanting = scene.waiting;
  for (let waited = 0; scene.waiting && waited < PATIENCE.one && clip.patience > 0; waited += 40) {
    clip.patience -= 40;
    await pause(40);
    if (clip !== mine) return false;
    scene.ripen();
    draw();
  }
  if (wanting && scene.waiting >= wanting) clip.patience /= 4;
  return true;
}
/** The sentence on the clip follows the one on the page. When its words change, the old ones fade away first. */
function sayOn(dt) {
  const next = say();
  if (wording(next.join()) === wording(clip.said.join())) Object.assign(clip, { said: next, alpha: Math.min(1, clip.alpha + dt / 0.22) }); // at most a number has changed
  else if ((clip.alpha -= dt / 0.16) <= 0) Object.assign(clip, { said: next, alpha: 0 });
}
const wording = text => text.replace(/[\d.,]+/g, '0');

/* ---------- What is written on it ---------- */

const FACE = '"Martian Grotesk", "Helvetica Neue", Arial, sans-serif',
  /** A canvas only knows these widths of letters by name. */
  WIDTHS = [
    [62.5, 'extra-condensed'],
    [75, 'condensed'],
    [87.5, 'semi-condensed'],
    [100, 'normal'],
  ],
  fontOf = (size, weight, stretch) => `${weight} ${WIDTHS.reduce((a, b) => (Math.abs(b[0] - stretch) < Math.abs(a[0] - stretch) ? b : a))[1]} ${size}px ${FACE}`;
/** How each kind of name looks on the page: its letters, and its mark. */
const looks = new Map();
function lookOf(el, words) {
  const key = `${el.className} ${document.body.className}`;
  if (!looks.has(key)) {
    const s = getComputedStyle(words),
      m = getComputedStyle(el, '::before'),
      size = parseFloat(m.width) || 0;
    looks.set(key, {
      size: parseFloat(s.fontSize),
      weight: s.fontWeight,
      stretch: parseFloat(s.fontStretch) || 100,
      spacing: parseFloat(s.letterSpacing) || 0,
      color: s.color,
      mark: m.display === 'none' || m.visibility === 'hidden' || !size ? null : { size, line: parseFloat(m.borderTopWidth) || 0, color: m.borderTopColor, dotted: m.borderTopStyle === 'dotted', round: m.borderTopLeftRadius !== '0px', fill: m.backgroundColor, corners: m.clipPath.match(/polygon\((.*)\)/)?.[1].split(',').map(p => p.trim().split(/\s+/).map(parseFloat)) ?? null, turned: m.rotate === 'none' ? 0 : parseFloat(m.rotate) },
    });
  }
  return looks.get(key);
}
function drawMark(ctx, { size, line, color, dotted, round, fill, corners, turned }) {
  const half = size / 2;
  ctx.save();
  ctx.rotate(turned * RAD);
  ctx.beginPath();
  if (corners) corners.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo']((x / 100) * size - half, (y / 100) * size - half));
  else if (round) ctx.arc(0, 0, half - line / 2, 0, Math.PI * 2);
  else ctx.rect(line / 2 - half, line / 2 - half, size - line, size - line);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    if (dotted) ctx.setLineDash([line, line * 1.6]);
    ctx.lineWidth = line;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  ctx.restore();
}
/** Names stand where the page has put them. They are on it, only that nobody can see them behind the clip. */
function drawNames(ctx) {
  const from = $('#labels').getBoundingClientRect(),
    ROW = 16;
  ctx.textBaseline = 'middle';
  for (const { el, words, x, y, text, alpha, word } of heart.labels.up()) {
    const look = lookOf(el, words),
      box = words.getBoundingClientRect();
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgb(0 0 0 / .9)';
    ctx.shadowBlur = 5 * clip.ratio;
    if (look.mark) {
      ctx.translate(x, y);
      drawMark(ctx, look.mark);
      ctx.translate(-x, -y);
    }
    if (text && word > 0.01) {
      const rows = text.split('\n'),
        middle = (box.left + box.right) / 2 - from.left,
        side = el.classList.contains('flip') ? 'right' : el.classList.contains('over') || el.classList.contains('under') ? 'center' : 'left',
        across = side === 'left' ? box.left - from.left : side === 'right' ? box.right - from.left : middle,
        down = (box.top + box.bottom) / 2 - from.top - ((rows.length - 1) * ROW) / 2;
      ctx.globalAlpha = alpha * word;
      ctx.font = fontOf(look.size, look.weight, look.stretch);
      ctx.letterSpacing = `${look.spacing}px`;
      ctx.textAlign = side;
      ctx.fillStyle = look.color;
      rows.forEach((row, i) => {
        ctx.fillText(row, across, down + i * ROW + look.size * 0.04);
        ctx.fillText(row, across, down + i * ROW + look.size * 0.04); // twice, for a darker glow behind it
      });
    }
    ctx.restore();
  }
  ctx.textBaseline = 'alphabetic';
}

/** What it says at the foot: { text, size, weight, stretch, spacing, color, before: pixels above it }. */
function blockOf() {
  const { move, place, title } = clip,
    address = { text: 'afar.ezcky.dev', size: 12.5, weight: 560, stretch: 87.5, color: 'rgb(255 255 255 / .62)', before: 11 };
  if (move === 'home') {
    // On a long way the camera swings out a little farther than where it is going. That would look as if we had gone too far.
    const km = Math.min(scene.last ? len(sub(scene.last.eye, standing(place, time.ms).site)) : Infinity, clip.far);
    return [
      { text: title, size: 17, weight: 620, stretch: 87.5, before: 0 },
      { text: `${digits(km)} km`, size: 40, weight: 660, stretch: 100, spacing: -0.035, before: 9, one: true },
      { text: `Light needs ${lightFor(km)}`, size: 17, weight: 620, stretch: 87.5, before: 8 },
      address,
    ];
  }
  let [line, small] = clip.said;
  if (line.replace(/\.$/, '') === title) [line, small] = [small ?? '']; // it is there already, in large letters
  return [
    ...(clip.runs && !clip.was.live ? [{ text: heart.timeNow(), size: 17, weight: 620, stretch: 87.5, before: 0 }] : []),
    // A film whose sentences tell a story by themselves needs no title, unless somebody has given it one.
    ...(clip.tells
      ? [{ text: line, size: 29, smaller: [25, 21], weight: 660, stretch: 100, spacing: -0.035, before: 2, alpha: clip.alpha }]
      : [
          { text: title, size: 32, smaller: [26, 21], weight: 660, stretch: 100, spacing: -0.035, before: 2 },
          { text: line, size: 17, weight: 580, stretch: 87.5, before: 7, alpha: clip.alpha },
        ]),
    ...(small ? [{ text: small, size: clip.tells ? 15 : 14, weight: 560, stretch: 87.5, before: clip.tells ? 7 : 5, alpha: clip.alpha }] : []),
    address,
  ];
}
const paper = document.createElement('canvas').getContext('2d'); // only to measure letters on
/** Cut it into rows, and find a place for each: `y` is where it stands, below the top of all of them. `high` is how much room they need together. */
function layOut(ctx) {
  const wide = textRoom(),
    rows = [];
  let y = 0;
  for (const { text, size, smaller = [], weight, stretch, spacing = 0, color = '#fff', before, alpha = 1, one } of blockOf()) {
    if (!text) continue;
    const set = s => Object.assign(ctx, { font: fontOf(s, weight, stretch), letterSpacing: `${spacing * s}px` }),
      measure = t => ctx.measureText(t).width;
    let s = size,
      cut = [text];
    set(s);
    if (one) s *= Math.min(1, wide / measure(text)); // a long number is set smaller, on one row
    else
      for (cut = rowsOf(text, wide, measure); cut.length > 3 && smaller.length; cut = rowsOf(text, wide, measure)) set((s = smaller.shift())); // and so are the long names of photos
    y += before;
    for (const row of cut) {
      rows.push({ row, y: y + (one ? size : s) * 0.78, color, alpha, set: () => set(s) });
      y += (one ? size : s) * (size > 24 ? 1.04 : 1.28);
    }
  }
  return { rows, high: y };
}
function drawWords(ctx) {
  const { w, h, shape, room } = clip,
    { clear } = SHAPES[shape],
    top = h - clear.bottom - room,
    shade = ctx.createLinearGradient(0, top - 70, 0, top + 60);
  shade.addColorStop(0, 'rgb(0 0 0 / 0)');
  shade.addColorStop(1, 'rgb(0 0 0 / .5)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, top - 70, w, h - top + 70);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgb(0 0 0 / .6)';
  ctx.shadowBlur = 14 * clip.ratio;
  for (const { row, y, color, alpha, set } of layOut(ctx).rows) {
    set();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillText(row, clear.left, top + y);
  }
  ctx.restore();
}
/** Put the picture, the names and the words together on a canvas. */
function compose(stage) {
  const { ratio } = clip,
    wide = Math.round(clip.w * ratio),
    high = Math.round(clip.h * ratio),
    ctx = stage.getContext('2d', { alpha: false });
  if (stage.width !== wide || stage.height !== high) Object.assign(stage, { width: wide, height: high });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(view, 0, 0, wide, high);
  brighten(stage, own.bright);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  if (clip.words !== 'none') drawNames(ctx);
  if (clip.words === 'all') drawWords(ctx);
}

/** The names on the first picture come up before the clip begins. */
async function warmUp(t = 0, patient = true) {
  for (let early = BEFORE; early > 0.05; early -= 0.1) if (!(await shoot(t, 0, { early, patient }))) return false;
  return true;
}
/** One picture of a clip that has begun, `t` seconds after its beginning. */
export async function picture(t, dt, stage, how) {
  if (!(await shoot(t, dt, how))) return false;
  compose(stage);
  return true;
}
/** One picture of a clip, all by itself. */
export async function still(choice, t, stage, ratio) {
  if (clip) return;
  begin(choice, ratio);
  try {
    if (choice.move === 'home' && t > clip.way.up) LEAD.home(clip.way.up); // the way on begins there
    if (await warmUp(t)) await picture(t, 0, stage);
  } finally {
    end();
  }
}

/* ---------- The whole clip ---------- */

/** How this browser can write such a clip, or null if it can't. */
export async function writer({ shape, long }) {
  const { wide, high } = SHAPES[shape];
  if (typeof VideoEncoder === 'undefined') return null;
  for (const codec of CODECS) {
    const setup = { codec, width: wide, height: high, framerate: FPS, bitrate: bitsFor(SHAPES[shape], long), ...(codec.startsWith('avc1') && { avc: { format: 'avc' } }) };
    try {
      if ((await VideoEncoder.isConfigSupported(setup)).supported) return setup;
    } catch {
      // It has never heard of this one.
    }
  }
  return null;
}
const channel = new MessageChannel();
/** Let the page breathe between two pictures, so that buttons still work. A page that nobody can see is never asked for a picture, so there it has to go another way. */
const breathe = () =>
  new Promise(done => {
    if (!document.hidden) requestAnimationFrame(done);
    channel.port1.onmessage = done;
    if (document.hidden) channel.port2.postMessage(0);
    else setTimeout(done, 300);
  });
/** Stop making it. */
export const stop = () => clip && (clip.stopped = true);
/** Make a clip, and show each of its pictures on `stage`. `tell` hears how many there are. Gives the file, or null if somebody has stopped it. If the browser gives up, it says why. */
export async function make(choice, stage, tell) {
  const setup = await writer(choice);
  if (clip) return null;
  if (!setup) throw new Error('this browser can’t write it');
  const { wide, high } = SHAPES[choice.shape],
    total = choice.long * FPS,
    pictures = [];
  let trouble = null,
    packer = null,
    keyed = 0, // the last picture that stands for itself, so that one can jump to it
    after = 0; // how many pictures there are since the film was over
  /** An encoder, and the list of what it has packed. How that is to be unpacked is in `list.about`. */
  const newPacker = list => {
      const made = { list, first: list.length, encoder: null };
      made.encoder = new VideoEncoder({
        output(chunk, more) {
          const data = new Uint8Array(chunk.byteLength);
          chunk.copyTo(data);
          made.list.push({ data, key: chunk.type === 'key', n: Math.round((chunk.timestamp * FPS) / 1e6) });
          made.list.about ??= more?.decoderConfig;
        },
        error: e => made.list === pictures && (trouble = e),
      });
      made.encoder.configure(setup);
      return made;
    },
    unpacking = ({ about }) => String(about?.description && listOf(about.description)),
    /** Has the encoder got into debt? Then a new one takes over with this picture, if what it packs is unpacked in the same way. Gives whether it has. */
    takeOver = async frame => {
      const { first, stays } = packer,
        since = pictures.slice(Math.max(first, pictures.length - LOOKS_BACK)).map(p => p.data.length);
      if (stays || !starves(since, setup.bitrate)) return false;
      if (pictures.reduce((sum, p) => sum + p.data.length, 0) > ((1.15 * pictures.length + 5 * FPS) * setup.bitrate) / 8 / FPS) return false; // or the file would get too large
      const next = newPacker([]);
      try {
        next.encoder.encode(frame, { keyFrame: true });
        await Promise.all([packer.encoder.flush(), next.encoder.flush()]);
      } catch {
        // Then the old one goes on.
      }
      if (next.encoder.state !== 'configured' || !next.list.length || unpacking(next.list) !== unpacking(pictures)) {
        if (next.encoder.state !== 'closed') next.encoder.close();
        packer.stays = true; // and nobody asks again
        return false;
      }
      packer.encoder.close();
      next.first = pictures.length;
      pictures.push(...next.list);
      next.list = pictures;
      packer = next;
      return true;
    },
    awake = navigator.wakeLock?.request('screen').catch(() => null); // the screen would go dark, and the page would stop
  begin(choice);
  const mine = clip;
  try {
    packer = newPacker(pictures);
    if (!(await warmUp())) return null;
    // What the end of it shows may still be on its way here.
    for (let tries = 300; tries && state.outward?.whole === false && !mine.stopped; tries--) await new Promise(done => setTimeout(done, 100));
    if (mine.stopped) return null;
    for (let n = 0; n < total && after < 1.5 * FPS; n++) {
      mine.n = n;
      if (!(await picture(n / FPS, n ? 1 / FPS : 0, stage))) return null;
      const frame = new VideoFrame(stage, { timestamp: Math.round((n * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
      if (await takeOver(frame)) keyed = n;
      else {
        const keyFrame = !n || n - keyed >= 2 * FPS;
        if (keyFrame) keyed = n;
        packer.encoder.encode(frame, { keyFrame });
      }
      frame.close();
      tell(n + 1);
      if (choice.move === 'film' && !heart.film()?.runs) after++;
      do await breathe();
      while (packer.encoder.encodeQueueSize > 4 && !trouble && !mine.stopped);
      if (trouble) throw trouble;
      if (mine.stopped || clip !== mine) return null;
    }
    await packer.encoder.flush();
    if (trouble) throw trouble;
    const { about } = pictures;
    return new Blob(mp4({ codec: setup.codec, description: about.description, color: about.colorSpace, wide, high, fps: FPS, pictures }), { type: 'video/mp4' });
  } finally {
    if (packer && packer.encoder.state !== 'closed') packer.encoder.close();
    if (clip === mine) end();
    awake?.then(lock => lock?.release());
  }
}
