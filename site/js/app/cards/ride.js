// What the card says while we ride along beside a rocket: how high and how fast, what is happening, its parts, what burns, and what of all this is real.
import { state, $ } from '../state.js';
import { time, clock } from '../time.js';
import { known } from '../know.js';
import { now, playing } from '../ride.js';
import { files } from '../liftoffs.js';
import { FAILED } from '../../liftoffs.js';
import { num, whole } from '../../words.js';
import { esc, soft, story, button, back } from './parts.js';
import { titleOf } from './liftoffs.js';

const TITLE = 'A rocket on its way up',
  LIGHTS = { real: 'At its own time', day: 'By day', dusk: 'At dusk', night: 'At night' };

/** "340 m", "7.4 km", "120 km". */
const heightOf = km => (km < 0.995 ? `${num(Math.round(km * 100) * 10)}\u00a0m` : km < 9.95 ? `${km.toFixed(1)}\u00a0km` : `${num(Math.round(km))}\u00a0km`);
/** In km an hour, from km a second. */
const speedOf = kms => {
  const v = kms * 3600,
    step = v < 995 ? 10 : 100;
  return num(Math.round(v / step) * step);
};
/** When something happens: "3 s before", "1:12". */
const when = t => (t < 0 ? `${Math.round(-t)} s before` : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`);

/** The large numbers: [what, value, what that compares to]. */
function gaugesOf(r) {
  const { climb } = r.flight,
    { HIGHER, FASTER } = known.about.ascent,
    t = now(r),
    [km, kms] = [climb.height(t), climb.speed(t)],
    past = (list, v) => list.findLast(([from]) => v >= from)?.[1];
  return [
    ['high', heightOf(km), past(HIGHER, km) ?? 'Height'],
    ['fast', `${speedOf(kms)}\u00a0km/h`, past(FASTER, kms * 3600) ?? 'Speed'],
  ];
}
const gauges = r => `<div class="gauges">${gaugesOf(r).map(([what, value, note]) => `<p data-gauge="${what}"><b>${value}</b><span>${note}</span></p>`).join('')}</div>`;
/** Move the numbers on with the picture. */
export function moveGauges() {
  const r = state.ride;
  if (!r || r.waiting || !$('.gauges')) return;
  for (const [what, ...texts] of gaugesOf(r))
    [...$(`[data-gauge="${what}"]`).children].forEach((el, i) => {
      if (el.textContent !== texts[i]) el.textContent = texts[i];
    });
}

/** A list to press, with one of its lines marked: [what it does, name, note]. */
const list = (all, marked) => `<ul class="rows marked">${all.map(([what, name, note = ''], i) => `<li><button data-do="${what}"${i === marked ? ' aria-current="true"' : ''}><b>${name}</b><em>${note}</em></button></li>`).join('')}</ul>`;

export function ride() {
  const r = state.ride;
  if (!r || r.waiting) return [TITLE, `${back()}<h2>${TITLE}</h2>${files.trouble ? `${soft('The list of launches isn’t answering.')}${button('Try again', 'liftoffs:again')}` : soft('Fetching the list of launches…')}`];
  const { launch: l, moments, parts, flight, fires, light, how } = r,
    { HONESTLY, tellReady } = known.about.ascent,
    name = titleOf(l),
    t = now(r),
    happening = parts[r.part] ?? moments[r.k] ?? tellReady(flight),
    keys = Object.keys(parts);
  return [
    name,
    `${back()}<h2>${esc(whole(name))}</h2>${soft(`${name === r.name ? 'From' : `${esc(r.name)} from`} ${esc(l.port.name)}`)}
    ${r.live !== null ? '<p>You see it as it happens, if it left on time and all goes as planned.</p>' : ''}
    ${gauges(r)}
    <h3>${happening.name}</h3>${story(happening.text)}
    ${button(playing() ? 'Stop' : t >= r.film.to - 1 ? 'Play again' : 'Play', 'playdays')}${r.free ? button('Follow it again', 'rides:follow', true) : ''}
    <h3>What happens when</h3>${list(moments.map(m => [`rides:to:${m.key}`, m.name, when(m.t)]), r.k)}
    <h3>What it is made of</h3>${list(keys.map(key => [`stagepart:${key}`, parts[key].name]), keys.indexOf(r.part))}
    <h3>What burns</h3>${fires.map(([fuel, text]) => `<p><b>${fuel}.</b> ${esc(text)}</p>`).join('')}
    <h3>See it</h3><div class="checks">${Object.entries(LIGHTS)
      .filter(([key]) => key !== 'real' || l.timed)
      .map(([key, text]) => `<label><input type="radio" name="light" data-light="${key}" ${light === key ? 'checked' : ''}>${text}${key === 'real' ? `<small>${clock.full(l.at)}</small>` : ''}</label>`)
      .join('')}</div>
    <h3>What is real here</h3>${story(l.status === FAILED && HONESTLY.failed, l.port.afloat ? HONESTLY.afloat : HONESTLY.always, l.plan ? HONESTLY.told : HONESTLY.usual, flight.shape.guess && HONESTLY.guess, how && HONESTLY[how])}
    ${button('All about this launch', `liftoff:${esc(l.slug)}`, true)}`,
  ];
}

export function sayRide() {
  const r = state.ride;
  if (!r || r.waiting) return '';
  const { film, flight, moments } = r,
    t = now(r),
    m = moments[r.k];
  if (r.part) return `${r.parts[r.part].name}.`;
  if (!m) {
    const [first] = moments,
      left = Math.ceil(first.t - t);
    if (t < film.arrives - 1 || left > 90) return `${r.name} stands ready at ${r.launch.port.name}.`;
    return `${first.key === 'light' ? (first.name.startsWith('The engines') ? 'Its engines light' : 'Its engine lights') : 'It leaves'} in ${left} ${left === 1 ? 'second' : 'seconds'}.`;
  }
  // For how long the sentence about it has been there.
  const seconds = time.pace || !time.rate ? film.seen(t) - film.seen(m.t) : (t - m.t) / time.rate;
  if (m.key === 'end' || seconds < 4.4) return m.says;
  return `${heightOf(flight.climb.height(t))} up, at ${speedOf(flight.climb.speed(t))}\u00a0km an hour.`;
}
