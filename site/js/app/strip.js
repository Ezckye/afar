// What is drawn on the strip of time along the bottom: passes and darkness, storms and their strength, Webb's plans, or a race of earthquake waves.
import { state, scene, narrow, onChange } from './state.js';
import { clock, HOUR, DAY } from './time.js';
import { clamp, len, lerp } from '../math.js';
import { AU } from '../astro.js';
import { stateOf } from '../comets.js';
import { LUNAR, placeAt, spanOf } from '../flybys.js';
import { tint } from '../scene/signs.js';
import { nightBands } from './tonight.js';
import { noticed } from '../quakes.js';
import { known } from './know.js';
import { showLasts } from './restless.js';
import { age, nearness } from './among.js';
import { starsOf } from './born.js';
import { YEAR } from '../born.js';
import { startsAt } from './wake.js';
import { AGAINST, birthdaysOf, moving, pacesOf } from '../wake.js';
import { byYear, onlyNow, systemHere, thisYear } from './exo.js';
import { byYear as rocksByYear, bent, unbent } from './rocks.js';
import { files } from './rockfiles.js';
import { files as passing } from './flybys.js';
import { byDay, magAt, yearsShown } from './comets.js';
import { lightNow } from './small.js';
import { NEARBY, roughly } from './holes.js';
import { howFar, stripOf } from './galaxies.js';
import { ageOf } from './collide.js';
import { stripOfJump } from './jump.js';
import { stripOfMine } from './mine.js';
import { AROUND, nightsOf } from './words.js';
import { PLACES } from '../carve.js';
import { rippleClock } from './ripples.js';
import { sunOver } from '../daylight.js';
import { sunLeft, upBetween } from '../swap.js';
import { standsAt, upBetween as sunnyHours } from '../suns.js';
import { FROM, TAKES, filmAt, filmTo } from '../holes.js';
import { LAST_ORBIT, LIGHT_RING, falling, paceAt } from '../holes.js';
import { fromSun, heightAt } from '../toss.js';
import { starsAlong, wayTo } from './elsewhere.js';
import { farAt, shareAt } from '../elsewhere.js';
import { SHELLS, wayThrough } from '../through.js';
import { lightAt } from './rings.js';
import { stageOf } from './lights.js';
import { dateOf, msOf } from './burst.js';
import { FAINTEST, NOTES, ageFor, magAt as burstMag, shareOf } from '../burst.js';
import { heightAt as nightHeight, heightOf, shareOf as upShare, tall } from '../umbra.js';
import { END as TEN, shareAt as wayShare, yearsAt } from '../boost.js';
import { FIRST as BLINK, KEEPS, SIGHTS, lookedFor } from '../eyes.js';
import { shortly } from './sunless.js';
import { TO_MOON, when } from '../loose.js';
import { from as aboardAt, wideFrom } from '../aboard.js';
import { LINE, SENDERS, WHOLE } from '../postcard.js';
import { sinceIt } from './postcard.js';
import { farAway } from './outward.js';
import { awayAt } from '../outward.js';
import { spottedStrip } from './cards/spotted.js';
import { fullsStrip } from './cards/fulls.js';
import { sent } from './mail.js';
import { birthdays } from './voyage.js';
import { stripOfLife, wellAt } from './life.js';
import { WAYS, comingAt, crossingTime, crossings, dimmed, share, wobbleOf } from '../exo.js';
import { lasting, num } from '../words.js';
import { LY } from '../stars.js';

let strip = null,
  drawn = '';
const NIGHT = 'rgb(255 255 255 / .2)',
  RED = '#ff5a45',
  AMBER = '#ffb52e',
  BLUE = '#7db8ff',
  ORANGE = '#ff9d52',
  ICE = '#a4deff',
  FAINT = 'rgb(255 255 255 / .28)',
  PLAIN = 'rgb(255 255 255 / .6)';
/** On the way to where the Earth is instead: so many light-years from there, or from home. */
const MILESTONES = {
  cluster: [[300, '300 light-years'], [100, '100'], [30, '30'], [10, '10'], [3, '3'], [0, 'The middle', true]],
  center: [[5, '5 light-years'], [4, '4'], [3, '3'], [2, '2'], [1, '1 light-year', true]],
  outside: [[0, 'Home', true], [10, '10 light-years'], [100, '100'], [1000, '1,000'], [1e4, '10,000'], [6e4, '60,000']],
  void: [[0, 'Home', true], [1000, '1,000 light-years'], [1e5, '100,000'], [1e7, '10 million'], [5e7, '50 million']],
};
const WEBB = { Calibration: FAINT, Galaxy: BLUE, 'Solar System': RED };

const SHOW = {
  /** How strong the storm was, from its first day to its last, and one mark for each photograph. */
  days() {
    const { c, days } = state.days;
    return {
      fixed: [days[0].ms - DAY / 2, days.at(-1).ms + DAY / 2],
      ticks: days.map(d => [d.ms, clock.short(d.ms)]),
      bars: c.path.slice(1).map(([to, , , knots], i) => ({ from: c.path[i][0], to, v: clamp(knots / 165, 0.08, 1), color: `rgb(${tint(knots).map(v => Math.round(v * 255))})` })),
    };
  },
  /** Three bars, one for each kind of wave: as long as it takes to get to where the visitor is. */
  shake() {
    const { q, cut } = state.shake,
      { p, s, slow } = noticed(q, state.place),
      bar = (seconds, color, h) => (seconds ? [{ from: q.ms, to: q.ms + seconds * 1000, color, h }] : []);
    return { fixed: [q.ms, q.ms + showLasts(cut) * 1000], since: q.ms, bands: [...bar(p, '#8cc7ff', 18), ...bar(s, '#ffa929', 12), ...bar(slow, '#ff4d21', 6)] };
  },
  eclipse() {
    const { e, stand, seen } = state.eclipse,
      [part, whole] =
        e.kind === 'moon'
          ? [e.part, e.whole]
          : stand
            ? [[seen.start, seen.end], seen.whole && [seen.whole.start, seen.whole.end]]
            : [e.span(), e.track() && [e.track().start, e.track().end]],
      [from, to] = stand ? part : e.span(),
      room = (to - from) * 0.05;
    return {
      fixed: [from - room, to + room],
      bands: [
        { from: part[0], to: part[1], color: NIGHT, h: 7 },
        ...(whole ? [{ from: whole[0], to: whole[1], color: e.kind === 'moon' ? RED : AMBER, h: 14 }] : []),
      ],
    };
  },
  overhead(now) {
    const passes = (state.passes ?? []).map(p => ({ t: p.top.ms, color: AMBER, shape: 'arc' }));
    return {
      span: [-6 * HOUR, 18 * HOUR],
      marks: passes,
      bands: nightBands(now - 6 * HOUR, now + 18 * HOUR).map(b => ({ ...b, color: NIGHT, h: 7 })),
    };
  },
  ground: now => SHOW.overhead(now),
  /** When the world in the Moon's place is up, and when it is dark. In a film, from when to when it runs, and how much there is of the Sun. */
  swap(now) {
    const { key, how, film, base } = state.swap,
      { place } = state;
    if (film) {
      const left = how === 'sun' && sampled(film.from, film.to, t => sunLeft(key, place, t), 300);
      return { fixed: [film.from, film.to], ticks: ticksOf(film.from, film.to), light: left && { at: left.at, color: AMBER } };
    }
    const span = [-6 * HOUR, 18 * HOUR],
      later = Math.abs(base - now) > 17 * HOUR, // than today
      [from, to] = span.map(t => t + (later ? base : now));
    return {
      ...(later ? { fixed: [from, to] } : { span }),
      bands: [...upBetween(key, place, from, to).map(b => ({ ...b, color: AMBER, h: 3 })), ...nightBands(from, to).map(b => ({ ...b, color: NIGHT, h: 14 }))],
    };
  },
  /** The way to where the Earth is instead, with how many stars there are to be seen along it. By day it is the time again. */
  elsewhere(now) {
    const { key, speeds, film, base, place } = state.elsewhere;
    if (speeds) {
      const along = starsAlong();
      return {
        fixed: [0, 1],
        clock: { full: share => wayTo(key, farAt(key, share)) },
        ticks: MILESTONES[key].map(([far, text, strong]) => [shareAt(key, far), text, strong]),
        light: along && { at: share => 0.03 + 0.93 * along(share), color: PLAIN },
      };
    }
    if (film) return { fixed: [film.from, film.to], ticks: ticksOf(film.from, film.to), light: { ...sampled(film.from, film.to, t => clamp(0.5 + standsAt(place, t).el / 90), 300), color: AMBER } };
    const span = [-6 * HOUR, 18 * HOUR],
      later = Math.abs(base - now) > 17 * HOUR,
      [from, to] = span.map(t => t + (later ? base : now));
    return { ...(later ? { fixed: [from, to] } : { span }), bands: nightBands(from, to).map(b => ({ ...b, color: NIGHT, h: 14 })) };
  },
  /** From the first day of a constellation to today, with a mark for each. Over the city, how well it stands in the hours around the moment that we have picked. */
  life(now) {
    const { life } = state;
    if (life.view === 'tonight') {
      const span = [-6 * HOUR, 18 * HOUR],
        later = Math.abs(life.base - now) > 17 * HOUR,
        [from, to] = span.map(t => t + (later ? life.base : now));
      return { ...(later ? { fixed: [from, to] } : { span }), bands: nightBands(from, to).map(b => ({ ...b, color: NIGHT, h: 14 })), light: { ...sampled(from, to, wellAt(life), 200), color: AMBER } };
    }
    const [from, to] = stripOfLife(life, now),
      thin = (to - from) / 480;
    return { fixed: [from, to], ticks: ticksOf(from, to), clock: { full: at => clock.long(at) }, bands: life.days.map(({ at }) => ({ from: at - thin, to: at + thin, color: AMBER, h: 16 })) };
  },
  /** How light it is over the city, with what the rings give and take away: in a film, or from this morning to the next. For ten times the light, the line goes up a step. */
  rings(now) {
    const w = state.rings,
      { film, base } = w,
      later = Math.abs(base - now) > 17 * HOUR,
      span = [-6 * HOUR, 18 * HOUR],
      [from, to] = film ? [film.from, film.to] : span.map(t => t + (later ? base : now)),
      light = { ...sampled(from, to, t => clamp((Math.log10(lightAt(w, t).all) + 1.5) / 6.6), 300), color: AMBER };
    return { ...(film || later ? { fixed: [from, to] } : { span }), ...(film && { ticks: ticksOf(from, to) }), ...(film?.kind === 'year' && { clock: { full: at => clock.long(at) } }), light };
  },
  /** When it is dark at the place, or in the film, how bright the light is from dusk to dawn. */
  lights(now) {
    const w = state.lights,
      { film, base, place } = w;
    if (film) return { fixed: [film.from, film.to], ticks: ticksOf(film.from, film.to), light: { ...sampled(film.from, film.to, t => stageOf(w, t).bright, 300), color: AMBER } };
    const span = [-6 * HOUR, 18 * HOUR],
      later = Math.abs(base - now) > 17 * HOUR,
      [from, to] = span.map(t => t + (later ? base : now));
    return { ...(later ? { fixed: [from, to] } : { span }), bands: nightBands(from, to, place).map(b => ({ ...b, color: NIGHT, h: 14 })) };
  },
  /** How high the night goes, hour by hour. On the ride, it is the way up: ten times as high is always equally far. */
  umbra() {
    const { night, place, ride } = state.umbra;
    if (ride) {
      const { end } = ride.way;
      return {
        fixed: [0, narrow() ? 1.14 : 1.05], // so that there is room for the last word
        clock: { full: share => `${tall(heightOf(Math.min(1, share), end))} up` },
        ticks: [...(narrow() ? [10, 1e3] : [1, 10, 100, 1e3, 1e4, 1e5]).filter(h => h < ride.high * (narrow() ? 0.1 : 0.6)).map(h => [upShare(h, end), tall(h)]), [upShare(ride.high, end), 'Sunrise', true]],
        light: { at: share => (heightOf(share, end) < ride.high ? 0.06 : 1), color: AMBER },
      };
    }
    const [from, to] = [night.from - HOUR, night.to + HOUR],
      most = Math.log(Math.max(night.high, 10) * 1.2);
    return { fixed: [from, to], ticks: ticksOf(from, to), light: { ...sampled(from, to, t => clamp(Math.log(Math.max(1, nightHeight(place, t))) / most), 300), color: AMBER } };
  },
  /** Years on board, with the visitor's birthdays if we know them, and how bright it is ahead. From outside it is the whole way, on which ten times as far is always equally wide. */
  boost() {
    const { age, out } = state.boost;
    if (out) {
      const told = years => (years < 0.2 ? `${lasting(years * 365.25 * 86400)} on board` : age === null ? `${years.toFixed(1)} years on board` : `At ${Math.floor(age + years)}`),
        early = [[1 / 8766, 'An hour'], [1 / 365.25, 'A day'], [7 / 365.25, 'A week'], [1 / 12, 'A month']];
      return {
        fixed: [0, narrow() ? 1.04 : 1.02],
        clock: { full: share => told(yearsAt(clamp(share))) },
        ticks: [...early.map(([at, text]) => [wayShare(at), text]), ...birthdays(state.boost).map(([at, n], i) => [wayShare(at), i ? (n % 5 ? '' : String(n)) : age === null ? 'Year 1' : `Age ${n}`, !(n % 5)])],
      };
    }
    const list = scene.boost.curve(),
      steps = birthdays(state.boost).filter(([at]) => at <= TEN && at > 0.4), // before that there is no room for it
      level = lux => clamp((Math.log10(Math.max(lux, 1e-9)) + 3) / 7.2, 0.015, 1),
      levels = list?.map(({ all }) => level(all));
    return {
      fixed: [0, TEN * (narrow() ? 1.03 : 1.02)],
      clock: { full: years => (age === null ? `${years.toFixed(1)} years on board` : `At ${Math.floor(age + years)}`) },
      ticks: steps.map(([at, n], i) => [at, i ? String(n) : age === null ? 'Year 1' : `Age ${n}`]),
      light: list && {
        at(years) {
          const at = clamp(years / TEN) * (levels.length - 1),
            i = Math.min(levels.length - 2, Math.floor(at));
          return lerp(levels[i], levels[i + 1], at - i);
        },
        color: AMBER,
      },
    };
  },
  /** The seconds of the film, with a mark for what there is to see. Between them, time goes by faster and faster. */
  sunless() {
    const { way, film, stages, dark, evening } = state.sunless,
      named = {
        here: { ready: 'Noon', now: 'Dark', stars: 'Stars', milky: 'Milky Way', night: 'Night', morning: evening === null ? 'A day later' : 'Morning' },
        outside: { start: 'Off', earth: 'Earth', mars: 'Mars', jupiter: 'Jupiter', neptune: 'Neptune', voyager: 'Voyager 1', proxima: '4 years', sirius: 'Sirius', altair: 'Altair', vega: 'Vega', arcturus: 'Arcturus', unseen: '70 years' },
        gone: { start: 'Off', earth: '8 min', 'past-mars': 'Mars', 'past-jupiter': 'Jupiter', 'past-saturn': 'Saturn', 'past-uranus': 'Uranus', 'past-neptune': 'Neptune', round: '29 years' },
      }[way],
      first = ['now', 'milky', 'morning', 'earth', 'voyager', 'sirius', 'unseen', 'past-mars', 'past-neptune', 'round'];
    return {
      fixed: [0, film.long * (narrow() ? 1.14 : 1.07)],
      clock: { full: u => `${shortly(film.at(u))} after the Sun went out` },
      ticks: stages.filter(([key]) => named[key]).map(([key, from]) => [from ? film.when(key === 'now' ? dark : from) : 0, named[key], first.includes(key)]),
    };
  },
  /** The seconds of the film again, with how high one is by then, or over a year with how long it has been. */
  loose() {
    const { way, film, path, stages, looking } = state.loose,
      high = way === 'here' ? [[0.001, '1 m'], [0.01, '10 m'], [0.1, '100 m', true], [1, '1 km'], [10, '10 km', true], [100, 'Space', true], [1e4, '10,000 km'], [TO_MOON, 'Moon', true]] : [], // prettier-ignore
      told = { start: 'Start', free: '42 km', quarter: '6 h', day: '1 day', moon: 'Moon', far: 'Farthest', back: null, meets: 'Earth', half: 'Half a year', whole: 'A year' };
    return {
      fixed: [0, film.long * (narrow() ? 1.12 : 1.06)],
      clock: { full: u => `${shortly(film.at(u))} after gravity let go` },
      ticks: looking ? [] : way === 'here' ? [[0, 'Ground'], ...high.map(([h, ...more]) => [when(path, h), ...more]).filter(([t]) => t).map(([t, ...more]) => [film.when(t), ...more])] : stages.filter(([key]) => told[key]).map(([key, from]) => [film.when(from), told[key], ['start', 'free', 'day', 'moon', 'meets', 'whole'].includes(key)]),
    };
  },
  /** The hours around the pass of Apophis, by the seconds of the film, with how wide the Earth looks. */
  aboard() {
    const { film, stages, ride } = state.aboard,
      hours = narrow() ? [-4, 4, 12] : [-4, -2, 2, 4, 8, 12];
    return {
      fixed: [0, film.long * (narrow() ? 1.1 : 1.05)],
      clock: { full: u => `${clock.time(ride.pass.at + film.at(u) * HOUR)}, ${Math.abs(film.at(u)) < 0.02 ? 'when it is closest' : `${lasting(Math.abs(film.at(u)) * 3600)} ${film.at(u) < 0 ? 'before' : 'after'} it is closest`}` },
      light: { at: u => wideFrom(len(aboardAt(ride, film.at(u)))) / 21, color: BLUE },
      ticks: [...hours.map(h => [film.when(h), `${h > 0 ? '+' : '−'}${Math.abs(h)} h`]), [film.when(0), 'Closest', true], [film.when(stages.at(-1)[2]), 'Moon', true]],
    };
  },
  /** The hours in which a photo leaves Voyager 1, flies and gets here: by the seconds of the film, or as long as they are. Or all those who could send it, one after the other. */
  postcard() {
    const { film, flight, way } = state.postcard,
      { ms, trip, last } = flight;
    if (way === 'live')
      return {
        fixed: [0, film.long * (narrow() ? 1.12 : 1.08)],
        clock: { full: u => clock.full(ms + u * 1000) },
        ticks: [[0, sent() ? 'Sent' : 'Now', true], [WHOLE, 'All sent'], [trip, 'First dot', true], [last, 'All here', true]].map(([t, name, ...more]) => [t, narrow() || !t ? name : `${name}, ${clock.time(ms + t * 1000)}`, ...more]),
      };
    if (way === 'long') {
      const { LONG = {} } = known.about?.postcard ?? {};
      return {
        fixed: [0, film.long * (narrow() ? 1.1 : 1.05)],
        clock: { full: u => LONG[SENDERS[Math.round(film.at(u))].key]?.line ?? '' },
        ticks: SENDERS.map(({ key }, i) => [film.when(i), LONG[key]?.tick ?? '', ['psyche', 'jupiter', 'today', 'mariner'].includes(key)]),
      };
    }
    return {
      fixed: [0, film.long * (narrow() ? 1.1 : 1.05)],
      clock: { full: u => `${sinceIt(film.at(u))} after the first dot has left` },
      ticks: [[0, 'First dot leaves'], [film.when(LINE), '40 s'], [film.when(3600), '1 h'], [film.when(WHOLE), 'All sent', true], [film.when(16 * 3600), '16 h'], [film.when(flight.trip), 'First dot', true], [film.when(flight.last), 'All here', true]],
    };
  },
  /** The seconds of the film about who could have found us, with the months of its year. */
  spotted: () => spottedStrip(),
  /** The seconds of the film about every full Moon of a life. */
  fulls: () => fullsStrip(),
  /** The way out from a photo and back to it, by the seconds of the film. */
  outward() {
    const { film } = state.outward;
    return {
      fixed: [0, film.long * (narrow() ? 1.1 : 1.05)],
      clock: { full: u => `${farAway(awayAt(film.at(u)))} away` },
      ticks: [...film.stages.filter(s => s.tick).map(s => [s.at, s.tick, ['you', 'moon', 'galaxy', 'edge'].includes(s.key)]), [film.home, 'You', true]],
    };
  },
  /** For how long both have looked. Ten times as long is always equally wide, or the first second would be nothing next to the hours. */
  eyes() {
    const { took } = SIGHTS[state.eyes.key],
      end = Math.log10(took);
    return {
      fixed: [Math.log10(BLINK), end + (narrow() ? 0.9 : 0.35)],
      clock: { full: at => lookedFor(Math.min(took, 10 ** at)) },
      ticks: [
        ...[[BLINK, '0.001 s'], [KEEPS, '0.1 s', true], [1, '1 s'], [10, '10 s'], [60, '1 min'], [600, '10 min'], [3600, '1 h'], [36000, '10 h']].filter(([s]) => took / s > 2.5).map(([s, ...tick]) => [Math.log10(s), ...tick]),
        [end, lookedFor(took).replace(' hours', ' h').replace(' minutes', ' min'), true],
      ],
    };
  },
  /** The light of a star that explodes, from its first day until it is gone, with the first weeks drawn as wide as later years. The sticks are what people wrote down at the time. */
  burst(now) {
    const w = state.burst;
    if (w.all) return SHOW.overhead(now);
    const { b, key, seen } = w,
      most = Math.min(burstMag(b, b.rest), b.best) - 0.3,
      level = mag => clamp((FAINTEST + 0.4 - mag) / (FAINTEST + 0.4 - most), 0.015, 1),
      days = [1, 3, 10, 30, 100, 200, 365.25, 730.5, 1095.75, 1826.25, 2922].filter(d => d > b.last / 400 && d < b.last * 0.97),
      name = d => (d < 360 ? `Day ${d}` : d < 366 ? 'A year' : `${Math.round(d / 365.25)} years`);
    return {
      fixed: [0, 1],
      clock: { full: share => (seen ? dateOf(w, msOf(w, ageFor(b, share))) : `Day ${num(Math.max(1, Math.round(ageFor(b, share))))}`) },
      ticks: [...(seen ? [] : [[0, 'It explodes', true]]), ...days.map(d => [shareOf(b, d), name(d)])],
      light: { at: share => level(burstMag(b, ageFor(b, share))), color: AMBER },
      bars: (NOTES[key] ?? []).map(([ms, mag]) => [shareOf(b, (ms - b.zero) / DAY), level(mag)]).map(([at, v]) => ({ from: at - 0.0012, to: at + 0.0012, v, color: PLAIN })),
    };
  },
  /** From one noon to the next, with how much of the Earth lies between the visitor and the Sun. For all that doesn't come from there, just when it is dark. */
  through(now) {
    const { key, place, noon } = state.through,
      [from, to] = [noon, noon + DAY];
    if (key !== 'sun' && key !== 'all') return { span: [-6 * HOUR, 18 * HOUR], bands: nightBands(now - 6 * HOUR, now + 18 * HOUR).map(b => ({ ...b, color: NIGHT, h: 14 })) };
    return { fixed: [from, to], ticks: ticksOf(from, to), light: { ...sampled(from, to, t => (wayThrough(standsAt(place, t).el)?.long ?? 0) / (2 * SHELLS.crust), 300), color: AMBER } };
  },
  /** When it is day, and in the night when the Moon is up, or the second sun of Alpha Centauri. In a film, how high it stands. */
  suns(now) {
    const { key, warm, film, base } = state.suns,
      { place } = state;
    if (film) return { fixed: [film.from, film.to], ticks: ticksOf(film.from, film.to), light: { ...sampled(film.from, film.to, t => clamp(0.5 + standsAt(place, t).el / 90), 300), color: AMBER } };
    const span = [-6 * HOUR, 18 * HOUR],
      later = Math.abs(base - now) > 17 * HOUR, // than today
      [from, to] = span.map(t => t + (later ? base : now));
    return { ...(later ? { fixed: [from, to] } : { span }), bands: (key === 'hole' ? [] : sunnyHours(key, warm, place, from, to)).map(b => ({ ...b, color: AMBER, h: 14 })) };
  },
  out(now) {
    const { replay } = state,
      color = k => (k.kp >= 5 ? RED : k.ahead ? FAINT : PLAIN);
    return {
      span: replay ? [replay.from - now, replay.to - now] : [-7 * DAY, 4 * DAY],
      bars: (state.live.kp ?? []).map(k => ({ from: k.t, to: k.t + 3 * HOUR, v: k.kp / 9, color: color(k) })),
      marks: scene.weather.storms
        .filter(s => s.earth)
        .map((s, i) => ({ t: s.start, to: s.arrives, color: RED, up: 15 + (i % 3) * 8 })),
    };
  },
  /** Years instead of days: how near the nearest star is, from long ago to long from now. */
  stars: () => ({
    fixed: [-1e5, 1e5],
    clock: { full: age },
    ticks: [-1e5, -75e3, -5e4, -25e3, 0, 25e3, 5e4, 75e3, 1e5].map(y => [y, age(y).replace(/^In (.+) years$/, '+$1').replace(/^(.+) years ago$/, '−$1').replace('Now', 'now')]),
    bars: nearness().map(b => ({ ...b, color: FAINT })),
  }),
  /** From someone's birthday until now, with a stick for each star that the light of that day has passed. */
  light() {
    const { born } = state,
      { ms, whole, own } = born,
      found = starsOf(born),
      { stars } = scene.sky,
      step = [1 / 52, 1 / 12, 0.25, 1, 2, 5, 10, 20, 25, 50].find(s => whole / s <= 8),
      year = by => String(new Date(ms + by * YEAR).getUTCFullYear()),
      name = by => (own ? (by < 1 ? `${Math.round(by * (step < 1 / 12 ? 52 : 12))} ${step < 1 / 12 ? 'wk' : 'mo'}` : `${Math.round(by)}`) : year(by)),
      stick = (s, color) => ({ from: ms + s.ly * YEAR, to: ms + s.ly * YEAR, v: clamp((7 - s.mag) / 8, 0.12, 1), color });
    return {
      fixed: [ms, ms + whole * YEAR],
      clock: { full: at => clock.month(at) },
      ticks: [[ms, own ? 'Born' : year(0)], ...Array.from({ length: Math.floor(whole / step) }, (_, n) => [ms + (n + 1) * step * YEAR, name((n + 1) * step)])],
      bars: found ? [...stars.filter(s => s.ly && s.ly <= whole && s.mag <= 6.5).map(s => stick(s, FAINT)), ...found.passed.map(i => stick(stars[i], '#fff'))] : [],
    };
  },
  /** From that day until now: how fast the Earth flew, faster and slower every year. Around the Sun, the last time around. */
  way(now) {
    const { born } = state,
      { way, own, day, ms } = born,
      from = startsAt(),
      v = AGAINST[way.against],
      { least, most } = pacesOf(now, v),
      room = (most - least) * 0.25,
      years = (now - from) / YEAR,
      step = [1, 2, 5, 10, 20, 25, 50].find(s => years / s <= 8) ?? 50,
      first = own ? 'Born' : String(new Date(ms).getUTCFullYear());
    return {
      fixed: [from, now],
      clock: { full: at => clock.month(at) },
      ticks:
        way.against === 'sun' || years < 2
          ? ticksOf(from, now)
          : [[from, first, true], ...birthdaysOf(day, ms, now).filter(([age]) => age % step === 0).map(([age, at]) => [at, own ? `${age}` : String(new Date(at).getUTCFullYear())])],
      light: { at: at => (len(moving(at, v)) - least + room) / (most - least + 1.6 * room), color: '#b7deff' },
    };
  },
  /** One night, from an hour before it gets dark until an hour after. */
  night() {
    const { start, end } = state.born?.there ? state.born.dark : state.shower.dark;
    return { fixed: [start - 1.2 * HOUR, end + 1.2 * HOUR], bands: [{ from: start, to: end, color: NIGHT, h: 7 }] };
  },
  /** Planets of other stars, by the year in which they were found, and in the colors of how. */
  worlds() {
    const found = byYear(),
      most = Math.max(1, ...found.map(({ ways }) => Object.values(ways).reduce((a, b) => a + b, 0)));
    return {
      fixed: [1991, thisYear()],
      clock: { full: year => String(Math.floor(year)) },
      ticks: [1995, 2000, 2005, 2010, 2015, 2020, 2025].map(year => [year, String(year)]),
      bars: found.flatMap(({ year, ways }) => {
        let base = 0;
        return Object.entries(WAYS).flatMap(([key, { color }]) => {
          if (!ways[key]) return [];
          const v = Math.max(ways[key] / most, 0.02),
            bar = { from: year, to: year + 1, base, v, color: `rgb(${color.map(c => Math.round(c * 255))})` };
          base += v;
          return [bar];
        });
      }),
    };
  },
  /** Asteroids, by the year in which they were found. The years until 1990 are drawn closer together: there is little to see. */
  rocks() {
    const found = rocksByYear(),
      most = Math.max(1, ...found.map(({ n }) => n)),
      at = year => Math.min(1, bent(Date.UTC(year, 0, 1)));
    return {
      fixed: [0, 1],
      clock: { full: at => String(new Date(unbent(at)).getUTCFullYear()) },
      ticks: [1801, 1850, 1900, 1950, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025].map(year => [at(year), String(year)]),
      bars: found.filter(({ n }) => n).map(({ year, n }) => ({ from: at(year), to: at(year + 1), v: Math.max(n / most, 0.03), color: PLAIN })),
    };
  },
  /** These weeks, with a stick for each asteroid that passes. The closer it comes, the higher. Those inside the path of the Moon are bright. */
  flybys() {
    const { since, until, now } = passing.data,
      wide = (until - since) / 330;
    return {
      fixed: [since, until],
      ticks: ticksOf(since, until),
      bars: [...now].sort((a, b) => b.km - a.km).map(p => ({ from: p.at - wide / 2, to: p.at + wide / 2, v: clamp(1 - Math.log(p.km / 3e4) / Math.log(145), 0.06, 1), color: p.km < LUNAR ? ORANGE : FAINT })),
    };
  },
  /** One pass: how close it is, from when it comes into the picture until it leaves. */
  flyby() {
    const { pass, kind, from, to } = state.flybys,
      room = kind === 'hit' ? 0 : (to - from) * 0.03,
      [first, last] = spanOf(pass),
      near = Math.log(Math.min(pass.km, ...(pass.near ?? []).map(([, km]) => km))),
      far = Math.log(Math.max(len(placeAt(pass, from)), len(placeAt(pass, to)))) + 0.2;
    return {
      fixed: [Math.max(first, from - room), Math.min(last, to + room)],
      ticks: ticksOf(from, to),
      light: { at: t => clamp((far - Math.log(len(placeAt(pass, clamp(t, first, last))))) / (far - near), 0, 1), color: ORANGE },
    };
  },
  /** Thirty years of comets, and the next ones, with a stick for each: the brighter it gets, the higher. The great ones are the color of ice. */
  comets() {
    const [from, to] = yearsShown(),
      wide = (to - from) / 420;
    return {
      fixed: [from, to],
      ticks: ticksOf(from, to),
      bars: byDay().map(({ ms, mag, great }) => ({ from: ms - wide / 2, to: ms + wide / 2, v: clamp((12 - mag) / 14, 0.05, 1), color: great ? ICE : FAINT })),
    };
  },
  /** One of them: how bright it is, as seen from the Earth. */
  comet() {
    const { comet, from, to } = state.comets,
      mags = sampled(from, to, ms => (ms > comet.gone ? Infinity : magAt(comet, ms))),
      there = mags.all.filter(Number.isFinite),
      [best, worst] = [Math.min(...there), Math.max(...there)];
    return {
      fixed: [from, to],
      ticks: ticksOf(from, to),
      light: { at: ms => (mags.at(ms) === Infinity ? 0 : 0.04 + 0.96 * ((worst - mags.at(ms)) / (worst - best || 1)) ** 1.6), color: ICE },
    };
  },
  /** One of them in the sky over a place: a bar for each night, the higher, the better it can be seen. */
  nights() {
    const { nights } = state.comets,
      best = Math.min(...nights.map(n => n.worth)),
      [first, last] = [nights[0].noon, nights.at(-1).noon + DAY];
    return {
      fixed: [first, last],
      ticks: ticksOf(first, last),
      bars: nights.map(({ noon, worth }) => ({ from: noon + 0.14 * DAY, to: noon + 0.86 * DAY, v: clamp(1 - (worth - best) / 9, 0.05, 1), color: ICE })),
    };
  },
  /** How bright a small world looks from the Earth as it turns. */
  small() {
    const { from, to, at } = lightNow();
    return { fixed: [from, to], ticks: ticksOf(from, to), light: { at, color: AMBER } };
  },
  /** The three from other stars: how close to the Sun the closest of them is. */
  visitors() {
    const { from, to, tour } = state.comets,
      far = sampled(from, to, ms => Math.min(...tour.map(c => len(stateOf(c, ms).slice(0, 3)))) / AU);
    return { fixed: [from, to], ticks: ticksOf(from, to), light: { at: ms => clamp(1 - Math.log(far.at(ms) / 0.25) / Math.log(60), 0.02, 1), color: ICE } };
  },
  /** The light of another star, and how it dims whenever one of its planets passes in front of it. Or, if none does, how the star sways. */
  system() {
    const s = systemHere(),
      [from, to] = state.exo.page,
      passing = s.planets.filter(p => p.crosses && p.passes !== null),
      deepest = Math.max(...passing.map(share)),
      most = s.planets.reduce((sum, p) => sum + Math.abs(comingMost(p)), 0) || 1;
    return {
      fixed: [from, to],
      ticks: ticksOf(from, to),
      light: passing.length
        ? { dips: passing.flatMap(p => crossings(p, from - crossingTime(p), to + crossingTime(p)).map(t => ({ t, wide: crossingTime(p), deep: 0.28 + 0.72 * (share(p) / deepest) ** 2, name: p.letter }))).sort((a, b) => a.t - b.t) }
        : { at: t => 0.5 + (0.5 * comingAt(s, t)) / most, color: '#ffb02e' },
    };
  },
  /** The light of its star while one planet passes, as a telescope would see it. */
  crossing() {
    const { p, from, to, most } = state.exo.crossing;
    return { fixed: [from, to], light: { at: t => 1 - dimmed(p, t) / most, until: true } };
  },
  /** A rocket on its way up, for as long as the film of it takes: how high it is, and what happens when. */
  ride() {
    const { film, flight, moments } = state.ride,
      { climb, end } = flight,
      top = climb.height(end),
      after = at => Math.round(film.when(at / 1000));
    return {
      fixed: [0, film.takes * 1000],
      clock: { full: at => `${Math.abs(after(at))} seconds ${after(at) < 0 ? 'before' : 'after'} liftoff` },
      ticks: moments.filter(m => m.short).map(m => [film.seen(m.t) * 1000, m.short]),
      light: { at: at => Math.sqrt(clamp(climb.height(film.when(at / 1000)) / top, 0, 1)), color: ORANGE },
    };
  },
  /** How far away from a black hole we are, from far on the left to close on the right, and how fast time goes there. */
  hole: () => ({
    fixed: NEARBY.map(r => -Math.log(r)).sort((a, b) => a - b),
    clock: { full: at => `${roughly(Math.exp(-at))} radii from its middle` },
    ticks: [[100, '100 radii'], [30, '30'], [10, '10'], [LAST_ORBIT, 'Last orbit'], [LIGHT_RING, 'Ring of light']].map(([r, name]) => [-Math.log(r), name]),
    light: { at: at => paceAt(Math.exp(-at)), color: ORANGE },
  }),
  /** The way in, for as long as the film of it takes: how fast the watch of whoever falls seems to go, seen from far away. */
  fall() {
    const slow = r => {
      const { energy, speed } = falling(r, FROM);
      return r > 1 ? (1 - 1 / r) / (energy + speed) : 0;
    };
    return {
      fixed: [0, TAKES * 1000],
      clock: { full: at => `${roughly(filmAt(at / 1000))} radii from its middle` },
      ticks: known.about.holes.FALL.filter(([, name]) => name).map(([r, name]) => [filmTo(r) * 1000, name, r === 1]),
      light: { at: at => slow(filmAt(at / 1000)), color: ORANGE },
    };
  },
  /** How far away from home we look at the galaxies, on the map or in the film: a step to the right is so many times as far. */
  galaxies() {
    const film = state.galaxies.view === 'zoom',
      ticks = film ? known.about.galaxies.ZOOM.filter(([, , name]) => name).map(([, km, name]) => [km, name]) : [[1e5, '100,000 light-years'], [1e6, '1 million'], [1e7, '10 million'], [1e8, '100 million'], [1e9, '1 billion'], [1e10, '10 billion']].map(([ly, name]) => [ly * LY, name]);
    return { fixed: stripOf(), clock: { full: at => `${howFar(10 ** at)} away` }, ticks: ticks.map(([km, name]) => [Math.log10(km), name]) };
  },
  /** From before two galaxies met until they are one: how close they are to each other. */
  crash() {
    const { it } = state.crash,
      [from, to] = [it.way.from, it.until],
      far = Math.max(...Array.from({ length: 60 }, (_, i) => it.apart(from + ((to - from) * i) / 59))),
      ages = ((to - from) * it.years) / 1e6,
      step = [10, 20, 50, 100, 200, 500, 1000, 2000].find(n => ages / n <= 7) ?? 5000,
      first = Math.ceil((from * it.years) / 1e6 / step),
      ticks = Array.from({ length: 12 }, (_, i) => (first + i) * step).filter(n => n && (n * 1e6) / it.years < to);
    return {
      fixed: [from, to],
      clock: { full: at => ageOf(at * it.years, it.p) },
      ticks: [...ticks.map(n => [(n * 1e6) / it.years, `${n < 0 ? '−' : '+'}${Math.abs(n) < 1000 ? `${Math.abs(n)} million` : `${Math.abs(n) / 1000} billion`}`]), [0, it.p.own ? 'Closest' : 'Today', true]].sort((a, b) => a[0] - b[0]),
      light: { at: at => 0.04 + 0.92 * (1 - it.apart(at) / far) ** 1.5, color: '#ffc08a' },
    };
  },
  jump: stripOfJump,
  mine: stripOfMine,
  /**
   * How high the Sun stands over words on the Moon for the coming weeks, with the nights on which to look up. In the film, how many of them are in the light.
   * From the visitor's city, the hours of one night, with the Moon above the horizon.
   */
  words(now) {
    const { key, how, film, base } = state.words;
    if (film) return { fixed: [film.from, film.to], ticks: ticksOf(film.from, film.to), light: { ...sampled(film.from, film.to, t => clamp((t - film.first) / (film.last - film.first)), 300), color: AMBER } };
    if (how === 'far') {
      const [from, to] = [base - AROUND, base + AROUND];
      return { fixed: [from, to], bands: [...upBetween('moon', state.place, from, to).map(b => ({ ...b, color: AMBER, h: 3 })), ...nightBands(from, to).map(b => ({ ...b, color: NIGHT, h: 14 }))] };
    }
    const [from, to] = [now - DAY, Math.max(now + 32 * DAY, base + 2 * DAY)];
    return {
      fixed: [from, to],
      ticks: ticksOf(from, to),
      light: { ...sampled(from, to, t => clamp(sunOver('moon', PLACES[key], t) / 70), 300), color: AMBER },
      bands: nightsOf().map(({ ms }) => ({ from: ms - 4 * HOUR, to: ms + 4 * HOUR, color: PLAIN, h: 18 })),
    };
  },
  /** The wave as it went through the visitor's city, up and down, and how long before and after its strongest moment there. */
  ripples() {
    const { from, to, felt, through } = state.ripples,
      every = [5, 10, 20, 50, 100].find(ms => (to - from) / ms <= 9) ?? 100,
      ticks = [[through.ms, state.place.name, true]];
    for (let n = Math.ceil((from - through.ms) / every); n * every < to - through.ms; n++) if (n) ticks.push([through.ms + n * every, `${n < 0 ? '−' : '+'}${(Math.abs(n) * every) / 1000} s`]);
    return { fixed: [from, to], clock: { full: () => rippleClock()?.text ?? '' }, ticks, light: { at: ms => 0.5 + 0.5 * felt[clamp(Math.round(((ms - from) / (to - from)) * (felt.length - 1)), 0, felt.length - 1)], color: AMBER } };
  },
  /** How high the snowball is, from the throw to where it ends, or how far from the Sun once the Earth has let go of it. */
  toss() {
    const { path } = state.toss,
      [from, to] = [path.ms, path.ms + path.seconds * 1000],
      most = path.sun ? Math.min(path.highest, 45 * AU) : path.top;
    return { fixed: [from, to], ticks: ticksOf(from, to), light: { ...sampled(from, to, ms => clamp(path.sun ? len(fromSun(path, (ms - from) / 1000)) / most : heightAt(path, (ms - from) / 1000) / most), 300), color: PLAIN } };
  },
  slice: () => ({ fixed: stripOf(), clock: { full: at => `${Math.round(at)}` }, ticks: [[-500, '500 million light-years south'], [0, 'Us'], [500, '500'], [1000, '1,000'], [1500, '1,500'], [2000, '2,000 million north']] }),
  sky: () => ({
    span: [-2 * DAY, 5 * DAY],
    bands: (state.data.telescopes?.webb ?? []).map(v => ({
      from: v.start,
      to: v.end,
      gap: 1,
      h: 13,
      color: WEBB[v.category] ?? AMBER,
    })),
  }),
};
/** Something that takes a while to work out, at many moments in advance. */
function sampled(from, to, value, many = 900) {
  const all = Array.from({ length: many + 1 }, (_, i) => value(from + ((to - from) * i) / many));
  return { all, at: ms => all[clamp(Math.round(((ms - from) / (to - from)) * many), 0, many)] };
}
const comingMost = p => wobbleOf(p) * (1 + p.ecc);
/** Times or dates for a strip that may be a few hours long, or a thousand years: at most some eight of them. */
function ticksOf(from, to) {
  const days = (to - from) / DAY;
  if (days < 8) {
    const hours = days < 0.03 ? 1 / 12 : days < 0.08 ? 1 / 4 : days < 0.18 ? 1 / 2 : days < 0.4 ? 1 : days < 1 ? 3 : days < 2.4 ? 6 : 24,
      first = new Date(from).setHours(0, 0, 0, 0);
    return Array.from({ length: (9 * 24) / hours }, (_, i) => first + i * hours * HOUR)
      .filter(t => t > from && t < to)
      .map(t => [t, hours === 24 ? clock.date(t).split(',')[0] : clock.time(t).replace(':00', '')]);
  }
  const at = new Date(from),
    [y, m] = [at.getFullYear(), at.getMonth()],
    out = [];
  if (days < 100) {
    const step = [1, 2, 5, 10, 15].find(n => days / n <= 9) ?? 15;
    for (let i = 0; i < 6; i++) for (let d = 1; d <= 31 - step / 2; d += step) out.push(new Date(y, m + i, d));
    return out.map(d => [+d, clock.short(+d)]).filter(([t]) => t > from && t < to);
  }
  if (days < 1300) {
    const step = days < 330 ? 1 : days < 700 ? 3 : 6;
    for (let i = 0; i < 60; i += step) out.push(new Date(y, i, 1));
    return out.map(d => [+d, clock.month(+d).replace(/^(\p{L}{3})\p{L}+/u, '$1')]).filter(([t]) => t > from && t < to);
  }
  const years = days / 365.25,
    step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 1e4, 2e4, 5e4].find(n => years / n <= 8) ?? 5e4;
  for (let year = Math.ceil(y / step) * step; year <= y + years + 1; year += step) {
    const d = new Date(2000, 0, 1);
    d.setFullYear(year);
    out.push(d);
  }
  return out.map(d => [+d, num(d.getFullYear()).replace(/^(\d),(\d{3})$/, '$1$2')]).filter(([t]) => t > from && t < to);
}
export function useStrip(s) {
  strip = s;
  onChange(update);
}
/** Redraw only when something on it could have changed. */
export function update() {
  if (!strip || !state.place) return;
  const { view, place, passes, replay, eclipse, shake, days, live, data, shower, born, pick, exo, rocks, flybys, comets, small, hole, galaxies, crash, jump, mine, words, ripples, toss, ride, swap, suns, elsewhere, through, life, rings, lights, burst, umbra, boost, eyes, sunless, loose, aboard, postcard, outward, spotted, fulls } = state,
    turning = small?.world && lightNow(),
    special = ride && !ride.waiting ? 'ride' : hole && !hole.waiting ? (hole.view === 'fall' ? 'fall' : 'hole') : galaxies && !galaxies.waiting ? (galaxies.view === 'slice' ? 'slice' : 'galaxies') : crash && !crash.waiting ? 'crash' : jump ? 'jump' : mine?.phase === 'found' ? 'mine' : words ? 'words' : ripples && !ripples.waiting ? 'ripples' : toss ? 'toss' : rocks ? 'rocks' : flybys && !flybys.waiting ? (flybys.pass ? 'flyby' : 'flybys') : comets && !comets.waiting ? (comets.view === 'home' ? 'nights' : comets.comet ? 'comet' : comets.what === 'visitors' ? 'visitors' : 'comets') : exo ? (exo.what === 'all' ? 'worlds' : exo.crossing ? 'crossing' : 'system') : turning ? 'small' : swap && view === 'ground' ? 'swap' : suns && view === 'ground' ? 'suns' : elsewhere && elsewhere.key !== 'home' && view === 'ground' ? 'elsewhere' : through && view === 'ground' ? 'through' : life?.lay && (life.view === 'tonight' ? view === 'ground' && life.base : view === 'stars' && pick?.life !== undefined) ? 'life' : rings && pick?.rings ? 'rings' : lights && pick?.lights !== undefined ? 'lights' : burst && !burst.waiting && pick?.burst !== undefined ? 'burst' : umbra && pick?.umbra !== undefined ? 'umbra' : boost && pick?.boost !== undefined ? 'boost' : eyes && pick?.eyes !== undefined ? 'eyes' : sunless && pick?.sunless !== undefined ? 'sunless' : loose && pick?.loose !== undefined ? 'loose' : aboard && !aboard.waiting && pick?.aboard !== undefined ? 'aboard' : postcard && !postcard.waiting && pick?.postcard !== undefined ? 'postcard' : outward && !outward.waiting && pick?.outward !== undefined ? 'outward' : spotted && !spotted.waiting && pick?.spotted !== undefined ? 'spotted' : fulls && !fulls.waiting && !fulls.under && pick?.fulls !== undefined ? 'fulls' : eclipse ? 'eclipse' : shake ? 'shake' : days ? 'days' : pick?.born === 'light' ? 'light' : pick?.born === 'way' && born.way ? 'way' : view === 'ground' && (born?.there || shower) ? 'night' : null,
    key = [
      view,
      place.name,
      passes?.length,
      !!replay,
      eclipse?.e.key,
      eclipse?.stand?.name,
      shake?.q.id,
      shake?.cut,
      days?.c.id,
      special,
      born?.ms,
      born?.way?.against,
      shower?.pick,
      exo?.what.key ?? exo?.what,
      exo && onlyNow(),
      exo?.page?.[0],
      exo?.crossing?.from,
      !!known.worlds,
      !!files.about,
      flybys?.what,
      passing.data?.at,
      comets?.what,
      comets?.from,
      comets?.to,
      special === 'comets' && byDay().length,
      turning && small.key + turning.from,
      galaxies?.view === 'zoom',
      crash && [crash.p?.key, crash.what].join('/'),
      jump && [jump.what, jump.home].join('/'),
      mine && [mine.phase, mine.way, mine.n].join('/'),
      words && [words.key, words.how, words.base, words.film?.from].join('/'),
      ripples?.e?.name,
      toss && [toss.path.ms, toss.path.speed, toss.path.az, toss.path.el].join('/'),
      swap && [swap.key, swap.how, swap.base, swap.film?.from].join('/'),
      suns && [suns.key, suns.warm, suns.base, suns.film?.from].join('/'),
      elsewhere && [elsewhere.key, !!elsewhere.speeds, !!elsewhere.field, elsewhere.base, elsewhere.film?.from].join('/'),
      through && [through.key, through.noon].join('/'),
      life && [life.n, life.view === 'tonight' && life.base].join('/'),
      rings && [rings.kind, rings.base, rings.film?.kind, rings.film?.from].join('/'),
      lights && [lights.place.name, lights.base, lights.film?.from].join('/'),
      burst && [burst.key, burst.place?.name, burst.base, !!burst.waiting].join('/'),
      umbra && [umbra.place.name, umbra.night.mid, umbra.ride?.high].join('/'),
      boost && [boost.dir, boost.age, boost.out, scene.boost.ready].join('/'),
      eyes?.key,
      sunless && [sunless.way, sunless.off, sunless.place.name].join('/'),
      loose && [loose.way, loose.off, loose.place.name, loose.looking, !!loose.air].join('/'),
      aboard && !aboard.waiting && `aboard/${aboard.place.name}`,
      postcard && !postcard.waiting && `postcard/${postcard.way}/${postcard.flight.ms}/${!!sent()}/${!!known.about?.postcard}`,
      outward && !outward.waiting && `outward/${outward.start}/${outward.shape}`,
      spotted && !spotted.waiting && `spotted/${spotted.from}/${spotted.place.name}/${spotted.star.key}`,
      fulls && !fulls.waiting && `fulls/${fulls.from}/${fulls.place.name}`,
      ride && ride.slug + ride.at,
      live.kp?.length,
      scene.weather.storms.length,
      !!data.telescopes,
      !!known.moves,
      Math.floor(Date.now() / 6e5),
    ].join();
  if (key === drawn) return;
  drawn = key;
  strip.set({ clock, ...SHOW[special ?? view](Date.now()) });
}
export const redraw = () => {
  drawn = '';
  update();
};
