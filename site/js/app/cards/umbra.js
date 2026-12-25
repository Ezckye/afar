// What the card, the big sentence and the bar over the foot of the picture say about how high the night is.
import { inClip, scene, state } from '../state.js';
import { time, clock, HOUR, MIN } from '../time.js';
import { known } from '../know.js';
import { highestNow, hoursHere, satellitesBelow, satellitesUp } from '../umbra.js';
import { FLOORS, LEAST, heightAt, tall, umbraWhat } from '../../umbra.js';
import { digits } from '../../film.js';
import { clamp } from '../../math.js';
import { num } from '../../words.js';
import { button, doors, esc, facts, link, placeForm, rows, soft, story, toExplore } from './parts.js';

const texts = () => known.about?.umbra?.UMBRA ?? { text: [], whole: [], see: [], how: [], from: [] },
  passed = key => known.about?.umbra?.PASSED[key] ?? {},
  light = () => known.about?.umbra?.LIGHT ?? {},
  /** Three digits that count: "33,200 km". */
  roughly = h => (h < 1 ? tall(h) : `${digits(h)} km`),
  /** With how many satellites there are below that height. */
  counted = (text, h) => {
    const sats = satellitesBelow(h);
    return sats ? text?.replace('{low}', num(sats.low)).replace('{all}', num(sats.all)) : text?.replace(/ \{low\}.*$/, '');
  };

// --- The bar -------------------------------------------------------------------------------------------------------------------------------------
/** What there is to do: up, back to the side, or for whoever wants less motion, on to the next thing on the way. */
function waysOf(w) {
  const r = w.ride;
  if (!r) return w.night.high > LEAST ? [['ride', 'Ride up until the Sun rises']] : [];
  return [scene.calm && ['next', r.over ? 'From the ground again' : 'Higher'], ['ride', 'See it from the side']].filter(Boolean);
}
/** The nights to choose from. Where the Sun stays up for weeks there is no lowest one. */
function nightsOf(w) {
  const { year, next, waits } = w;
  return [['now', next.high, waits ? 'The next night' : 'Highest tonight'], !year.without && ['lowest', year.lowest.high, 'Year’s lowest'], ['highest', year.highest.high, 'Year’s highest']].filter(Boolean);
}
export function umbraBar() {
  const w = state.umbra;
  return [
    'echo',
    `<div class="speak">${waysOf(w).map(([what, name]) => `<button data-do="umbra:do:${what}">${name}</button>`).join('')}</div>
    <div class="picks calls" role="group" aria-label="Which night">${nightsOf(w)
      .map(([which, high, name]) => `<button data-do="umbra:${umbraWhat({ which, ride: !!w.ride })}" aria-pressed="${which === w.which}"><b>${roughly(high)}</b>${name}</button>`)
      .join('')}</div>`,
  ];
}

// --- The sentence --------------------------------------------------------------------------------------------------------------------------------
/** "710 m", "4.5 km": what somebody goes in a second at so many km an hour. */
const eachSecond = kmh => {
  const m = Math.abs(kmh) / 3.6;
  return m < 1000 ? `${digits(m)} m` : `${(m / 1000).toFixed(1)} km`;
};
/** On the way up: the height, and what one passes there. */
function sayRide(w) {
  const { h, high, peek, clear, over, t, way } = w.ride,
    where = `${tall(h)} up`,
    morning = `Down there, it is night until ${clock.time(w.night.to)}.`;
  if (over) return [`The Sun rises ${tall(high)} up.`, `That is how high the night over ${w.place.name} is. ${w.night.always ? '' : morning}`.trim()];
  if (h >= clear) return [where, `${light().whole ?? ''} ${w.night.always ? '' : morning}`.trim()];
  if (h >= peek) return [where, light().part ?? ''];
  if (h >= high) return [t - way.when(high) < 2.6 ? `${where}, the Sun rises.` : where, (t - way.when(high) < 2.6 ? light().first : light().bent) ?? ''];
  const last = FLOORS.filter(f => f.h <= h * 1.0001).at(-1);
  return [where, counted(passed(last?.key ?? 'start').line, h) ?? ''];
}
export function sayUmbra() {
  const w = state.umbra;
  if (!w) return ['How high is your night?', ''];
  if (w.ride) return sayRide(w);
  const { high, climb, night, place, film, which, waits, on } = w,
    ms = time.ms;
  if (!high) {
    if (ms <= night.from + MIN) return [`The Sun is up over ${place.name}.`, `The night begins at ${clock.time(night.from)}, down on the ground.`];
    return [`The Sun is up over ${place.name}.`, `The night has left the ground at ${clock.time(night.to)}.`];
  }
  if (high < 0.02 && !night.always)
    return ms < night.mid
      ? [`The night over ${place.name} begins.`, `It is ${clock.time(ms)}. The Sun has set, and its light leaves the ground.`]
      : [`The night over ${place.name} ends.`, `It is ${clock.time(ms)}. The light has come down to the ground, and the Sun rises.`];
  const says = `The night over ${place.name} is ${film?.runs ? roughly(high) : tall(high)} high.`;
  if (film?.runs) return [says, inClip() ? `It is ${clock.time(Math.round(ms / (10 * MIN)) * 10 * MIN)}. Above that, the Sun shines.` : 'Above that, the Sun shines.']; // the page has its clock
  if (Math.abs(ms - night.mid) < MIN) {
    if (which !== 'now') return [says, `On the ${which} night of the year, ${clock.long(ms)}, at ${clock.time(ms)}.`];
    if (on) return [says, 'It is as high now as it gets tonight. Above that, the Sun shines.'];
    return [`The next night over ${place.name} will be ${tall(high)} high.`, waits ? `That is on ${clock.long(ms)}. Until then the Sun hardly sets here, or not at all.` : `At its highest, at ${clock.time(ms)}. Above that, the Sun shines.`];
  }
  if (climb > 0) return [says, `Above that, the Sun shines. The edge climbs by ${eachSecond(climb)} every second, until ${clock.time(night.mid)}.`];
  return [says, `Above that, the Sun shines. The edge comes down by ${eachSecond(climb)} every second${night.always ? '.' : `, and is here at ${clock.time(night.to)}.`}`];
}

// --- The card ------------------------------------------------------------------------------------------------------------------------------------
const WIDE = 328,
  HIGH = 178,
  FOOT = 20,
  /** What the chart may have lines for, the most telling ones first. */
  LINES = ['station', 'planes', 'tv'];
/** How high the night goes, hour by hour, on a scale where ten times as high is always equally far. */
function chart(w) {
  const { night, place } = w,
    most = Math.max(night.high * 1.35, 60),
    x = ms => ((ms - night.from) / (night.to - night.from)) * WIDE,
    y = h => (HIGH - FOOT) * (1 - clamp(Math.log(Math.max(h, 1)) / Math.log(most))),
    n = 150;
  w.curve ??= Array.from({ length: n + 1 }, (_, i) => night.from + ((night.to - night.from) * i) / n).map(ms => [ms, heightAt(place, ms)]);
  // The names stand in the middle, where the night is highest and the curve is out of their way.
  const lines = [];
  for (const f of LINES.map(key => FLOORS.find(f => f.key === key)))
    if (f.h < most * 0.98 && (f.h > night.high || y(f.h) - y(night.high) > 20) && lines.every(l => Math.abs(y(l.h) - y(f.h)) > 18)) lines.push(f);
  // Every full hour of the clocks there, which is not always one in Greenwich.
  const path = w.curve.map(([ms, h]) => `${x(ms).toFixed(1)} ${y(h).toFixed(1)}`).join('L'),
    long = (night.to - night.from) / HOUR,
    every = long > 9 ? 3 : long > 4 ? 2 : 1,
    hours = [];
  for (let t = Math.ceil(night.from / (15 * MIN)) * 15 * MIN; t < night.to; t += 15 * MIN)
    if (clock.hour(t) % every === 0 && clock.hour(t) !== clock.hour(t - MIN) && x(t) > 16 && x(t) < WIDE - 16) hours.push(t);
  const now = time.ms,
    high = w.ride?.high ?? w.high,
    at = w.ride?.ms ?? now;
  return `<svg class="curve" viewBox="0 0 ${WIDE} ${HIGH}" role="img" aria-label="How high this night is over ${esc(place.name)}: ${roughly(night.high)} at ${clock.time(night.mid)}, and down on the ground at sunset and at sunrise.">
    <path class="shade" d="M0 ${HIGH - FOOT}L${path}L${WIDE} ${HIGH - FOOT}Z"/>
    ${lines.map(({ h, name }) => `<path class="level" d="M0 ${y(h).toFixed(1)}H${WIDE}"/><text x="${WIDE / 2}" y="${(y(h) - 5).toFixed(1)}" text-anchor="middle">${name}</text>`).join('')}
    <path class="light" d="M${path}"/>
    ${hours.map(t => `<text x="${x(t).toFixed(1)}" y="${HIGH - 4}" text-anchor="middle">${clock.time(t).replace(':00', '')}</text>`).join('')}
    ${high > 0 && at >= night.from && at <= night.to ? `<circle class="now" cx="${x(at).toFixed(1)}" cy="${y(high).toFixed(1)}" r="5.5"/>` : ''}</svg>`;
}
/** "5:17 PM–6:30 AM", or that it never gets dark there. */
const between = ({ from, to }) => (from === null ? 'Light all night' : `${clock.time(from)} – ${clock.time(to)}`);
const TITLE = 'How high your night is';
/** What to call the night. */
const nameOf = ({ which, waits, night, on, place }) =>
  which !== 'now' ? `The ${which} night of the year over ${place.name}, ${clock.long(night.mid)}` : waits ? `The next night over ${place.name}, ${clock.long(night.mid)}` : `Over ${place.name}, ${on ? 'tonight' : 'the coming night'}`;
/** "Right now", or the hour that the clock on the picture shows. */
const when = () => (Math.abs(time.ms - Date.now()) < 5 * MIN ? 'Right now' : Math.abs(time.ms - Date.now()) < 22 * HOUR ? `At ${clock.time(time.ms)}` : `On ${clock.long(time.ms)}, at ${clock.time(time.ms)}`);
/** The place that the Sun is right below: "near Perth", or how far that is from the next town. */
const nameNear = ({ near: { name, far } }) => (far < 60 ? `near ${name}` : `${far > 900 ? 'over the sea, ' : ''}${digits(far)} km from ${name}`);

export function umbra() {
  const w = state.umbra,
    { night, place, year } = w,
    t = texts(),
    sats = satellitesUp(w),
    top = highestNow(),
    tropical = Math.abs(place.lat) < 24,
    has = (a, b) => (b > 0 ? a : null);
  return [
    TITLE,
    `${toExplore}<h2>${TITLE}</h2>${soft(esc(nameOf(w)))}
    ${story(...t.text)}
    ${waysOf(w).map(([what, name], i) => button(name, `umbra:do:${what}`, i > 0)).join('')}
    <h3>Hour by hour</h3>${chart(w)}
    ${facts([
      ['At its highest', roughly(night.high)],
      ['That is at', clock.time(night.mid)],
      ['All of the Sun', Number.isFinite(night.clear) ? `From ${roughly(night.clear)} on` : 'Never straight up'],
    ])}
    <h3>When it is dark up there</h3>
    ${facts([['On the ground', night.always ? 'All day' : `${clock.time(night.from)} – ${clock.time(night.to)}`], ...hoursHere(w).map(it => [it.name, between(it)])])}
    ${sats ? story((sats.lit === 0 ? t.satellitesDark : sats.lit === sats.up ? t.satellitesLit : t.satellites)?.replace('{when}', when()).replace('{up}', num(sats.up)).replace('{lit}', num(sats.lit)), t.goesOut) : story(t.goesOut)}
    <h3>What you pass on the way up</h3>
    ${rows(FLOORS.filter(f => f.h < Math.max(night.high, 12)).map(({ key, h, name }) => [`umbra:${umbraWhat({ which: w.which, ride: true, at: h })}`, name, tall(h), passed(key).text ?? '']))}
    <h3>See it yourself</h3>${story(...t.see)}
    <h3>The lowest and the highest</h3>
    ${story(tropical ? t.tropics : t.why)}
    ${rows([
      has([`umbra:${umbraWhat({ which: 'highest' })}`, 'Highest of the year', roughly(year.highest.high), clock.long(year.highest.ms)], year.highest.high),
      year.without ? null : [`umbra:${umbraWhat({ which: 'lowest' })}`, 'Lowest of the year', roughly(year.lowest.high), clock.long(year.lowest.ms)],
    ].filter(Boolean))}
    ${year.without ? story(`For ${num(year.without)} days a year there is no night here at all.`) : ''}
    ${story(t.highest?.replace('{when}', when()).replace('{place}', nameNear(top)).replace('{high}', roughly(heightAt(top, time.ms))))}
    <p style="margin-top:12px">${link('Over another city', 'place')}</p>${state.editingPlace ? placeForm() : ''}
    <h3>The rest of the shadow</h3>${story(...t.whole)}<p>${link('The next eclipses of the Moon', 'tour:eclipse')}</p>
    <h3>How right is this?</h3>${story(...t.how)}
    ${t.from.length ? `<h3>Where this comes from</h3>${doors(t.from)}` : ''}`,
  ];
}
