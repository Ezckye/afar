// The constellation of somebody's days: which days those are, which stars stand for them, and how we look at it. From the Earth it is a figure, from the side a timeline on
// which the light of each day flies out to its star, and over the visitor's city it stands in the sky of tonight. The sums are in ../life.js, and scene/life.js draws it.
import { state, scene, changed, narrow, onChange, store, toast, $ } from './state.js';
import { time, clock, goLive, setTime } from './time.js';
import { choose, fly, openCard } from './navigate.js';
import { called, ownDay } from './born.js';
import { known } from './know.js';
import { updateQuietly } from './share.js';
import { LONGEST, MANY, SPACE_AGE, aimFor, besideFor, codeOf, dayFrom, figures, layOf, lifeOf, momentOf, nightFor, readLife, saidOf, seenWith, sidesOf, standing, varied, whatOf } from '../life.js';
import { YEAR, starOf } from '../born.js';
import { anglesOf } from '../camera.js';
import { widthOf } from '../labels.js';
import { compass, earthTurn, lookToward } from '../astro.js';
import { LY } from '../stars.js';
import { add, apply, clamp, mul } from '../math.js';

/** Where light gets first. */
const FIRST = 'Alpha Centauri',
  /** How many seconds the film takes, for so many years. The first look at a figure draws it much faster. */
  lasts = years => clamp(7 + years * 0.15, 8, 17),
  DRAWS = 2.6,
  /** From the side the picture swings to and fro, so many degrees and in so many seconds, to show which stars are nearer to us. */
  SWINGS = [9, 26];

// --- Whose days ----------------------------------------------------------------------------------------------------------------------------
let told; // for a private window, where the browser keeps nothing
/** The visitor's own: { name, days: [{ when, name, star }], chosen }. Null if there are none yet. It is kept in this browser only. `chosen` says that they have picked another figure than ours. */
export function ownLife() {
  const kept = told === undefined ? store.get('life') : told,
    days = Array.isArray(kept?.days) ? kept.days.filter(d => typeof d?.name === 'string' && dayFrom(...String(d.when).split('-')) && momentOf(d.when, Date.now()) !== null).slice(0, MANY) : [];
  return days.length ? { name: String(kept.name ?? ''), days, chosen: !!kept.chosen } : null;
}
function remember(own) {
  told = own?.days.length ? own : null;
  store.set('life', told);
}
function begin(whose) {
  const own = whose === 'mine' && ownLife(),
    given = own || (whose !== 'mine' && whose !== 'space-age' && lifeOf(whose)) || { name: '', days: SPACE_AGE },
    now = Date.now();
  return {
    whose,
    own: !!own,
    example: given.days === SPACE_AGE, // ours, for those who have not told us any of their own
    name: given.name,
    chosen: !!given.chosen,
    days: given.days.map(({ when, name, star }) => ({ when, name, star, at: momentOf(when, now) })).filter(d => d.at !== null).sort((a, b) => a.at - b.at), // prettier-ignore
    ago: 0, // how many years before today the moment is that we see
    playing: false,
  };
}

// --- Which stars ---------------------------------------------------------------------------------------------------------------------------
/** A star in a link and in the browser's memory: by its number in the Hipparcos catalog, or by its place in our list if it has none. */
const wordFor = i => {
  const { hip } = known.star(i);
  return hip ? `h${hip.toString(36)}` : `n${i.toString(36)}`;
};
let byHip = null;
function starFor(word) {
  if (!word) return -1;
  const n = parseInt(word.slice(1), 36);
  if (word[0] === 'n') return scene.sky.stars[n]?.ly ? n : -1;
  byHip ??= new Map(scene.sky.stars.map((_, i) => [known.star(i).hip, i]));
  return byHip.get(n) ?? -1;
}
/** Tells whether a star has a name of its own, and not only a number. */
function whichNamed() {
  const own = new Set(scene.among.names.filter(([, name]) => !/\d/.test(name)).map(([i]) => i));
  return i => own.has(i);
}
let number = 0;
/** Find a star for each day. Those from before stay, `loosely` means unless others are much better, and `set` is a figure to take. False if we don't know yet how far the stars are. */
function arrange(l, { loosely = false, set = null } = {}) {
  const { stars } = scene.sky,
    { names } = scene.among;
  if (!known.moves || !names.length || !stars[0].way) return false;
  const now = Date.now(),
    { lat } = state.place,
    named = whichNamed();
  for (const d of l.days) Object.assign(d, { gone: Math.max((now - d.at) / YEAR, 1e-3), i: starFor(d.star) });
  const reaches = l.days.map(d => d.gone),
    before = l.days.map(d => d.i),
    [first] = l.days;
  if (loosely && l.own && first?.when === ownDay()?.day && before[0] < 0) {
    const star = starOf(stars, first.gone, lat, named); // the one from the page about the birthday
    if (star && !star.next) before[0] = star.i;
  }
  const found = set ?? figures(stars, reaches, { lat, named, [loosely ? 'liked' : 'kept']: before })[0].stars;
  l.days.forEach((d, k) => {
    const i = found[k],
      s = stars[i];
    Object.assign(d, i === null ? { i, star: '', ly: d.gone } : { i, star: wordFor(i), ly: s.ly, dir: s.dir, mag: s.mag, color: s.color });
  });
  const corners = l.days.filter(d => d.i !== null),
    ahead = stars.find((_, i) => called(i) === FIRST) ?? stars.reduce((a, b) => (b.ly && b.ly < (a.ly || 1e9) ? b : a)); // where light gets first
  l.lay = layOf(corners.length ? corners.map(d => d.dir) : [ahead.dir]);
  for (const d of l.days) d.dir ??= l.lay.out;
  for (const d of l.days) if (d.i === null) d.dir = l.lay.out;
  l.ahead = { ly: ahead.ly, name: FIRST };
  l.far = Math.max(...l.days.map(d => d.ly), ahead.ly);
  l.whole = Math.max(...reaches, 0.01);
  l.night = null;
  l.n = ++number;
  if (l.own) remember({ name: l.name, chosen: l.chosen, days: l.days.map(({ when, name, star }) => ({ when, name, star })) });
  scene.life.hold({
    n: l.n,
    lay: l.lay,
    far: l.far,
    ago: l.ago,
    lit: 9,
    days: l.days.map(d => ({ i: d.i, dir: d.dir, ly: d.ly, gone: d.gone, color: d.color, text: d.name, year: d.when.slice(0, 4), star: d.i === null ? '' : called(d.i), faint: d.mag > 6.2 })),
  });
  return true;
}
/** How well it can be seen tonight: when, how much of it is up, and whether another time of the year would be much better. See nightFor. */
export function nightOf(l) {
  const { place } = state;
  if (l.night?.place !== place) l.night = l.days.some(d => d.i !== null) ? { ...nightFor(place, weighed(l), Date.now()), place } : { place, up: 0, well: 0 };
  return l.night;
}
/** What can't be seen with the naked eye counts less. */
const weighed = l => l.days.filter(d => d.i !== null).map(({ dir, mag }) => ({ dir, weight: mag <= 6.2 ? 1 : 0.25 }));
/** How well it stands over the city at any moment, from 0 to 1, for the strip of time. */
export const wellAt = l => {
  const corners = weighed(l);
  return ms => standing(state.place, corners, ms).well;
};
/** The moment for the page over the city: tonight, or an evening on which there is something to be seen of it. */
export const seenAt = l => {
  const night = nightOf(l);
  return night.dark && night.well > 0.22 ? night : (night.later ?? night);
};
/** The star of the birthday on the page about it, if another one stands for that day here. */
export function birthStar(l) {
  const [first] = l.days;
  if (!l.own || !l.lay || l.days.length < 2 || first.when !== ownDay()?.day) return null;
  const star = starOf(scene.sky.stars, first.gone, state.place.lat, whichNamed());
  return star && !star.next && star.i !== first.i ? called(star.i) : null;
}
/** How many of its stars can be seen with the naked eye. */
export const forEyes = l => l.days.filter(d => d.i !== null && ['eyes', 'dark'].includes(seenWith(d.mag))).length;

// --- How we look at it ---------------------------------------------------------------------------------------------------------------------
/** How far the middle of what the camera sees is over the middle of the picture, from 0 to 1. The strip of time, the bar and the sentence cover the foot, and from the side most of the sentence stands clear. */
export const liftOf = small => (small ? 0.32 : state.life.view === 'side' ? 0.1 : 0.3);
/** The part of the picture that nothing covers, in pixels, for aimFor and besideFor in ../life.js. The sentence counts as two lines, because it changes while things move. */
function roomFor(view) {
  const { clientWidth: w, clientHeight: h } = $('#view'),
    small = narrow(),
    right = small ? w : $('#card').getBoundingClientRect().left - 10,
    letters = parseFloat(getComputedStyle($('#says')).fontSize),
    foot = h - (small ? 229 : 158),
    line = foot - (small ? 69 : w < 1200 ? 78 : 58) - 2 * letters - 10, // over the sentence. In narrow windows the small line below it takes two rows
    side = view === 'side';
  return {
    h,
    middle: [right / 2, (h / 2) * (1 - liftOf(small))],
    free: side ? (small ? [18, 112, right - 34] : [26, 92, right - 52]) : small ? [40, 128, right - 62, line - 22] : [104, 104, right - 128, line - 28],
    words: [small ? right : 28 + 11 * letters, line],
    foot: foot - 52,
    edges: [0, right],
    clear: [[0, line, small ? right : 28 + 11 * letters, h], small && [right - 52, 96, right, 264]].filter(Boolean), // the sentence, and on a phone the buttons
  };
}
/** No more of the sky than this from top to foot, in degrees. A phone hides most of that behind its bars and the sentence. */
const widest = () => (narrow() ? 138 : 118);
function look(l, seconds) {
  if (l.view === 'tonight') return lookUp(l, seconds);
  const { lay, far, n } = l,
    room = roomFor(l.view),
    side = l.view === 'side',
    corners = cornersOf(l),
    upOf = way => scene.life.axes(`life-${way}:${n}`);
  l.swing = { at: 0, by: 0, on: side };
  let way = 'side',
    spots,
    pose;
  if (side) {
    const at = besideFor(l.days, lay, far, room, 42, SWINGS[0]);
    spots = at.spots;
    pose = { focus: scene.life.lookAt(add(mul(lay.along, at.x), mul(lay.out, at.y))), dist: at.dist * LY, ...anglesOf(upOf(way), lay.over), fov: 42 };
  } else {
    const dirs = corners.length ? corners.map(d => d.dir) : [lay.out],
      [flat, tall] = ['sky', 'tall'].map(name => aimFor(dirs, lay.out, upOf(name), room, [44, widest()])),
      best = tall.tight < 0.8 * flat.tight ? tall : flat;
    way = best === tall ? 'tall' : 'sky';
    spots = [best.spots];
    pose = { focus: scene.life.lookAt(mul(best.aim, far / 2)), dist: (far / 2) * LY, ...anglesOf(upOf(way), mul(best.aim, -1)), fov: best.fov };
  }
  nameSides(l, way, side ? l.days : corners, spots, room);
  fly({ mode: 'world', up: `life-${way}:${n}`, k: state.trueDistances ? 1 : 0.42, aside: 1, roll: 0, ...pose }, seconds);
}
const cornersOf = l => l.days.filter(d => d.i !== null);
/** On which side of its star each day has its name, so that as many of them as possible are up. */
function nameSides(l, way, days, spots, room) {
  const said = days.map(d => saidOf({ text: d.name, year: d.when.slice(0, 4), i: d.i }, narrow())),
    sides = sidesOf(spots, said.map(text => [widthOf(text), text.split('\n').length]), room); // prettier-ignore
  Object.assign(scene.life.show, { way, sides: new Map(days.map((d, k) => [l.days.indexOf(d), sides[k]])) });
}
/** Over the city: turn to where most of it is. */
function lookUp(l, seconds) {
  const { place } = state,
    { at } = seenAt(l);
  if (at) setTime(at, 1, null, 'life');
  l.base = at ?? Date.now();
  const corners = cornersOf(l),
    up = corners.filter(d => lookToward(place, d.dir, time.ms).el > 4),
    seen = up.length ? up : corners,
    dirs = seen.length ? seen.map(d => d.dir) : [l.lay.out],
    room = roomFor('tonight'),
    { aim, fov, spots } = aimFor(dirs, layOf(dirs).out, apply(earthTurn(time.ms), compass(place.lat, place.lon).up), room, [56, widest()]),
    { az, el } = lookToward(place, aim, time.ms);
  if (seen.length) nameSides(l, 'tonight', seen, [spots], room);
  fly({ mode: 'ground', place: null, az, alt: clamp(el, 6, 82), fov }, seconds);
}

/** One of the pages. See readLife. */
export function showLife(what) {
  const { whose, view } = readLife(what) ?? { whose: 'mine', view: 'earth' },
    was = state.life,
    same = was?.whose === whose && !!was.lay,
    l = (state.life = same ? was : begin(whose)),
    side = view === 'years' ? 'side' : view;
  Object.assign(l, { what, view: side });
  if (time.borrowed === 'life' && side !== 'tonight') goLive();
  if (same) scene.life.show = scene.life.held(l.n);
  else if (!arrange(l)) return void (l.waiting = true);
  arrive(l, same, view === 'years');
}
function arrive(l, same, film) {
  l.waiting = false;
  look(l, same ? 3.4 : 5);
  if (film) play(l);
  else if (!same && l.view === 'earth') draws(l);
  else set(l, 0);
  scene.touch();
}
/** The first time, the lines are drawn from day to day. */
function draws(l) {
  if (scene.calm || l.days.length < 2) return set(l, 0);
  set(l, l.whole);
  Object.assign(l, { playing: true, pace: l.whole / DRAWS, film: false });
}
function play(l) {
  if (scene.calm) return set(l, 0);
  if (l.ago < 0.02) set(l, l.whole);
  Object.assign(l, { playing: true, pace: l.whole / lasts(l.whole), film: true });
}
/** Go to a moment so many years before today. Once it is today, all the light gets to its stars. */
function set(l, ago) {
  const { show } = scene.life;
  if (show && l.ago > 0.02 && ago <= 0.02) show.lit = 0;
  l.ago = Math.abs(ago) < 0.02 ? 0 : ago;
  if (show) show.ago = l.ago;
  if (!l.ago) l.playing = l.film = false;
  scene.touch();
}
/** From these pages, "Back" leads here again. */
const LEADS_BACK = new Set(['star', 'spot', 'born', 'exo', 'world']);
export function leaveLife(kind) {
  const l = state.life;
  if (!l || kind === 'life') return;
  if (kind === 'spot' && state.view === 'ground') return; // to read about one of its stars
  scene.life.show = null;
  l.playing = l.film = false;
  l.ago = 0;
  if (!LEADS_BACK.has(kind)) state.life = null;
  scene.touch();
}
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followLife(dt, fingers) {
  const l = state.life,
    { camera } = scene;
  if (!l || state.pick?.life === undefined) return false;
  if (l.waiting) {
    if (!arrange(l)) return false;
    arrive(l, false, readLife(l.what)?.view === 'years');
    changed();
    updateQuietly();
  }
  const { show } = scene.life;
  if (!show) return false;
  if (show.lit < 8) {
    show.lit += dt;
    scene.touch();
  }
  if (l.playing && !camera.flying) {
    const { film } = l;
    set(l, Math.max(0, l.ago - dt * l.pace));
    if (!l.ago) changed();
    return film;
  }
  swing(l, dt, fingers);
  return false;
}
/** From the side: to and fro around the line of time, until somebody takes hold of it. */
function swing(l, dt, fingers) {
  const { camera } = scene,
    { swing: s } = l;
  if (!s?.on || scene.calm || camera.flying) return;
  if (fingers || camera.moving || camera.rushing()) return void (s.on = false);
  s.at += dt;
  const [far, seconds] = SWINGS,
    by = far * Math.sin((2 * Math.PI * s.at) / seconds);
  camera.circle(by - s.by);
  s.by = by;
  scene.touch();
}
/** The clock and the strip of time: the moment that we see, among the days. Null over the city, where the clock is the usual one. */
export function lifeClock() {
  const l = state.life;
  if (!l || state.pick?.life === undefined || l.view === 'tonight') return null;
  const at = Date.now() - l.ago * YEAR;
  return { at, text: l.ago ? clock.month(at) : clock.full(Date.now()) };
}
/** Somebody drags the strip. */
export function turnLife(at) {
  const l = state.life;
  if (!l?.lay) return;
  l.playing = l.film = false;
  set(l, clamp((Date.now() - at) / YEAR, -0.05 * l.whole, l.whole));
  changed();
}
/** From when to when the strip goes: from the first day to today, with a little room on both sides. */
export const stripOfLife = (l, now) => [now - 1.03 * l.whole * YEAR, now + 0.05 * l.whole * YEAR];
/** Play on, or stop. */
export function pressLife() {
  const l = state.life;
  if (!l?.lay || l.view === 'tonight') return;
  if (l.view === 'earth') return choose({ life: whatOf({ whose: l.whose, view: 'years' }) });
  if (l.playing) l.playing = false;
  else play(l);
  changed();
}
onChange(() => {
  const l = state.life;
  if (!l || state.pick?.life === undefined || state.view !== 'stars') return;
  const button = $('.play');
  button.hidden = !l.lay || l.days.length < 2;
  button.textContent = l.playing && l.film ? 'Stop' : 'Play';
});

// --- What the buttons do -------------------------------------------------------------------------------------------------------------------
/** After something has changed about the visitor's own days: find the stars anew, and draw the figure from the beginning. */
function anew(own, how) {
  remember(own);
  document.activeElement?.blur?.(); // or the card would wait for somebody who is still typing
  const before = state.life?.own ? state.life : null,
    l = (state.life = { ...begin('mine'), view: before?.view ?? 'earth', what: before?.what ?? 'mine' });
  if (!l.own) return choose({ life: 'mine' });
  if (l.view === 'tonight') Object.assign(l, { view: 'earth', what: 'mine' });
  if (time.borrowed === 'life') goLive();
  if (!arrange(l, how)) return;
  const what = whatOf({ whose: 'mine', view: l.view });
  if (state.pick?.life !== what || state.view !== 'stars') return choose({ life: what });
  look(l, 2.6);
  draws(l);
  changed();
}
const field = name => $(`[data-life] [name=${name}]`);
export const ON_LIFE = {
  space: () => choose({ life: 'space-age' }),
  view: (view = 'earth') => choose({ life: whatOf({ whose: state.life?.whose ?? 'mine', view }) }),
  /** One's own, from somebody else's or from the space age. If there are none yet, begin. */
  mine() {
    if (ownLife() && !state.life?.own) return choose({ life: 'mine' });
    if (state.life?.whose !== 'mine') choose({ life: 'mine' });
    openCard();
    field('year')?.focus();
  },
  /** By the clock, over the city. */
  now() {
    goLive();
    state.life.base = Date.now();
    changed();
  },
  /** With the birthday from the page about its star. */
  born: () => anew({ name: '', days: [{ when: ownDay().day, name: 'Born' }] }, { loosely: true }),
  /** A day that somebody has typed in. */
  add() {
    const [year, month, day, name] = ['year', 'month', 'day', 'name'].map(part => field(part)?.value.trim() ?? ''),
      when = dayFrom(year, month, day),
      own = ownLife() ?? { name: '', days: [] };
    if (!when) return toast(/^\d{4}$/.test(year) ? 'There is no such day.' : 'The year needs four digits, like 1998.');
    if (momentOf(when, Date.now()) === null) return toast('That day is still ahead. Its light has not even left yet.');
    if (own.days.length >= MANY) return toast(`${MANY} days are the most that fit.`);
    own.days.push({ when, name: name.replace(/\s+/g, ' ').slice(0, LONGEST) || (own.days.length ? `A day in ${year}` : 'Born') });
    const inside = $('#card .inside'),
      from = field('year').getBoundingClientRect().top;
    anew(own, { loosely: !own.chosen });
    for (const part of ['year', 'month', 'day', 'name']) if (field(part)) field(part).value = '';
    if (own.days.length > 2 && field('year')) inside.scrollTop += field('year').getBoundingClientRect().top - from; // the list is longer now, and the next day goes into the same place
  },
  /** One of our ideas for a day. */
  idea(name) {
    const what = field('name');
    if (!what) return;
    what.value = name;
    field('year').focus();
  },
  drop(k) {
    const own = ownLife(),
      { when, name } = state.life.days[k];
    own.days.splice(own.days.findIndex(d => d.when === when && d.name === name), 1);
    anew(own);
    toast(`${name} is gone from it.`);
  },
  /** Another figure for the same days. */
  other() {
    const l = state.life,
      { stars } = scene.sky,
      now = l.days.map(d => d.i).join();
    l.others ??= varied(figures(stars, l.days.map(d => d.gone), { lat: state.place.lat, named: whichNamed() })).map(f => f.stars); // prettier-ignore
    if (!l.others.some(set => set.join() === now)) l.others.unshift(l.days.map(d => d.i));
    if (l.others.length < 2) return toast('No other stars would do for these days.');
    const turn = (l.others.findIndex(set => set.join() === now) + 1) % l.others.length;
    l.chosen = true;
    arrange(l, { set: l.others[turn] });
    look(l, 2.6);
    if (l.view === 'tonight') set(l, 0);
    else draws(l);
    changed();
  },
  name(text) {
    const l = state.life,
      name = text.trim().replace(/\s+/g, ' ').slice(0, LONGEST);
    if (!l?.own || name === l.name) return;
    l.name = name;
    remember({ ...ownLife(), name });
    changed();
  },
  async link() {
    const l = state.life,
      code = codeOf({ name: l.name, days: l.days.map(({ when, name, star }) => ({ when, name, star })) }),
      address = `${location.origin}${location.pathname}#my-stars/${code}`;
    try {
      await navigator.clipboard.writeText(address);
      toast('Link copied. Your days are part of it, so whoever gets it can read them.');
    } catch {
      history.replaceState(history.state, '', address);
      toast('Copy the address from the address bar. Your days are part of it.');
    }
  },
  forget() {
    remember(null);
    state.life = null;
    choose({ life: 'mine' });
    toast('Forgotten.');
  },
};
