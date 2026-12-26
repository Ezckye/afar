// What the card, the big sentence and the bar say about light that arrives grain by grain.
import { state } from '../state.js';
import { known } from '../know.js';
import { THINGS, TUBES, perSecond } from '../../grains.js';
import { digits } from '../../film.js';
import { doors, rows, story, toExplore } from './parts.js';

const TITLE = 'Light, grain by grain',
  about = () => known.about?.grains ?? {},
  fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? ''),
  round = n => (n < 10 ? String(Number(n.toFixed(1))) : digits(n));
/** So many seconds, in words. */
function gap(s) {
  const [n, unit] = s < 90 ? [s, 'second'] : s < 5400 ? [s / 60, 'minute'] : s < 129600 ? [s / 3600, 'hour'] : s < 6e7 ? [s / 86400, 'day'] : [s / 31557600, 'year'];
  return `${round(n)} ${unit}${round(n) === '1' ? '' : 's'}`;
}
const often = rate => (rate >= 1.5 ? `${round(rate)} a second` : `One every ${gap(1 / rate)}`);

export function sayGrains() {
  const { SAY, NAMES, INTO } = about(),
    g = state.grains;
  if (!SAY || !g) return [`${TITLE}.`, ''];
  const said = g.rate >= 1.5 ? SAY.many : g.rate > 1e-3 ? SAY.few : SAY.never,
    v = { n: round(g.rate), gap: gap(1 / g.rate), it: NAMES[g.thing][1], into: INTO[g.tube][2], how: INTO[g.tube][3] };
  return [fill(said.line, v), fill(said.why, v)];
}
export function grainsBar() {
  const { INTO } = about(),
    g = state.grains;
  if (!INTO) return [];
  return [
    'echo',
    `<div class="picks calls" role="group" aria-label="What catches the light">${[
      ...Object.keys(TUBES).map(key => [`tube:${key}`, INTO[key][0], INTO[key][1], g.tube === key]),
      ['sound', g.loud ? 'Sound off' : 'Sound on', 'A click each', g.loud],
    ].map(([what, name, more, on]) => `<button data-do="grains:${what}" aria-pressed="${on}"><b>${name}</b>${more}</button>`).join('')}</div>`,
  ];
}
export function grains() {
  const { GRAINS: t, NAMES, INTO } = about(),
    head = `${toExplore}<h2>${TITLE}</h2>`,
    g = state.grains;
  if (!t) return [TITLE, head];
  return [
    TITLE,
    `${head}<h3>${NAMES[g.thing][0]}</h3>${story(NAMES[g.thing][2])}
    <h3>What else to look at</h3>${rows(Object.keys(THINGS).filter(key => key !== g.thing).map(key => [`grains:thing:${key}`, NAMES[key][0], '', `${often(perSecond(key, g.tube))} ${INTO[g.tube][2].replace(/,.*/, '')}.`]))}
    <h3>What it is</h3>${story(...t.text)}
    <h3>${t.how.head}</h3>${story(...t.how.text)}
    <h3>More of this</h3>${rows(t.more.map(([to, name, text]) => [`open:${to}`, name, '', text]))}
    <h3>Where this comes from</h3>${doors(t.from)}`,
  ];
}
