// What the card says next to a spacecraft, and about each of its parts.
import { state, scene } from '../state.js';
import { time, clock } from '../time.js';
import { upClose, sunNow, skipped } from '../beside.js';
import { webbAt, hubbleAt, spotOf, subjectOf, constellationAt } from '../webb.js';
import { num, stop, lasting, tidyTarget } from '../../words.js';
import { CLOSE } from '../../attitude.js';
import { AU, C } from '../../astro.js';
import { len, sub } from '../../math.js';
import { esc, soft, story, link, button, back, rows, facts } from './parts.js';
import { farAway, under } from './things.js';

/** What a craft is called: a satellite by its number, a spacecraft by its key. */
export const nameOf = id => {
  const i = state.data.satellites?.id.indexOf(+id) ?? -1;
  return i >= 0 ? scene.satellites.nameOf(i) : (scene.signals.fleet.byKey.get(id)?.name ?? '');
};
/** The craft you can fly up to, in one of the views: those around Earth, or those far from it. */
export const flyUps = around =>
  `<h3>Fly up to</h3><p class="links">${Object.keys(CLOSE)
    .filter(id => /^\d/.test(id) === around && nameOf(id))
    .map(id => link(esc(nameOf(id)), `beside:${id}`))
    .join('')}</p>`;
const craftOf = id => scene.signals.fleet?.byKey.get(id);
const to = (id, key) => `beside:${id}:${key}`;
const plain = pairs => pairs.map(([name, value]) => [name, esc(value)]);

/** "Rises in 12 minutes", for something that goes in and out of Earth's shadow. */
function sunFact(id) {
  const sun = sunNow(id);
  if (!sun) return null;
  const then = sun.lit ? sun.sets : sun.rises;
  return then ? `${sun.lit ? 'Sets' : 'Rises'} in ${away(then)}` : sun.lit && 'Does not set for now';
}
const away = then => lasting(Math.max(1, (then - time.ms) / 1000));
/** Far from the Sun its light is faint, and close to it there is too much of it. */
function lightFact(id) {
  const c = craftOf(id),
    p = c && scene.signals.at(c, time.ms),
    faint = p && (len(p) / AU) ** 2,
    round = x => num(x > 100 ? +x.toPrecision(2) : x > 5 ? Math.round(x) : +x.toFixed(1));
  if (!faint || (faint > 0.7 && faint < 1.5)) return null;
  return ['Sunlight there', faint > 1 ? `${round(faint)} times fainter than ours` : `${round(1 / faint)} times as strong as ours`];
}
/** What a telescope is looking at while we float next to it. */
function aimLine(id) {
  const inside = spot => {
    const { latin, english } = constellationAt(spot);
    return `, in ${esc(latin)}${english && english !== latin ? `, the ${esc(english)}` : ''}`;
  };
  if (id === 'webb') {
    const visit = webbAt(time.ms),
      spot = visit && spotOf(visit);
    return spot ? `<p>${visit.turning ? 'It has just looked at' : 'Right now it looks at'} ${link(esc(subjectOf(visit)), 'webb')}${stop(inside(spot))}</p>` : '';
  }
  const target = id === '20580' && hubbleAt(time.ms);
  return target ? `<p>It points at ${link(esc(tidyTarget(target.target)), `hubble:${target.i}`)}${inside(target)}, where it looked ${stop(clock.soon(target.start, time.ms))}</p>` : '';
}
/** How the model is coming along. The first rough shape is there long before the rest. */
function sayModel(id) {
  const { share, whole, trouble } = scene.beside.progressOf(id),
    here = scene.beside.modelOf(id),
    note = text => `<p class="soft" style="margin-top:10px">${text}</p>`;
  if (trouble?.kind === 'graphics') return note(`This browser can’t draw the model. It says: ${esc(trouble.text)}`);
  if (trouble) return `${note(here ? 'Not all of the model arrived.' : 'The model didn’t arrive. The connection may have dropped.')}${button('Try again', `beside:${id}`, true)}`;
  if (whole) return '';
  const what = !here ? 'Fetching the model' : here.shape.which ? 'Its pictures are on their way' : 'This is a rough shape. The rest is on its way';
  return note(`${what}, ${Math.round(share * 100)}%.`);
}
/** The big sentence. */
export function sayBeside({ id, part }) {
  if (!scene.beside.modelOf(id)) {
    const { share, trouble } = scene.beside.progressOf(id);
    if (trouble) return trouble.kind === 'graphics' ? 'This browser can’t draw the model.' : 'The model didn’t arrive.';
    return `The model is on its way: ${Math.round(share * 100)}%.`;
  }
  if (part) return '';
  const c = craftOf(id),
    km = c && scene.signals.distance(c, time.ms);
  if (km > 60 * C) return `Light takes ${lasting(km / C)} from here to Earth.`;
  const sun = sunNow(id);
  if (!sun) return '';
  const then = sun.lit ? sun.sets : sun.rises;
  return then ? `The Sun ${sun.lit ? 'sets' : 'rises'} here in ${away(then)}.` : '';
}

export function beside({ beside: { id, part: key } }) {
  const name = nameOf(id),
    about = upClose(id),
    part = about?.parts?.[key];
  if (part) return partCard(id, name, about, key, part);
  const parts = Object.entries(about?.parts ?? {}).sort((a, b) => b[1].rank - a[1].rank),
    [first, rest] = [parts.slice(0, 8), parts.slice(8)],
    i = state.data.satellites?.id.indexOf(+id) ?? -1,
    now = i >= 0 && scene.satellites.about(i, time.ms, state.place),
    sun = sunFact(id),
    moved = time.borrowed && !time.pace && Date.now() < skipped(id);
  return [
    name,
    `${back()}<h2>${esc(name)}</h2>${story(...(about?.text ?? []))}
    ${aimLine(id)}${sayModel(id)}
    ${moved ? `<p class="soft" style="margin-top:10px">It is in Earth’s shadow right now. This is how it will look ${stop(clock.soon(time.ms))}</p>${button('See it as it is now', 'now', true)}` : ''}
    ${facts([
      ...plain(about?.facts ?? []),
      now && ['Height', `${num(now.height)} km`],
      now && ['Speed', `${now.speed.toFixed(1)} km a second`],
      now && ['Over', under(now.lat, now.lon)],
      sun && ['The Sun', sun],
      ...(craftOf(id) ? [...farAway(craftOf(id), time.ms).facts, lightFact(id)] : []),
    ])}
    ${sun && sunNow(id).rises ? button('Watch the Sun rise', 'sunup') : ''}
    ${first.length ? `<h3>Look closer</h3>${rows(first.map(([k, p]) => [to(id, k), esc(p.name), '', esc(p.what)]))}` : ''}
    ${rest.length ? `<p class="links">${rest.map(([k, p]) => link(esc(p.name), to(id, k))).join('')}</p>` : ''}
    ${parts.length ? names() : ''}
    ${about?.model ? `<h3>How real is this?</h3>${soft(esc(about.model))}` : ''}`,
  ];
}
const names = () => `<h3>Show</h3><div class="checks"><label><input type="checkbox" data-names ${scene.names.shown ? 'checked' : ''}>Names of the parts</label></div>`;

function partCard(id, name, about, key, part) {
  const near = Object.entries(about.parts)
    .filter(([k]) => k !== key)
    .map(([k, p]) => [len(sub(p.at, part.at)), k, p])
    .sort((a, b) => a[0] - b[0])
    .slice(0, 4);
  return [
    part.name,
    `${back(esc(name))}<h2>${esc(part.name)}</h2>${soft(esc(part.what))}${story(...part.text)}
    ${facts(plain(part.facts))}
    <h3>Next to it</h3>${rows(near.map(([, k, p]) => [to(id, k), esc(p.name), '', esc(p.what)]))}${names()}`,
  ];
}
