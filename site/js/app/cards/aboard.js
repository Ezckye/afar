// What the card, the big sentence and the bar over the foot of the picture say about standing on Apophis while the Earth passes.
import { scene, state } from '../state.js';
import { clock, time } from '../time.js';
import { known } from '../know.js';
import { HOUR, MOON_WIDE, aboardWhat, crosses, from, litAt, overCity, shineAt, speedPast, wideFrom } from '../../aboard.js';
import { closestToMoon } from '../../flybys.js';
import { AU, EARTH_R, earth } from '../../astro.js';
import { FULL_MOON } from '../../swap.js';
import { seenWith } from '../../life.js';
import { escapeFrom, pullOf, weightOn } from '../../small.js';
import { PULL } from '../../walk.js';
import { add, angle, clamp, len } from '../../math.js';
import { distance, num } from '../../words.js';
import { button, doors, esc, facts, link, placeForm, soft, story, toExplore } from './parts.js';

const about = () => known.about?.aboard ?? {},
  texts = () => about().ABOARD ?? { text: [], clocks: '', stand: [], back: [], moon: '', changes: '', how: [], from: [] },
  TITLE = 'Stand on Apophis',
  fill = (text = '', values = {}) => text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');

// --- The bar -------------------------------------------------------------------------------------------------------------------------------------
export function aboardBar() {
  const w = state.aboard;
  return scene.calm && !w.waiting ? ['echo', `<div class="speak"><button data-do="aboard:do:next">${w.over ? 'From the start' : 'Next'}</button></div>`] : [];
}

// --- What the sentences leave a gap for ----------------------------------------------------------------------------------------------------------
/** Apophis as people in a city see it: how well at the best moment, and how high it stands at another one. */
function seenFrom({ ride, place }, t, now = t) {
  const seen = about().SEEN;
  if (!seen) return '';
  const { el, sun } = overCity(ride, place, t),
    p = from(ride, t),
    ms = ride.pass.at + t * HOUR,
    at = add(earth(ms), p),
    mag = known.about?.rocks?.brightnessOf(ride.pass.h, len(at) / AU, (len(p) - EARTH_R * clamp(el / 90)) / AU, angle(at, p)),
    how = sun > -1 ? 'day' : sun > -9 ? 'dusk' : mag === undefined ? 'dark' : seenWith(mag);
  return fill(seen[how] ?? seen.binoculars, { high: Math.round(overCity(ride, place, now).el) });
}
/** What this ride has to say that stays the same: how long the Earth is up, and how it passes the Moon. */
const kept = new WeakMap();
function always(ride) {
  if (!kept.has(ride)) {
    const moon = closestToMoon(ride.pass);
    kept.set(ride, { up: Math.round(crosses(ride, 'earth', [8, 33]) - crosses(ride, 'earth', [-8, -2])), after: Math.round((moon.at - ride.pass.at) / HOUR), past: distance(moon.km) });
  }
  return kept.get(ride);
}
function valuesOf(w) {
  const { ride, t, place, stages } = w,
    yours = stages.find(([key]) => key === 'yours')?.[2],
    far = len(from(ride, t)),
    apophis = scene.small.worlds?.get('apophis');
  return {
    ...always(ride),
    city: place.name,
    day: clock.long(ride.pass.at),
    hour: clock.time(ride.pass.at),
    clock: clock.time(yours === undefined ? time.ms : w.stage === 'yours' ? time.ms : ride.pass.at + yours * HOUR),
    seen: yours === undefined ? '' : seenFrom(w, yours, w.stage === 'yours' ? t : yours),
    wide: num(wideFrom(w.stage === 'close' ? ride.pass.km : far) / MOON_WIDE),
    far: distance(ride.pass.km - EARTH_R),
    moons: num(Math.round(shineAt(ride, t) / FULL_MOON / 10) * 10),
    ...(apophis && {
      weigh: `${(weightOn(apophis) * 1000).toFixed(2)} grams`,
      leave: `${(escapeFrom(apophis) * 3.6).toFixed(1)} km/h`,
      more: num(Math.round((PULL * 1000) / ride.pass.km ** 2 / pullOf(apophis).pull / 100) * 100),
    }),
  };
}
export function sayAboard() {
  const w = state.aboard,
    say = about().SAY;
  if (!say || !w || w.waiting) return [`${TITLE}.`, ''];
  const { line, why } = say[w.stage],
    values = valuesOf(w);
  return [fill(line, values), fill(why, values)];
}

// --- The card ------------------------------------------------------------------------------------------------------------------------------------
/** What there is to see, and when. The one that is on the picture now has a dot. */
function stages(w) {
  const see = about().SEE ?? {},
    values = valuesOf(w);
  return `<ul class="rows marked">${w.stages
    .filter(([key]) => see[key])
    .map(([key, , best]) => {
      const [name, text] = see[key].map(s => esc(fill(s, values)));
      return `<li><button data-do="aboard:${aboardWhat({ at: best })}"${key === w.stage ? ' aria-current="true"' : ''}><b>${name}</b><em>${esc(clock.time(w.ride.pass.at + best * HOUR))}</em><span>${text}</span></button></li>`;
    })
    .join('')}</ul>`;
}
/** What the Earth looks like at this moment. */
function hereNow({ ride, t, place }) {
  const far = len(from(ride, t)),
    wide = wideFrom(far),
    { el } = overCity(ride, place, t);
  return facts([
    ['How wide it is', `${wide.toFixed(1)}°`],
    ['Full Moons across', num(wide / MOON_WIDE)],
    ['How far it is', distance(far - EARTH_R)],
    ['It passes at', `${speedPast(ride, t).toFixed(1)} km/s`],
    ['In daylight', `${num(litAt(ride, t) * 100)} % of it`],
    ['Light from it', `${num(shineAt(ride, t))} lux`],
    [esc(place.name), el > 0 ? `You are ${Math.round(el)}° up` : 'Not in its sky'],
  ]);
}
export function aboard() {
  const w = state.aboard,
    t = texts(),
    head = `${toExplore}<h2>${TITLE}</h2>`;
  if (w.waiting) return [TITLE, `${head}${story(...t.text)}`];
  const values = { ...valuesOf(w), before: 324, year: 423 },
    say = list => story(...list.map(text => fill(text, values)));
  return [
    TITLE,
    `${head}${soft(esc(clock.long(time.ms)))}
    ${say([t.text[0], t.clocks, t.text[1]])}
    <h3>The Earth in its sky now</h3>${hereNow(w)}
    <h3>What happens when</h3>${stages(w)}<p style="margin-top:12px">${link('Look for another city', 'place')}</p>${state.editingPlace ? placeForm() : ''}
    ${button('See it pass from outside', 'flyby:99942')}${button('Apophis up close', 'small:apophis', true)}
    <h3>How it would be to stand there</h3>${say(values.weigh ? t.stand : [])}
    <h3>Why the Earth goes back and forth</h3>${say(t.back)}
    <h3>What comes after it</h3>${say([t.moon, t.changes])}
    <h3>How right is this?</h3>${say(t.how)}
    <h3>Where this comes from</h3>${doors(t.from)}`,
  ];
}
