// What the card, the big sentence and the bar say about the mirror on the Moon.
import { state } from '../state.js';
import { known } from '../know.js';
import { telescopeFor } from '../../mirror.js';
import { digits } from '../../film.js';
import { button, doors, facts, rows, soft, story, toExplore } from './parts.js';

const TITLE = 'A mirror on the Moon',
  LIGHT = 299792.458,
  about = () => known.about?.mirror ?? {};
function fill(text) {
  const { late } = state.mirror,
    values = { late: late.toFixed(1), half: (late / 2).toFixed(1), wide: Math.round(telescopeFor(0.01, late * LIGHT) / 10) * 10 };
  return text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
}
const canFilm = () => !!navigator.mediaDevices?.getUserMedia;

export function sayMirror() {
  const said = state.mirror && about().SAY?.[state.mirror.says ?? 'idle'];
  return said ? [fill(said.line), fill(said.why)] : [`${TITLE}.`, ''];
}
export const mirrorBar = () => (canFilm() ? ['echo', `<div class="speak">${button(state.mirror.live ? 'Camera off' : 'Use my camera', 'mirror:camera')}</div>`] : []);
export function mirror() {
  const t = about().MIRROR,
    head = `${toExplore}<h2>${TITLE}</h2>`;
  if (!t) return [TITLE, head];
  const { late, live } = state.mirror;
  return [
    TITLE,
    `${head}${story(...t.text)}
    ${canFilm() ? `<p style="margin-top:12px">${button(live ? 'Camera off' : 'Use my camera', 'mirror:camera')}</p>${soft(t.ask)}` : ''}
    ${facts([['Distance now', `${digits((late * LIGHT) / 2)} km`], ['There and back', `${late.toFixed(2)} s`]])}
    <h3>How late you are in other mirrors</h3>${facts(t.others.map(([name, s]) => [name, fill(s)]))}
    <h3>${t.how.head}</h3>${story(...t.how.text.map(fill))}
    <h3>More of this</h3>${rows(t.more.map(([to, name, text]) => [`open:${to}`, name, '', text]))}
    <h3>Where this comes from</h3>${doors(t.from)}`,
  ];
}
