// What the card says about one thing: a craft, a satellite, a world, a storm, a photograph, a spot in the sky.
import { state, scene, whereWeStand } from '../state.js';
import { time, clock, MIN, HOUR, DAY } from '../time.js';
import { C, AU, BODIES, earth, sighted, lightTrip, lookToward } from '../../astro.js';
import { MOONS, moonsOf, monthOf, reachOf } from '../../moons.js';
import { shadowOver } from '../../shadow.js';
import { SHAPED } from '../../small.js';
import { WORLDS } from '../../jump.js';
import { onMap } from '../../galaxies.js';
import { isEcho } from '../echo.js';
import { RAD, sub, len, unit, dot, clamp, mix, toSky } from '../../math.js';
import { SITES, dishSize } from '../../dsn.js';
import { photoPage } from '../../photos.js';
import { nameOf } from '../../scene/worlds.js';
import { sunOver } from '../../daylight.js';
import { SHARP } from '../../gl/closeup.js';
import {
  count,
  num,
  plural,
  lasting,
  distance,
  rate,
  faint,
  compassWord,
  placeInSky,
  stop,
  upper,
  clockIn,
  OWNER,
} from '../../words.js';
import * as places from '../../place.js';
import { isWater, readShores } from '../shore.js';
import { describe as describeSatellite, path, letGo } from '../../about/satellites.js';
import { known } from '../know.js';
import { starFacts, byLetter, starName, thingsIn, brightestIn } from '../spots.js';
import { describePass } from '../tonight.js';
import { inCountry, landmarksOn, nearby, sunrise } from '../landmarks.js';
import { visited } from '../navigate.js';
import { canFlyUp } from '../beside.js';
import { constellationAt } from '../webb.js';
import { esc, soft, story, link, button, back, rows, facts, thumbs, surveys, toLandmark } from './parts.js';
import { volcanoNotes } from './volcanoes.js';
import { out, windNow } from './views.js';
import { bornSeen } from './born.js';
import { systemOf } from '../exo.js';
import { burstFor } from '../burst.js';
import { burstWhat } from '../../burst.js';

/** "Halfway up in the south", or that it is below the horizon. */
const lookAt = look => (look.el > 0 ? upper(placeInSky(look)) : 'Below the horizon');
/** What a world is called in the middle of a sentence. */
const the = key => BODIES[key].name.replace('The ', 'the ');
/** Our own facts are plain text, and go on the card as they are. */
const plain = pairs => pairs.filter(p => p && p[1]).map(([name, value]) => [name, esc(value)]);
const fromHere = (dir, ms) => [`From ${esc(whereWeStand().name)}`, lookAt(lookToward(whereWeStand(), dir, ms))];

/** How far away a spacecraft is: how many seconds its signal takes, and one from us, or null if only its direction is known. */
export function farAway(c, ms) {
  const { signals } = scene,
    p = signals.at(c, ms),
    tracked = !!c.where(ms),
    at = t => signals.at(c, t) ?? p,
    trip = tracked ? lightTrip(at, earth(ms), ms) : null,
    reply = trip && lightTrip(at, earth(ms), ms, 'up'),
    // Speed around the Sun, or around Earth for craft that circle it.
    circles = c.around === 'sun' || c.loop,
    drift = tracked && circles && sub(signals.at(c, ms + MIN) ?? p, p),
    speed = drift && len(c.loop ? sub(drift, sub(earth(ms + MIN), earth(ms))) : drift) / 60;
  return {
    trip,
    reply,
    facts: [
      trip ? ['Distance from Earth', distance(trip * C)] : ['Position', 'Only its direction is known'],
      trip && ['At the speed of light', lasting(trip)],
      speed && ['Speed', `${speed.toFixed(speed < 100 ? 1 : 0)} km a second`],
    ],
  };
}

export function craft({ craft: key }) {
  const { signals } = scene,
    c = signals.fleet.byKey.get(key),
    { ms } = time,
    { trip, reply, facts: far } = farAway(c, ms),
    links = signals.linksAt(ms).filter(l => l.craft === c),
    heard = links.find(l => l.down) ?? links[0],
    close = [key, c.norad].find(canFlyUp);
  let signal = '';
  if (heard?.down && trip > 60) {
    const left = ms - trip * 1000,
      when = trip > 40 * 3600 ? `${clock.day(left)} at ${clock.time(left)}` : clock.soon(left, ms);
    signal = `<p>The signal reaching ${SITES[heard.site].name} now left ${esc(c.name)} ${stop(when)}${heard.up ? ` A command sent now gets there ${stop(clock.soon(ms + reply * 1000, ms))}` : ''}</p>`;
  }
  const hello = !(trip > 8 && !c.silent)
    ? ''
    : state.writingTo === key
      ? `<h3>Say hello</h3>${soft('Write a few words and watch them travel. You get a link to share.')}
        <form class="field" data-hello><input maxlength="48" placeholder="Hello from ${esc(state.place?.name ?? 'Earth')}" aria-label="Your message"></form>
        ${button('Send it', 'send')}<p class="soft" style="margin-top:9px">This is a simulation. Only NASA can really transmit to ${esc(c.name)}.</p>`
      : `<h3>Say hello</h3><p>Send a message at the speed of light. It would arrive ${stop(clock.soon(ms + reply * 1000, ms))}</p>${button('Write one', `write:${key}`)}${isEcho(key) ? button('Say it instead', `echo:${key}`, true) : ''}`;
  return [
    c.name,
    `${back()}<h2>${esc(c.name)}</h2>${story(known.about?.craft.STORY[key] ?? c.what)}${close ? button('Fly up to it', `beside:${close}`) : ''}${signal}
    ${facts([
      ...far,
      c.at && ['Now at', the(c.at)],
      ['Launched', c.launched],
      heard && ['Antenna', `${link(SITES[heard.site].name, `site:${heard.site}`)}, ${dishSize(heard.dish)} m wide`],
      heard?.down && ['Sending', rate(heard.down.rate)],
      heard?.down && ['Power received', faint(heard.down.power)],
      !heard && (c.silent ? ['Last heard', c.silent] : ['Talking to Earth', 'Not right now']),
    ])}${hello}${key === 'voyager1' ? `<h3>A postcard from it</h3><p>At 160 bits a second, a photo of yours would be here after a day and nine hours.</p>${button('Send one home', 'postcard:')}` : ''}`,
  ];
}

/** The next planet's orbit a message will cross on its way out. */
function nextOrbit(from, to, h, done) {
  const at = f => len(mix(from, to, f)) / AU,
    orbits = [
      ['Mars’s orbit', 1.524],
      ['Jupiter’s orbit', 5.203],
      ['Saturn’s orbit', 9.58],
      ['Uranus’s orbit', 19.2],
      ['Neptune’s orbit', 30.1],
      ['the edge of the Sun’s bubble', 120],
    ],
    next = orbits.find(o => o[1] > at(done));
  if (done >= 1 || !next || at(1) < next[1]) return '';
  let low = done,
    high = 1;
  for (let i = 0; i < 40; i++) {
    const m = (low + high) / 2;
    if (at(m) < next[1]) low = m;
    else high = m;
  }
  return `<p style="margin-top:10px">It crosses ${next[0]} in ${lasting((low - done) * h.trip)}.</p>`;
}
export function hello() {
  const h = scene.signals.hello,
    c = scene.signals.fleet.byKey.get(h.to),
    arrives = h.at + h.trip * 1000,
    done = clamp((time.ms - h.at) / 1000 / h.trip),
    percent = digits => `${(done * 100).toFixed(digits)}%`,
    name = esc(c.name);
  const goal = scene.signals.at(c, arrives) ?? scene.signals.at(c, time.ms);
  return [
    done >= 1 ? 'It arrived' : `${percent(done < 0.01 ? 2 : done < 0.1 ? 1 : 0)} of the way`,
    `${back()}<h2>“${esc(h.text || 'Hello')}”</h2>
    <p>${done >= 1 ? `Reached ${name} ${stop(clock.soon(arrives))} A reply would be here ${stop(clock.soon(arrives + h.trip * 1000))}` : `On its way to ${name} at the speed of light.`}</p>
    ${facts([
      ['Sent', clock.full(h.at)],
      [done >= 1 ? 'Arrived' : 'Arrives', clock.full(arrives)],
      ['Traveled', distance(done * h.trip * C)],
      ['Progress', percent(done < 0.1 ? 2 : 1)],
    ])}
    ${nextOrbit(earth(h.at), goal, h, done)}
    ${button('Copy link to share', 'copy')}${button(`About ${name}`, `craft:${h.to}`, true)}
    <p class="soft" style="margin-top:10px">A simulation: nothing is really transmitted. The distances and times are real.</p>`,
  ];
}

/** Roughly what is below: a country, the sea off one, or an ocean. Lakes are part of their country. */
export function under(lat, lon) {
  const n = places.nearest(state.data.places, lat, lon),
    wet = isWater(lat, lon); // null until the map of the seas is here. Then a city that is near has to do
  if (wet === null) readShores();
  if (!wet && lat > 75 && lon > -62 && lon < -12) return 'Greenland'; // its ice is wider than the way to towns in other countries
  if (wet === null ? n.far < 480 : !wet || n.far < 120) return lat < -62 ? 'Antarctica' : inCountry(n.country);
  if (wet && n.far < 480 && lat > -62) return `the sea off ${inCountry(n.country)}`;
  if (lat > 67) return 'the Arctic Ocean';
  if (lat < -55) return 'the Southern Ocean';
  if (lon > 22 && lon < (lat < 0 ? 128 : 100) && lat < 28) return 'the Indian Ocean';
  return lon > -70 && lon < 22 && !(lat < -5 && lon < -68) ? 'the Atlantic Ocean' : 'the Pacific Ocean';
}
/** How many others the same line describes, for a satellite that is one of a fleet. */
const others = i => {
  const { sorted } = state.data.satellites,
    { line } = sorted[i];
  return line < 0 ? 0 : sorted.reduce((n, s) => n + (s.line === line), -1);
};
/** The spaceport that a satellite came from. Those that were let go up there, by a station or another satellite, came from there too. */
function fromWhere(list, i) {
  const port = known.about?.spaceports.portOfCode(list.site?.[i]);
  return port && ['Left the Earth from', link(esc(port.name), `liftoff:port/${port.key}`)];
}
export function sat({ sat: i }) {
  const list = state.data.satellites,
    id = list.id[i],
    name = esc(scene.satellites.nameOf(i)),
    now = scene.satellites.about(i, time.ms, state.place),
    passes = state.satPasses,
    here = esc(state.place.name);
  let seen = soft('Working it out…');
  if (passes?.list.length)
    seen =
      rows(
        passes.list
          .slice(0, 4)
          .map((p, n) => [
            `satpass:${n}`,
            clock.soon(p.start.ms),
            plural(Math.max(1, Math.round((p.end.ms - p.start.ms) / MIN)), 'minute'),
            describePass(p),
          ]),
      ) + (passes.faint ? soft('It is too faint for most eyes. Try binoculars.') : '');
  else if (passes) seen = '<p>Not in the dark hours of the next ten days.</p>';
  return [
    scene.satellites.nameOf(i),
    `${back()}<h2>${name}</h2>${story(describeSatellite(list, i))}${canFlyUp(id) ? button('Fly up to it', `beside:${id}`) : ''}
    ${facts([
      now && ['Height', `${num(now.height)} km`],
      now && ['Speed', `${now.speed.toFixed(1)} km a second`],
      now && ['Over', under(now.lat, now.lon)],
      now?.el > 0 && [`From ${here}`, `Up now, in the ${compassWord(now.az)}`],
      ['Circles Earth every', lasting((1440 / list.n[i]) * 60)],
      ['Path', path(list, i)],
      letGo(list, i)
        ? ['Let go from', 'The Space Station']
        : list.launch[i] && ['Launched', clock.long(Date.parse(list.launch[i] + 'T12:00Z'))],
      fromWhere(list, i),
      ['From', OWNER[list.owner[i]]],
      others(i) > 0 && ['Others like it', num(others(i))],
    ])}
    <h3>Seen from ${here}</h3>${seen}${id === 20580 ? button('See its photos', 'view:sky') : ''}`,
  ];
}

/** The strongest flare in a list. Classes go A, B, C, M, X, each ten times the last. */
const strongest = flares => {
  const power = f => 10 ** 'ABCMX'.indexOf(f.kind[0]) * (parseFloat(f.kind.slice(1)) || 1);
  return flares.reduce((a, b) => (power(b) > power(a) ? b : a));
};
export function world({ world: key }) {
  const { ms } = time,
    name = nameOf(key),
    v = sighted(key, ms, earth(ms)),
    away = len(v),
    here = scene.signals.fleet.list.filter(c => c.at === key),
    wind = windNow(),
    flares = state.live.flares,
    about = known.about?.worlds.WORLDS[key],
    now = Math.abs(ms - Date.now()) < DAY;
  const flare = key === 'sun' && flares?.length && strongest(flares);
  return [
    name,
    `${back()}<h2>${name}</h2>${story(...(about?.text ?? []))}${MOONS[key] ? moonNotes(key, ms, about) : ''}
    ${facts([
      key !== 'earth' && ['Distance from Earth', distance(away)],
      key !== 'earth' && ['At the speed of light', lasting(away / C)],
      key !== 'earth' && now && fromHere(unit(v), ms),
      key === 'moon' && ['Lit', `${Math.round(places.moonSky(state.place, ms).lit * 100)}%`],
      key === 'sun' && wind && ['Wind reaching Earth', `${num(wind.v)} km a second`],
      flare && ['Biggest flare this week', `${esc(flare.kind)}, ${clock.day(flare.peak)}`],
      ...(MOONS[key] ? orbitFacts(key, about) : []),
      ...plain(about?.facts ?? []),
    ])}
    ${here.length ? `<h3>There now</h3>${rows(here.map(c => [`craft:${c.key}`, esc(c.name), scene.signals.linksAt(ms).some(l => l.craft === c) ? 'Talking' : '', esc(c.what)]))}` : ''}
    ${moonList(key)}
    ${shapeOf(key) ? button('See its real shape', `small:${key}`) : ''}${MOONS[key] ? button(`Go to ${the(MOONS[key].of)}`, `world:${MOONS[key].of}`, !!shapeOf(key)) : ''}${key !== 'earth' && key !== 'sun' ? button('Find it in the sky', `insky:${key}`, !!MOONS[key]) : ''}${isEcho(key) ? button('Call it', `echo:${key}`, true) : ''}${key !== 'earth' && WORLDS.some(w => w.key === key) ? button('Jump there', `jump:${key}`, true) : ''}
    ${sights(key)}
    ${SHARP.includes(key) ? soft('Zoom all the way in for NASA’s sharpest maps. Down there, drag with the right button or with two fingers to turn, or to look up at the horizon.') : ''}`,
  ];
}
/** What else there is to know before looking at a moon: that it is dark there now, or that half of it is missing from the map. */
function moonNotes(key, ms, about) {
  const note = (text, act = '') => `<p class="soft" style="margin-top:10px">${text}</p>${act}`,
    planet = the(MOONS[key].of),
    dark = shadowOver(key, ms),
    then = visited(key);
  if (then) {
    const day = clockIn('UTC').long(then); // the date in the history books, wherever this is read
    return Math.abs(ms - then) < 30 * DAY
      ? note(
          `This is how it looked on ${day}, when Voyager 2 flew past ${planet}. No other craft ever has. The plain gray half was dark that day, and nobody has seen it yet.`,
          button('See it today', 'now'),
        )
      : note(
          `The Sun now shines on the half that nobody has ever photographed, and leaves the other in the dark until about 2050. The pictures are from ${day}, when Voyager 2 flew past.`,
          button('Go back to that day', `at:${then}`),
        );
  }
  const waiting = dark
    ? note(`It is in the shadow of ${planet} now. The Sun comes back ${stop(clock.soon(dark.until, ms))}`, button('Skip ahead', `at:${dark.until + 10 * MIN}`))
    : '';
  return waiting + (about?.unseen ? note(about.unseen) : '');
}
/** The size of a moon and of its path. */
function orbitFacts(key, about) {
  const { of, r } = MOONS[key];
  return [
    !about?.facts.some(([name]) => name === 'Size') && ['Width', `${num(2 * r)} km`],
    [`From ${the(of)}`, `${num(Math.round(reachOf(key) / 100) * 100)} km`],
    [`Goes around ${the(of)} in`, lasting(monthOf(key) * 86400)],
  ];
}
/** Do we have the real shape of this moon, which is no ball? */
const shapeOf = key => SHAPED.moons[MOONS[key]?.of]?.includes(key);
/** The moons of a planet, nearest first, and then those that are too small to be round. */
function moonList(key) {
  const list = key === 'earth' ? ['moon'] : moonsOf(key),
    small = (SHAPED.moons[key] ?? []).filter(moon => !list.includes(moon));
  if (!list.length || !known.about) return '';
  return `<h3>${list.length === 1 ? 'Its moon' : 'Moons'}</h3>${rows(list.map(moon => [`world:${moon}`, nameOf(moon).replace('The ', ''), '', known.about.worlds.WORLDS[moon].line]))}
    ${small.length ? `<h3>Little moons, up close</h3><p class="links">${small.map(moon => link(upper(moon), `small:${moon}`)).join('')}</p>` : ''}`;
}

const nameSwitch = () =>
  `<h3>Show</h3><div class="checks"><label><input type="checkbox" data-names ${scene.names.shown ? 'checked' : ''}>Names on the ground</label></div>`;
/** Where to go on a world: the best places, and every craft that came down there. */
function sights(key) {
  const all = landmarksOn(key),
    { SIGHTS, describe } = known.about?.landmarks ?? {};
  if (!all.length) return '';
  const best = key === 'earth' ? all.slice(0, 5) : Object.keys(SIGHTS[key] ?? {}).slice(0, 5).map(name => all.find(m => m.name === name)),
    landed = all.filter(m => m.landed);
  return `${best.length ? `<h3>Places to see</h3>${rows(best.map(m => [toLandmark(m), esc(m.name), '', describe(m).what]))}` : ''}
    ${landed.length ? `<h3>Landing sites</h3><p class="links">${landed.map(m => link(esc(m.name), toLandmark(m))).join('')}</p>` : ''}${nameSwitch()}`;
}
/** How high Earth hangs over a place on the Moon. The Moon always shows us the same face, so it stays there, but for a little wobble. */
function earthOver({ lat, lon }) {
  const high = Math.asin(Math.cos(lat * RAD) * Math.cos(lon * RAD)) / RAD;
  return high > 8 ? `Always ${Math.round(high)}° up in its sky` : high < -8 ? 'Never rises here' : 'Comes and goes at the horizon';
}
/** Anything on the ground with a name: a crater, a sea, a landing site, a city, a volcano. */
export function landmark({ landmark: m }) {
  const { ms } = time,
    { world, lat, lon, km } = m,
    { describe } = known.about.landmarks,
    { what, text } = describe(m),
    volcano = m.number && volcanoNotes(m),
    home = world === 'earth',
    sun = sunOver(world, m, ms),
    rise = sunrise(m, ms),
    degrees = (x, [plus, minus]) => `${Math.abs(x).toFixed(1)}° ${x < 0 ? minus : plus}`,
    moved = time.borrowed && time.rate === 1 && sunOver(world, m, Date.now()) < 0;
  return [
    m.name,
    `${back(volcano ? 'All volcanoes' : undefined)}<h2>${esc(m.name)}</h2>${story(...text)}${volcano?.news ?? ''}
    ${facts([
      ['What', home ? what : `${what} on ${the(world)}`],
      ...(volcano?.facts ?? []),
      m.landed && ['Landed', clock.long(Date.parse(m.landed + 'T12:00Z'))],
      km && !text[0].includes(' km wide') && ['Across', `${num(km)} km`],
      m.tz && ['Time there', clockIn(m.tz).full(ms)],
      ['The Sun', sun > 0 ? `${Math.max(1, Math.round(sun))}° above the horizon` : 'Below the horizon'],
      world === 'moon' && ['Earth', earthOver(m)],
      ['Position', `${degrees(lat, 'NS')}, ${degrees(lon, 'EW')}`],
    ])}
    ${moved ? `<p class="soft" style="margin-top:10px">It is night there now. This is how it ${ms < Date.now() ? 'looked' : 'will look'} ${stop(clock.day(ms).replace('today', ms < Date.now() ? 'earlier today' : 'later today'))}</p>` : ''}
    ${m.craft ? button(`Where ${esc(m.name)} is now`, `craft:${m.craft}`) : ''}
    ${home ? button('Look up from here', 'stand') : ''}${rise ? button('Watch the Sun rise', `sunrise:${Math.round(rise)}`, home || !!m.craft) : ''}
    ${volcano?.more ?? ''}
    <h3>Nearby</h3>${rows(nearby(m).map(({ m: o, far }) => [toLandmark(o), esc(o.name), `${num(far)} km`, describe(o).what]))}${nameSwitch()}
    ${home ? soft('From low above, you see the ground as Landsat photographed it in 2001. What was built since is missing. Photos: GWELD, NASA.') : ''}`,
  ];
}

function strength(kp) {
  if (!kp) return '';
  if (kp[1] >= 8) return 'It could be a severe storm.';
  if (kp[1] >= 7) return 'It could be a strong storm.';
  return kp[1] >= 5 ? 'It could cause a minor to moderate storm.' : 'Little is expected on the ground.';
}
export function storm({ storm: id }) {
  const s = scene.weather.storms.find(s => s.id === id);
  if (!s) return out();
  const { ms } = time,
    felt = s.shock && s.shock < ms,
    record = state.data.accuracy?.storms;
  const title = !s.earth
    ? 'An eruption, not aimed at us'
    : s.glancing
      ? 'This one may brush past us'
      : 'This one is heading for Earth';
  let outcome = '';
  if (felt) outcome = `<p style="margin-top:12px"><b>It hit ${stop(clock.soon(s.shock))}</b></p>`;
  else if (s.earth)
    outcome = `<p style="margin-top:12px">${strength(s.kp)} ${record ? `Half of NASA’s arrival forecasts miss by more than ${Math.round(record.median)} hours.` : ''}</p>`;
  return [
    s.earth ? 'Storm for Earth' : 'Eruption',
    `${back()}<h2>${title}</h2><p>It left the Sun ${clock.day(s.start)} at ${clock.time(s.start)}, throwing out billions of tons of hot gas.</p>
    ${facts([
      ['Speed at the start', `${num(s.v)} km/s`],
      ['Distance so far', distance(s.model.nose(ms))],
      s.earth && [felt ? 'NASA expected it' : 'Expected', clock.full(s.earth)],
      s.kp && ['Strength', `${s.kp[0] === s.kp[1] ? s.kp[0] : `${s.kp[0]} to ${s.kp[1]}`} out of 9`],
    ])}${outcome}
    ${s.hits?.length ? `<h3>Also in its path</h3><p>${s.hits.map(h => esc(h[0])).join(', ')}</p>` : ''}
    ${s.earth > Date.now() ? button('Jump to its arrival', `at:${s.earth - 2 * HOUR}`) : ''}${button('Replay from the start', `play:${s.start}`, true)}`,
  ];
}

export function photo({ photo: p }) {
  const where = p.dir && constellationAt(toSky(p.dir)),
    crashed = known.about?.collide.PAIRS.find(q => q.photo === p.id);
  return [
    p.title,
    `${back()}<h2>${esc(p.title)}</h2>${soft(`${p.tel === 'w' ? 'Webb' : 'Hubble'}, ${clock.long(Date.parse(p.date + 'T12:00Z'))}${where ? `, in ${esc(where.latin)}` : ''}`)}
    ${p.text ? `<p style="margin-top:10px">${esc(p.text)}</p>` : ''}
    ${p.dir && p.w > 2500 ? soft(`The picture is ${num(p.w)} by ${num(p.h)} pixels. Zoom in, and the detail keeps coming.`) : ''}
    ${button('Step back', 'wider')}${button('Another', 'lucky', true)}${crashed ? `<p style="margin-top:13px">${link('Watch how they came together', `crash:${crashed.key}`)}</p>` : ''}${p.galaxy ? `<p style="margin-top:13px">${link('Fly around this galaxy', `galaxy:@${p.galaxy}`)}</p>` : ''}
    <p style="margin-top:13px"><a href="${photoPage(p)}" target="_blank" rel="noopener">Full size and story at ESA</a></p>
    <p class="soft credit">${esc(p.credit)}</p>`,
  ];
}

/** One of NASA's three places with big antennas. */
export function site({ site: key }) {
  const { name } = SITES[key],
    talking = scene.signals.linksAt(time.ms).filter(l => l.site === key),
    craft = [...new Set(talking.map(l => l.craft))];
  return [
    name,
    `${back()}<h2>${name}</h2>${story(...(known.about?.craft.SITE[key] ?? []))}
    <h3>${craft.length ? 'Listening to' : 'Listening'}</h3>${
      craft.length
        ? rows(
            craft.map(c => {
              const l = talking.find(l => l.craft === c && l.down) ?? talking.find(l => l.craft === c);
              return [`craft:${c.key}`, esc(c.name), `${dishSize(l.dish)} m dish`, l.down ? '' : 'Sending only'];
            }),
          )
        : soft('Nothing is on the line at the moment.')
    }`,
  ];
}

/** What there is to say about a spot, from whichever of our lists it is in. */
function about(s) {
  const { stars, objects, constellations, worlds, directory } = known.about ?? {};
  if (s.star !== undefined) return stars?.describe(starFacts(s.star));
  if (s.thing !== undefined) return objects?.describe(state.data.objects[s.thing]);
  if (s.con !== undefined) return constellations?.describe(scene.sky.constellations[s.con], { lat: whereWeStand().lat });
  if (s.key) return worlds?.WORLDS[s.key];
  return s.type ? directory?.describe(s) : null;
}
/** Deep-sky objects with a star in them that people saw explode. */
const EXPLODED = { M1: ['How it began, in 1054', 'burst:1054'], LMC: ['The star that exploded in it', 'burst:1987'] };
/** Where it is now. The planets move. */
const directionOf = s =>
  s.key ? unit(sighted(s.key, time.ms, earth(time.ms))) : s.dir;

export function spot({ spot: s }) {
  const title = s.name,
    dir = directionOf(s),
    where = constellationAt(toSky(dir)),
    told = about(s) ?? { text: [], facts: [] },
    reach = Math.cos(Math.max(0.12, (s.size ?? 0) / 90) * RAD),
    near = s.con === undefined ? (state.data.photos?.photos ?? []).filter(p => p.dir && dot(p.dir, dir) > reach).slice(0, 6) : [],
    letter = s.star !== undefined && byLetter(s.star),
    first = s.con !== undefined && brightestIn(s.con),
    inside = s.con === undefined ? [] : thingsIn(s.con),
    home = s.star !== undefined && systemOf(s.star);
  return [
    title,
    `${back()}<h2>${esc(title)}</h2>${story(s.what, ...told.text, s.star !== undefined && bornSeen(scene.sky.stars[s.star].ly))}
    ${facts([
      letter && letter !== title && ['Also called', letter],
      ...plain(told.facts),
      first >= 0 && first !== false && ['Brightest star', link(esc(starName(first)), `star:${first}`)],
      s.con === undefined && ['Constellation', where.i >= 0 ? link(esc(where.latin), `con:${where.i}`) : esc(where.latin)],
      fromHere(dir, time.ms),
    ])}
    ${state.view === 'ground' ? button('Fly closer', 'closer') : ''}
    ${known.moves && s.star !== undefined && scene.sky.stars[s.star].ly ? button('Fly there', `visit:${s.star}`) : ''}
    ${home ? button(home.planets.length === 1 ? 'See its planet' : `See its ${count(home.planets.length, 'planet').toLowerCase()}`, `exo:${home.key}`, true) : ''}
    ${s.star !== undefined && burstFor(s.star) ? button('See it explode', `burst:${burstWhat({ key: burstFor(s.star) })}`, true) : ''}
    ${EXPLODED[state.data.objects?.[s.thing]?.[1]] ? button(...EXPLODED[state.data.objects[s.thing][1]], true) : ''}
    ${s.thing !== undefined && onMap(state.data.objects[s.thing]) ? button('Fly there', `galaxy:${onMap(state.data.objects[s.thing])}`) : ''}
    ${known.moves && s.con !== undefined ? button('See it from the side', `shape:${s.con}`) : ''}
    ${inside.length ? `<h3>Look inside</h3>${rows(inside.map(i => [`thing:${i}`, esc(state.data.objects[i][0]), '', esc(state.data.objects[i][2])]))}` : ''}
    ${near.length ? `<h3>Photos of it</h3>${thumbs(near)}` : ''}${state.view === 'sky' ? surveys() : ''}`,
  ];
}
export { eclipse } from './eclipse.js';
export { beside } from './beside.js';
export { yearsCard as years } from './years.js';
export { shower } from './showers.js';
export { swap } from './swap.js';
export { suns } from './suns.js';
export { echo } from './echo.js';
export { now } from './restless.js';
export { quake, plate } from './quakes.js';
export { cyclone } from './cyclones.js';
export { berg } from './ice.js';
export { star, shape } from './among.js';
export { born } from './born.js';
export { exo } from './exo.js';
export { rock } from './rocks.js';
export { flyby } from './flybys.js';
export { comet } from './comets.js';
export { small } from './small.js';
export { hole } from './holes.js';
export { galaxy } from './galaxies.js';
export { crash } from './collide.js';
export { jump } from './jump.js';
export { mine } from './mine.js';
export { words } from './words.js';
export { ripples } from './ripples.js';
export { toss } from './toss.js';
export { elsewhere } from './elsewhere.js';
export { through } from './through.js';
export { life } from './life.js';
export { rings } from './rings.js';
export { lights } from './lights.js';
export { burst } from './burst.js';
export { umbra } from './umbra.js';
export { boost } from './boost.js';
export { eyes } from './eyes.js';
export { sunless } from './sunless.js';
export { aboard } from './aboard.js';
export { postcard } from './postcard.js';
export { outward } from './outward.js';
export { spotted } from './spotted.js';
export { fulls } from './fulls.js';
export { heart } from './heart.js';
export { grains } from './grains.js';
export { visitor } from './visitor.js';
export { mirror } from './mirror.js';
export { loose } from './loose.js';
export { liftoff } from './liftoffs.js';
export { ride } from './ride.js';
