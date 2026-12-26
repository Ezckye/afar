// Links that open the page on exactly what you are looking at, and messages sent at the speed of light.
import { state, scene, changed, reading, toast, $ } from './state.js';
import { nameTab } from './cards/index.js';
import { goLive, DAY } from './time.js';
import { choose, go, lookUp, openCard, findInSky } from './navigate.js';
import { spotAt } from './spots.js';
import { findLandmark, nameGround, pathTo } from './landmarks.js';
import { nextTotal, standAt } from './eclipse.js';
import { startReplay, endReplay } from './replay.js';
import { setAside, startTour } from './tour.js';
import { openNews } from './news.js';
import { canFlyUp, upClose } from './beside.js';
import { isShower, nextGood } from './showers.js';
import { findQuake, watchWaves } from './restless.js';
import { natureHere } from './nature.js';
import { known, learn } from './know.js';
import { deepen, watchShape } from './among.js';
import { openDay, openOwn, wanted } from './born.js';
import { daysHere, watchDays } from './cyclones.js';
import { watchCrossing, worldsHere } from './exo.js';
import { KINDS, rocksNow } from './rocks.js';
import { findRock, plain as plainRock } from './rockfiles.js';
import { files as passing, flybysHere } from './flybys.js';
import { cometsHere, files as cometFiles, partsOf } from './comets.js';
import { smallHere, files as smallFiles } from './small.js';
import { pathOf as pathOfGalaxy } from './galaxies.js';
import { isSwap } from './swap.js';
import { isSuns } from './suns.js';
import { isEcho } from './echo.js';
import { isPlace, pathOf as pathOfWords } from './words.js';
import { isRipple } from './ripples.js';
import { isThrow } from './toss.js';
import { isElsewhere } from './elsewhere.js';
import { isThrough } from './through.js';
import { readLife, whatOf } from '../life.js';
import { readRings, whatOf as ringsOf } from '../rings.js';
import { lightsWhat, readLights } from '../lights.js';
import { burstWhat, readBurst } from '../burst.js';
import { burstHere } from './burst.js';
import { readUmbra, umbraWhat } from '../umbra.js';
import { umbraHere } from './umbra.js';
import { boostWhat, readBoost } from '../boost.js';
import { boostHere } from './boost.js';
import { eyesWhat, readEyes } from '../eyes.js';
import { readSunless, sunlessWhat } from '../sunless.js';
import { aboardWhat, readAboard } from '../aboard.js';
import { postcardWhat, readPostcard } from '../postcard.js';
import { outwardWhat, readOutward } from '../outward.js';
import { readSpotted, spottedWhat } from '../spotted.js';
import { fullsWhat, readFulls } from '../fulls.js';
import { readHeart } from '../heart.js';
import { looseWhat, readLoose } from '../loose.js';
import { eyesHere } from './eyes.js';
import { sunlessHere } from './sunless.js';
import { aboardHere } from './aboard.js';
import { postcardHere } from './postcard.js';
import { outwardHere } from './outward.js';
import { spottedHere } from './spotted.js';
import { fullsHere } from './fulls.js';
import { heartHere } from './heart.js';
import { readGrains } from '../grains.js';
import { grainsHere } from './grains.js';
import { readVisitor } from '../visitor.js';
import { visitorHere } from './visitor.js';
import { looseHere } from './loose.js';
import { SKIES, leaveStreet, openStreet, settleStreet } from './street.js';
import { hasPage, liftoffsHere } from './liftoffs.js';
import { BESIDE, HOME, NEAR, readRide } from './ride.js';
import { openExplore } from './explore.js';
import { openAbout } from './visits.js';
import { openBoard } from './board.js';
import { leaveClip, openClip } from './clip.js';
import { filming, pending } from './film.js';
import { ON_SETTINGS } from './settings.js';
import { eclipseOn } from '../eclipses.js';
import { BODIES } from '../astro.js';
import { fold } from '../place.js';
import { TOPICS } from '../scene/signs.js';
import { asFarAsItGoes, makeTrail } from '../trail.js';
import { fromSky } from '../math.js';
import { AGAINST } from '../wake.js';

/** Strip anything invisible or text-reversing from words that came from a link. */
const clean = s => s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, 48);
const helloAddress = h => `hello/${h.to}/${Math.round(h.at / 1000).toString(36)}/${encodeURIComponent(h.text)}`;

const ADDRESS = {
  craft: key => `craft/${key}`,
  world: key => `world/${key}`,
  photo: p => `photo/${p.tel}/${p.id}`,
  sat: i => `satellite/${state.data.satellites.id[i]}`,
  landmark: m => `ground/${pathTo(m).map(encodeURIComponent).join('/')}`,
  spot: s => (s.key ? `sky/${s.key}` : `sky/${s.ra.toFixed(4)}/${s.dec.toFixed(4)}/${encodeURIComponent(s.name)}`),
  hello: () => helloAddress(scene.signals.hello),
  beside: ({ id, part }) => `close/${id}${part ? `/${part}` : ''}`,
  years: () => 'years',
  shower: key => `shower/${key}`,
  now: topic => (topic === 'all' ? 'now' : `now/${topic}`),
  cyclone: c => `cyclone/${c.id}${state.days && !c.great ? '/days' : ''}`,
  berg: b => `iceberg/${b.id}`,
  star: i => `star/${starPath(i)}`,
  exo: thing => (thing === 'all' ? 'planets' : `planets/${thing.key}${state.exo?.crossing ? '/crossing' : ''}`),
  rock(what) {
    const who = state.rocks?.who,
      one = !who ? '' : who.name ? plainRock(fold(who.name)) : who.number || plainRock(fold(who.first));
    return `asteroids${what === 'all' ? '' : KIND_PATHS[what] ? `/${KIND_PATHS[what]}` : one && `/${one}`}`;
  },
  flyby: des => `passing${des === 'all' ? '' : `/${flybyPath(des)}`}`,
  comet: what => `comets${what === 'all' ? '' : `/${what}`}`,
  small: what => `small${what === 'all' ? '' : `/${what}`}`,
  hole: what => (what === 'all' ? 'holes' : `hole/${what}`),
  galaxy: pathOfGalaxy,
  crash: what => (what === 'all' ? 'collisions' : `collision/${what}`),
  swap: what => `swap/${what}`,
  suns: what => `daylight/${what}`,
  echo: key => (key === 'moon' ? 'echo' : `echo/${key}`),
  jump: what => (what === 'all' ? 'jump' : `jump/${what}`),
  mine: what => (what === 'painted' ? 'my-photo/painted' : 'my-photo'),
  words: () => `words/${pathOfWords()}`,
  ripples: what => (what === 'all' ? 'waves' : /^[a-z]/.test(what) ? `waves/${what}` : `wave/${what}`),
  toss: what => (what === 'free' ? 'throw' : `throw/${what}`),
  elsewhere: what => `elsewhere/${what}`,
  through: what => (what === 'all' ? 'through' : `through/${what}`),
  rings: what => `rings/${what}`.replace(/\/ice(?=\/|$)/, ''),
  lights: what => `aurora/${what}`.replace(/\/$/, ''),
  burst: what => `supernova/${burstHere(what)}`.replace(/\/$/, ''),
  umbra: what => `straight-up/${umbraHere(what)}`.replace(/\/$/, ''),
  boost: what => `never-stop/${boostHere(what)}`.replace(/\/$/, ''),
  eyes: what => `your-eyes/${eyesHere(what)}`.replace(/\/$/, ''),
  sunless: what => `sun-off/${sunlessHere(what)}`.replace(/\/$/, ''),
  loose: what => `let-go/${looseHere(what)}`.replace(/\/$/, ''),
  aboard: what => `apophis/${aboardHere(what)}`.replace(/\/$/, ''),
  postcard: what => `postcard/${postcardHere(what)}`.replace(/\/$/, ''),
  outward: what => `out-from-you/${outwardHere(what)}`.replace(/\/$/, ''),
  spotted: what => `seen-from-afar/${spottedHere(what)}`.replace(/\/$/, ''),
  mirror: () => 'moon-mirror',
  visitor: what => `visitor/${visitorHere(what)}`.replace(/\/$/, ''),
  grains: what => `one-grain/${grainsHere(what)}`.replace(/\/$/, ''),
  heart: what => `my-heart/${heartHere(what)}`.replace(/\/$/, ''),
  fulls: what => `my-moons/${fullsHere(what)}`.replace(/\/$/, ''),
  life: what => `my-stars/${what}`.replace(/\/mine(?=\/|$)/, ''),
  liftoff: what => LAUNCH_PAGES[what] ?? (what.startsWith('port/') ? `space${what}` : what.startsWith('rocket/') ? what : `launch/${what}`),
  ride(what) {
    const { slug, seat, light } = readRide(what);
    return ['launch', slug, ...(seat === BESIDE ? ['ride'] : seat === NEAR ? ['watch'] : ['watch', 'home']), ...(light ? [light] : [])].join('/');
  },
  shape: i => `stars/${plain(scene.sky.constellations[i].name)}${state.fromEarth ? '/ages' : ''}`,
  /** The visitor's own birthday is nobody else's business, so it isn't in the address. */
  born(page) {
    const { born } = state,
      shown = page === 'ask' ? wanted : page,
      against = page === 'way' && born.way?.against;
    return `born${born && !born.own && page !== 'ask' ? `/${born.day}` : ''}${shown === 'light' ? '' : `/${shown}`}${against && against !== 'glow' ? `/${against}` : ''}`;
  },
  plate: code => (known.plates ? `plate/${known.plates.byCode.get(code).key}` : 'now/earthquakes'),
  quake: q => `quake/${q.id}${state.shake ? (state.shake.cut ? '/inside' : '/waves') : ''}`,
  eclipse: e => `eclipse/${e.key}${state.eclipse?.stand ? `/${encodeURIComponent(state.eclipse.spot)}` : ''}`,
};
const LAUNCH_PAGES = { all: 'launches', ports: 'spaceports', rockets: 'rockets' };
const isWorld = key => Object.hasOwn(BODIES, key);
/** What the kinds of asteroids are called in an address. */
const KIND_PATHS = { belt: 'belt', near: 'near-earth', hilda: 'hildas', ahead: 'trojans', between: 'between-planets', beyond: 'beyond-neptune' };
const VIEW = { overhead: '', ground: 'tonight', out: 'out', stars: 'stars', sky: 'sky' };
/** A name the way it looks in an address: "barnards-star". */
const plain = name => fold(name).replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** Which star each name in an address stands for. Where two only differ by a capital letter, like i and I Carinae, the brighter one gets it. */
let paths = null,
  pathsFrom = null;
function starPaths() {
  const { names } = scene.among;
  if (names !== pathsFrom) {
    pathsFrom = names;
    paths = new Map();
    for (const [i, name] of names) {
      const typed = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (!/[^\x20-\x7e’]/.test(typed) && !paths.has(plain(name))) paths.set(plain(name), i);
    }
  }
  return paths;
}
/** A star by its own name, or by its number in the Hipparcos catalog. */
export const starPath = i => {
  const name = scene.among.names.find(([n]) => n === i)?.[1],
    { hip } = known.star(i);
  return name && starPaths().get(plain(name)) === i ? plain(name) : hip ? `hip-${hip}` : `no-${i}`;
};
export const starAt = path => {
  const [, kind, n] = path.match(/^(hip|no)-(\d+)$/) ?? [];
  if (kind === 'no') return scene.sky.at(+n) ? +n : -1;
  if (kind) return scene.sky.stars.findIndex((_, i) => known.star(i).hip === +n);
  return starPaths().get(path) ?? -1;
};
/** An asteroid that passes, by its own name or by its first one: "apophis", "2024-yr4". */
const flybyPath = des => {
  const pass = passing.byDes.get(des)?.pass;
  return pass ? plainRock(fold(pass.name || pass.first)) : plainRock(fold(des));
};
/** Open a page about launches. The list comes a little after the page, so until then, and if there is no such thing, show all of them. */
function toLaunch(what) {
  choose({ liftoff: Object.keys(LAUNCH_PAGES).includes(what) ? what : 'all' });
  const { pick } = state;
  if (pick.liftoff === what) return;
  liftoffsHere.then(() => {
    if (state.pick !== pick) return;
    if (hasPage(what)) choose({ liftoff: what });
    else updateAddress();
  });
}
/** The address of what is on the picture. */
export function addressNow() {
  const [kind, value] = state.pick ? Object.entries(state.pick)[0] : [],
    { tour, news } = state,
    story = reading() && (news.story?.id ?? (news.waiting && news.id));
  if (tour && !tour.aside) return `tour/${tour.stop.key}`;
  if (reading()) return `news${story ? `/${encodeURIComponent(story)}` : ''}`;
  const page = ADDRESS[kind]?.(value) ?? (state.replay ? 'out/may-2024' : VIEW[state.view]) ?? '';
  return state.street ? `my-street/${page}` : page;
}
/** The way of this visit through the pages, for the browser's back button. */
const trail = makeTrail(history, location.hash.slice(1), address => (address ? `#${address}` : location.pathname + location.search));
/** `closed` says that something which lay over the picture may just have gone. */
export function updateAddress(closed = false) {
  const over = $('dialog[open][data-address]');
  if (over || !filming()) trail.show(over?.dataset.address ?? addressNow(), closed); // a clip only borrows the page
}
/** The same while somebody is typing, when a new address is no step of its own. */
export function updateQuietly() {
  trail.settle();
  updateAddress();
}
/** The page is open. From here on, whatever the visitor opens is a step that the back button can undo. */
export function followVisitor() {
  for (const kind of ['pointerdown', 'keydown', 'wheel']) addEventListener(kind, trail.ask, { capture: true, passive: true });
}

/** A page that lies over the picture has an address of its own for as long as it is open. */
const watching = new MutationObserver(() => {
  updateAddress(true);
  nameTab();
});
for (const d of document.querySelectorAll('dialog[data-address]')) watching.observe(d, { attributeFilter: ['open', 'data-address'] });

/** Open one of the storms or icebergs, as soon as we have heard of them. Until then, and if it is gone, show the page about all of them. */
function fromNature(topic, list, id, openIt) {
  choose({ now: topic });
  const { pick } = state;
  natureHere.then(() => {
    if (state.pick !== pick) return;
    const one = state.nature[list].find(o => o.id === id);
    if (one) openIt(one);
    else updateAddress();
  });
}
/** Open something among the stars. They get their depth a little after the page, so until then show all of them. */
function amongStars(openIt) {
  if (!known.moves || !state.view) go('stars');
  const { pick, view } = state;
  learn().then(() => {
    deepen();
    if (known.moves && state.pick === pick && state.view === view && openIt() === false && view !== 'stars') go('stars');
  });
}
/** A clip can only be made of something that is there. Some things need a while until we know where they are, and then we have to get to them. */
function clipOnceThere(address, tries = 150) {
  const { pick, view } = state;
  setTimeout(() => {
    if (state.view !== view || (state.pick !== pick && addressNow() !== address)) return; // the visitor has gone on
    if (tries && (!state.view || addressNow() !== address || scene.camera.flying || pending())) clipOnceThere(address, tries - 1);
    else openClip();
  }, 200);
}
/** What lies over the picture, or sees to the picture by itself. All else has the picture to itself, and ends the storm film of May 2024. */
const LIES_OVER = ['tour', 'news', 'explore', 'about', 'settings', 'feedback', 'clip'];
/**
 * Open whatever an address asks for: that of the page, or another one. What can't be read to its end is opened as far as it can be. Returns the part of it
 * that was, or '' if it asks for nothing we know. `within` is for one that is only a part of another.
 */
export function openAddress(address = location.hash.slice(1), within = false) {
  return asFarAsItGoes(address, part => openWhole(part, within));
}
function openWhole(address, within) {
  const [kind, a, b, c, d] = address
    .split('/')
    .map(part => {
      try {
        return decodeURIComponent(part);
      } catch {
        return '';
      }
    });
  const { fleet } = scene.signals,
    over = show => {
      if (!state.view) go('overhead'); // so that there is something behind it
      show();
    };
  const open = {
    tour: () => over(() => startTour(a)), // the words come a little after the page
    news: () => over(() => openNews(a)),
    explore: () => over(openExplore),
    about: () => over(openAbout),
    settings: () => over(ON_SETTINGS.open),
    feedback: () => over(() => openBoard(/^\d+$/.test(a) ? +a : 0)),
    /** Any of the pages that look up from the ground, with a real street below its sky. */
    'my-street'() {
      const what = address.slice(10);
      openStreet();
      if (!what || /^my-street/.test(what) || !openAddress(what, true)) openAddress(SKIES[0][0], true);
      settleStreet();
    },
    clip() {
      const what = address.slice(5);
      if (!what || !openAddress(what)) choose({ world: 'saturn' });
      clipOnceThere(what || 'world/saturn');
    },
    out() {
      if (a !== 'may-2024') return go('out');
      if (!state.view) go('out');
      startReplay().catch(e => console.warn('afar: May 2024:', e.message));
    },
    stars() {
      if (!a) return go('stars');
      amongStars(() => {
        const i = scene.sky.constellations?.findIndex(c => plain(c.name) === a) ?? -1;
        if (i < 0) return false;
        choose({ shape: i });
        if (b === 'ages') showAges(i);
      });
    },
    star() {
      amongStars(() => {
        const i = starAt(a);
        return i >= 0 && choose({ star: i });
      });
    },
    planets() {
      choose({ exo: 'all' }); // the list comes a little after the page
      if (!a) return;
      const { pick } = state;
      worldsHere().then(
        ({ byKey }) => {
          if (state.pick !== pick) return;
          const thing = byKey.get(b && b !== 'crossing' ? `${a}/${b}` : a);
          if (!thing) return updateAddress();
          choose({ exo: thing });
          if (c === 'crossing') watchCrossing(thing);
        },
        () => {},
      );
    },
    asteroids() {
      const kind = KINDS.find(k => KIND_PATHS[k] === a);
      choose({ rock: kind ?? 'all' });
      if (!a || kind) return;
      const { pick } = state;
      findRock(a)
        .catch(() => null)
        .then(n => {
          if (state.pick !== pick) return;
          if (n === null) return updateAddress();
          choose({ rock: n });
          rocksNow();
        });
    },
    passing() {
      choose({ flyby: 'all' });
      if (!a) return;
      const { pick } = state;
      flybysHere().then(
        () => {
          if (state.pick !== pick) return;
          const des = [...passing.byDes.keys()].find(des => flybyPath(des) === a);
          if (des) choose({ flyby: des });
          else updateAddress();
        },
        () => {},
      );
    },
    comets() {
      choose({ comet: 'all' });
      if (!a) return;
      const { pick } = state,
        what = [a, b, c].filter(Boolean).join('/');
      cometsHere().then(
        () => {
          if (state.pick !== pick) return;
          const { key } = partsOf(what);
          if (key === 'visitors' || cometFiles.byKey.has(key)) choose({ comet: what });
          else updateAddress();
        },
        () => {},
      );
    },
    small() {
      choose({ small: 'all' });
      if (!a) return;
      const { pick } = state;
      smallHere().then(
        () => {
          if (state.pick !== pick) return;
          if (smallFiles.all.has(a)) choose({ small: b ? `${a}/${b}` : a });
          else updateAddress();
        },
        () => {},
      );
    },
    holes: () => choose({ hole: 'all' }),
    galaxies: () => choose({ galaxy: a === 'photos' ? (b === 'play' ? 'photos/play' : a) : a || 'all' }),
    galaxy: () => choose({ galaxy: a ? `@${a}` : 'all' }),
    collisions: () => choose({ crash: 'all' }),
    collision: () => choose({ crash: a ? [a, b].filter(Boolean).join('/') : 'all' }), // if there is no such thing, it shows all of them
    echo: () => (!a || isEcho(a)) && choose({ echo: a || 'moon' }),
    jump: () => choose({ jump: a || 'all' }), // if there is no such world, it shows six of them
    'my-photo': () => choose({ mine: a === 'painted' ? a : 'yours' }),
    words: () => (!a || isPlace(a)) && choose({ words: b ? `${a}/${b}` : (a ?? '') }),
    waves: () => (!a || isRipple(a)) && choose({ ripples: a || 'all' }),
    wave: () => (!a || isRipple(a)) && choose({ ripples: a || 'all' }),
    throw() {
      const what = [a, b, c].filter(Boolean).join('/') || 'free';
      choose({ toss: isThrow(what) ? what : 'free' });
    },
    through: () => (!a || isThrough(a, b, c)) && choose({ through: [a || 'all', b].filter(Boolean).join('/') }),
    'my-stars'() {
      const page = readLife([a, b, c].filter(Boolean).join('/'));
      return page && choose({ life: whatOf(page) });
    },
    rings() {
      const page = readRings([a, b, c].filter(Boolean).join('/'));
      return page && choose({ rings: ringsOf(page) });
    },
    aurora() {
      const page = readLights([a, b, c].filter(Boolean).join('/'));
      return page && choose({ lights: lightsWhat(page) });
    },
    supernova() {
      const page = readBurst([a, b, c].filter(Boolean).join('/'));
      return page && choose({ burst: burstWhat(page) });
    },
    'straight-up'() {
      const page = readUmbra([a, b, c].filter(Boolean).join('/'));
      return page && choose({ umbra: umbraWhat(page) });
    },
    'never-stop'() {
      const page = readBoost([a, b, c].filter(Boolean).join('/'));
      return page && choose({ boost: boostWhat(page) });
    },
    'your-eyes'() {
      const page = readEyes([a, b, c].filter(Boolean).join('/'));
      return page && choose({ eyes: eyesWhat(page) });
    },
    'sun-off'() {
      const page = readSunless([a, b].filter(Boolean).join('/'));
      return page && choose({ sunless: sunlessWhat(page) });
    },
    'let-go'() {
      const page = readLoose([a, b, c].filter(Boolean).join('/'));
      return page && choose({ loose: looseWhat(page) });
    },
    apophis() {
      const page = readAboard(a);
      return page && choose({ aboard: aboardWhat(page) });
    },
    postcard() {
      const page = readPostcard([a, b, c].filter(Boolean).join('/'));
      return page && choose({ postcard: postcardWhat(page) });
    },
    'out-from-you'() {
      const page = readOutward(a);
      return page && choose({ outward: outwardWhat(page) });
    },
    'seen-from-afar'() {
      const page = readSpotted([a, b].filter(Boolean).join('/'));
      return page && choose({ spotted: spottedWhat(page) });
    },
    visitor() {
      const page = !b && readVisitor(a);
      return page && choose({ visitor: page.stop });
    },
    'one-grain'() {
      const page = readGrains([a, b, c].filter(Boolean).join('/'));
      return page && choose({ grains: `${page.thing}/${page.tube}` });
    },
    'moon-mirror': () => !a && choose({ mirror: '' }),
    'my-heart'() {
      const page = readHeart(a);
      return page && choose({ heart: page.key });
    },
    'my-moons'() {
      const page = readFulls([a, b].filter(Boolean).join('/'));
      return page && choose({ fulls: fullsWhat(page) });
    },
    elsewhere: () => (!a || isElsewhere(a, b, c)) && choose({ elsewhere: [a || 'cluster', b].filter(Boolean).join('/') }),
    daylight: () => (!a || isSuns(a, b, c)) && choose({ suns: [a || 'arcturus', b, c].filter(Boolean).join('/') }),
    swap: () => (!a || isSwap(a, b)) && choose({ swap: !a ? 'jupiter' : b ? `${a}/${b}` : a }),
    hole: () => choose({ hole: !a ? 'all' : b === 'fall' ? `${a}/fall` : a }), // if there is no such thing, it shows all of them
    born() {
      const page = word => (['night', 'way'].includes(word) ? word : 'light'),
        frame = word => (Object.hasOwn(AGAINST, word) ? word : undefined);
      if (!a || page(a) === a) return openOwn(page(a), frame(b));
      return openDay(a, page(b), frame(c));
    },
    tonight: () => lookUp(),
    years: () => choose({ years: true }),
    shower() {
      const key = a === 'next' ? (nextGood()?.key ?? 'leonids/1966') : b ? `${a}/${b}` : a; // the next good night for this place
      return isShower(key) && choose({ shower: key });
    },
    launches: () => toLaunch('all'),
    rockets: () => toLaunch('rockets'),
    spaceports: () => toLaunch('ports'),
    launch() {
      if (b !== 'ride' && b !== 'watch') return toLaunch(a || 'all');
      const home = b === 'watch' && c === 'home',
        light = home ? d : c;
      choose({ ride: [a, ...(b === 'ride' ? [] : [home ? HOME : NEAR]), ...(light ? [light] : [])].join('/') });
    },
    rocket: () => toLaunch(a ? `rocket/${a}` : 'rockets'),
    spaceport: () => toLaunch(a ? `port/${a}` : 'ports'),
    now() {
      const topic = a || 'all';
      if (topic === 'launches') return toLaunch('all');
      if (!Object.hasOwn(TOPICS, topic)) return false;
      choose({ now: topic });
    },
    cyclone() {
      if (!/^[a-z]/.test(a))
        return fromNature('storms', 'storms', a, c => {
          choose({ cyclone: c });
          if (b === 'days' && daysHere(c).length > 1) replayDays();
        });
      choose({ now: 'storms' }); // the great ones of the past come with the texts
      const { pick } = state;
      learn().then(() => {
        if (state.pick !== pick) return;
        const great = known.storms.find(c => c.id === a);
        if (!great) return updateAddress();
        choose({ cyclone: great });
        if (!/^\d/.test(b)) return;
        watchDays(great, b);
        changed(true);
      });
    },
    iceberg: () => fromNature('icebergs', 'ice', a, b => choose({ berg: b })),
    plate() {
      choose({ now: 'earthquakes' });
      const { pick } = state;
      learn().then(() => {
        const code = known.plates?.find(a)?.code;
        if (code && state.pick === pick) choose({ plate: code });
      });
    },
    quake() {
      if (!a) return false;
      choose({ now: 'earthquakes' }); // the list comes a little after the page
      const { pick } = state;
      learn()
        .then(() => findQuake(a))
        .catch(() => null)
        .then(q => {
          if (state.pick !== pick) return;
          if (!q) return updateAddress();
          choose({ quake: q }, { move: !b });
          if (b) watchWaves(b === 'inside');
        });
    },
    craft: () => fleet.byKey.has(a) && choose({ craft: a }),
    world: () => isWorld(a) && choose({ world: a }),
    eclipse() {
      const e = a === 'next' ? nextTotal() : eclipseOn(a);
      if (!e) return false;
      choose({ eclipse: e });
      if (b && e.kind === 'sun') standAt(e, b);
    },
    photo() {
      const p = state.data.photos?.photos.find(p => p.tel === a && p.id === b);
      return !!p && choose({ photo: p });
    },
    ground() {
      const place = () => findLandmark(a, b, ...(c ? [+c, +d] : [])),
        there = place();
      if (there) return choose({ landmark: there });
      if (!isWorld(a)) return false;
      choose({ world: a }); // the names come a little after the page, so go to the world first
      const { pick } = state;
      nameGround().then(() => state.pick === pick && place() && choose({ landmark: place() }));
    },
    satellite() {
      const i = state.data.satellites?.id.indexOf(+a) ?? -1;
      return i >= 0 && choose({ sat: i });
    },
    close() {
      if (!canFlyUp(a)) return false;
      const pick = { beside: { id: a } };
      choose(pick);
      if (b) learn().then(() => state.pick === pick && upClose(a)?.parts?.[b] && choose({ beside: { id: a, part: b } })); // the names come a little after the page
    },
    sky() {
      if (!a) return go('sky');
      if (isWorld(a)) return findInSky(a);
      const ra = ((parseFloat(a) % 360) + 360) % 360,
        dec = parseFloat(b);
      if (!Number.isFinite(ra) || !(Math.abs(dec) <= 90)) return false;
      const name = clean(c || 'A spot in the sky');
      return choose({ spot: spotAt(ra, dec, name) ?? { ra, dec, dir: fromSky(ra, dec), name } });
    },
    hello() {
      const at = parseInt(b, 36) * 1000;
      return fleet.byKey.has(a) && at > 1.7e12 && at < Date.now() + DAY && startHello(a, at, clean(c ?? ''));
    },
  }[kind];
  if (open && !LIES_OVER.includes(kind)) {
    endReplay();
    if (!within && kind !== 'my-street') leaveStreet(); // it asks for the sky over the drawn land
  }
  const done = open?.();
  return !!open && done !== false && done !== null; // null: it could not be read
}
addEventListener('hashchange', () => {
  const address = location.hash.slice(1);
  if (trail.arrive(address)) return updateAddress(); // we went back there ourselves, and are there already
  leaveClip();
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  if (address === addressNow()) return; // it only lay under what was open
  if (!/^(tour|news)/.test(address)) setAside();
  if (!openAddress()) go('overhead');
});

/** Follow a message to a craft. It left Earth at `at` and moves at the speed of light, whoever is watching. */
function startHello(to, at, text) {
  const c = scene.signals.fleet.byKey.get(to),
    trip = scene.signals.tripTo(c, at);
  if (!trip) return false;
  goLive();
  choose({ craft: to });
  scene.signals.hello = { to, at, text, trip };
  state.pick = { hello: true };
  changed(true);
  updateAddress();
  openCard();
}
export function sendHello() {
  const box = $('[data-hello] input'),
    text = clean(box.value.trim() || box.placeholder);
  startHello(state.pick.craft, Date.now(), text);
}
/** A constellation as we see it from Earth, through the ages. */
export function showAges(i) {
  watchShape(i);
  changed(true);
  updateAddress();
}
/** The storm that is open, from its first day on. */
export function replayDays() {
  watchDays(state.pick.cyclone);
  changed(true);
  updateAddress();
}
export async function copyLink() {
  try {
    await navigator.clipboard.writeText(location.href);
    toast('Link copied. Anyone who opens it sees the same message on its way.');
  } catch {
    toast('Copy the address from the address bar.');
  }
}
