// Afar. Opens the page, connects it to the live sky, and keeps it moving.
import { barsBelow, state, scene, setScene, changed, store, narrow, $ } from './app/state.js';
import { keepCopy } from './app/copy.js';
import { time, clock, tick, setTime, setZone, showSpeeds, MIN, DAY } from './app/time.js';
import { go, turnWithPass } from './app/navigate.js';
import { followEclipse } from './app/eclipse.js';
import { followYears } from './app/years.js';
import { followShower } from './app/showers.js';
import { followWaves, showLate } from './app/restless.js';
import { followDays } from './app/cyclones.js';
import { age, deepen, followStars, setYears } from './app/among.js';
import { bornClock, followBorn, goToAge } from './app/born.js';
import { followWorlds, turnWorlds, worldsClock, worldsEnd } from './app/exo.js';
import { followRocks, rocksClock, rocksEnd, turnRocks } from './app/rocks.js';
import { flybysClock, flybysEnd, followFlybys, turnFlybys, useFlybys } from './app/flybys.js';
import { cometsClock, cometsEnd, followComets, turnComets } from './app/comets.js';
import { followSmall, smallEnd, turnSmall } from './app/small.js';
import { followHoles, holeClock, turnHoles } from './app/holes.js';
import { followGalaxies, galaxyClock, pairPhotos, turnGalaxies } from './app/galaxies.js';
import { crashClock, followCrash, turnCrash } from './app/collide.js';
import { followJump, jumpClock, makeGround, turnJump } from './app/jump.js';
import { moveLanes } from './app/lanes.js';
import { showWay } from './app/guide.js';
import { followMine, mineClock, turnMine, underWords } from './app/mine.js';
import { movePull } from './app/pull.js';
import { followWords, lowFor, turnWords } from './app/words.js';
import { followRipples, rippleClock, turnRipples } from './app/ripples.js';
import { followToss, turnToss } from './app/toss.js';
import { elsewhereClock, followElsewhere, turnElsewhere } from './app/elsewhere.js';
import { followThrough, roomBelow } from './app/through.js';
import { followLife, lifeClock, liftOf, turnLife } from './app/life.js';
import { followRings, ringsClock, turnRings } from './app/rings.js';
import { followLights, turnLights } from './app/lights.js';
import { burstClock, followBurst, turnBurst } from './app/burst.js';
import { followUmbra, turnUmbra, umbraClock } from './app/umbra.js';
import { boostClock, followBoost, turnBoost } from './app/boost.js';
import { eyesClock, followEyes, turnEyes, underEyes } from './app/eyes.js';
import { followSunless, sunlessClock, turnSunless } from './app/sunless.js';
import { besideLadder, followLoose, looseClock, turnLoose, underLoose } from './app/loose.js';
import { aboardClock, followAboard, turnAboard, underAboard } from './app/aboard.js';
import { followPostcard, postcardClock, turnPostcard, underPostcard } from './app/postcard.js';
import { followOutward, outwardClock, turnOutward, underOutward } from './app/outward.js';
import { followSpotted, spottedClock, turnSpotted, underSpotted } from './app/spotted.js';
import { followFulls, fullsClock, turnFulls, underFulls } from './app/fulls.js';
import { followHeart, underHeart } from './app/heart.js';
import { followGrains, underGrains } from './app/grains.js';
import { followAtlas, underVisitor } from './app/visitor.js';
import { followMirror, underMirror } from './app/mirror.js';
import { layOut } from './app/voyage.js';
import { followSwap } from './app/swap.js';
import { followSuns } from './app/suns.js';
import { followEcho } from './app/echo.js';
import { followTour } from './app/tour.js';
import { followNews, useNews } from './app/news.js';
import { knowWays, useLiftoffs, watchClock } from './app/liftoffs.js';
import { followRide, rideClock, rideEnd, turnRide } from './app/ride.js';
import { renew, useNature } from './app/nature.js';
import { followVisitor, openAddress, updateQuietly } from './app/share.js';
import { planPasses } from './app/tonight.js';
import { showStorms } from './app/replay.js';
import { learn, known } from './app/know.js';
import { nameStars } from './app/spots.js';
import { nameGround, nearMoon } from './app/landmarks.js';
import { useStrip, redraw } from './app/strip.js';
import { keepFresh, speak } from './app/cards/index.js';
import { fetchCards } from './app/cards/soon.js';
import { moveYears } from './app/cards/years.js';
import { moveBar } from './app/cards/tour.js';
import { moveCountdown } from './app/cards/liftoffs.js';
import { moveGauges } from './app/cards/ride.js';
import { moveHoleGauges } from './app/cards/holes.js';
import { pressLabel, nameHovered, held, onFirstTouch } from './app/controls.js';
import { exploring } from './app/explore.js';
import { followSeat, seated } from './app/seat.js';
import { coming, hang, looking, resting } from './app/frame.js';
import { filming, lend } from './app/film.js';
import { keepUp, setting, useSettings, waitFor } from './app/settings.js';
import { countVisit } from './app/visits.js';
import { createScene } from './scene/index.js';
import { FAMOUS, EARLY } from './scene/satellites.js';
import { KINDS } from './about/satellites.js';
import { local, live, repeat, json } from './feeds.js';
import { LOOPERS, makeFleet, addLoopers, stranger, aimOf } from './craft.js';
import { isConnected } from './dsn.js';
import { photosOf, wholeEarth } from './days.js';
import { rememberOwners } from './orbits.js';
import { mergePhotos } from './photos.js';
import { windMap } from './storm.js';
import { makeRibbon } from './ribbon.js';
import { makeLabels } from './labels.js';
import * as places from './place.js';
import { satelliteName, num } from './words.js';
import { opening, newer } from './opening.js';
import { guard, startOver } from './again.js';
import { moment, since } from './moment.js';
import { REST, namesOf, own, roomy } from './settings.js';

const view = $('#view');
let labels, strip;

// --- Opening ------------------------------------------------------------------------------------------------------------
let begun = 0,
  ready = false; // enough is here to go somewhere
function begin() {
  if (begun || !ready) return;
  begun = moment();
  document.body.classList.remove('opening');
  countVisit();
  state.view = null; // nowhere yet, so that an address picks the view it belongs to
  const asked = location.hash,
    open = openAddress();
  followVisitor();
  if (!open) go('overhead');
  // A link that we can't read to its end may be meant for a newer page than this one.
  if (open !== asked.slice(1))
    newer.then(yes => {
      if (!yes) return;
      history.replaceState(history.state, '', asked);
      location.reload();
    });
}
onFirstTouch.run = begin;

// --- The heartbeat ------------------------------------------------------------------------------------------------------
let last = performance.now(),
  drawn = 0,
  still = 0; // seconds since anything moved
function beat(stamp) {
  requestAnimationFrame(beat);
  if (filming()) return; // a clip goes from picture to picture at its own pace
  const now = since(stamp),
    beaten = Math.min(0.1, (now - last) / 1000);
  last = now;
  goOn(beaten);
  still = scene.busy || held() || time.rate > 1 || state.days?.playing ? 0 : still + beaten;
  const gap = now - drawn,
    pause = exploring() ? 1000 : Math.max(resting(), waitFor(scene.camera.moving || held() > 0, still)); // when nothing is happening or nobody can see it, draw less often and save power
  if (gap < pause) return;
  const dt = Math.min(0.1, gap / 1000); // since the last picture, so that nothing goes slower when there are fewer of them
  drawn = now;
  keepUp(gap, now, { asSoonAsCould: pause < REST && begun > 0 && now - begun > 5000 && !document.hidden }); // while things are still loading, a picture may take longer
  scene.resize();
  makeRoom(dt);
  follow(dt);
  scene.camera.step(dt, view.clientHeight, held());
  if (scene.exposure < 1) {
    scene.exposure = begun ? Math.min(1, scene.exposure + dt * 1.5) : opening.exposure;
    scene.touch();
  }
  scene.render(time.ms, time.rate, now / 1000);
  moveLanes();
  movePull();
  showWay();
  if (!seated()) nameHovered(scene.last.labels, now);
  labels.show(seated() ? [] : namesOf(scene.last.labels, own), {
    avoid: keepClear(),
    width: view.clientWidth,
    now,
    rushing: scene.camera.rushing(now) || scene.galaxies.film,
  });
  tellTime();
  keepFresh(now);
}
/** Let the clock on the picture go on for so many seconds. */
const goOn = dt => tick(dt, rideEnd() ?? worldsEnd() ?? rocksEnd() ?? flybysEnd() ?? cometsEnd() ?? smallEnd() ?? strip.end);
/** Whatever runs by itself goes on for so many seconds: films, flights along with something, and what is said about them. */
function follow(dt) {
  turnWithPass(held());
  followEclipse(held());
  followShower();
  followWaves(held());
  followDays(dt, held());
  followStars(dt, held());
  if (followBorn(dt, held())) speak();
  if (followWorlds(dt, held())) speak();
  if (followRocks(dt, held())) speak();
  if (followFlybys(dt, held())) speak();
  if (followComets(dt, held())) speak();
  followSmall(dt, held());
  if (followHoles(dt, held())) {
    speak();
    moveHoleGauges();
  }
  if (followGalaxies(dt, held())) speak();
  if (followCrash(dt, held())) speak();
  if (followSwap(dt, held())) speak();
  followSuns(dt, held());
  followEcho();
  if (followJump(dt, held())) speak();
  makeGround(dt);
  if (followMine(dt)) speak();
  if (followWords(dt, held())) speak();
  if (followRipples(dt)) speak();
  if (followToss(dt)) speak();
  if (followElsewhere(dt)) speak();
  if (followThrough(dt, held())) speak();
  if (followLife(dt, held())) speak();
  if (followRings()) speak();
  if (followLights()) speak();
  if (followBurst()) speak();
  if (followUmbra(dt)) speak();
  if (followBoost(dt)) speak();
  if (followEyes(dt)) speak();
  if (followSunless(dt)) speak();
  if (followLoose(dt)) speak();
  if (followAboard(dt)) speak();
  if (followPostcard(dt)) speak();
  if (followOutward(dt)) speak();
  if (followSpotted(dt)) speak();
  if (followFulls(dt)) speak();
  if (followHeart()) speak();
  if (followGrains()) speak();
  if (followAtlas()) speak();
  if (followMirror()) speak();
  if (followRide(dt)) {
    speak();
    moveGauges();
  }
  if (followYears(dt)) {
    moveYears();
    speak();
  }
  if (followTour(dt, held())) speak();
  followNews(dt, held());
  if (moveCountdown()) speak();
  moveBar();
  followSeat(dt, held());
}
/** The time on the picture: { there: on a page with a time of its own, then: as old as the light, ages: among the stars, text }. */
function timeHere() {
  const ages = state.view === 'stars',
    there = rideClock() ?? holeClock() ?? galaxyClock() ?? crashClock() ?? jumpClock() ?? rippleClock() ?? elsewhereClock() ?? mineClock() ?? lifeClock() ?? ringsClock() ?? burstClock() ?? umbraClock() ?? boostClock() ?? eyesClock() ?? sunlessClock() ?? looseClock() ?? aboardClock() ?? postcardClock() ?? outwardClock() ?? spottedClock() ?? fullsClock() ?? worldsClock() ?? rocksClock() ?? flybysClock() ?? cometsClock(),
    then = bornClock(),
    short = state.days || (state.view === 'out' && !state.eclipse) ? clock.date : clock.time; // a phone has room for less
  return { there, then, ages, text: there ? there.text : then !== null ? clock.month(then) : ages ? age() : time.live || !narrow() ? clock.full(time.ms) : short(time.ms) };
}
/** The time, on the strip along the foot of the page and in words. */
function tellTime() {
  const { there, then, ages, text } = timeHere(),
    face = $('.clock');
  if (there) strip.draw(there.at, Date.now());
  else if (then !== null) strip.draw(then, Date.now());
  else if (ages) strip.draw(state.years, 0);
  else strip.draw(state.days?.playing && state.days.goal === null ? scene.restless.story.ms : time.ms, Date.now());
  if (face.textContent !== text) face.textContent = text;
}
/** The film that the page has, if it has one: whether it runs. Its button says so. */
function filmHere() {
  const button = $('.play');
  return button.hidden || !strip.begins || !/^(Stop|Play|Again|Play it again)$/.test(button.textContent) ? null : { runs: button.textContent === 'Stop' };
}
/** Play it from its beginning. */
function rewind() {
  strip.toStart();
  if (!filmHere().runs) $('.play').click();
}
/** What is low in the picture must not lie behind the sentence: two worlds on a phone while the card is closed, and two galaxies, a photo or words on the Moon everywhere. */
const besideWords = small => (state.street?.pose || state.street?.kind === 'camera' ? barsBelow() : state.crash ? (small ? 0.24 : 0.18) : state.mine ? underWords() : state.eyes ? underEyes() : state.words ? lowFor() : state.ripples ? (small ? 0.24 : 0.1) : state.through ? roomBelow(small) : state.rings?.outside ? (small ? 0.2 : 0.16) : state.lights?.view === 'space' ? (small ? 0.2 : 0.16) : state.umbra ? (small ? 0.2 : 0.12) : state.boost ? (state.boost.out ? layOut().lift : small ? 0.3 : 0.16) : state.sunless && state.sunless.way !== 'here' ? (small ? 0.3 : 0.12) : state.loose ? underLoose(small) : state.aboard ? underAboard(small) : state.postcard ? underPostcard(small) : state.outward ? underOutward(small) : state.spotted ? underSpotted(small) : state.fulls ? underFulls(small) : state.heart ? underHeart(small) : state.grains ? underGrains(small) : state.visitor ? underVisitor(small) : state.mirror ? underMirror(small) : state.life && state.pick?.life !== undefined ? liftOf(small) : !small ? (state.elsewhere ? 0.17 : 0) : state.swap?.how === 'outside' ? 0.25 : state.echo || state.elsewhere ? 0.28 : state.toss ? 0.16 : 0);
/** Tell the picture how much of it the card hides, so it can slide its subject into the open. */
function makeRoom(dt) {
  const { cover, calm } = scene,
    card = $('#card'),
    page = setting() ? $('#settings') : card, // it lies on the card, and may be higher
    box = page.getBoundingClientRect(),
    hidden = document.body.classList.contains('opening') || seated(),
    small = narrow(),
    right = hidden ? 0 : small ? besideLadder() : 1 - (box.left - 10) / view.clientWidth,
    closed = page === card && !card.classList.contains('open'),
    bottom = hidden ? 0 : !small || closed ? besideWords(small) : 1 - (box.top + 96) / view.clientHeight, // 96 is the header
    step = calm ? 1 : Math.min(1, dt * 5);
  if (Math.abs(right - cover.right) + Math.abs(bottom - cover.bottom) > 0.002) scene.touch();
  cover.right += (right - cover.right) * step;
  cover.bottom += (bottom - cover.bottom) * step;
}
/** The room that the big sentence and the line below it really take up. Their box on the page is much wider than most of them are, and names may stand in the rest of it. */
const wrote = { key: '', boxes: [] };
function roomOf(says) {
  const { left, top, width, height } = says.getBoundingClientRect(),
    key = [says.textContent, left, top, width, height].join();
  if (key !== wrote.key) {
    const range = document.createRange(),
      boxes = [...says.childNodes].map(part => {
        range.selectNodeContents(part);
        const r = range.getBoundingClientRect();
        return [r.left - 10, r.top - 6, r.right + 12, r.bottom + 6];
      });
    Object.assign(wrote, { key, boxes });
  }
  return wrote.boxes;
}
const boxOf = part => {
  const { left, top, right, bottom } = part.getBoundingClientRect();
  return [left, top, right, bottom];
};
/** Boxes that names must not cover: the card, the header, the sentence, the clock, somebody whom everything goes through, and the sign that says where to turn. */
function keepClear() {
  const w = view.clientWidth,
    h = view.clientHeight,
    small = narrow(),
    card = $(setting() ? '#settings' : '#card').getBoundingClientRect(),
    says = $('#says'),
    boxes = [
      [card.left - 6, card.top, card.right, card.bottom],
      [0, -h, w, small ? 92 : 62],
      [0, h - 78, w, h * 2],
      boxOf($('#corner')),
      boxOf($('#tour')),
    ];
  if (says.textContent && !(small && $('#card').classList.contains('open'))) boxes.push(...roomOf(says));
  if (scene.through.box) boxes.push(scene.through.box);
  if (!$('#way').hidden) boxes.push(boxOf($('#way')));
  return boxes;
}

// --- Start --------------------------------------------------------------------------------------------------------------
const stop = why => document.body.insertAdjacentHTML('beforeend', `<p class="stop">${why}</p>`);
async function start() {
  try {
    setScene(await createScene(view));
  } catch (e) {
    console.error(e);
    if (!startOver()) stop('Afar draws with your graphics card, and this browser won’t let it. Try a recent version of Chrome, Safari, Firefox or Edge.');
    return;
  }
  guard(view, () => stop('Your browser has taken the graphics card away from Afar twice within a minute. Close other pages that draw a lot, then load this one again.'));
  scene.names.onClose = world => world === 'moon' && nearMoon();
  useSettings();
  window.afar = { scene, state, time, begin, hang, looking, coming }; // for the curious, in the browser's console, and for the app
  labels = makeLabels($('#labels'), pressLabel);
  lend({ labels, goOn, follow, film: filmHere, rewind, timeNow: () => timeHere().text });
  strip = makeRibbon($('.ribbon'), {
    onMove: at => (state.ride ? turnRide(at) : state.hole ? turnHoles(at) : state.galaxies ? turnGalaxies(at) : state.crash ? turnCrash(at) : state.jump ? turnJump(at) : state.mine?.phase === 'found' ? turnMine(at) : state.words ? turnWords(at) : state.ripples ? turnRipples(at) : state.toss ? turnToss(at) : state.elsewhere?.speeds ? turnElsewhere(at) : state.rocks ? turnRocks(at) : state.flybys ? turnFlybys(at) : state.comets ? turnComets(at) : state.small ? turnSmall(at) : state.exo ? turnWorlds(at) : ['light', 'way'].includes(state.pick?.born) ? goToAge(at) : state.pick?.life !== undefined && state.view === 'stars' ? turnLife(at) : state.rings?.film ? turnRings(at) : state.lights?.film ? turnLights(at) : state.burst && !state.burst.all && !state.burst.waiting ? turnBurst(at) : state.umbra ? turnUmbra(at) : state.boost ? turnBoost(at) : state.eyes ? turnEyes(at) : state.pick?.sunless !== undefined ? turnSunless(at) : state.loose ? turnLoose(at) : state.aboard ? turnAboard(at) : state.postcard ? turnPostcard(at) : state.outward ? turnOutward(at) : state.spotted ? turnSpotted(at) : state.fulls ? turnFulls(at) : state.view === 'stars' ? setYears(at) : setTime(at, 0)),
    onRest: updateQuietly, // so that the address says it too
  });
  useStrip(strip);
  document.fonts.ready.then(() => {
    labels.clear();
    redraw();
  });
  showSpeeds();
  scene.exposure = 0;
  scene.camera.go({ mode: 'sky', ra: 271, dec: -24, fov: 74 }, { seconds: 0, ms: time.ms }); // open on the heart of the Milky Way
  requestAnimationFrame(beat);
  opening.add('The Milky Way.');

  // What the first view is made of. Without these there is nothing to see.
  const craft = local.craft().then(craft => {
      scene.signals.fleet = makeFleet(...craft);
      opening.add(`${num(scene.signals.fleet.list.length)} spacecraft.`);
    }),
    needed = [
    Promise.all([local.places(), local.magnetic()]).then(([cities, magnetic]) => {
      Object.assign(state.data, { places: cities, magnetic });
      state.place = scene.place = store.get('place') ?? places.guess(cities);
      setZone(state.place.tz);
    }),
    local.stars().then(stars => {
      scene.sky.setStars(stars);
      opening.add(`${num(scene.sky.stars.length)} stars.`);
    }),
    // The first view shows none of them, but an address may lead to one.
    ...(location.hash.length > 1 ? [craft] : []),
  ];
  // On a slow connection these come in while somebody is already looking around.
  scene.signals.fleet ??= makeFleet({ craft: [] }, new ArrayBuffer(0));
  const more = [
    craft,
    scene.ready.sun.then(() => opening.add('The Sun.')),
    local.starNames().then(d => (scene.sky.names = d)),
    local.constellations().then(d => {
      scene.sky.setConstellations(d);
      opening.add(`${num(new Set(d.map(c => c.name.replace(/ (Caput|Cauda)$/, ''))).size)} constellations.`);
    }),
    local.objects().then(d => {
      state.data.objects = d;
      scene.sky.setThings(d);
    }),
    local.telescopes().then(d => (state.data.telescopes = d)),
    local.photos().then(d => {
      usePhotos(d);
      opening.add(`${num(d.photos.length)} photographs.`);
    }),
    Promise.all([local.satellites().then(freshen), craft]).then(([d]) => {
      opening.add(`${num(d.count)} satellites.`);
      return useSatellites(d);
    }),
    local.storms().then(d => {
      state.storms = d.storms;
      showStorms();
    }),
    local.wind().then(d => {
      state.month = d.v.map((v, i) => [d.t0 + i * d.step, v, d.d[i]]);
      scene.weather.setWind(windMap(state.month, Date.now()));
    }),
    json('data/accuracy.json').then(showAccuracy),
  ];
  const surely = list => Promise.all(list.map(p => p.catch(e => console.warn('afar:', e.message)))),
    everything = surely([...needed, ...more]);
  everything.then(() => {
    changed();
    nameGround();
    learn().then(() => {
      nameStars();
      deepen();
      for (const [id, { parts }] of Object.entries(known.about?.beside.UP_CLOSE ?? {})) scene.beside.parts[id] = parts ?? {};
      if (known.plates) scene.restless.setPlates(known.plates, Object.fromEntries(Object.entries(known.about.plates.PLATES).flatMap(([code, { at }]) => (at ? [[code, at]] : []))));
    });
    setTimeout(findNewPhotos, 6000);
  });
  try {
    await Promise.all([...needed, surely([scene.ready.earth.then(() => opening.add('Earth.'))])]);
  } catch {
    opening.stuck('Something Afar can’t start without didn’t arrive.');
    return;
  }
  ready = true;
  connect();
  // On a quick connection the rest is about to arrive, so that the page opens with everything in place. On a slow one it doesn't wait. A link
  // may lead to any of it, so that always does.
  const wait = location.hash ? 9000 : performance.now() < 3000 ? 900 : 0;
  await Promise.race([everything, new Promise(done => setTimeout(done, wait))]);
  opening.finish();
  setTimeout(begin, scene.calm || location.hash ? 200 : 600);
  everything.then(() => setTimeout(() => scene.sharpen().catch(e => console.warn('afar: sharper maps:', e.message)), 1500));
  everything.then(fetchCards).catch(e => console.warn('afar: cards:', e.message));
  everything.then(() => setTimeout(keepCopy, 5000));
}

/** Orbits drift. If the saved ones are more than three days old, fetch today's instead, or make do. */
async function freshen(d) {
  if (Date.now() - Date.parse(d.at) < 3 * 864e5) return d;
  return live.orbits().then(
    fresh => rememberOwners(fresh, d),
    () => d,
  );
}
function usePhotos(d) {
  state.data.photos = d;
  state.newPhotos = null;
  scene.sky.setPhotos(d.photos);
  pairPhotos();
}
/** If the saved list of photos is more than a day old, look for newer ones. */
async function findNewPhotos() {
  for (const tel of ['w', 'h']) {
    const d = state.data.photos;
    if (!d || Date.now() - Date.parse(d.checked?.[tel] ?? d.at) < 1.25 * DAY) continue;
    const found = await live.photos(tel).catch(e => console.warn('afar: photos:', e.message));
    if (!found) continue;
    usePhotos({
      ...d,
      checked: { ...d.checked, [tel]: new Date().toISOString() },
      photos: mergePhotos(d.photos, found),
    });
    changed();
  }
}
async function useSatellites(d) {
  const { satellites, signals } = scene;
  const names = [],
    called = new Map([...LOOPERS.map(c => [c.norad, c.name]), ...FAMOUS]);
  satellites.nameOf = i => (names[i] ??= called.get(d.id[i]) ?? satelliteName(d.name[i]));
  await satellites.load(d); // until then nobody knows their kinds
  state.data.satellites = d;
  const named = list => list.map(([id, name]) => ({ i: d.id.indexOf(id), name })).filter(s => s.i >= 0);
  satellites.named = named(FAMOUS);
  satellites.early = named(EARLY);
  state.kindCounts = KINDS.map((_, k) => d.sorted.filter(s => s.kind === k).length);
  addLoopers(signals.fleet, d);
  planPasses();
  knowWays();
  if (begun) changed(); // the page has been open for a while, without them
}
/** How well all this has been checked, for the page about Afar. */
function showAccuracy(d) {
  state.data.accuracy = d;
  $('#real-antennas').textContent =
    `Of ${num(d.antennas.count)} readings from ${d.antennas.craft} spacecraft, 95% agree to within ${d.antennas.p95.toFixed(1)}°. ` +
    'The antennas only report whole degrees, so that is as close as this check can get.';
  $('#real-storms').textContent =
    `Of the ${d.storms.count} that reached Earth since ${d.storms.since}, half came more than ${Math.round(d.storms.median)} hours earlier or later than NASA’s last forecast.`;
  if (d.moons)
    $('#real-moons').textContent =
      `Over the next ten years, NASA’s Jet Propulsion Laboratory puts every one of them within ${num(d.moons.km)} km of where it is here.`;
}

/** The live feeds. Each is asked again as often as it changes. If one fails, the rest carry on. */
function connect() {
  const feed = (name, load, minutes, use) =>
    repeat(
      load,
      minutes * MIN,
      d => {
        state.down.delete(name);
        use(d);
        changed();
      },
      e => {
        state.down.add(name);
        console.warn(`afar: ${name}:`, e.message);
        changed();
      },
    );
  const keep = key => d => {
    state.live[key] = d;
  };
  const { signals, weather } = scene;
  feed('antennas', live.antennas, 8 / 60, d => {
    signals.links = d.links.flatMap(l => {
      const craft = signals.fleet.byDsn.get(l.code) ?? stranger(signals.fleet, l);
      if (!isConnected(l, craft)) return [];
      if (!craft.at && !craft.where(Date.now())) craft.aim = { ms: Date.now(), dir: aimOf(l) };
      return { ...l, craft };
    });
  });
  feed('solar wind', live.solarWind, 5, d => {
    state.live.wind = d;
    const recent = d.filter((_, i) => i % 20 === 0).map(r => [r.t, r.v, r.n]);
    if (state.month) weather.setWind(windMap([...state.month, ...recent], Date.now()));
  });
  feed('storm strength', live.kp, 20, keep('kp'));
  feed('radio and GPS', live.scales, 10, keep('scales'));
  feed('flares', live.flares, 30, keep('flares'));
  feed('aurora', live.aurora, 15, d => {
    state.live.aurora = d;
    scene.setAurora(d.grid);
  });
  feed('earthquakes', live.quakes, 5, d => {
    state.quakes = renew(state.quakes, d);
    scene.restless.set('quakes', state.quakes);
  });
  feed('news from Earth', local.earth, 60, d => {
    const late = !state.nature;
    useNature(d);
    if (late) showLate('storms');
  });
  feed('asteroids passing the Earth', local.flybys, 60, useFlybys);
  feed('space news', local.news, 60, d => useNews(d).catch(e => console.warn('afar: news:', e.message)));
  feed('launches', local.liftoffs, 60, d => useLiftoffs(d).catch(e => console.warn('afar: launches:', e.message)));
  setInterval(watchClock, 5 * MIN);
  feed('eruptions', live.storms, 90, d => {
    const all = new Map([...state.storms, ...d].map(s => [s.id, s]));
    state.storms = [...all.values()].sort((a, b) => a.start - b.start);
    if (!state.replay) showStorms();
  });
  feed(
    'the Sun’s photo',
    () => scene.setSun(live.sun('304'), live.sun('195'), Date.now()),
    30,
    () => {},
  );
  const clouds = async back => {
    const [photo] = photosOf(live.cloudDate(back));
    await scene.setClouds(photo, wholeEarth(photo, 2048));
    if (roomy()) await scene.setClouds(photo, wholeEarth(photo, 4096)); // that was quick, this is sharp
  };
  setTimeout(
    () =>
      clouds(1)
        .catch(() => clouds(2))
        .catch(e => console.warn('afar: clouds:', e.message)),
    1200,
  );
}
start();
