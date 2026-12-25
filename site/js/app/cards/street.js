// The part of the card about a real street under another sky: which picture it is, what else could be over it, and how to line it up. It stands above whatever the page over it has to say.
import { state } from '../state.js';
import { clock } from '../time.js';
import { SKIES, canSee, canTurn, skyNow } from '../street.js';
import { known } from '../know.js';
import { button, doors, esc, link, soft, story } from './parts.js';
import { compassWord, upper } from '../../words.js';
import { seesOf } from '../../street.js';

const touch = matchMedia('(pointer: coarse)').matches,
  here = touch ? 'phone' : 'computer';

/** What the page is called, whatever is over the street. */
export const STREET = 'Over your own street';
/** The way there from a page whose sky can stand over a street. One that needs the day has no use for the Bund at night, so it asks for a photo. */
export const streetDoor = (day = false) => (state.street ? '' : button(day ? 'Over a photo of your street' : STREET, `street:${day ? 'choose' : 'under'}`, true));
const dial = (what, name, says, { min, max, step, value }) =>
  `<label>${name}<output>${says}</output><input type="range" data-street="${what}" min="${min}" max="${max}" step="${step}" value="${value}" style="--at:${(((value - min) / (max - min)) * 100).toFixed(1)}%"></label>`;
/** What is there to be set by hand, for a photo that doesn't say how it was held. */
function dials({ pose }) {
  const [across, tall] = seesOf(pose.wide);
  return `<div class="dials">
    ${dial('az', 'It looks', `${upper(compassWord(pose.az))}, ${Math.round(pose.az)}°`, { min: 0, max: 360, step: 0.5, value: pose.az.toFixed(1) })}
    ${dial('alt', 'Above the horizon', `${Math.round(pose.alt)}°`, { min: -30, max: 70, step: 0.25, value: pose.alt.toFixed(2) })}
    ${dial('wide', 'Across', `${Math.round(across > tall ? across : tall)}°`, { min: 20, max: 110, step: 0.5, value: Math.max(across, tall).toFixed(1) })}
  </div>`;
}
/** What it is that one sees. */
function about(s) {
  const { BUND, CAMERA, PLAIN } = known.about?.street ?? {};
  if (s.phase === 'reading') return soft('Looking for the sky in your photo.');
  if (s.kind === 'camera') return s.phase === 'coming' ? soft('Waiting for your camera.') : CAMERA ? story(...CAMERA, `Nothing that it sees leaves your ${here}.`) : '';
  if (s.kind === 'bund') return BUND ? story(BUND, `Put your own street here. Afar tells the sky from the houses by itself, and the picture stays on your ${here}.`) : '';
  if (s.phase === 'plain') return PLAIN ? story(PLAIN) : '';
  const { place, taken, pose } = s,
    when = taken ? `Taken ${clock.day(taken)}, ${clock.time(taken)}` : '';
  return `${soft(esc([when || 'Your photo', place && `${when ? 'in' : 'from'} ${place.name}`].filter(Boolean).join(' ')) + (pose.known ? `, looking ${compassWord(pose.az)}.` : '.'))}
    ${pose.known ? '' : story('It doesn’t say which way it looks. Drag it sideways to turn the sky behind it.')}`;
}
export function street() {
  const s = state.street;
  if (!s) return '';
  const mine = s.kind !== 'bund',
    camera = canSee() && s.kind !== 'camera';
  return `<section class="street"><h2>${s.kind === 'camera' ? 'Through your camera' : STREET}</h2>${about(s)}
    ${camera ? button(mine ? 'Use your camera' : 'Through your camera', 'street:camera', mine) : ''}${button(s.kind === 'photo' ? 'Another photo' : 'Choose a photo', 'street:choose', mine || camera)}
    ${s.kind === 'photo' && s.phase === 'ready' && canTurn() ? button(s.dark ? 'As in your photo' : 'Make it night', 'street:hour', true) : ''}
    ${s.open ? dials(s) : ''}
    <p class="links">${s.pose ? link(s.open ? 'Done' : 'Line it up', 'street:line') : ''}${mine ? link('The Bund', 'street:bund') : ''}${link('Without it', 'street:leave')}</p></section>`;
}
/** The bar over the foot of the picture: whose street, and which sky. */
export function streetBar() {
  const s = state.street,
    camera = s.kind === 'camera',
    [page, key] = skyNow(),
    on = to => to.startsWith(page) && (page !== 'swap' || to.startsWith(`swap/${key}`));
  return [
    'echo',
    `<div class="speak">${camera ? '<button data-do="street:keep">Take a picture</button>' : canSee() ? '<button data-do="street:camera">Your camera</button>' : ''}${s.kept ? '<button data-do="keep">Save it</button>' : '<button data-do="street:choose">Your photo</button>'}</div>
    <div class="picks calls" role="group" aria-label="What is in the sky">${SKIES.filter(([, , , day]) => !day || !s.night)
      .map(([to, name, more]) => `<button data-do="street:sky:${to}" aria-pressed="${on(to)}"><b>${name}</b>${more}</button>`)
      .join('')}</div>`,
  ];
}
/** How all of it works, at the very end. */
function how() {
  const { HOW, LIMITS, SOURCES } = known.about?.street ?? {};
  return HOW ? `<h3>How your street gets there</h3>${story(...HOW)}<h3>What can go wrong</h3>${story(...LIMITS)}${doors(SOURCES)}` : '';
}
/** Puts it into a card, below the way back. */
export const withStreet = html => (/^\s*<button class="back"/.test(html) ? html.replace(/<\/button>/, () => `</button>${street()}`) : street() + html) + how();
