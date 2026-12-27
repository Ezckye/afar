// Everything you can press, drag, pinch, scroll or type.
import { state, scene, changed, reading, toast, $ } from './state.js';
import { time, setTime, setRate, goLive, showSpeeds } from './time.js';
import {
  choose,
  go,
  back,
  openCard,
  limits,
  setPlace,
  lookUp,
  lookDown,
  watchPass,
  watchWanderer,
  lookWithWebb,
  findInSky,
  flyCloser,
  watchSunrise,
} from './navigate.js';
import { spotFor, starName } from './spots.js';
import { findLandmark } from './landmarks.js';
import { askClouds } from './tonight.js';
import { openSearch } from './cards/soon.js';
import { keepPicture } from './keep.js';
import { openClip } from './clip.js';
import { sendHello, copyLink, openAddress, replayDays, showAges, updateAddress } from './share.js';
import { watchEclipse, standAtHome, standInCity, standDeepest, playAgain } from './eclipse.js';
import { watchSunup, upClose } from './beside.js';
import { goToYear, pressYears } from './years.js';
import { pressDays, stepDays } from './cyclones.js';
import { watchAgain } from './showers.js';
import { pressAges, setYears } from './among.js';
import { ON_BORN, pressBorn, tellDay } from './born.js';
import { ON_WORLDS, pressWorlds, setApart, showOnly, worldsNow } from './exo.js';
import { ON_ROCKS, pressFinding, rocksNow, setRound, setTurn } from './rocks.js';
import { ON_FLYBYS, files as passing, flybysNow, pressFlybys } from './flybys.js';
import { ON_COMETS, cometsNow, pressComets } from './comets.js';
import { ON_SMALL, files as smallFiles, pageOf, pressSmall, smallNow } from './small.js';
import { ON_HOLES, openHolePart, pressHoles } from './holes.js';
import { ON_GALAXIES, pressGalaxies } from './galaxies.js';
import { ON_CRASH, pressCrash } from './collide.js';
import { ON_JUMP, pressJump } from './jump.js';
import { ON_RIPPLES, pressRipples } from './ripples.js';
import { ON_TOSS, dropSling, hardAt, holdSling, pressToss, pullSling } from './toss.js';
import { ON_ELSEWHERE, pressElsewhere } from './elsewhere.js';
import { ON_THROUGH } from './through.js';
import { ON_LIFE, pressLife } from './life.js';
import { ON_RINGS, pickMoment, pointAt, pressRings, shownAt } from './rings.js';
import { momentAt } from '../rings.js';
import { yearLine } from './cards/rings.js';
import { ON_LIGHTS, pressLights } from './lights.js';
import { ON_BURST, pressBurst } from './burst.js';
import { ON_UMBRA, pressUmbra } from './umbra.js';
import { ON_BOOST, pressBoost } from './boost.js';
import { ON_EYES, pressEyes } from './eyes.js';
import { ON_SUNLESS, pressSunless } from './sunless.js';
import { ON_ABOARD, pressAboard } from './aboard.js';
import { ON_POSTCARD, pressPostcard } from './postcard.js';
import { ON_OUTWARD, pressOutward } from './outward.js';
import { ON_SPOTTED, pressSpotted } from './spotted.js';
import { ON_FULLS, fullName, pressFulls } from './fulls.js';
import { ON_HEART, listening, tapHeart } from './heart.js';
import { ON_GRAINS } from './grains.js';
import { ON_VISITOR } from './visitor.js';
import { ON_MIRROR } from './mirror.js';
import { ON_LOOSE, pressLoose } from './loose.js';
import { ON_STREET, dragStreet, tellStreet } from './street.js';
import { ON_MINE, calledHere, pressMine } from './mine.js';
import { ON_WORDS, doneTyping, typeWords } from './words.js';
import { ON_SWAP } from './swap.js';
import { ON_SUNS } from './suns.js';
import { ON_ECHO } from './echo.js';
import { ON_LIFTOFFS, portAt } from './liftoffs.js';
import { ON_RIDE, openPart, pressRide } from './ride.js';
import { byName, calledBy, findRock, whoIs, whoIsNow } from './rockfiles.js';
import { greatOnes, lookCloser, watchWaves } from './restless.js';
import { known } from './know.js';
import { eclipseOn } from '../eclipses.js';
import { startReplay, endReplay } from './replay.js';
import { togglePhone, letGo, nudge } from './phone.js';
import { ON_TOUR, setAside, surprise, tidy } from './tour.js';
import { ON_NEWS } from './news.js';
import { ON_SEAT, rise, seated, setMoving, toggleFull } from './seat.js';
import { ON_SETTINGS, closeSettings, setting } from './settings.js';
import { openExplore, unfold } from './explore.js';
import { openAbout } from './visits.js';
import { ON_BOARD } from './board.js';
import { touring } from './cards/tour.js';
import { forget } from './cards/index.js';
import { newPhotos } from './cards/views.js';
import * as places from '../place.js';
import { clamp, fromSky } from '../math.js';
import { esc, plural, tidyTarget } from '../words.js';
import { moment } from '../moment.js';

const view = $('#view');
const zoomTo = (next, seconds) => scene.camera.go(next, { seconds: scene.calm ? 0 : seconds, ms: time.ms });
const photo = (tel, id) => state.data.photos.photos.find(p => p.tel === tel && p.id === id);

/** What each button does. Buttons say so in data-do, as "what:with". */
const DO = {
  view(name) {
    state.surprise = state.news = null;
    endReplay();
    letGo();
    go(name);
  },
  home() {
    state.surprise = state.news = null;
    endReplay();
    goLive();
    go('overhead');
  },
  tour: (what, ...more) => ON_TOUR[what](...more),
  surprise,
  /** Space news: the list of it, and what its buttons do. */
  news: (what = 'open', ...more) => ON_NEWS[what](...more),
  /** The page with everything there is, and one of the things on it, by its address. */
  explore: (part, all) => (all ? unfold(part) : openExplore(part)),
  open(...address) {
    tidy();
    state.surprise = state.news = null;
    openAddress(address.join(':')) || go('overhead');
  },
  find: openSearch,
  real: openAbout,
  /** What people say about this page, and a place to say something. */
  board: (what = 'open', ...more) => ON_BOARD[what](...more),
  seat: (what = 'toggle') => ON_SEAT[what](),
  full: toggleFull,
  /** How the picture is drawn. */
  settings: (what = 'toggle') => ON_SETTINGS[what](),
  clip: () => openClip(),
  keep: keepPicture,
  grip: () => openCard(!$('#card').classList.contains('open')),
  back,
  // time
  rate: r => (state.ride ? ON_RIDE.speed(r) : state.ripples ? ON_RIPPLES.speed(+r) : state.toss ? ON_TOSS.speed(r) : setRate(+r)),
  now() {
    if (state.exo) return worldsNow();
    if (state.rocks) return rocksNow();
    if (state.flybys) return flybysNow();
    if (state.comets) return cometsNow();
    if (state.small) return smallNow();
    if (state.swap) return ON_SWAP.now();
    if (state.suns) return ON_SUNS.now();
    if (state.elsewhere) return ON_ELSEWHERE.now();
    if (state.through) return ON_THROUGH.now();
    if (state.rings) return ON_RINGS.now();
    if (state.lights) return ON_LIGHTS.now();
    if (state.life?.view === 'tonight' && state.view === 'ground') return ON_LIFE.now();
    if (state.pick?.born === 'way') return ON_BORN.way('now');
    if (state.view === 'stars') return setYears(0);
    if (state.shower || state.born?.there) return lookUp();
    if (state.eclipse) return go(state.view === 'sky' ? 'sky' : 'out');
    if (state.days) return back();
    endReplay();
    state.pass = scene.land.pass = null;
    goLive();
    changed();
    updateAddress();
  },
  at: ms => setTime(+ms, 1),
  play: ms => setTime(+ms, 21600),
  replay: startReplay,
  // things
  craft: key => choose({ craft: key }),
  world: key => choose({ world: key }),
  storm: (...id) => choose({ storm: id.join(':') }),
  photo: (tel, id) => choose({ photo: photo(tel, id) }),
  lucky() {
    const list = newPhotos().filter(
      p => p.sw > 0.012 && !/chart|graph|spectr|illustration|compass|annotated|detail/i.test(p.title),
    );
    if (list.length) choose({ photo: list[Math.floor(Math.random() * list.length)] });
  },
  more() {
    state.photosShown += 12;
    changed();
  },
  wider: () => zoomTo({ fov: clamp(scene.camera.view.fov * 9, 1, 60) }, 2),
  webb: lookWithWebb,
  hubble(i) {
    const h = state.data.telescopes.hubble[i];
    choose({
      spot: {
        ra: h.ra,
        dec: h.dec,
        dir: fromSky(h.ra, h.dec),
        name: tidyTarget(h.target),
        what: `Hubble looked here lately, for “${h.study}”.`,
        fov: 0.3,
      },
    });
  },
  insky: key => findInSky(key),
  star: i => choose(spotFor({ star: +i })),
  thing: i => choose(spotFor({ thing: +i })),
  con: i => choose(spotFor({ con: +i })),
  /** The same star or constellation, but out there instead of in our sky. */
  visit: i => choose({ star: +i }),
  shape: i => choose({ shape: +i }),
  ages: i => showAges(+i),
  closer: flyCloser,
  site: key => choose({ site: key }),
  landmark: (world, name, ...at) => choose({ landmark: findLandmark(world, name, ...at.map(Number)) }),
  sunrise: ms => watchSunrise(+ms),
  beside: (id, part) => choose({ beside: { id, part } }),
  sunup: watchSunup,
  years: () => (state.pick?.years ? pressYears() : choose({ years: true })),
  year: y => goToYear(+y),
  shower: key => choose({ shower: key }),
  showeragain: watchAgain,
  happening: (topic = 'all') => choose({ now: topic }),
  cyclone: id => choose({ cyclone: [...known.storms, ...(state.nature?.storms ?? [])].find(c => c.id === id) }),
  days: replayDays,
  playdays: () => (state.ride ? pressRide() : state.hole ? pressHoles() : state.galaxies ? pressGalaxies() : state.crash ? pressCrash() : state.jump ? pressJump() : state.burst ? pressBurst() : state.umbra ? pressUmbra() : state.boost ? pressBoost() : state.eyes ? pressEyes() : state.sunless ? pressSunless() : state.loose ? pressLoose() : state.aboard ? pressAboard() : state.postcard ? pressPostcard() : state.outward ? pressOutward() : state.spotted ? pressSpotted() : state.fulls ? pressFulls() : state.ripples ? pressRipples() : state.toss ? pressToss() : state.elsewhere ? pressElsewhere() : state.mine ? pressMine() : state.small ? pressSmall() : state.rocks ? pressFinding() : state.flybys ? pressFlybys() : state.comets ? pressComets() : state.exo ? pressWorlds() : ['light', 'way'].includes(state.pick?.born) ? pressBorn() : state.pick?.life !== undefined ? pressLife() : state.rings?.film ? pressRings() : state.lights?.film ? pressLights() : state.view === 'stars' ? pressAges() : pressDays()),
  daybefore: () => stepDays(-1),
  dayafter: () => stepDays(1),
  berg: id => choose({ berg: state.nature.ice.find(b => b.id === id) }),
  nearer: lookCloser,
  quake: id => choose({ quake: state.quakes?.find(q => q.id === id) ?? greatOnes().find(q => q.id === id) }),
  plate: code => choose({ plate: code }),
  waves: () => watchWaves(),
  cut: () => watchWaves(true),
  morecalls() {
    state.callsShown = Infinity;
    changed();
  },
  morequakes() {
    state.quakesShown += 15;
    changed();
  },
  eclipse: key => choose({ eclipse: eclipseOn(key) }),
  under: i => standInCity(+i),
  underhome: () => standAtHome(state.pick.eclipse),
  underdeep: () => standDeepest(state.pick.eclipse),
  watcheclipse() {
    watchEclipse(state.pick.eclipse);
    changed(true);
    updateAddress();
  },
  eclipseagain: playAgain,
  /** Look up from the place on Earth that is open. It is a visit, so your own place is not forgotten. */
  stand() {
    const { name, lat, lon } = state.pick.landmark;
    setPlace({ ...places.nearest(state.data.places, lat, lon), name }, { save: false });
    lookUp();
  },
  born: (what = 'open', ...more) => ON_BORN[what](...more),
  /** The planets of other stars: the map, or one of them by its name in the address. */
  exo: (what = 'all') => ON_WORLDS.open(what),
  worlds: (what, ...more) => ON_WORLDS[what](...more),
  /** The asteroids: all of them, one kind, or one by its place in the file. */
  rock: (what = 'all') => ON_ROCKS.open(what),
  rocks: (what, ...more) => ON_ROCKS[what](...more),
  /** Asteroids that pass the Earth: all of them, or one by its number or first name. */
  flyby: (what = 'all') => ON_FLYBYS.open(what),
  flybys: (what, ...more) => ON_FLYBYS[what](...more),
  /** The comets: all of them, the visitors from other stars, or one by its name in the address, and the year of its visit. */
  comet: (what = 'all') => ON_COMETS.open(what),
  comets: (what, ...more) => ON_COMETS[what](...more),
  /** Small worlds in their real shapes: all of them in a row, or one by its key. */
  small: (what = 'all') => ON_SMALL.open(what),
  smalls: (what, ...more) => ON_SMALL[what](...more),
  /** Black holes: all of them, one by its key, or the way in: "m87/fall". */
  hole: (what = 'all') => ON_HOLES.open(what),
  holes: (what, ...more) => ON_HOLES[what](...more),
  /** The galaxies: the map of all, a place in it, or one by its number in our lists or its name in the address. */
  galaxy: (what = 'all') => ON_GALAXIES.open(what),
  galaxies: (what, ...more) => ON_GALAXIES[what](...more),
  /** Two galaxies that meet: one after the other, or one of them by its name. */
  crash: (what = 'all') => ON_CRASH.open(what),
  crashes: (what, ...more) => ON_CRASH[what](...more),
  /** Jumping on six worlds at once, or on one of them by its name, and what the buttons there do. */
  jump: (what = 'all') => ON_JUMP.open(what),
  /** The visitor's own photo of the night sky. */
  mine: (what, ...more) => ON_MINE[what](...more),
  /** The visitor's own words on the Moon. */
  words: (what, ...more) => ON_WORDS[what](...more),
  /** Gravitational waves that have gone through the visitor: "open:GW170817", and what the buttons there do. */
  ripples: (what = 'open', ...more) => ON_RIPPLES[what](...more),
  /** Throwing a snowball: "open:moon", and what the buttons there do. */
  toss: (what = 'open', ...more) => ON_TOSS[what](...more),
  /** The night sky of another place, by its address: "cluster/day". */
  elsewhere: (what = 'cluster') => choose({ elsewhere: what }),
  /** What goes through the visitor, by its address, "sun/midnight", and what the buttons there do: "do:pose". */
  through: (what = 'all', how) => (what === 'do' ? ON_THROUGH[how]() : choose({ through: what })),
  /** Rings around the Earth, by their address, "ice/noon", and what the buttons there do: "do:film:year". */
  rings: (what = 'ice', how, more) => (what === 'do' ? ON_RINGS[how](more) : choose({ rings: what })),
  lights: (what = '', how) => (what === 'do' ? ON_LIGHTS[how]() : choose({ lights: what })),
  burst: (what = '', how) => (what === 'do' ? ON_BURST[how]() : choose({ burst: what })),
  umbra: (what = '', how) => (what === 'do' ? ON_UMBRA[how]() : choose({ umbra: what })),
  boost: (what = '', how) => (what === 'do' ? ON_BOOST[how]() : choose({ boost: what })),
  eyes: (what = '', how) => (what === 'do' ? ON_EYES[how]() : choose({ eyes: what })),
  sunless: (what = '', how) => (what === 'do' ? ON_SUNLESS[how]() : choose({ sunless: what })),
  loose: (what = '', how, which) => (what === 'do' ? ON_LOOSE[how](which) : choose({ loose: what })),
  aboard: (what = '', how) => (what === 'do' ? ON_ABOARD[how]() : choose({ aboard: what })),
  postcard: (what = '', how) => (what === 'do' ? ON_POSTCARD[how]() : choose({ postcard: what })),
  outward: (what = '', how) => (what === 'do' ? ON_OUTWARD[how]() : choose({ outward: what })),
  spotted: (what = '', how) => (Object.hasOwn(ON_SPOTTED, what) ? ON_SPOTTED[what](how) : choose({ spotted: what })),
  mirror: (what = '') => (Object.hasOwn(ON_MIRROR, what) ? ON_MIRROR[what]() : choose({ mirror: '' })),
  visitor: (what = '') => (Object.hasOwn(ON_VISITOR, what) ? ON_VISITOR[what]() : choose({ visitor: what })),
  grains: (what = '', how) => (Object.hasOwn(ON_GRAINS, what) ? ON_GRAINS[what](how) : choose({ grains: what })),
  heart: (what = '', how) => (Object.hasOwn(ON_HEART, what) ? ON_HEART[what](how) : choose({ heart: what })),
  fulls: (what = '', how) => (Object.hasOwn(ON_FULLS, what) ? ON_FULLS[what](how) : choose({ fulls: what })),
  /** A real street below the sky: "sky:rings", and what else its buttons do. */
  street: (what = 'open', ...more) => ON_STREET[what](...more),
  /** The constellation of somebody's days: "view:side", "idea:Wedding", and what else the buttons there do. */
  life: (what = 'mine', ...more) => ON_LIFE[what](...more),
  leap: (what, ...more) => ON_JUMP[what](...more),
  /** Another world in place of the Moon, and how it is watched: "saturn/rise". Or one after the other: "all". */
  swap: (what = 'jupiter') => choose({ swap: what }),
  swaps: (what, ...more) => ON_SWAP[what](...more),
  /** And in place of the Sun, by its address, and what the buttons there do. */
  suns: (what = 'arcturus') => choose({ suns: what }),
  sunlit: (what, ...more) => ON_SUNS[what](...more),
  /** Call the Moon, or somebody farther away, with one's own voice. */
  echo: (key = 'moon') => ON_ECHO.open(key),
  call: (what, ...more) => ON_ECHO[what](...more),
  /** Rocket launches: the list of them, one by its name in the address, or the page of a spaceport or a rocket. */
  liftoff: (what = 'all') => ON_LIFTOFFS.open(what),
  liftoffs: (what, ...more) => ON_LIFTOFFS[what](...more),
  /** Along with a rocket, from the ground up: one by the name of its launch in the address, or the next one. */
  ride: (what = 'next') => choose({ ride: what }),
  rides: (what, ...more) => ON_RIDE[what](...more),
  stagepart: openPart,
  // your sky
  ground: lookUp,
  orbit: lookDown,
  space() {
    letGo();
    if (!time.live) goLive();
    go('overhead');
  },
  pass: i => watchPass(state.passes[i]),
  satpass(i) {
    const { sat } = state.pick;
    watchPass({ ...state.satPasses.list[i], name: scene.satellites.nameOf(sat), i: sat });
  },
  again: () => watchPass(state.pass),
  wanderer: watchWanderer,
  phone: togglePhone,
  clouds: askClouds,
  place() {
    state.editingPlace = !state.editingPlace;
    changed();
    $('#where')?.focus();
  },
  city: i => setPlace(places.fromRow(state.data.places[i])),
  locate() {
    navigator.geolocation?.getCurrentPosition(
      p => setPlace(places.nearest(state.data.places, p.coords.latitude, p.coords.longitude)),
      () => toast('Your browser didn’t share a location. Type a city instead.'),
      { maximumAge: 6e5, timeout: 12e3 },
    );
  },
  // hello
  write(key) {
    state.writingTo = key;
    changed();
    $('[data-hello] input')?.focus();
  },
  send: sendHello,
  copy: copyLink,
};
/** These leave the tour and the news as they are. With all others someone wants to see something else, so it has to wait. */
const STAYS = new Set(['tour', 'news', 'surprise', 'rate', 'playdays', 'clip', 'keep', 'grip', 'real', 'find', 'explore', 'board', 'seat', 'full', 'settings']),
  /** And these leave the graphics settings open. All others show something where the settings are. */
  BESIDE = new Set(['rate', 'playdays', 'now', 'keep', 'full', 'settings']);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-do]');
  if (!b) return;
  if (b.tagName === 'A') {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // in a tab or a window of its own
    e.preventDefault();
  }
  const [what, ...rest] = b.dataset.do.split(':');
  const page = b.closest('dialog');
  if (page?.id !== what) page?.close(); // whatever it opens is somewhere else
  if (!BESIDE.has(what)) closeSettings();
  if (!STAYS.has(what)) setAside();
  DO[what]?.(...rest);
});
document.addEventListener('submit', e => {
  const { target } = e;
  if (!target.matches('[data-hello], [data-born], [data-words], [data-life], [data-pulse]')) return;
  e.preventDefault();
  if (target.matches('[data-pulse]')) return ON_HEART.rate($('input', target).value);
  if (target.matches('[data-life]')) return ON_LIFE.add();
  if (target.matches('[data-words]')) return doneTyping();
  if (target.matches('[data-born]')) (state.ripples ? ON_RIPPLES.born : state.boost ? ON_BOOST.born : state.fulls ? ON_FULLS.born : tellDay)($('input', target).value);
  else sendHello();
});
/** Chinese and Japanese are typed as sounds first. Those are nothing to write on the Moon yet. */
document.addEventListener('compositionend', e => e.target.id === 'carved' && typeWords(e.target.value));
/** The picture of a year under the rings: point at it to read it, and press to go there. */
function onAnnual(e, then) {
  const box = e.target.closest?.('[data-annual]')?.getBoundingClientRect();
  if (state.rings && (box || state.rings.points)) then(box && momentAt(state.rings.year, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height));
}
const readAnnual = ms => {
  pointAt(ms);
  const line = $('.reads');
  if (line) line.innerHTML = yearLine(ms || shownAt(state.rings));
};
document.addEventListener('pointermove', e => e.pointerType === 'mouse' && onAnnual(e, readAnnual), { passive: true });
document.addEventListener('click', e => onAnnual(e, ms => ms && pickMoment(ms)));
document.addEventListener('change', e => 'lifeName' in e.target.dataset && ON_LIFE.name(e.target.value));
document.addEventListener('input', e => {
  const { dataset, id, value, checked } = e.target;
  if (id === 'carved') return void (e.isComposing || typeWords(value));
  if (id === 'where' || id === 'birthplace') {
    const { places: all } = state.data;
    $('.choices').innerHTML = places
      .search(all, value)
      .map(
        p =>
          `<button data-do="${id === 'where' ? 'city' : 'born:city'}:${all.indexOf(p)}">${esc(p[0])}<span class="soft">, ${esc(p[1] && p[1] !== p[0] ? p[1] + ', ' : '')}${esc(p[2])}</span></button>`,
      )
      .join('');
    return;
  }
  if (id === 'rockname') return void suggestRocks(value);
  if ('year' in dataset) return goToYear(+value);
  if (dataset.toss) return ON_TOSS.turn(dataset.toss, dataset.toss === 'speed' ? hardAt(+value) : +value);
  if ('moving' in dataset) return setMoving(checked);
  if (dataset.kind) scene.satellites.shown[dataset.kind] = checked ? 1 : 0;
  else if (dataset.survey) {
    scene.sky.survey = dataset.survey;
    if (scene.camera.view.mode === 'sky' && scene.camera.view.fov > 26) zoomTo({ fov: 14 }, 1.6); // close enough to see it
  } else if ('lines' in dataset) scene.sky.lines = checked;
  else if ('shapes' in dataset) scene.among.lines = checked;
  else if ('zone' in dataset) scene.exo.zone = checked;
  else if ('apart' in dataset) setApart(checked);
  else if ('air' in dataset) scene.exo.air = checked;
  else if ('round' in dataset) setRound(checked);
  else if ('turn' in dataset) setTurn(checked);
  else if (dataset.only) showOnly(dataset.only);
  else if (dataset.light) ON_RIDE.light(dataset.light);
  else if (dataset.seat) ON_RIDE.seat(dataset.seat);
  else if ('faint' in dataset) scene.satellites.faint = checked;
  else if ('names' in dataset) scene.names.shown = checked;
  else if (dataset.now) scene.restless.shown[dataset.now] = checked;
  else if (dataset.true) {
    state.trueDistances = dataset.true === '1';
    zoomTo({ k: state.trueDistances ? 1 : 0.42 }, 3);
  } else return;
  scene.touch();
  forget();
});

/** Asteroids that fit what is being typed. A number or a first name, such as 2024 YR4, has to be looked up. */
async function suggestRocks(typed) {
  const box = $('.choices'),
    show = list => (box.innerHTML = list.map(({ n, name, note }) => `<button data-do="rock:${n}">${esc(name)}<span class="soft"> ${esc(note)}</span></button>`).join(''));
  const named = byName(typed);
  show(named.map(({ n, name, number }) => ({ n, name, note: number })));
  if (named.length || !/\d/.test(typed)) return;
  const n = await findRock(typed).catch(() => null),
    who = n === null ? null : await whoIs(n).catch(() => null);
  if (who && $('#rockname')?.value === typed) show([{ n, name: calledBy(who), note: who.number || '' }]);
}
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('.field input')) $('.choices button')?.click();
});

/** What a name on the picture does when pressed. */
export function pressLabel(act) {
  if (!act || state.eclipse?.stand) return; // under an eclipse, names are only there to read
  setAside();
  closeSettings();
  const spot = state.view !== 'stars' && spotFor(act),
    move = state.view !== 'ground'; // from the ground it is in plain view already
  if (spot) choose(spot, { move });
  else if (act.part) choose({ beside: { id: state.pick.beside.id, part: act.part } });
  else if (act.inSky) findInSky(act.inSky, { move });
  else if (act.place !== undefined) choose({ small: pageOf(state.small.world, act.place) });
  else if (act.stagepart) openPart(act.stagepart);
  else if (act.holepart) openHolePart(act.holepart);
  else if (act.ground) lookUp();
  else if (act.hid) choose(act.hid.act); // something that a photo doesn't show
  else if (act.aim) lookWithWebb();
  else if (act.hello) {
    state.pick = { hello: true };
    changed(true);
  } else choose(act);
}

// --- On the picture itself ----------------------------------------------------------------------------------------------
const fingers = new Map();
let spread = 0, // between two fingers
  leaning = false, // the right button, or Shift, turns the camera instead of moving it
  slinging = null, // the finger that holds a snowball. See toss.js
  travelled = 0;
/** A second finger on the picture, and the snowball is put down. */
const putDown = () => {
  dropSling(true);
  return null;
};
export const held = () => fingers.size;
/** Set by the opening, which any touch cuts short. */
export const onFirstTouch = { run() {} };

view.addEventListener('pointerdown', e => {
  if (listening()) return tapHeart(e.timeStamp);
  view.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  leaning = e.button === 2 || e.shiftKey;
  travelled = 0;
  scene.camera.still();
  view.classList.add('held');
  onFirstTouch.run();
  if (state.toss) slinging = fingers.size === 1 && !leaning && holdSling(e.offsetX, e.offsetY) ? e.pointerId : putDown();
});
view.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId);
  if (!f) {
    if (e.pointerType === 'mouse') rest(e.offsetX, e.offsetY);
    return;
  }
  const dx = e.clientX - f[0],
    dy = e.clientY - f[1];
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  travelled += Math.abs(dx) + Math.abs(dy);
  if (fingers.size === 1) {
    if (slinging === e.pointerId) pullSling(e.offsetX, e.offsetY);
    else if (state.holding) nudge((-dx * scene.camera.view.fov) / view.clientHeight);
    else if (!(leaning && scene.camera.lean(dx, dy)))
      scene.camera.drag(dragStreet(dx, view.clientHeight) ? 0 : dx, dy, view.clientHeight, fromMiddle(e));
  } else {
    // Two fingers: apart or together to zoom, around each other to turn, and up or down side by side to see the horizon.
    const [a, b] = [...fingers.values()],
      now = Math.hypot(a[0] - b[0], a[1] - b[1]),
      other = a[0] === e.clientX && a[1] === e.clientY ? b : a,
      before = [e.clientX - dx - other[0], e.clientY - dy - other[1]],
      after = [e.clientX - other[0], e.clientY - other[1]],
      turned = Math.atan2(before[0] * after[1] - before[1] * after[0], before[0] * after[0] + before[1] * after[1]),
      middle = fromMiddle({ offsetX: (a[0] + b[0]) / 2, offsetY: (a[1] + b[1]) / 2 });
    if (spread) {
      scene.camera.lean((-turned * 180) / Math.PI / 0.3, Math.abs(dy) > 2 * Math.abs(now - spread) ? dy / 2 : 0);
      scene.camera.zoom(spread / now, limits(), middle);
    }
    spread = now;
  }
  scene.touch();
});
function lift(e) {
  if (slinging === e.pointerId) {
    slinging = null;
    dropSling(e.type !== 'pointerup');
    travelled = Infinity; // that was no tap
  }
  const tapped = e.type === 'pointerup' && e.button !== 2 && fingers.size === 1 && travelled < 7;
  fingers.delete(e.pointerId);
  spread = 0;
  if (!fingers.size) view.classList.remove('held');
  if (!tapped || seated() || tellStreet(e.offsetX, e.offsetY)) return;
  const found = scene.pick(e.offsetX, e.offsetY, e.pointerType === 'mouse' ? 12 : 22);
  pressLabel(found);
}
view.addEventListener('contextmenu', e => e.preventDefault()); // the right button is for turning
view.addEventListener('pointerup', lift);
view.addEventListener('pointercancel', lift);

// Names lie on top of the picture. The name of the thing under the mouse comes up right there, and then the mouse is on the name, which is not
// leaving. Scrolling on a name, or dragging from it, is meant for the picture.
const names = $('#labels'),
  onName = e => names.contains(e.relatedTarget);
let from = null, // the press that began on a name
  carried = false; // whether it became a drag
view.addEventListener('pointerleave', e => {
  if (!onName(e)) hover = null;
});
names.addEventListener('pointerout', e => {
  if (!onName(e) && e.relatedTarget !== view) hover = null;
});
names.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    view.dispatchEvent(new WheelEvent('wheel', e));
  },
  { passive: false },
);
names.addEventListener('pointerdown', e => {
  from = e;
  carried = false;
});
addEventListener(
  'pointermove', // a mouse may have left the name by now
  e => {
    if (from?.pointerId !== e.pointerId) return;
    const start = from;
    if (e.buttons && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 7) return;
    from = null;
    if (!e.buttons) return;
    carried = true;
    view.dispatchEvent(new PointerEvent('pointerdown', start));
    view.dispatchEvent(new PointerEvent('pointermove', e));
  },
  true,
);
names.addEventListener('click', e => carried && e.stopImmediatePropagation(), true);
names.addEventListener('contextmenu', e => e.preventDefault());

// There are thousands of satellites, so a moving mouse passes over dozens of them a second. Wait for it to rest before naming
// one, then stay with that one until the mouse has clearly left it.
const PAUSE = 110, // ms
  NEAR = 9, // pixels
  LEFT = 22;
let hover = null, // where the mouse is, and since when it has rested there
  named = null,
  namedAt = 0;
function rest(x, y) {
  if (!hover || Math.hypot(x - hover.x, y - hover.y) > 2) hover = { x, y, since: moment() };
}
/** Name whatever the mouse is resting on. Called once a frame. */
export function nameHovered(labels, now) {
  let on = null;
  // Craters lie inside each other, so when the mouse comes to rest again, look again.
  if ((named?.landmark || named?.fulls) && hover?.since > namedAt && now - hover.since > PAUSE) named = null;
  if (!hover || held()) named = null;
  else if (named) {
    on = scene.spotOf(named);
    if (!on || Math.hypot(on.x - hover.x, on.y - hover.y) > (on.size ?? 0) + LEFT) {
      named = on = null;
      hover.since = now;
    }
  } else if (now - hover.since > PAUSE && !scene.camera.moving && (time.rate <= 60 || state.ride || state.exo || state.flybys || state.comets || state.small || (state.rocks && !state.rocks.playing))) {
    named = scene.pick(hover.x, hover.y, NEAR);
    namedAt = now;
    on = named && scene.spotOf(named);
    if (!on) hover.since = now + (state.rocks ? 300 : 0); // look again in a moment: something may drift by. Among a million it is more work
  }
  view.classList.toggle('over', !!on);
  scene.names.pointed = on ? (named.landmark ?? null) : null; // its name belongs to the map
  const [kind, i] = on ? Object.entries(named)[0] : [],
    id = kind + (i?.id ?? i);
  if (!NAME[kind] || labels.some(l => l.id === id)) return;
  labels.push({ id, x: on.x, y: on.y + (kind === 'small' || kind === 'fulls' ? on.size + 6 : 0), text: NAME[kind](i), kind: LOOK[kind] ?? kind, rank: 40, fade: 1, act: named });
}
/** Names that look like those of another kind. */
const LOOK = { fulls: 'lump', small: 'lump', place: 'part', stagepart: 'part' };
const NAME = {
  small: key => scene.small.titleOf(smallFiles.all.get(key)),
  fulls: key => fullName(key),
  place: i => state.small.world.names[i][0],
  sat: i => scene.satellites.nameOf(i),
  star: i => starName(i, ''),
  thing: i => scene.sky.things[i].name,
  part: key => upClose(state.pick.beside.id).parts[key].name,
  quake: q => `${q.mag.toFixed(1)} ${q.name}`,
  plate: code => `${known.plates.byCode.get(code).name} Plate`,
  cyclone: c => c.name,
  berg: b => b.name,
  liftoff: what => portAt(what.slice(5)).name,
  hid: calledHere,
  stagepart: key => state.ride.parts[key].name,
  rock: n => (whoIsNow(n) ? calledBy(whoIsNow(n)) : '…'),
  flyby: des => passing.byDes.get(des)?.pass.name || passing.byDes.get(des)?.pass.first,
  comet: key => scene.comets.nameOf(scene.comets.find(key)),
  exo: thing => (thing.planets && state.exo?.what === 'all' ? `${thing.name}, ${plural(thing.planets.length, 'planet')}` : (thing.given ?? thing.name)),
};

/** Where the mouse is, measured from the middle of the picture. */
const fromMiddle = e => ({
  x: e.offsetX - scene.last.centre[0],
  y: e.offsetY - scene.last.centre[1],
  h: view.clientHeight,
});
view.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    const turn = clamp(e.deltaY * (e.deltaMode ? 24 : 1), -140, 140) * (e.ctrlKey ? 0.009 : 0.0017);
    scene.camera.zoom(Math.exp(turn), limits(), fromMiddle(e));
    if (hover) hover.since = moment(); // what is under the mouse is changing
    scene.touch();
  },
  { passive: false },
);
view.addEventListener('dblclick', e => {
  if (scene.camera.view.mode !== 'sky') return;
  scene.camera.zoom(0.4, limits(), fromMiddle(e));
  scene.touch();
});
view.addEventListener('keydown', e => {
  const far = e.shiftKey ? 60 : 24,
    move = { ArrowLeft: [far, 0], ArrowRight: [-far, 0], ArrowUp: [0, far], ArrowDown: [0, -far] }[e.key];
  if (move) {
    scene.camera.drag(...move, view.clientHeight);
    scene.camera.still();
  } else if (e.key === ' ' && touring()) ON_TOUR.pause();
  else if (e.key === ' ' && reading() && state.news.play) ON_NEWS.pause();
  else if (e.key === '+' || e.key === '=') scene.camera.zoom(0.8, limits());
  else if (e.key === '-') scene.camera.zoom(1.25, limits());
  else if (e.key === ' ' && (state.ride || state.hole || state.galaxies || state.crash || state.jump || state.ripples || state.toss || state.rings?.film || state.lights?.film || (state.burst && !state.burst.all && !scene.calm) || (state.umbra && !scene.calm) || ((state.boost || state.eyes || state.sunless || state.loose || state.aboard || state.postcard || state.outward || state.spotted || state.fulls) && !scene.calm) || state.elsewhere?.speeds || state.mine || state.days || state.flybys || state.comets || state.small || state.view === 'stars' || (state.rocks && state.rocks.by !== null))) DO.playdays();
  else if (e.key === ' ') {
    time.live = false;
    time.rate = time.rate ? 0 : 1;
    showSpeeds();
  } else return;
  e.preventDefault();
  scene.touch();
});
addEventListener('keydown', e => {
  if (e.target.matches('input:not([type=radio], [type=checkbox], [type=range])') || e.metaKey || e.ctrlKey || e.altKey || $('dialog[open]:not(#settings)')) return;
  const name = { 1: 'overhead', 2: 'out', 3: 'stars', 4: 'sky' }[e.key];
  if (name || e.key === '5') closeSettings();
  if (name) {
    setAside();
    DO.view(name);
  } else if (e.key === '5') ON_NEWS.open();
  else if (e.key === '/') {
    e.preventDefault();
    openSearch();
  } else if (e.key === 's') keepPicture();
  else if (e.key === 'c') openClip();
  else if (e.key === 'e') openExplore();
  else if (e.key === 'w') ON_SEAT.toggle();
  else if (e.key === 'f') toggleFull();
  else if (e.key === 'g') ON_SETTINGS.toggle();
  else if (e.key === 'Escape' && setting()) closeSettings();
  else if (e.key === 'Escape' && seated()) rise();
  else if (e.key === 'Escape' && touring()) ON_TOUR.end();
  else if (e.key === 'Escape' && reading()) ON_NEWS.escape();
  else if (e.key === 'Escape' && state.pick) {
    setAside();
    back();
  }
});
// Pressing beside a page closes it, but not if someone only let go there after marking some text.
for (const d of document.querySelectorAll('dialog:not(#settings)')) {
  let beside = false;
  d.addEventListener('pointerdown', e => (beside = e.target === d));
  d.addEventListener('click', e => e.target === d && beside && d.close());
}

/** Somebody taps along with their heart: the press itself counts, and not when it is let go. */
document.addEventListener('pointerdown', e => listening() && e.target.closest?.('[data-do="heart:tap"]') && tapHeart(e.timeStamp));
document.addEventListener('keydown', e => {
  if (e.key !== ' ' || e.repeat || !listening() || e.target.closest?.('input, a, dialog')) return;
  e.preventDefault();
  tapHeart(e.timeStamp);
});
