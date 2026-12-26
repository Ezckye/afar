// What the card, the big sentence and the bar over the foot of the picture say about the famous photos, and about what eyes would see right in front of these things.
import { scene, state } from '../state.js';
import { known } from '../know.js';
import { KEYS, SIGHTS, evenAt, eyesWhat, glimmerAt, longSide, lookedFor, standOff, timesMore } from '../../eyes.js';
import { clamp } from '../../math.js';
import { inWords } from '../../film.js';
import { num, upper } from '../../words.js';
import { button, doors, esc, facts, key as legend, soft, story, toExplore } from './parts.js';

const about = () => known.about?.eyes ?? {},
  texts = () => about().EYES ?? { text: [], closer: [], how: [], from: [] },
  thing = key => about().THINGS?.[key] ?? { it: '', short: '', sees: '', from: [] },
  TITLE = 'With your own eyes',
  fill = (text = '', values = {}) => text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');

/** "1 second", "2.7 seconds", "11 seconds" */
const shortly = s => {
  const n = Number(s.toFixed(s < 5 ? 1 : 0));
  return `${n} second${n === 1 ? '' : 's'}`;
};
/** How far away it is, in light-years: "6,500", "31 million". */
const farOf = key => inWords(SIGHTS[key].ly);
/** How wide the photo would be on our sky, next to the Moon, which is 31 minutes of arc wide. */
function besideMoon(key) {
  const times = 31 / longSide(SIGHTS[key]);
  return times < 1.3 ? 'as wide as the full Moon' : `only 1/${Math.round(times)} as wide as the full Moon`;
}
/** When somebody who comes from the light sees the first of it. */
const glimmer = key => {
  const it = scene.eyes.about(key);
  return it ? lookedFor(glimmerAt(key, it.patch)) : '';
};
const numbers = key => {
  const { it, sees, dots } = thing(key);
  return { it, sees, dots, far: farOf(key), times: num(timesMore(key)), even: shortly(evenAt(key)), took: lookedFor(SIGHTS[key].took), moon: besideMoon(key), glimmer: glimmer(key) };
};

// --- The bar -------------------------------------------------------------------------------------------------------------------------------------
/** What there is to do: for whoever wants less motion, on to the next thing, and to come from the light, or not. */
const waysOf = w => [scene.calm && ['next', w.over ? 'From the start' : 'Next'], ['light', w.light ? 'With eyes used to the dark' : 'Straight from the light']].filter(Boolean);
export function eyesBar() {
  const w = state.eyes;
  return [
    'echo',
    `<div class="speak">${waysOf(w).map(([what, name]) => `<button data-do="eyes:do:${what}">${name}</button>`).join('')}</div>
    <div class="picks calls" role="group" aria-label="Which photo">${KEYS.map(key => `<button data-do="eyes:${eyesWhat({ key, light: w.light }) || key}" aria-pressed="${key === w.key}"><b>${thing(key).short}</b>${lookedFor(SIGHTS[key].took)}</button>`).join('')}</div>`,
  ];
}

// --- The sentence --------------------------------------------------------------------------------------------------------------------------------
export function sayEyes() {
  const w = state.eyes,
    { SAY } = about();
  if (!w || !SAY) return [`${TITLE}.`, ''];
  const { line, why } = SAY[w.stage] ?? SAY[w.light ? 'light' : 'dark'][w.stage] ?? SAY.done,
    values = numbers(w.key);
  return [fill(line, values), fill(why, values)];
}

// --- The card ------------------------------------------------------------------------------------------------------------------------------------
const WIDE = 328,
  AMBER = [1, 0.71, 0.18],
  PALE = [1, 1, 1];
/** How much light each of the two has, on a chart where ten times as much and ten times as long are always equally far. */
function race(w) {
  const { took } = SIGHTS[w.key],
    more = timesMore(w.key),
    [high, foot] = [190, 20],
    [from, to] = [-3, Math.log10(took)],
    // As a share of what an eye has at most.
    eye = s => Math.min(1, s / 0.1),
    hubble = s => s / 0.1 / more,
    [least, most] = [Math.log10(eye(1e-3)) - 0.5, Math.log10(hubble(took)) + 0.3],
    x = s => ((Math.log10(s) - from) / (to - from)) * WIDE,
    y = much => (high - foot) * (1 - clamp((Math.log10(much) - least) / (most - least))),
    at = (s, much) => `${x(s).toFixed(1)} ${y(much).toFixed(1)}`,
    ticks = [[0.1, '0.1 s'], [60, '1 minute'], [3600, '1 hour'], [took, lookedFor(took).replace(' hours', ' h').replace(' minutes', ' min')]].filter(([s]) => s === took || Math.log10(took / s) > 1.2),
    low = Math.max(1e-3, 10 ** least * 0.1 * more); // before that, Hubble has so little that it is under the chart
  return `<svg class="curve" viewBox="0 0 ${WIDE} ${high}" role="img" aria-label="How much light each of them has. An eye has all it ever gets after a tenth of a second. Hubble’s camera has as much after ${shortly(evenAt(w.key))}, and in the end ${num(hubble(took))} times as much.">
    ${ticks.map(([s, name], i) => `<path class="level" d="M${x(s).toFixed(1)} 0V${high - foot}"/><text x="${x(s).toFixed(1)}" y="${high - 4}" text-anchor="${i === ticks.length - 1 ? 'end' : 'middle'}">${name}</text>`).join('')}
    <path class="light" style="stroke:#fff" d="M${at(low, hubble(low))}L${at(took, hubble(took))}"/>
    <path class="light" d="M${at(1e-3, eye(1e-3))}L${at(0.1, 1)}L${at(took, 1)}"/>
    ${w.at ? `<circle class="now" style="fill:#fff" cx="${x(w.at).toFixed(1)}" cy="${y(hubble(w.at)).toFixed(1)}" r="5.5"/><circle class="now" cx="${x(w.at).toFixed(1)}" cy="${y(eye(w.at)).toFixed(1)}" r="5.5"/>` : ''}</svg>${legend([[PALE, 'Hubble'], [AMBER, 'Your eye']])}`;
}
/** Next to what everybody has seen: how bright the nine are up there, each from its mean to its brightest spot. */
const LIKE = [[4e-4, 'Milky Way'], [0.012, 'Ground under a full Moon'], [0.6, 'Street']];
function brightness(w) {
  const row = 21,
    head = 34,
    left = 84,
    [from, to] = [-4.1, 0.75],
    x = b => left + clamp((Math.log10(b) - from) / (to - from)) * (WIDE - left),
    list = KEYS.map(key => ({ key, ...scene.eyes.about(key) })).filter(it => it.mean),
    high = head + list.length * row;
  if (!list.length) return '';
  return `<svg class="curve" viewBox="0 0 ${WIDE} ${high}" role="img" aria-label="How bright the nine are to eyes right in front of them. The Veil Nebula is the faintest, fainter than the Milky Way in our sky. The Pillars of Creation are about as bright as the ground under a full Moon. The middle of the Cat’s Eye Nebula is as bright as a street at night.">
    ${LIKE.map(([b, name], i) => `<path class="level" d="M${x(b).toFixed(1)} ${head - 8}V${high}"/><text x="${x(b).toFixed(1)}" y="${i === 1 ? 10 : 22}" text-anchor="${i === 2 ? 'end' : 'middle'}">${name}</text>`).join('')}
    ${list.map(({ key, mean, patch }, i) => `<text x="0" y="${head + i * row + 12}"${key === w.key ? ' style="fill:#fff"' : ''}>${thing(key).short}</text><path class="light" style="stroke-width:6;stroke-linecap:round${key === w.key ? '' : ';stroke:rgb(255 255 255 / .5)'}" d="M${x(mean).toFixed(1)} ${head + i * row + 8}H${x(Math.max(patch, mean * 1.05)).toFixed(1)}"/>`).join('')}</svg>`;
}
const others = w =>
  `<ul class="rows marked">${KEYS.map(key => `<li><button data-do="eyes:${eyesWhat({ key, light: w.light }) || key}"${key === w.key ? ' aria-current="true"' : ''}><b>${esc(upper(thing(key).it.replace(/^the /, '')))}</b><em>${lookedFor(SIGHTS[key].took)}</em><span>${esc(upper(thing(key).sees))}.</span></button></li>`).join('')}</ul>`;

export function eyes() {
  const w = state.eyes,
    t = texts(),
    it = thing(w.key),
    { photo: id, when, took } = SIGHTS[w.key],
    values = numbers(w.key),
    far = standOff(w.key),
    alone = state.data.photos?.photos.some(p => p.tel === 'h' && p.id === id);
  return [
    TITLE,
    `${toExplore}<h2>${TITLE}</h2>${soft(esc(`In front of ${it.it}`))}
    ${story(...t.text.map(text => fill(text, values)))}
    ${waysOf(w).map(([what, name], i) => button(name, `eyes:do:${what}`, i > 0)).join('')}
    <h3>What you see</h3>${story(it.sees && `${upper(it.sees)}.`, it.more)}
    <h3>The colors of the photo</h3>${story(it.colors)}
    ${facts([
      ['Hubble looked for', lookedFor(took)],
      ['When', when],
      ['You stand', `${far < 10 ? far.toFixed(1) : num(Number(far.toPrecision(2)))} light-years off`],
      ['In our sky', besideMoon(w.key).replace(/^only (\S+) as wide as the full Moon$/, '$1 of the Moon').replace('as wide as the full Moon', 'one Moon wide')],
      it.dots && ['The real photo', `${it.dots} million dots`],
    ])}
    ${it.credit ? `<p class="soft credit">Photo: ${esc(it.credit)}</p>` : ''}${alone ? button('The photo on its own', `photo:h:${id}`, true) : ''}
    <h3>How much light each of them has</h3>${w.film ? race(w) : ''}${story(t.light, fill(t.long, values))}
    <h3>More photos</h3>${others(w)}
    <h3>Why you see no more than that</h3>${story(t.colors, ...t.closer)}
    <h3>Getting used to the dark</h3>${story(fill(t.dark, values))}
    <h3>How bright they are</h3>${brightness(w)}${story(t.bright)}
    <h3>How right is this?</h3>${story(...t.how)}
    ${t.from.length ? `<h3>Where this comes from</h3>${doors([...it.from, ...t.from])}` : ''}`,
  ];
}
