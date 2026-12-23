// What the card says about one thing: a craft, a satellite, a world, a storm, a photograph, a spot in the sky.
import { state, scene } from '../state.js';
import { time, clock, MIN, HOUR } from '../time.js';
import { C, AU, PLANETS, planet, earth, moon, lightTrip, lookToward } from '../../astro.js';
import { RAD, sub, len, unit, dot, clamp, mix, toSky } from '../../math.js';
import { SITES, dishSize } from '../../dsn.js';
import { photoPage } from '../../photos.js';
import { nameOf } from '../../scene/worlds.js';
import {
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
  OWNER,
} from '../../words.js';
import * as places from '../../place.js';
import { describePass } from '../tonight.js';
import { constellationAt } from '../webb.js';
import { esc, soft, button, back, rows, facts, thumbs, surveys } from './parts.js';
import { out, windNow } from './views.js';

/** "Halfway up in the south", or that it is below the horizon. */
const lookAt = look => (look.el > 0 ? upper(placeInSky(look)) : 'Below the horizon');
const fromHere = look => [`From ${esc(state.place.name)}`, lookAt(look)];

export function craft({ craft: key }) {
  const { signals } = scene,
    c = signals.fleet.byKey.get(key),
    { ms } = time,
    p = signals.at(c, ms),
    known = !!c.where(ms),
    at = t => signals.at(c, t) ?? p,
    trip = known ? lightTrip(at, earth(ms), ms) : null,
    reply = trip && lightTrip(at, earth(ms), ms, 'up'),
    links = signals.linksAt(ms).filter(l => l.craft === c),
    link = links.find(l => l.down) ?? links[0];
  // Speed around the Sun, or around Earth for craft that circle it.
  const circles = c.around === 'sun' || c.loop,
    drift = known && circles && sub(signals.at(c, ms + MIN) ?? p, p),
    speed = drift && len(c.loop ? sub(drift, sub(earth(ms + MIN), earth(ms))) : drift) / 60;
  let story = '';
  if (link?.down && trip > 60) {
    const left = ms - trip * 1000,
      when = trip > 40 * 3600 ? `${clock.day(left)} at ${clock.time(left)}` : clock.soon(left, ms);
    story = `<p>The signal reaching ${SITES[link.site].name} now left ${esc(c.name)} ${stop(when)}${link.up ? ` A command sent now gets there ${stop(clock.soon(ms + reply * 1000, ms))}` : ''}</p>`;
  }
  const hello = !(trip > 8 && !c.silent)
    ? ''
    : state.writingTo === key
      ? `<h3>Say hello</h3>${soft('Write a few words and watch them travel. You get a link to share.')}
        <form class="field" data-hello><input maxlength="48" placeholder="Hello from ${esc(state.place?.name ?? 'Earth')}" aria-label="Your message"></form>
        ${button('Send it', 'send')}<p class="soft" style="margin-top:9px">This is a simulation. Only NASA can really transmit to ${esc(c.name)}.</p>`
      : `<h3>Say hello</h3><p>Send a message at the speed of light. It would arrive ${stop(clock.soon(ms + reply * 1000, ms))}</p>${button('Write one', `write:${key}`)}`;
  return [
    c.name,
    `${back()}<h2>${esc(c.name)}</h2><p>${esc(c.what)}</p>${story}
    ${facts([
      trip ? ['Distance from Earth', distance(trip * C)] : ['Position', 'Only its direction is known'],
      trip && ['At the speed of light', lasting(trip)],
      c.at && ['Now at', c.at === 'moon' ? 'the Moon' : PLANETS[c.at].name],
      speed && ['Speed', `${speed.toFixed(speed < 100 ? 1 : 0)} km a second`],
      ['Launched', c.launched],
      link && ['Antenna', `${SITES[link.site].name}, ${dishSize(link.dish)} m wide`],
      link?.down && ['Sending', rate(link.down.rate)],
      link?.down && ['Power received', faint(link.down.power)],
      !link && (c.silent ? ['Last heard', c.silent] : ['Talking to Earth', 'Not right now']),
    ])}${hello}`,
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

const FAME = {
  25544: 'People have lived here without a break since November 2000.',
  48274: 'China’s space station, home to three people at a time.',
  20580: 'Photographing the universe since 1990.',
};
/** Roughly what is below: a country if a city is near, otherwise which ocean. */
function under(lat, lon) {
  const n = places.nearest(state.data.places, lat, lon);
  if (n.far < 480) return n.country;
  if (lat < -62) return 'Antarctica';
  if (lat > 67) return 'the Arctic Ocean';
  if (lat < -55) return 'the Southern Ocean';
  if (lon > 22 && lon < (lat < 0 ? 128 : 100) && lat < 28) return 'the Indian Ocean';
  return lon > -70 && lon < 22 && !(lat < -5 && lon < -68) ? 'the Atlantic Ocean' : 'the Pacific Ocean';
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
    `${back()}<h2>${name}</h2>${FAME[id] ? `<p>${FAME[id]}</p>` : ''}
    ${facts([
      now && ['Height', `${num(now.height)} km`],
      now && ['Speed', `${now.speed.toFixed(1)} km a second`],
      now && ['Over', under(now.lat, now.lon)],
      now?.el > 0 && [`From ${here}`, `Up now, in the ${compassWord(now.az)}`],
      ['Circles Earth every', lasting((1440 / list.n[i]) * 60)],
      list.launch[i] && ['Launched', clock.long(Date.parse(list.launch[i] + 'T12:00Z'))],
      ['From', OWNER[list.owner[i]]],
    ])}
    <h3>Seen from ${here}</h3>${seen}${id === 20580 ? button('See its photos', 'view:sky') : ''}`,
  ];
}

const ABOUT = {
  sun: 'The latest satellite photo, in ultraviolet light. The dark patches are holes in its atmosphere, where fast wind pours out.',
  earth: 'Wearing yesterday’s real clouds.',
  moon: 'The only other world people have stood on.',
  mercury: 'The smallest planet, and the fastest.',
  venus: 'Hotter than Mercury, under clouds of acid.',
  mars: 'The only planet we know of populated entirely by robots.',
  jupiter: 'Heavier than all the other planets put together.',
  saturn: 'Its rings are nearly all ice, and in places only about ten meters thick.',
  uranus: 'It rolls around the Sun on its side.',
  neptune: 'So far out that it has gone around the Sun once since it was found in 1846.',
  pluto: 'One small world with a heart-shaped glacier.',
};
/** The strongest flare in a list. Classes go A, B, C, M, X, each ten times the last. */
const strongest = flares => {
  const power = f => 10 ** 'ABCMX'.indexOf(f.kind[0]) * (parseFloat(f.kind.slice(1)) || 1);
  return flares.reduce((a, b) => (power(b) > power(a) ? b : a));
};
export function world({ world: key }) {
  const { ms } = time,
    name = nameOf(key),
    v = sub(key === 'moon' ? moon(ms) : planet(key, ms), earth(ms)),
    away = len(v),
    here = scene.signals.fleet.list.filter(c => c.at === key),
    wind = windNow(),
    flares = state.live.flares;
  const flare = key === 'sun' && flares?.length && strongest(flares);
  return [
    name,
    `${back()}<h2>${name}</h2><p>${ABOUT[key]}</p>
    ${facts([
      key !== 'earth' && ['Distance from Earth', distance(away)],
      key !== 'earth' && ['At the speed of light', lasting(away / C)],
      key !== 'earth' && fromHere(lookToward(state.place, unit(v), ms)),
      key === 'moon' && ['Lit', `${Math.round(places.moonSky(state.place, ms).lit * 100)}%`],
      key === 'sun' && wind && ['Wind reaching Earth', `${num(wind.v)} km a second`],
      flare && ['Biggest flare this week', `${esc(flare.kind)}, ${clock.day(flare.peak)}`],
    ])}
    ${here.length ? `<h3>There now</h3>${rows(here.map(c => [`craft:${c.key}`, esc(c.name), scene.signals.linksAt(ms).some(l => l.craft === c) ? 'Talking' : '', esc(c.what)]))}` : ''}
    ${key !== 'earth' && key !== 'sun' ? button('Find it in the sky', `insky:${key}`) : ''}`,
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
    known = state.data.accuracy?.storms;
  const title = !s.earth
    ? 'An eruption, not aimed at us'
    : s.glancing
      ? 'This one may brush past us'
      : 'This one is heading for Earth';
  let outcome = '';
  if (felt) outcome = `<p style="margin-top:12px"><b>It hit ${stop(clock.soon(s.shock))}</b></p>`;
  else if (s.earth)
    outcome = `<p style="margin-top:12px">${strength(s.kp)} ${known ? `Half of NASA’s arrival forecasts miss by more than ${Math.round(known.median)} hours.` : ''}</p>`;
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
  const where = p.dir && constellationAt(toSky(p.dir));
  return [
    p.title,
    `${back()}<h2>${esc(p.title)}</h2>${soft(`${p.tel === 'w' ? 'Webb' : 'Hubble'}, ${clock.long(Date.parse(p.date + 'T12:00Z'))}${where ? `, in ${esc(where.latin)}` : ''}`)}
    <p style="margin-top:10px">${esc(p.text)}</p>${button('Step back', 'wider')}${button('Another', 'lucky', true)}
    <p style="margin-top:13px"><a href="${photoPage(p)}" target="_blank" rel="noopener">Full size and story at ESA</a></p>
    <p class="soft credit">${esc(p.credit)}</p>`,
  ];
}

export function spot({ spot: s }) {
  const where = constellationAt(s),
    reach = Math.cos(Math.max(0.12, (s.size ?? 0) / 90) * RAD),
    near = (state.data.photos?.photos ?? []).filter(p => p.dir && dot(p.dir, s.dir) > reach).slice(0, 6);
  return [
    s.name,
    `${back()}<h2>${esc(s.name)}</h2>${s.what ? `<p>${esc(s.what)}</p>` : ''}
    ${facts([['Constellation', esc(where.latin)], fromHere(lookToward(state.place, s.dir, time.ms))])}
    ${near.length ? `<h3>Photos of it</h3>${thumbs(near)}` : ''}${surveys()}`,
  ];
}
