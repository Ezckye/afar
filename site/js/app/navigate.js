// Moving around: which view we are in, what is chosen, and the flights between them.
import { state, scene, changed, guided, inClip, listing, narrow, onChange, reading, whereWeStand, $ } from './state.js';
import { time, clock, setTime, goLive, setZone, showSpeeds, MIN, DAY } from './time.js';
import { BODIES, EARTH_R, planet, earth, offset, sighted, bodyTurn, lookToward, compass } from '../astro.js';
import { MOONS, reachOf } from '../moons.js';
import { SITES } from '../dsn.js';
import { RAD, DEG, sub, mul, add, dot, len, unit, cross, clamp, angle, smooth, spin, apply, fromSky, toSky } from '../math.js';
import { anglesOf, standing, UPS } from '../camera.js';
import { photoRoll } from '../gl/tiles.js';
import { radiusOf } from '../scene/worlds.js';
import { beside as focusOf } from '../scene/beside.js';
import { isBall } from '../scene/toss.js';
import { daylight, dayOf, sunOver } from '../daylight.js';
import { webbAt, spotOf, subjectOf } from './webb.js';
import { planPasses, passesOf, askClouds, darkHours, isDark, wanderers } from './tonight.js';
import { findJourney } from './journeys.js';
import { watchEclipse, leaveEclipse } from './eclipse.js';
import { flyBeside } from './beside.js';
import { watchYears, leaveYears } from './years.js';
import { watchShower, leaveShower } from './showers.js';
import { showBerg, showCyclone, showNow, showPlate, showQuake, topicOf, turnTo } from './restless.js';
import { updateAddress } from './share.js';
import { known } from './know.js';
import { flyToShape, flyToStar, leaveStars, setYears } from './among.js';
import { leaveBorn, readOn, showBorn } from './born.js';
import { leaveWorlds, showWorlds, wantWorlds } from './exo.js';
import { leaveRocks, showRocks } from './rocks.js';
import { leaveFlybys, showFlybys } from './flybys.js';
import { leaveComets, showComets } from './comets.js';
import { leaveSmall, showSmall } from './small.js';
import { closeHolePart, leaveHoles, showHoles } from './holes.js';
import { leaveGalaxies, reach as reachOfGalaxies, showGalaxies } from './galaxies.js';
import { leaveCrash, reach as reachOfCrash, showCrash } from './collide.js';
import { leaveSwap, showSwap } from './swap.js';
import { leaveSuns, showSuns } from './suns.js';
import { leaveEcho, showEcho } from './echo.js';
import { leaveJump, showJump } from './jump.js';
import { backToMine, leaveMine, outOfMine, showMine } from './mine.js';
import { ON_WORDS, leaveWords, moveWords, showWords } from './words.js';
import { leaveRipples, moveRipples, showRipples } from './ripples.js';
import { leaveToss, moveToss, showToss } from './toss.js';
import { leaveElsewhere, showElsewhere } from './elsewhere.js';
import { leaveThrough, showThrough } from './through.js';
import { leaveLife, showLife } from './life.js';
import { backToRings, isOutside, leaveRings, showRings } from './rings.js';
import { backToLights, leaveLights, moveLights, showLights } from './lights.js';
import { backToBurst, leaveBurst, moveBurst, showBurst } from './burst.js';
import { leaveUmbra, moveUmbra, reachOfUmbra, showUmbra } from './umbra.js';
import { leaveBoost, moveBoost, reachOfBoost, showBoost } from './boost.js';
import { leaveEyes, reachOfEyes, showEyes } from './eyes.js';
import { backToSunless, leaveSunless, moveSunless, reachOfSunless, showSunless } from './sunless.js';
import { leaveAboard, moveAboard, reachOfAboard, showAboard } from './aboard.js';
import { leavePostcard, reachOfPostcard, showPostcard } from './postcard.js';
import { leaveOutward, moveOutward, reachOfOutward, showOutward } from './outward.js';
import { leaveSpotted, moveSpotted, reachOfSpotted, showSpotted } from './spotted.js';
import { leaveFulls, moveFulls, reachOfFulls, showFulls } from './fulls.js';
import { leaveHeart, reachOfHeart, showHeart } from './heart.js';
import { leaveGrains, showGrains } from './grains.js';
import { leaveVisitor, showVisitor } from './visitor.js';
import { leaveMirror, showMirror } from './mirror.js';
import { leaveLoose, moveLoose, reachOfLoose, showLoose } from './loose.js';
import { goesOverStreet, leaveStreet, overStreet, reachOfStreet } from './street.js';
import { isUmbra } from '../scene/umbra.js';
import { leaveLiftoffs, pageBefore, showLiftoffs } from './liftoffs.js';
import { leaveReplay } from './replay.js';
import { BESIDE, closePart, leaveRide, readRide, showRide } from './ride.js';
import { store } from './state.js';
import { LY } from '../stars.js';
import { landUnder, wideFor } from '../film.js';
import { umbraWhat } from '../umbra.js';
import { tidyTarget } from '../words.js';

const seconds = s => (scene.calm ? 0 : s);
/** In a clip, a view from the ground shows no more land than what lies behind the words. If it is about something `see` degrees high, that doesn't end up at the upper edge. */
export function lifted(asked) {
  const { bottom } = scene.cover,
    view = overStreet(asked);
  if (view.mode !== 'ground' || view.alt === undefined || !bottom || !inClip()) return view;
  const had = view.fov ?? scene.camera.view.fov,
    fov = view.see ? wideFor(view.see, had, bottom) : had;
  return { ...view, fov, alt: Math.max(view.alt, landUnder(fov, bottom)) };
}
/** Fly somewhere, in this many seconds. `onto` points from the middle of a world to the spot to look at. */
export const fly = (view, s = 3, onto) => scene.camera.go(lifted(view), { seconds: seconds(s), ms: time.ms, onto });
const squeeze = () => (state.trueDistances ? 1 : 0.42);
const sunward = (key, ms) => unit(key === 'sun' ? earth(ms) : mul(planet(key, ms), -1));

/**
 * Stand so that the Earth and something else are at the two ends of the picture. `from` points to where we stand, across the line between them, and
 * `reach` is how far it is from its middle to whatever sticks out farthest.
 */
export function sideView(key, from, reach, k) {
  const { clientHeight: h } = $('#view'),
    small = narrow(),
    room = small ? 0.63 : $('#card').getBoundingClientRect().left / h, // how much wider than high it is where nothing covers it
    along = sub(scene.where(key, time.ms, k), earth(time.ms)),
    right = unit(cross(UPS.sun, from)),
    x = dot(along, right),
    lies = Math.atan2(dot(along, cross(from, right)), x) * DEG, // which way it goes on a level picture
    // The one that is not the Earth stands higher. On a phone, it is always at the top left: the words are below it, and the buttons on the right.
    wanted = small ? 122 : x > 0 ? 14 : 166;
  return { mode: 'world', focus: `half:${key}`, up: 'sun', fov: 42, dist: (reach * 1.14) / (Math.tan(21 * RAD) * Math.max(0.55, room)), ...anglesOf(UPS.sun, from), k, aside: 1, roll: ((wanted - lies + 540) % 360) - 180 };
}

/** Looking down on a place on Earth, with it a little below the middle. */
const above = place => ({
  lon: anglesOf(UPS.earth, standing(place, time.ms).up).lon,
  lat: clamp(place.lat * 0.5 + 4, -34, 38),
});

/** Where each view starts. */
const HOME = {
  overhead() {
    // Start over the visitor's place, turned a little toward the Sun so that some daylight shows.
    const { lon, lat } = above(state.place),
      noon = anglesOf(UPS.earth, sunward('earth', time.ms)).lon,
      turn = clamp((((noon - lon + 540) % 360) - 180) * 0.3, -28, 28);
    return {
      mode: 'world',
      focus: 'earth',
      up: 'earth',
      dist: narrow() ? 47000 : 24500,
      lon: lon + turn,
      lat,
      fov: 42,
      k: 0.42,
      aside: 0.92,
      roll: narrow() ? 0 : -14,
    };
  },
  ground: () => ({ mode: 'ground', place: null, ...bestDirection() }),
  out() {
    const { lon } = anglesOf(UPS.sun, unit(earth(time.ms)));
    return {
      mode: 'world',
      focus: 'sun',
      up: 'sun',
      dist: narrow() ? 1.15e9 : 6.9e8,
      lon: lon + 62,
      lat: 34,
      fov: 42,
      k: squeeze(),
      aside: 1,
      roll: narrow() ? -8 : -13,
    };
  },
  /** The Sun in the middle, with everything within some fifteen light-years around it. */
  stars: () => ({
    mode: 'world',
    focus: 'sun',
    up: 'galaxy',
    dist: (narrow() ? 44 : 27) * LY,
    lon: 200,
    lat: 24,
    fov: 42,
    k: squeeze(),
    aside: 1,
    roll: narrow() ? 0 : -10,
  }),
  sky() {
    const visit = webbAt(Date.now()),
      spot = visit && spotOf(visit);
    return { mode: 'sky', ...(spot ?? { ra: 84, dec: 2 }), fov: 58 };
  },
};
export const startOf = view => HOME[view]();

/** Face whatever is brightest and up. Failing that, face the middle of the sky's daily path. */
function bestDirection() {
  const up = ['moon', 'venus', 'jupiter', 'mars', 'saturn']
    .map(key =>
      lookToward(
        state.place,
        unit(sub(planet(key, time.ms), earth(time.ms))),
        time.ms,
      ),
    )
    .find(look => look.el > 8);
  return { az: up?.az ?? (state.place.lat < 0 ? 0 : 180), ...frameFor(up?.el ?? 40) };
}

/** Mark the tab that we are in. The news is one of its own, wherever its stories take us. */
function markTab() {
  const on = reading() ? 'news' : `view:${state.view === 'ground' ? 'overhead' : state.view}`;
  for (const b of document.querySelectorAll('nav button')) {
    if (b.dataset.do === on) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  }
}
onChange(markTab);
/** Change view without moving the camera or closing the card. */
export function setView(view) {
  if (view !== 'ground') leaveStreet(); // it stands on the ground
  state.view = view;
  document.body.dataset.view = view;
  markTab();
  if (view !== 'ground') state.pass = scene.land.pass = null;
  if (view !== 'out') {
    leaveReplay();
    if (time.rate > 3600) time.rate = 3600;
    if (Math.abs(time.ms - Date.now()) > 9 * DAY) goLive();
  }
  if (view !== 'stars' && state.years) setYears(0);
  if (view === 'stars') wantWorlds();
  showSpeeds();
}
export function go(view) {
  const same = state.view === view,
    far = view === 'stars' || state.view === 'stars';
  if (state.pass) goLive(); // we were watching a pass that hasn't happened yet
  if (narrow()) openCard(listing());
  choose(null, { quiet: true });
  setView(view);
  fly(HOME[view](), far ? 5 : same ? 1.6 : 3);
  changed(true);
  updateAddress();
}

/** The views each kind of thing can be shown in. The first is where to go if we are somewhere else. */
const BELONGS = {
  sat: () => ['overhead', 'ground'],
  craft: () => ['out'],
  storm: () => ['out'],
  hello: () => ['out'],
  photo: () => ['sky'],
  /** From the ground, what is up can stay where it is: we only turn to it. */
  spot: s => (state.view === 'ground' && placeOf(s).el > 2 ? ['ground'] : ['sky']),
  site: () => ['overhead', 'out'],
  landmark: ({ world }) => (world === 'earth' ? ['overhead'] : world === 'moon' ? ['out', 'overhead'] : ['out']),
  world: key => (key === 'earth' || key === 'moon' ? ['out', 'overhead'] : ['out']),
  eclipse: e => (e.kind === 'sun' ? ['out'] : ['sky']),
  beside: ({ id }) => (/^\d/.test(id) ? ['overhead'] : ['out']),
  years: () => ['overhead'],
  shower: () => ['ground'],
  now: () => ['overhead'],
  quake: () => ['overhead'],
  plate: () => ['overhead'],
  cyclone: () => ['overhead'],
  berg: () => ['overhead'],
  star: () => ['stars'],
  shape: () => ['stars'],
  exo: () => ['stars'],
  rock: () => ['out'],
  flyby: () => ['out'],
  comet: what => (/\/sky$/.test(what) ? ['ground'] : ['out']),
  small: what => (/\/here$/.test(what) ? ['overhead'] : ['out']),
  hole: () => ['sky'],
  galaxy: () => ['sky'],
  crash: () => ['sky'],
  swap: what => (/\/outside$/.test(what) ? ['overhead'] : ['ground']),
  suns: () => ['ground'],
  echo: key => [key === 'moon' ? 'overhead' : 'out'],
  jump: () => ['out'],
  mine: () => ['sky'],
  words: () => ['overhead', 'ground'],
  ripples: () => ['overhead'],
  toss: () => ['overhead'],
  elsewhere: () => ['ground'],
  through: () => ['ground'],
  life: what => (/\/tonight$/.test(what) ? ['ground'] : ['stars']),
  rings: what => (isOutside(what) ? ['overhead'] : ['ground']),
  lights: what => (/(^|\/)space/.test(what) ? ['overhead'] : ['ground']),
  burst: () => ['ground'],
  umbra: () => ['overhead'],
  boost: () => ['sky'],
  eyes: () => ['sky'],
  sunless: what => (/^(outside|gone)/.test(what) ? ['out'] : ['ground']),
  loose: () => ['overhead'],
  aboard: () => ['out'],
  postcard: () => ['out'],
  outward: () => ['out'],
  spotted: () => ['out'], // also while it stands on the ground, because its clock runs through years
  fulls: what => (/\/sky$/.test(what) ? ['ground'] : ['sky']),
  heart: () => ['out'],
  grains: () => ['stars'],
  mirror: () => ['out'],
  visitor: () => ['out'],
  liftoff: () => ['overhead'],
  ride: what => (readRide(what).seat === BESIDE ? ['overhead'] : ['ground']),
  /** The day can be asked for over whatever is on the picture. */
  born: page => (page === 'light' ? ['stars'] : page === 'night' ? ['ground'] : page === 'way' ? ['out'] : ['stars', 'overhead', 'ground', 'out', 'sky']),
};
const ARRIVE = {
  sat(i) {
    scene.satellites.choose(i, time.ms);
    state.satPasses = null;
    passesOf(i).then(p => {
      state.satPasses = p;
      changed();
    });
    if (state.view === 'overhead') followSatellite(i);
  },
  craft: flyToCraft,
  world: flyToWorld,
  landmark: flyToLandmark,
  eclipse: watchEclipse,
  beside: flyBeside,
  years: watchYears,
  shower: watchShower,
  now: showNow,
  quake: showQuake,
  plate: showPlate,
  cyclone: showCyclone,
  berg: showBerg,
  star: flyToStar,
  shape: flyToShape,
  exo: showWorlds,
  rock: showRocks,
  flyby: showFlybys,
  comet: showComets,
  small: showSmall,
  hole: showHoles,
  galaxy: showGalaxies,
  crash: showCrash,
  swap: showSwap,
  suns: showSuns,
  echo: showEcho,
  jump: showJump,
  mine: showMine,
  words: showWords,
  ripples: showRipples,
  toss: showToss,
  elsewhere: showElsewhere,
  through: showThrough,
  life: showLife,
  rings: showRings,
  lights: showLights,
  burst: showBurst,
  umbra: showUmbra,
  boost: showBoost,
  eyes: showEyes,
  sunless: showSunless,
  loose: showLoose,
  aboard: showAboard,
  postcard: showPostcard,
  outward: showOutward,
  spotted: showSpotted,
  fulls: showFulls,
  heart: showHeart,
  grains: showGrains,
  mirror: showMirror,
  visitor: showVisitor,
  liftoff: showLiftoffs,
  ride: showRide,
  born: showBorn,
  site(key) {
    if (state.view === 'overhead') fly({ ...HOME.overhead(), ...above(SITES[key]) }, 2.6);
  },
  storm(_, moved) {
    const { focus, dist } = scene.camera.view;
    if (moved || focus !== 'sun' || dist < 2e8) fly(HOME.out()); // stand back far enough to see it
  },
  photo(p) {
    if (!p.dir) return;
    const { clientWidth: w, clientHeight: h } = $('#view'),
      card = $('#card').getBoundingClientRect(),
      [wide, high] = narrow() ? [w, card.top - 96] : [card.left, h - 140], // what the card, the header and the clock leave free
      fov = clamp(h / (0.9 * Math.min(wide / p.sw, high / p.sh)), 0.006, 60);
    fly({ mode: 'sky', ...toSky(p.dir), fov, roll: photoRoll(p) }, 5);
  },
  spot(s) {
    if (known.planets?.has(s.star)) wantWorlds();
    if (state.view === 'ground') {
      const { az, el } = placeOf(s);
      return fly({ mode: 'ground', az, ...frameBeside(el) }, 2.4);
    }
    const { view } = scene.camera,
      wide = s.con !== undefined || s.fov < 1; // these have a size of their own. Next to a star, stay as close as we are
    fly({ mode: 'sky', ra: s.ra, dec: s.dec, fov: wide || view.mode !== 'sky' ? (s.fov ?? 1.2) : Math.min(s.fov ?? 1.2, view.fov) }, 4.4);
  },
};
/** Where a spot in the sky is from the ground now. */
const placeOf = s => lookToward(whereWeStand(), s.dir, time.ms);

/** Open something, and go and look at it. `null` closes the card. */
export function choose(pick, { move = true, quiet = false } = {}) {
  const [kind, value] = pick ? Object.entries(pick)[0] : [];
  if (!goesOverStreet(kind, value)) leaveStreet();
  leaveEclipse();
  leaveYears();
  leaveShower(kind === 'spot' && state.view === 'ground');
  leaveBorn(kind);
  leaveStars();
  leaveWorlds(kind);
  leaveRocks(kind);
  leaveFlybys(kind);
  leaveComets(kind);
  leaveSmall(kind);
  leaveHoles(kind);
  leaveGalaxies(kind);
  leaveCrash(kind);
  leaveSwap(kind, value);
  leaveSuns(kind);
  leaveEcho(kind);
  leaveJump(kind);
  leaveMine(kind, value);
  leaveWords(kind);
  leaveRipples(kind);
  leaveToss(kind);
  leaveElsewhere(kind);
  leaveThrough(kind);
  leaveLife(kind);
  leaveRings(kind);
  leaveLights(kind);
  leaveBurst(kind);
  leaveUmbra(kind);
  leaveBoost(kind);
  leaveEyes(kind);
  leaveSunless(kind);
  leaveLoose(kind);
  leaveAboard(kind);
  leavePostcard(kind);
  leaveOutward(kind);
  leaveSpotted(kind);
  leaveFulls(kind);
  leaveHeart(kind);
  leaveGrains(kind);
  leaveMirror(kind);
  leaveVisitor(kind);
  leaveLiftoffs(kind);
  leaveRide(kind);
  turnTo(kind, value);
  if (time.borrowed && !state.comets && !state.mine && !((state.swap || state.suns || state.elsewhere || state.through || state.life || state.rings || state.lights || state.burst || state.sunless) && kind === 'spot') && !((state.through || state.rings || state.lights || state.burst) && kind === 'sat') && time.borrowed !== (kind === 'world' ? value : ['exo', 'rock', 'flyby', 'small', 'swap', 'suns', 'echo', 'words', 'ripples', 'toss', 'elsewhere', 'through', 'life', 'rings', 'lights', 'burst', 'umbra', 'boost', 'sunless', 'loose', 'aboard', 'postcard', 'outward', 'spotted', 'fulls', 'heart', 'visitor', 'ride'].includes(kind) ? kind : kind === 'beside' ? focusOf(value.id) : value?.world)) goLive();
  let moved = false;
  if (kind && !BELONGS[kind](value).includes(state.view)) {
    setView(BELONGS[kind](value)[0]);
    moved = true;
  }
  state.pick = pick;
  showSpeeds();
  scene.chosen =
    !pick || kind === 'world'
      ? null
      : kind === 'storm'
        ? { storm: scene.weather.storms.find(s => s.id === value) }
        : { [kind]: value, inSky: value.key };
  scene.signals.journey = null;
  if (kind === 'craft') findJourney(value);
  const arrive = () => move && ARRIVE[kind]?.(value, moved);
  if (kind !== 'photo' || quiet) arrive();
  scene.touch();
  if (quiet) return;
  changed(true);
  updateAddress();
  if (pick) openCard(!narrow() || listing() || !(guided() || ['shower', 'star', 'shape', 'exo', 'rock', 'flyby', 'comet', 'small', 'hole', 'galaxy', 'crash', 'swap', 'suns', 'echo', 'jump', 'mine', 'words', 'toss', 'elsewhere', 'through', 'life', 'rings', 'lights', 'burst', 'umbra', 'boost', 'eyes', 'sunless', 'loose', 'aboard', 'postcard', 'outward', 'spotted', 'fulls', 'heart', 'mirror', 'grains', 'visitor', 'ride'].includes(kind) || state.days || (kind === 'born' && value !== 'ask') || (kind === 'ripples' && !state.ripples.asks))); // on a phone, what there is to see comes first
  if (kind === 'photo') arrive(); // it should fill the room that its card leaves
}
export function openCard(open = true) {
  $('#card').classList.toggle('open', open);
  $('#card .grip').setAttribute('aria-expanded', open);
}
/** From a part to the whole craft, and from there to where it is in the big picture. */
const stepBack = ({ id, part }) => (part ? { beside: { id } } : /^\d/.test(id) ? { sat: state.data.satellites.id.indexOf(+id) } : { craft: id });
/** From a star in the sky with a comet to that comet, from there to its path, and then to all of them. */
function stepOut(was) {
  const { what, group, view } = state.comets;
  return !was?.comet ? what : view === 'home' ? what.replace(/\/sky$/, '') : what === group ? 'all' : group;
}
/** From one that stands on a city to the same out there, from low over its ground to where we see the whole of it, and then to all of them. */
const smallerStep = what => (what.includes('/') || state.small?.view === 'low' ? what.split('/')[0] : 'all');
/** Close whatever is open and step back to where the view starts. */
export function back() {
  const was = state.pick,
    world = was?.landmark?.world;
  if (state.eclipse?.stand) {
    watchEclipse(was.eclipse);
    changed(true);
    return updateAddress();
  }
  if ((state.mine && !was?.mine) || outOfMine(was)) return backToMine(); // from something in the photo, or behind it
  if (was?.hello) scene.signals.hello = null;
  if (state.born && was && was.born !== 'light') return readOn(was.born ? 'light' : state.born.page);
  if (was?.born === 'ask') return choose(null);
  if (was?.beside) return choose(stepBack(was.beside));
  if (was?.exo && was.exo !== 'all') return choose({ exo: state.exo.crossing ? was.exo : (was.exo.system ?? 'all') });
  if (was?.rock !== undefined && was.rock !== 'all') return choose({ rock: was.rock === state.rocks.group ? 'all' : state.rocks.group });
  if (was?.flyby && was.flyby !== 'all') return choose({ flyby: 'all' });
  if (state.comets && !state.comets.waiting && was?.comet !== 'all') return choose({ comet: stepOut(was) });
  if (was?.small && was.small !== 'all') return choose({ small: smallerStep(was.small) });
  if (was?.hole && closeHolePart()) return;
  if (was?.hole && was.hole !== 'all') return choose({ hole: was.hole.includes('/') ? was.hole.split('/')[0] : 'all' });
  if (was?.crash && was.crash !== 'all') return choose({ crash: 'all' });
  if (was?.jump && was.jump !== 'all') return choose({ jump: 'all' });
  if (was?.ripples && was.ripples !== 'all') return choose({ ripples: 'all' });
  if (was?.toss && was.toss !== 'free') return choose({ toss: 'free' });
  if (was?.galaxy && was.galaxy !== 'all') return choose({ galaxy: state.galaxies?.via ?? 'all' });
  if (was?.shower || was?.suns || was?.elsewhere || was?.through || (was?.swap && state.swap.how !== 'outside')) return lookUp();
  if (was?.rings) return state.rings.outside && state.rings.year.seen ? choose({ rings: state.rings.kind }) : lookUp();
  if (state.rings) return backToRings(); // from a star that was up there with them
  if (was?.lights !== undefined) return state.lights.key !== 'enough' || state.lights.view !== 'sky' ? choose({ lights: '' }) : lookUp();
  if (state.lights) return backToLights();
  if (was?.burst !== undefined) return was.burst ? choose({ burst: '' }) : lookUp();
  if (state.burst) return backToBurst();
  if (was?.sunless !== undefined) return was.sunless ? choose({ sunless: '' }) : lookUp();
  if (was?.loose) return choose({ loose: '' });
  if (was?.aboard) return choose({ aboard: '' });
  if (was?.postcard) return choose({ postcard: '' });
  if (was?.outward) return choose({ outward: '' });
  if (was?.spotted) return choose({ spotted: '' });
  if (was?.fulls !== undefined) return choose({ fulls: '' });
  if (state.sunless) return backToSunless();
  if (was?.boost && (state.boost.out || state.boost.to !== 'up')) return choose({ boost: state.boost.out && state.boost.to !== 'up' ? 'outside' : '' });
  if (was?.umbra) return choose({ umbra: state.umbra?.ride ? umbraWhat({ which: state.umbra.which }) : '' });
  if (state.suns) return choose({ suns: state.suns.what }); // from a star that was up with it
  if (state.elsewhere) return choose({ elsewhere: state.elsewhere.what });
  if (state.through) return choose({ through: state.through.what }); // from a satellite that calls
  if (state.life && was?.life === undefined) return choose({ life: state.life.what }); // from one of its stars
  if (was?.life !== undefined && state.life.view !== 'earth') return choose({ life: state.life.whose });
  if (state.words?.how === 'far') return ON_WORDS.near();
  if (state.swap) return choose({ swap: state.swap.key }); // from outside, or from a star that was up with it
  if (state.shake) return choose({ quake: was.quake });
  if (state.days && !was.cyclone.great) return choose({ cyclone: was.cyclone });
  if (was?.now && was.now !== 'all') return choose({ now: 'all' });
  if (was?.ride) return closePart() || choose({ liftoff: state.ride.launch?.slug ?? 'all' });
  const before = was?.liftoff && (pageBefore() ?? (was.liftoff !== 'all' && 'all'));
  if (before) return choose({ liftoff: before });
  const topic = was && !was.now && !was.liftoff && topicOf(...Object.entries(was)[0]);
  if (topic) return choose({ now: topic });
  if (world && world !== 'earth') return choose({ world }, { move: false }); // stay, and choose another place there
  if (MOONS[was?.world]) return choose({ world: MOONS[was.world].of });
  choose(null);
  const stay = ['photo', 'spot', 'storm', 'site', 'landmark'].some(kind => was?.[kind] !== undefined);
  if (was && !stay && state.view !== 'ground') fly(HOME[state.view](), state.view === 'stars' ? 5 : 2);
}

/**
 * Uranus lies on its side, and the only craft that ever went there came when the south poles of its moons faced the Sun. Now the north is
 * in the light, and nobody has seen it. So show these moons on the day when they had their pictures taken.
 */
const VISITED = { uranus: Date.parse('1986-01-24T12:00Z') };
export const visited = key => VISITED[MOONS[key]?.of];
/** Only one side of these moons has good pictures, so that is where to start. Its latitude and longitude. */
const BEST = {
  miranda: [-80, -20],
  ariel: [-45, -30],
  umbriel: [-40, -50],
  titania: [-40, -10],
  oberon: [-45, 20],
  triton: [-15, 0],
  charon: [25, -10],
};
/** The way to that side, or as far toward it as we can go while the Sun still lights most of what we see. */
function bestSide(key) {
  if (!BEST[key]) return null;
  const best = apply(bodyTurn(key, time.ms), compass(...BEST[key]).up),
    toSun = sunward(key, time.ms),
    away = angle(best, toSun),
    most = 55 * RAD;
  return away <= most ? best : spin(toSun, unit(cross(toSun, best)), most);
}

function flyToWorld(key) {
  if (visited(key) && time.borrowed !== key) setTime(visited(key), 1, null, key);
  const home = key === 'earth' || key === 'moon',
    { r } = BODIES[key],
    up = home ? 'earth' : 'sun',
    a = anglesOf(UPS[up], sunward(key, time.ms)),
    far = (key === 'saturn' ? 7.4 : 4.3) * (narrow() ? 1.5 : 1),
    side = bestSide(key),
    along = !side && MOONS[key] && pastPlanet(key, far),
    from = side ?? (along && mul(along, -1));
  fly(
    {
      mode: 'world',
      focus: key,
      up,
      dist: r * far,
      ...(from ? anglesOf(UPS[up], from) : { lon: a.lon + (key === 'sun' ? 0 : 38), lat: clamp(a.lat + 9, -60, 60) }),
      fov: 42,
      k: home ? 0.42 : squeeze(),
      aside: 1,
      roll: along ? -6 : -12,
    },
    3.6,
  );
}
/**
 * The way to look at a moon so that its planet hangs in the sky beside it, from `far` radii away. We stand on the dark side of that line,
 * so that more of the moon is lit. Null when the Sun is behind the planet, and we would only see their night sides.
 */
function pastPlanet(key, far) {
  const v = mul(offset(key, time.ms), -1),
    toPlanet = unit(v),
    toSun = sunward(key, time.ms),
    right = unit(cross(toPlanet, UPS.sun)),
    above = cross(right, toPlanet),
    side = dot(right, toSun) > 0 ? -1 : 1, // away from the Sun
    wide = Math.asin(BODIES[MOONS[key].of].r / len(v)),
    apart = narrow() ? wide * 0.5 : Math.asin(1 / far) + 4 * RAD + wide * 0.6,
    along = unit(add(toPlanet, add(mul(right, side * Math.tan(apart)), mul(above, -Math.tan((narrow() ? 11 : 7) * RAD)))));
  return dot(along, toSun) < 0.25 ? along : null;
}
/** Come down to a place on a world, low enough to fill the view with it. The camera leans, so the horizon shows behind the small ones. */
function flyToLandmark(m) {
  if (!m.people) byDay(m); // cities have lights
  fly(
    {
      mode: 'world',
      focus: m.world,
      up: m.world,
      dist: radiusOf(m.world) + heightOver(m),
      fov: 42,
      k: m.world === 'earth' || m.world === 'moon' ? 0.42 : squeeze(),
      aside: 1,
      roll: 0,
      turn: m.lat < -72 ? 180 : 0, // over the south pole there is no more south to stand in, so look at it from the north
    },
    4,
    apply(bodyTurn(m.world, time.ms), m.up),
  );
}
/** How high above it to look at it from, in km. */
function heightOver(m) {
  const r = radiusOf(m.world),
    least = r * (closest(m.world) - 1) * 1.15,
    small = narrow(), // a card leaves little room on a phone
    km = m.km ?? 0;
  if (m.world !== 'earth') return small ? clamp(km * 10, least * 2, r * 4) : clamp(km * 3, least, r * 2);
  // A city is best seen from the height of an airliner, but by night all we have is a map of its lights.
  if (m.people) return (sunOver(m.world, m, time.ms) > 0 ? clamp(7 + 0.004 * Math.sqrt(m.people), 10, 24) : 240) * (small ? 2 : 1);
  return km < 120 ? clamp(small ? km * 2 : km, least, 38) : small ? km * 3 : km; // below the clouds, if all of it can be seen from there
}
/** There is little to see of the ground by night, so go to the nearest moment when the Sun is up there. */
function byDay(m) {
  const now = time.borrowed ? Date.now() : time.ms, // if we moved the clock ourselves, start from the real time again
    then = visited(m.world) ?? now,
    light = daylight(m.world, m, then) ?? then;
  if (light !== now) setTime(light, 1, null, m.world);
  else if (time.borrowed) goLive();
}
/** See the Sun come up over the landmark that is open. It takes about twenty seconds. `rise` is when. */
export function watchSunrise(rise) {
  const { world } = state.pick.landmark,
    day = dayOf(world),
    from = rise - day / 100,
    to = rise + day / 25;
  setTime(from, clamp((to - from) / 22e3, 60, 21600), to, world);
}
/** Stand so that Earth, the craft and the signal between them are all in view. */
function flyToCraft(key) {
  const c = scene.signals.fleet.byKey.get(key);
  if (!scene.signals.at(c, time.ms)) return;
  const k = squeeze(),
    home = earth(time.ms),
    at = scene.where(key, time.ms, k);
  if (c.around === 'earth' || c.at === 'moon' || c.aim) {
    const v = sub(at, home),
      beside = unit(add(cross(unit(v), UPS.earth), mul(UPS.earth, 0.5)));
    fly({
      mode: 'world',
      focus: 'half:' + key, // halfway there
      up: 'earth',
      dist: clamp(len(v) * 2.1, 9e5, 1e7) * (narrow() ? 2 : 1),
      ...anglesOf(UPS.earth, beside),
      fov: 42,
      aside: 1,
      roll: 0,
    });
    return;
  }
  const { lon } = anglesOf(UPS.sun, unit(at));
  fly({
    ...HOME.out(),
    dist: clamp(Math.max(len(at), len(home)) * 2.75, 4.2e8, 6e10) * (narrow() ? 2.2 : 1),
    lon: lon + 74,
    aside: 1,
    roll: 0,
  });
}
function followSatellite(i) {
  const perDay = state.data.satellites.n[i],
    size = (398600.4418 / ((perDay * 2 * Math.PI) / 86400) ** 2) ** (1 / 3), // Kepler's third law
    { lon, lat } = anglesOf(UPS.earth, standing(state.place, time.ms).up),
    p = scene.satellites.at(i, time.ms),
    g = p ? anglesOf(UPS.earth, unit(p)) : { lon, lat };
  fly(
    {
      mode: 'world',
      focus: 'earth',
      up: 'earth',
      dist: clamp(size * 3.6, 25500, 1.9e5) * (narrow() ? 1.7 : 1),
      lon: g.lon + 18,
      lat: clamp(g.lat + 12, -50, 50),
      fov: 42,
      aside: 1,
      roll: 0,
    },
    2.6,
  );
}

// --- Your own sky -------------------------------------------------------------------------------------------------------

/** Come down to your place and look up. By day, skip ahead to when it gets dark. */
export function lookUp() {
  leaveShower();
  if (!isDark()) {
    const night = darkHours(Math.max(time.ms, Date.now()));
    if (night) setTime(night.start + 25 * MIN, 1);
  }
  go('ground');
}
/** Look down on your place from as high as the Space Station flies. */
export function lookDown() {
  if (state.pick) choose(null, { quiet: true });
  if (narrow()) openCard(false); // clear the view
  fly(
    {
      mode: 'world',
      focus: 'earth',
      up: 'earth',
      dist: EARTH_R + 420,
      fov: 42,
      aside: 1,
      roll: 0,
    },
    4.5,
    standing(state.place, time.ms).up,
  );
}
/** Watch a pass from the ground, a minute every second. */
export function watchPass(pass) {
  if (!pass) return;
  const { start, top, end, fades } = pass;
  if (state.pick) choose(null, { quiet: true });
  if (narrow()) openCard(false); // clear the view
  setTime(start.ms - 25e3, 60, end.ms + 12e3);
  setView('ground');
  state.pass = { ...pass, followed: true };
  scene.land.pass = {
    i: pass.i,
    path: pass.path,
    marks: [
      { ...toMark(start), text: clock.time(start.ms) },
      { ...toMark(top), text: `Highest at ${clock.time(top.ms)}` },
      { ...toMark(end), text: fades ? `Fades at ${clock.time(end.ms)}` : clock.time(end.ms) },
    ],
  };
  const spread = ((end.az - start.az + 540) % 360) - 180,
    az = narrow() ? start.az : (start.az + spread * (top.el > 60 ? 0.3 : 0.5) + 360) % 360;
  fly({ mode: 'ground', az, ...frameFor(top.el) }, 3);
  changed(true);
  updateAddress();
}
/** A narrow screen can't hold a whole pass, so turn with the satellite until someone drags the view. */
export function turnWithPass(held) {
  const { pass } = state;
  if (!pass?.followed || !narrow() || state.holding || scene.camera.flying) return;
  if (held) pass.followed = false;
  const next = pass.path.find(([ms]) => ms >= time.ms);
  if (!next) return;
  const { az } = scene.camera.view,
    turn = ((next[1] - az + 540) % 360) - 180;
  scene.camera.go({ az: (az + turn * 0.05 + 360) % 360 }, { seconds: 0, ms: time.ms });
}
/** How to stand so that both the horizon and something at this height fit in the picture. */
export function frameFor(height) {
  const alt = clamp(height * 0.47, 13, 38),
    up = Math.tan(Math.max(4, height - alt) * RAD) / 0.82,
    down = Math.tan(alt * RAD) / 0.6;
  return { alt, fov: clamp(2 * Math.atan(Math.max(up, down)) * DEG, 56, 90) };
}
/** The same with the card open. On a phone that leaves only a strip of sky, so look straight at it. */
const frameBeside = height => (narrow() ? { alt: clamp(height, 7, 85), fov: 60 } : frameFor(height));
const toMark = p => ({ az: p.az, alt: p.el });
/** Turn to a planet or the Moon when it is highest tonight. */
export function watchWanderer(key) {
  const w = wanderers(darkHours()).find(w => w.key === key);
  if (!w) return;
  state.pass = scene.land.pass = null;
  setTime(w.best.ms, 1);
  setView('ground');
  findInSky(key, { move: false });
  fly({ mode: 'ground', az: w.best.az, ...frameBeside(w.best.el) }, 2.4);
}

// --- Places in the sky --------------------------------------------------------------------------------------------------

/** Go and look at whatever Webb is looking at. */
export function lookWithWebb() {
  const visit = webbAt(time.ms),
    spot = visit && spotOf(visit);
  if (!spot) return;
  choose({
    spot: {
      ...spot,
      dir: fromSky(spot.ra, spot.dec),
      name: visit.moving ? subjectOf(visit) : tidyTarget(visit.target),
      what: `Webb’s target: ${subjectOf(visit)}.`,
      fov: visit.moving ? 8 : 0.35,
    },
  });
}
/** Open a planet, a moon or the Sun where it really is among the stars, and zoom in on it. */
export function findInSky(key, { move = true } = {}) {
  const v = sighted(key, time.ms, earth(time.ms)),
    { name, r } = BODIES[key],
    // Keep the planet in the picture with a moon, as wide as its path. By itself it is just a dot.
    wide = ((MOONS[key] ? reachOf(key) * 2.4 : r * (key === 'saturn' ? 9 : 5)) / len(v)) * DEG;
  choose({ spot: { ...toSky(v), dir: unit(v), key, name, fov: Math.max(wide, 0.004) } }, { move });
}
/** Leave the ground and fly to the spot that is open. */
export function flyCloser() {
  const { spot } = state.pick ?? {};
  if (!spot) return;
  setView('sky');
  if (spot.key) findInSky(spot.key);
  else choose({ spot });
}

// --- Your place ---------------------------------------------------------------------------------------------------------

export function setPlace(place, { save = true, quiet = false } = {}) {
  state.place = scene.place = place;
  state.editingPlace = false;
  state.passes = null;
  state.live.clouds = null;
  state.pass = scene.land.pass = null;
  setZone(place.tz);
  if (save) store.set('place', place);
  if (quiet) return planPasses(); // another page is about to open
  changed(true);
  if (state.askedClouds) askClouds();
  planPasses();
  if (state.pick?.sat !== undefined) ARRIVE.sat(state.pick.sat);
  else if (state.pick?.shower) watchShower(state.pick.shower);
  else if (state.comets) showComets(state.comets.what);
  else if (state.swap) showSwap(state.swap.what);
  else if (state.suns) showSuns(state.suns.what);
  else if (state.elsewhere) showElsewhere(state.elsewhere.what);
  else if (state.through) showThrough(state.through.what);
  else if (state.life && state.pick?.life !== undefined) showLife(state.life.what);
  else if (state.rings) choose({ rings: state.rings.what }); // from farther north they may be out of sight
  else if (state.lights) moveLights();
  else if (state.burst) moveBurst();
  else if (state.umbra) moveUmbra();
  else if (state.boost) moveBoost();
  else if (state.sunless) moveSunless();
  else if (state.loose) moveLoose();
  else if (state.aboard) moveAboard();
  else if (state.outward) moveOutward();
  else if (state.spotted) moveSpotted();
  else if (state.fulls) moveFulls();
  else if (state.echo) showEcho(state.echo.key);
  else if (state.words) moveWords();
  else if (state.ripples) moveRipples();
  else if (state.toss) moveToss();
  else if (state.small?.view === 'here') showSmall(state.small.what);
  else if (state.view === 'overhead' || state.view === 'ground') fly(HOME[state.view](), 2);
  scene.touch();
}

/** How close you can come to each world, in radii from its middle. The first four have maps fine enough for it. (See closeup.js.) */
const CLOSEST = { earth: 1.0014, moon: 1.06, mars: 1.09, mercury: 1.08, sun: 1.25, umbriel: 2, titania: 2, oberon: 2 };
const closest = key => CLOSEST[key] ?? (MOONS[key] ? 1.6 : 1.35);
/** How close and how far each view lets you go. */
export function limits() {
  const { view } = scene.camera,
    near = scene.beside.reach(view.focus);
  if (near) return { dist: near };
  const climbing = scene.ascent.reach(view.focus);
  if (climbing) return { fov: [0.004, 85], dist: climbing, haste: 1.3 };
  const r = scene.sizeOf(view.focus) || 2e4,
    fov = view.mode === 'ground' ? [state.ride || state.words ? 0.15 : state.eclipse || state.swap || state.suns ? 1.3 : 9, state.life ? 138 : 100] : [0.004, state.mine ? 125 : 85]; // a photo and what is around it need some room
  if (view.focus === 'earth' && state.view === 'overhead') return { fov, dist: [r * closest('earth'), 1.4e6] };
  if (state.rocks) return { fov, dist: [3e7, 3e11] }; // as far as the farthest of them go
  if (state.flybys) return { fov, dist: [r * closest('earth'), 4e7] };
  if (state.comets) return { fov, dist: view.focus === 'sun' ? [r * closest('sun'), 3e11] : [4e6, 3e9] };
  if (/^(small|row|guest):/.test(view.focus) && state.small && !state.small.waiting) return { fov, dist: scene.small.reach(view.focus), haste: view.focus === 'row:' ? 1.5 : 1 };
  if (/^hole:/.test(view.focus)) return { fov: [20, 100], dist: scene.holes.reach(), haste: 1.3 };
  if (isBall(view.focus)) return { fov, dist: [500, 4e10] };
  if (state.jump) return { fov: [view.fov, view.fov], dist: [view.dist, view.dist] }; // the camera stays where it is
  if (state.street) return { fov: reachOfStreet(fov) };
  if (isUmbra(view.focus)) return reachOfUmbra(view, fov);
  if (state.boost) return reachOfBoost();
  if (state.eyes) return reachOfEyes();
  if (state.sunless) return reachOfSunless();
  if (state.loose) return reachOfLoose();
  if (state.aboard) return reachOfAboard();
  if (state.postcard) return reachOfPostcard();
  if (state.outward) return reachOfOutward();
  if (state.spotted) return reachOfSpotted(view);
  if (state.heart?.there) return reachOfHeart();
  if (state.fulls?.there) return reachOfFulls(); // until then the camera still looks at whatever was there before
  if (view.focus === 'deep:pair') return { fov, dist: reachOfCrash(), haste: 1.3 };
  if (/^deep:/.test(view.focus)) return { fov, dist: reachOfGalaxies(), haste: 1.5 };
  if (view.focus === 'wake:') return { fov, dist: [1.35e4, 3.6e9], haste: 1.4 };
  if (/^exo:/.test(view.focus)) return { fov, dist: scene.exo.reach(view.focus), haste: 1.2 };
  if (/^life:/.test(view.focus)) return { fov: [view.fov, view.fov], dist: [0.2 * LY, 3e3 * LY], haste: 1.3 };
  if (/^(star|shape):/.test(view.focus)) return { fov, dist: [r * 2.6, 2e4 * LY], haste: 1.3 + 3 * voidAt(view.dist, r * 60, 0.3 * LY) };
  // There is nothing but dark between the farthest planets and the nearest star. Whoever goes on gets there, and then to the other galaxies. (See among.js and galaxies.js.)
  return { fov, dist: [r * closest(view.focus), (view.focus === 'sun' ? 6e4 : 2e4) * LY], haste: 1 + 3 * voidAt(view.dist, 9e10, 0.6 * LY) + 0.3 * smooth(0.1, 1, view.dist / LY) };
}
/** Whether we are in the emptiness between `near` and `far`, from 0 to 1. */
const voidAt = (dist, near, far) => {
  const at = Math.log(dist);
  return smooth(Math.log(near), Math.log(near * 6), at) * (1 - smooth(Math.log(far / 6), Math.log(far), at));
};
