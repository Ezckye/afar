// What the card says about the planets of other stars: the map of all of them, one star with its planets, one planet, and a planet that passes
// in front of its sun.
import { state, scene } from '../state.js';
import { time, clock, DAY, HOUR, MIN } from '../time.js';
import { known } from '../know.js';
import { starName } from '../spots.js';
import { countBy, isSystem, onlyNow, planetsIn, thisYear } from '../exo.js';
import { WAYS, dimmed, inZone, likeEarth, nextCrossing, offBy, squeezeOf, wayOf } from '../../exo.js';
import { count, lasting, num, plural, upper } from '../../words.js';
import { esc, soft, story, button, back, toExplore, rows, facts } from './parts.js';

const TITLE = 'Planets of other stars',
  short = ly => (ly && ly < Infinity ? `${ly < 20 ? ly.toFixed(1) : num(+ly.toPrecision(2))} ly` : ''),
  escaped = list => list.filter(f => f && f[1]).map(([what, value]) => [what, esc(value)]);

export function exo({ exo: what }) {
  if (!known.worlds || !known.about) return [TITLE, `<h2>${TITLE}</h2>${soft('Fetching the list of all that are known…')}`];
  if (what === 'all') return map();
  if (state.exo?.crossing) return crossing(state.exo.crossing);
  return isSystem(what) ? system(what) : planet(what);
}

// --- The map -------------------------------------------------------------------------------------------------------------

/** How they were found, in the colors that they have on the map. */
function ways(list) {
  const { WAYS_SAID } = known.about.exo;
  return `<ul class="waves">${Object.entries(WAYS)
    .map(([key, { color }]) => [key, color, list.filter(p => wayOf(p) === key).length])
    .filter(([, , n]) => n)
    .map(([key, color, n]) => `<li style="--wave:rgb(${color.map(c => Math.round(c * 255))})"><i></i><b>${WAYS_SAID[key][0]}</b><em>${num(n)}</em><span>${WAYS_SAID[key][1]}</span></li>`)
    .join('')}</ul>`;
}
/** What is on the map, nearest first: planets, or whole families of them. */
function onIt(list, only) {
  const { exo: about } = known.about,
    far = thing => (thing.system ?? thing).ly || Infinity,
    things = (only === 'full' ? [...new Set(list.map(p => p.system))] : [...list]).sort((a, b) => far(a) - far(b));
  return rows(things.map(thing => [`exo:${thing.key}`, esc(thing.name), short(far(thing)), thing.planets ? familyOf(thing) : esc(about.inShort(thing).replace(WET, ''))]));
}
const WET = ' Water could be liquid there.',
  familyOf = s => `${count(s.planets.length, 'planet')} around ${known.about.exo.sunCalled(s.star)}`;
function map() {
  const { exo: about } = known.about,
    { byKey, systems, planets } = known.worlds,
    only = onlyNow(),
    list = planetsIn(),
    [, title, text] = about.MAPS[only],
    alike = planets.filter(p => p.kind === 'rocky' && !p.doubted).map(p => [p, likeEarth(p)]).sort((a, b) => b[1] - a[1]),
    near = systems.filter(s => s.ly && !s.planets.every(p => p.doubted)).sort((a, b) => a.ly - b.ly),
    top = `${toExplore}<h2>${num(list.length)} ${title}</h2>
    <p>${text}</p>
    ${button(state.exo?.playing ? 'Stop' : 'Watch them being found', 'worlds:find')}
    <h3>Show on the map</h3><div class="checks">${Object.entries(about.MAPS)
      .map(([key, [name]]) => `<label><input type="radio" name="only" data-only="${key}" ${only === key ? 'checked' : ''}>${name}<small>${num(planetsIn(key).length)}</small></label>`)
      .join('')}</div>`,
    end = `<h3>How they were found</h3>${ways(list)}`,
    source = soft(`The list is from the NASA Exoplanet Archive, as of ${clock.long(known.worlds.at)}.`);
  if (only !== 'all') return [TITLE, `${top}<h3>All of these, nearest first</h3>${onIt(list, only)}${end}${source}`];
  return [
    TITLE,
    `${top}
    <h3>Worth the trip</h3>${rows(
      about.TRIPS.filter(([key]) => byKey.has(key)).map(([key, line]) => {
        const thing = byKey.get(key);
        return [`exo:${key}`, esc(thing.name), short((thing.system ?? thing).ly), line];
      }),
    )}
    ${end}${button('See who could find us that way', 'spotted', true)}
    <h3>Most like the Earth</h3>${rows(alike.slice(0, 7).map(([p, x]) => [`exo:${p.key}`, esc(p.name), `${Math.floor(x * 100)}%`, about.inShort(p).replace(WET, '')]))}
    ${soft('Only by its size and the light that it gets, because of most we know no more. Venus would get 77%, and nothing could live there.')}
    <h3>Nearest</h3>${rows(near.slice(0, 7).map(s => [`exo:${s.key}`, esc(s.name), short(s.ly), familyOf(s)]))}
    <h3>Records</h3>${rows(about.records(known.worlds).map(([thing, what, how]) => [`exo:${thing.key}`, what, '', `${esc(thing.name)}. ${how}`]))}
    ${soft('This is not a fair picture of the Galaxy, only of where people have looked. The long finger is the one patch of sky that Kepler stared at for four years. There are probably more planets than stars, and nearly all of them are still unknown.')}
    ${source}`,
  ];
}

// --- One star and its planets ----------------------------------------------------------------------------------------------

const check = (name, on, text) => `<label><input type="checkbox" data-${name} ${on ? 'checked' : ''}>${text}</label>`;
/** A planet in a list of its family. */
export const member = p => [`exo:${p.key}`, esc(p.given ? `${p.name}, ${p.given}` : p.name), p.lost ? '' : known.about.exo.yearly(p.days), esc(known.about.exo.inShort(p))];
function system(s) {
  const { exo: about } = known.about,
    { text, sun, facts: list } = about.describeSystem(s),
    crossing = s.planets.some(p => p.crosses && p.passes !== null),
    own = s.twin >= 0 ? starName(s.twin) : null;
  return [
    s.name,
    `${back()}<h2>${esc(s.name)}</h2>${story(...text)}
    <h3>${s.planets.length === 1 ? 'Its planet' : 'Its planets, and how long a year is there'}</h3>${rows(s.planets.map(member))}
    <h3>In the picture</h3><div class="checks">${check('zone', scene.exo.zone, 'Where water could be liquid')}${squeezeOf(s) < 1 ? check('apart', scene.exo.trueDistances, 'True distances') : ''}</div>
    ${soft(`${squeezeOf(s) < 1 && !scene.exo.trueDistances ? 'The outer planets are drawn closer in than they are, so that all of them fit.' : 'The distances are true.'} The planets themselves are drawn far too large, or nobody would see them.${crossing ? ' The strip of time shows the light of the star as we see it from here. Every dip is a planet that passes in front.' : ' The strip of time shows how the star sways: up when it comes toward us, down when it moves away.'}`)}
    <h3>${s.two ? 'Its suns' : 'Its sun'}</h3>${story(...sun)}
    ${facts(escaped([own && own !== s.name && ['Also called', own], ...list]))}
    ${own ? `${button('The stars around it', `visit:${s.twin}`, true)}${button('See it from Earth', `star:${s.twin}`, true)}` : ''}`,
  ];
}

// --- One planet ------------------------------------------------------------------------------------------------------------

/** "15 hours", "30 minutes": nobody can say to the minute how far off they are. */
const giveOrTake = off => `give or take ${lasting((off > 100 * MIN ? Math.round(off / HOUR) * HOUR : Math.ceil(off / 6e5) * 6e5) / 1000)}`;
/** "Dec 25, 2026, 3:12 PM", and how sure that is. */
function whenItCrosses(p, t) {
  const off = offBy(p, t);
  if (off > p.days * DAY * 0.2) return null;
  return off > 1.5 * DAY ? `${clock.date(t)}, ${giveOrTake(off)}` : off > 20 * MIN ? `${clock.full(t)}, ${giveOrTake(off)}` : clock.full(t);
}
function planet(p) {
  const { exo: about } = known.about,
    { text, found, basis, facts: list } = about.describePlanet(p),
    { system: s } = p,
    { guest, compare } = scene.exo,
    next = nextCrossing(p, Date.now());
  return [
    p.name,
    `${back()}<h2>${esc(p.name)}</h2>${story(...text)}
    ${p.lost ? '' : compare && !guest ? button('Back to the planet', 'worlds:back') : button(s.two ? 'See its suns from there' : 'See its sun from there', 'worlds:sun')}
    ${next !== null ? button(s.two ? 'Watch it cross a sun' : 'Watch it cross its sun', 'worlds:cross') : ''}
    ${button(guest === 'earth' ? 'Take the Earth away' : 'Put the Earth next to it', 'worlds:beside:earth', true)}
    ${p.wide > 5 ? button(guest === 'jupiter' ? 'Take Jupiter away' : 'Put Jupiter next to it', 'worlds:beside:jupiter', true) : ''}
    ${p.kind === 'rocky' && inZone(p) && !p.molten ? `<div class="checks">${check('air', scene.exo.air, 'Show it with air and seas, if it has any')}</div>` : ''}
    <h3>What we know</h3>${facts(escaped([...list, next !== null && ['Next crosses its sun', whenItCrosses(p, next)]]))}
    <h3>How it was found</h3>${story(...found)}
    ${button(s.planets.length === 1 ? 'Its star' : `All ${num(s.planets.length)} planets of this star`, `exo:${s.key}`, true)}
    ${soft(basis)}`,
  ];
}

// --- Crossing its sun ------------------------------------------------------------------------------------------------------

/** "1.3 percent", "84 parts in a million" */
const dimmer = part => known.about.exo.percent(part * 100);
function crossing({ p, middle, lasts, most }) {
  const soon = [1, 2, 3].map(n => middle + n * p.days * DAY).filter(t => t < Date.now() + 40 * 365.25 * DAY);
  return [
    p.name,
    `${back()}<h2>${esc(p.name)} crosses ${p.system.two ? 'one of its suns' : 'its sun'}</h2>
    <p>This is what telescopes look for. From here, nobody sees the planet itself. The star only gets a little dimmer, and after ${lasting(Math.round(lasts / 6e5) * 600)} it is as bright as before.</p>
    <p>That is enough to tell a lot. How often it happens is how long a year is there. How dark it gets shows how large the planet is: this one hides ${dimmer(most)} of the light.${most < 0.5 ? ' And if a little of the light goes through air at the edge of the planet, its color tells what that air is made of.' : ''}</p>
    ${button('Watch it again', 'worlds:again')}
    ${soon.length ? `<h3>Next times</h3>${facts(soon.map(t => [clock.long(t), clock.time(t)]))}${offBy(p, middle) > 20 * MIN ? soft(`${upper(giveOrTake(offBy(p, soon.at(-1))))}.`) : ''}` : ''}
    ${soft('Everything here has its true size, and the strip of time shows how much of the star’s light is left. If someone there looked back at the Sun, the Earth would cross it once a year, for 13 hours, and hide 84 parts in a million of its light.')}`,
  ];
}

// --- One line for the picture ----------------------------------------------------------------------------------------------

export function sayExo(what) {
  if (!known.worlds || !known.about || !state.exo) return '';
  const { exo: about } = known.about,
    { crossing: c, year } = state.exo;
  if (what === 'all') {
    const { planets, stars } = countBy(year);
    if (year >= thisYear() - 0.02) return onlyNow() === 'all' ? `${num(planets)} planets, of ${num(stars)} stars.` : `${num(planets)} ${about.MAPS[onlyNow()][1]}.`;
    const line = about.MILESTONES.filter(([from]) => from <= year).at(-1)?.[1] ?? '';
    return `${planets ? `${plural(planets, 'planet')}. ` : ''}${line}`;
  }
  if (c) {
    const now = dimmed(c.p, time.ms);
    if (c.done) return `${dimmer(c.most)} of the light, gone for ${lasting(Math.round(c.lasts / 6e5) * 600)}.`;
    if (now) return `${dimmer(now)} of the light is gone.`;
    return time.ms < c.middle ? `${c.p.name} is about to pass in front of ${c.p.system.two ? 'one of its suns' : 'its sun'}.` : 'And the star is as bright as before.';
  }
  if (!isSystem(what)) {
    if (scene.exo.guest) return about.nextTo(what, scene.exo.guest);
    if (scene.exo.compare) return about.itsSun(what);
  }
  return about.headline(what);
}
