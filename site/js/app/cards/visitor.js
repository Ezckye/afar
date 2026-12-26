// What the card, the big sentence and the bar say about the ride on 3I/ATLAS.
import { scene, state } from '../state.js';
import { time } from '../time.js';
import { known } from '../know.js';
import { stageOf } from '../../visitor.js';
import { doors, rows, story, toExplore } from './parts.js';

const TITLE = 'Ride a comet from another star',
  about = () => known.about?.visitor ?? {};
export const sayVisitor = () => about().SAY?.[stageOf(time.ms)] ?? [`${TITLE}.`, ''];
export function visitorBar() {
  const { STOPS } = about(),
    v = state.visitor;
  if (!STOPS) return [];
  const list = Object.entries(STOPS).map(([key, [name, when]]) => [key, name, when, v.stop === key && !time.rate]);
  if (!scene.calm) list.unshift(['play', time.rate ? 'Stop' : 'Play', 'Three years', !!time.rate]);
  return ['echo', `<div class="picks calls" role="group" aria-label="When">${list.map(([what, name, more, on]) => `<button data-do="visitor:${what}" aria-pressed="${on}"><b>${name}</b>${more}</button>`).join('')}</div>`];
}
export function visitor() {
  const { VISITOR: t } = about(),
    head = `${toExplore}<h2>${TITLE}</h2>`;
  if (!t) return [TITLE, head];
  return [TITLE, `${head}${story(...t.text)}<h3>${t.how.head}</h3>${story(...t.how.text)}<h3>More of this</h3>${rows(t.more.map(([to, name, text]) => [`open:${to}`, name, '', text]))}<h3>Where this comes from</h3>${doors(t.from)}`];
}
