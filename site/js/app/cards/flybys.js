// What the card says about asteroids that pass the Earth: all of these weeks, or one of them.
import { state, narrow } from '../state.js';
import { time, clock, DAY } from '../time.js';
import { known } from '../know.js';
import { inStars } from '../webb.js';
import { canRide, files, fromHere, howNear, passingNow, whereNow } from '../flybys.js';
import { AU, EARTH_R, earth } from '../../astro.js';
import { LUNAR, cameFrom, speedAt } from '../../flybys.js';
import { SHAPED } from '../../small.js';
import { COLORS } from '../../scene/rocks.js';
import { add, angle, len, toSky } from '../../math.js';
import { count, distance, lasting, num, placeInSky, plural, upper } from '../../words.js';
import { esc, soft, story, link, button, back, toExplore, rows, facts } from './parts.js';
import { scaleDrawing } from './scale.js';

const TITLE = 'Passing the Earth',
  dot = `<i style="background:rgb(${COLORS.near.map(c => Math.round(c * 255))})"></i>`,
  escaped = list => list.filter(Boolean).map(([what, value]) => [what, value && esc(value)]),
  calledBy = pass => pass.name || pass.first,
  /** The list gives days as they are in Greenwich. */
  dayOf = seen => new Date(seen).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function flyby({ flyby: what }) {
  const { data } = files,
    texts = known.about?.flybys;
  if (!data || !texts || !state.flybys || state.flybys.waiting)
    return [TITLE, `<h2>${TITLE}</h2>${files.trouble ? `${soft('The list isn’t answering.')}${button('Try again', 'flybys:again')}` : soft('Fetching the list…')}`];
  return what === 'all' ? everyone(data, texts) : one(state.flybys, texts);
}

// --- All of them ---------------------------------------------------------------------------------------------------------

const sized = (pass, texts) => {
    const size = texts.sizeOf(pass);
    return size ? `${texts.sizeWords(size)} wide, ` : '';
  },
  /** One line of a list, with the day on the right. */
  line = (pass, texts, when, more = `${sized(pass, texts)}${texts.closeness(pass.km)}`) => [`flyby:${esc(pass.des)}`, esc(calledBy(pass)), when, upper(more)],
  monthly = ms => clock.month(ms).replace(/^(\p{L}{3})\p{L}+/u, '$1');

function everyone(data, texts) {
  const now = Date.now(),
    { playing } = state.flybys,
    lately = data.now.filter(p => p.at < now && p.at > now - 30 * DAY),
    coming = data.now.filter(p => p.at >= now).sort((a, b) => a.at - b.at),
    late = lately.filter(p => p.seen && Date.parse(p.seen) > p.at),
    byDay = late.filter(p => cameFrom(p) < 90).length,
    closest = [...lately].sort((a, b) => a.km - b.km).slice(0, 5),
    nearest = Math.min(...coming.map(p => p.least)),
    great = [...data.great].sort((a, b) => (a.at < now) - (b.at < now) || Math.abs(a.at - now) - Math.abs(b.at - now)),
    newest = (a, b) => b.at - a.at;
  return [
    TITLE,
    `${toExplore}<h2>${dot}${TITLE}</h2>
    <p>Every dot is a real rock on its way past us, with a trail behind it. These are all that came within ten times the distance of the Moon in the last 30 days, and all that are known to do so in the next 60. The small ring around the Earth is the path of the Moon.</p>
    ${nearest > 2 * EARTH_R ? `<p>None of those to come will hit us. They all stay at least ${distance(nearest)} away.</p>` : ''}
    ${button(playing ? 'Stop' : 'Watch the last 30 days', 'flybys:play')}
    <h3>In the last 30 days</h3>${facts([
      ['Came by', num(lately.length)],
      ['Closer than the Moon', num(lately.filter(p => p.km < LUNAR).length)],
      ['Found only after they had passed', num(late.length)],
    ])}
    ${byDay > 4 ? `<p style="margin-top:11px">${num(byDay)} of the ${num(late.length)} that were found too late came out of the daytime sky, where no telescope on the ground can look.</p>` : ''}
    <h3>Next to come</h3>${coming.length ? rows(coming.slice(0, 5).map(p => line(p, texts, clock.short(p.at)))) : soft('None that we know of.')}
    <h3>The closest of the last 30 days</h3>${rows(closest.map(p => line(p, texts, clock.short(p.at))))}
    <h3>Great passes</h3>${rows(great.map(p => line(p, texts, monthly(p.at))))}
    <h3>They hit</h3>
    <p>${count(data.hits.length, 'time', 'times')} so far, people had seen an asteroid out there before it hit the Earth. All were small and burned up in the air. Rocks of a meter or more hit us about every two weeks, and nearly always nobody has seen them coming.</p>
    ${rows([...data.hits].sort(newest).map(p => line(p, texts, monthly(p.at), texts.FELL[p.des] ? `Over ${texts.FELL[p.des][0]}, ${lasting(texts.FELL[p.des][1] * 3600)} after it was found` : '')))}
    ${soft('One more, 2026 JN4, probably came down north of Australia in May 2026.')}
    <h3>Second moons</h3>
    <p>Now and then the Earth catches a small rock for a few months, and has a second moon. It never stays, because the Sun and the Moon pull it away again.</p>
    ${rows([...data.moons].sort(newest).map(p => line(p, texts, monthly(p.at), sized(p, texts).replace(/, $/, ''))))}
    <h3>How true this is</h3>
    <p>The paths are from NASA’s Jet Propulsion Laboratory, and what you see here is within a few km of them. A few asteroids were only seen for a short while, and nobody knows their paths that well. Their pages say so.</p>
    <p>The dots are far too large. Next to the Earth, all of these rocks would be too small to see.</p>
    ${button('All that come near the Earth’s path', 'rock:near', true)}`,
  ];
}

/** The next one to pass, for the list of what is coming up. */
export function asteroidAhead(now = Date.now()) {
  const texts = known.about?.flybys,
    next = files.data?.now.filter(p => p.at > now).sort((a, b) => a.at - b.at)[0];
  if (!next || !texts) return null;
  const size = texts.sizeOf(next);
  return { at: next.at, row: [`flyby:${esc(next.des)}`, `Asteroid ${esc(calledBy(next))}`, clock.soon(next.at, now).split(' at ')[0], `Passes ${texts.closeness(next.km)}.${size ? ` It is ${texts.sizeWords(size)} wide.` : ''}`] };
}

// --- One of them -----------------------------------------------------------------------------------------------------------

/** A row about the size, with a drawing. */
function size(pass, texts) {
  const s = texts.sizeOf(pass);
  if (!s) return '';
  const { svg, names } = scaleDrawing(s.from * 1000, s.to * 1000);
  return `<h3>How large it is</h3>${svg}<p class="soft">${upper(texts.sizeWords(s))} wide, next to ${names}.${s.guess ? ' That is a guess from how bright it is: a dark rock has to be larger than a pale one to look the same.' : ''}</p>`;
}
/** Where it is at the moment that the clock shows. */
function atThisMoment({ pass, kind }, texts) {
  const p = whereNow(pass);
  if (!p) return '';
  const { ms } = time,
    out = add(earth(ms), p),
    rocks = known.about?.rocks,
    hits = kind === 'hit',
    h = pass.h ?? null;
  return `<h3>At this moment</h3>${facts(
    escaped([
      ['Above the ground', distance(Math.max(0, len(p) - EARTH_R))],
      ['Speed', `${speedAt(pass, ms).toFixed(1)} km a second`],
      ['In the sky', inStars(toSky(p))],
      !hits && h !== null && ['How to see it', rocks.seenWith(rocks.brightnessOf(h, len(out) / AU, len(p) / AU, angle(out, p)))],
    ]),
  )}`;
}
/** The best moment to look at it, from the visitor’s place. Only for those that are still to come. */
function yourSky(pass) {
  if (pass.at < Date.now() || pass.vague > 6) return '';
  const best = fromHere(pass, pass.h ?? null),
    { name } = state.place;
  if (!best) return `<h3>From ${esc(name)}</h3>${soft('You can’t see it from there at its best: it is day, or it is below the horizon.')}`;
  return `<h3>From ${esc(name)}</h3><p>It is brightest on ${clock.full(best.ms)}, ${placeInSky(best)}. ${known.about.rocks.seenWith(best.mag)}.</p>`;
}
function one(f, texts) {
  const { pass, kind, playing, riding, wait } = f,
    { des, at, km, v, least, most, vague, moon, seen } = pass,
    now = Date.now(),
    past = at < now,
    name = calledBy(pass),
    told = texts.STORY[des]?.slice(1) ?? texts.tell(pass, now),
    hit = kind === 'hit',
    loops = kind === 'moon',
    [where, warned] = texts.FELL[des] ?? [],
    off = (most - least) / 2,
    code = texts.codeWords(pass.first),
    running = playing || wait > 0,
    over = time.ms >= f.to - 1000;
  return [
    name,
    `${back()}<h2>${esc(name)}</h2>${pass.name && pass.first ? soft(`First called ${esc(pass.first)}`) : ''}
    ${story(...told)}
    ${button(running && !riding ? 'Stop' : over ? (hit ? 'Watch it come down again' : 'Watch it again') : hit ? 'Watch it come down' : loops ? 'Watch it go around' : `Watch it pass`, 'flybys:play')}${canRide(f) ? button(riding ? 'Get off' : 'Ride along', 'flybys:ride', true) : ''}${des === '99942' ? button('Stand on its ground', 'aboard:', true) : ''}${SHAPED.rocks[des] ? button('See it up close', `small:${SHAPED.rocks[des]}`, true) : ''}
    <h3>${hit ? 'How it came down' : past ? 'How close it came' : 'How close it comes'}</h3>${facts(
      escaped([
        [hit ? 'It hit' : 'Closest', clock.full(at)],
        !hit && ['Above the ground', distance(Math.round((km - EARTH_R) / 10) * 10)],
        !hit && ['Moon distances', (km / LUNAR).toFixed(km < LUNAR * 0.995 ? 2 : 1)],
        hit && where && ['Where', upper(where)],
        hit && warned && ['Found', `${lasting(warned * 3600)} before`],
        ['Speed', `${v.toFixed(1)} km a second`],
        moon?.km < 1.5e5 && ['Closest to the Moon', `${distance(moon.km)}, ${clock.short(moon.at)}, ${clock.time(moon.at)}`],
        seen && ['First seen', dayOf(seen)],
        !hit && off > 0 && ['Known to within', vague > 1 ? `${distance(off)} and ${lasting(vague * 3600)}` : distance(Math.max(1, Math.round(off)))],
      ]),
    )}
    ${code ? soft(`${esc(pass.first)} means that it was ${code}.`) : ''}
    ${loops ? `<h3>Each time it came close</h3>${facts(pass.near.map(([ms, far]) => [clock.date(ms), distance(far)]))}` : ''}
    ${size(pass, texts)}
    ${hit || loops ? '' : yourSky(pass)}
    ${atThisMoment(f, texts)}
    <p style="margin-top:15px">${hit ? '' : `${link('Its path around the Sun', `flybys:path:${esc(des)}`)}<br>`}More at <a href="https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${encodeURIComponent(des)}" target="_blank" rel="noopener">NASA’s Jet Propulsion Laboratory</a></p>`,
  ];
}

// --- One line for the picture ----------------------------------------------------------------------------------------------

export function sayFlybys(what) {
  const texts = known.about?.flybys,
    f = state.flybys;
  if (!files.data || !texts || !f || f.waiting) return '';
  if (what !== 'all') {
    const { pass, riding } = f,
      p = whereNow(pass);
    if (riding && p) return `${distance(Math.max(0, len(p) - EARTH_R))} above the ground.`;
    const day = clock.long(pass.at);
    return texts.sayOf(pass, f.kind === 'now' ? day.replace(/, \d{4}$/, '') : day, pass.at < Date.now());
  }
  const near = passingNow();
  if (near && f.playing) return `${calledBy(near)} passes ${texts.closeness(near.km)}.`;
  const n = howNear(10);
  return `${upper(plural(n, 'asteroid'))} ${n === 1 ? 'is' : 'are'} within ten times the distance of the Moon${f.playing || narrow() ? '' : ' right now'}.`;
}
