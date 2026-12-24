// What the card says while we watch a rocket on its way up. Beside it: how high and how fast it is, its parts, and what burns. From the ground: where it
// stands in the sky, how far away it is, and when its sound gets there. And always what happens when, and what of all this is real.
import { state, $ } from '../state.js';
import { time, clock } from '../time.js';
import { known } from '../know.js';
import { BESIDE, HOME, NEAR, now, playing } from '../ride.js';
import { files } from '../liftoffs.js';
import { FAILED } from '../../liftoffs.js';
import { compassWord, distance, lasting, num, plural, whole } from '../../words.js';
import { esc, soft, story, button, back } from './parts.js';
import { theRealOne, titleOf } from './liftoffs.js';

const TITLE = 'A rocket on its way up',
  LIGHTS = { real: 'At its own time', day: 'By day', dusk: 'At dusk', night: 'At night' },
  /** So high up there is too little air to carry a sound down to us, in km. */
  QUIET = 30;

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

/** What we hear on the ground: { left }, the seconds until its sound is here, or { late }, how old it is, or null if there is nothing to hear any more. */
function soundOf({ see, flight }, t) {
  const heard = see.heard(t);
  if (heard === null) return t < 0 ? { left: null } : { left: Math.ceil(see.sound - t) };
  return flight.climb.height(heard) < QUIET ? { late: Math.round(t - heard) } : null;
}
/** The large numbers from the ground. */
function sightOf(r) {
  const t = now(r),
    { az, el, km } = r.see.at(t),
    sound = r.see.near && t < r.film.to ? soundOf(r, t) : null,
    up = el < 0.95 ? Math.max(0, el).toFixed(1) : num(Math.round(el));
  return [
    ['high', el < -0.5 ? 'Not yet' : `${up}°`, el < -0.5 ? 'above the horizon' : `above the horizon, in the ${compassWord(az)}`],
    ['far', km < 9.95 ? `${km.toFixed(1)}\u00a0km` : distance(km).replace(' ', '\u00a0'), 'away from you'],
    ...(r.see.near
      ? [['hear', !sound ? 'No sound' : 'late' in sound ? `${sound.late}\u00a0s` : `${sound.left ?? Math.round(r.see.sound)}\u00a0s`, !sound ? 'So high up, there is no air to carry it' : 'late' in sound ? 'is how far its sound lags behind' : sound.left === null ? 'is how long its sound will take' : 'until its sound gets here']]
      : []),
  ];
}
/** The large numbers: [what, value, what that compares to]. */
function gaugesOf(r) {
  if (r.see) return sightOf(r);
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

/** One of a few things to choose from: [what it does, name, note, chosen]. */
const choices = (group, all) => `<div class="checks">${all.map(([what, name, note, on]) => `<label><input type="radio" name="${group}" data-${group}="${what}" ${on ? 'checked' : ''}>${name}${note ? `<small>${note}</small>` : ''}</label>`).join('')}</div>`;
/** Where one can be to see it. */
function seats(r) {
  const { seat, home, launch: l } = r,
    { place } = state;
  return `<h3>Where you are</h3>${choices('seat', [
    [BESIDE, 'Right beside it', '', seat === BESIDE],
    [NEAR, l.port.afloat ? 'On the water nearby' : 'On the ground near the pad', '', seat === NEAR],
    ...(home ? [[HOME, `In ${esc(place.name)}`, '', seat === HOME]] : []),
  ])}${!place ? '' : soft(home ? `Over ${esc(place.name)} it comes up ${lasting(home.first)} after it leaves, and gets no higher than ${Math.round(home.most)}°.` : `Over ${esc(place.name)} it never gets above the horizon.`)}`;
}

export function ride() {
  const r = state.ride;
  if (!r || r.waiting) return [TITLE, `${back()}<h2>${TITLE}</h2>${files.trouble ? `${soft('The list of launches isn’t answering.')}${button('Try again', 'liftoffs:again')}` : soft('Fetching the list of launches…')}`];
  const { launch: l, moments, parts, flight, fires, light, how, see } = r,
    { HONESTLY, tellReady } = known.about.ascent,
    { MADE_UP, tellWait } = known.about.lookout,
    name = titleOf(l),
    t = now(r),
    happening = parts[r.part] ?? moments[r.k] ?? (see ? tellWait({ flight, see, l }) : tellReady(flight)),
    keys = Object.keys(parts),
    honest = see ? [see.near ? MADE_UP.near : MADE_UP.home, see.dark && see.near && MADE_UP.dark, see.near && MADE_UP.quiet] : [l.port.afloat ? HONESTLY.afloat : HONESTLY.always];
  return [
    name,
    `${back()}<h2>${esc(whole(name))}</h2>${soft(`${name === r.name ? 'From' : `${esc(r.name)} from`} ${esc(l.port.name)}`)}
    ${r.live !== null ? '<p>You see it as it happens, if it left on time and all goes as planned.</p>' : ''}
    ${gauges(r)}
    <h3>${happening.name}</h3>${story(happening.text)}
    ${button(playing() ? 'Stop' : t >= r.film.to - 1 ? 'Play again' : 'Play', 'playdays')}${r.free ? button('Follow it again', 'rides:follow', true) : see ? button(r.close ? 'Look with the bare eye' : 'Look through a telescope', 'rides:telescope', true) : ''}
    ${theRealOne(l)}
    ${seats(r)}
    <h3>What happens when</h3>${list(moments.map(m => [`rides:to:${m.key}`, m.name, when(m.t)]), r.k)}
    ${see ? '' : `<h3>What it is made of</h3>${list(keys.map(key => [`stagepart:${key}`, parts[key].name]), keys.indexOf(r.part))}
    <h3>What burns</h3>${fires.map(([fuel, text]) => `<p><b>${fuel}.</b> ${esc(text)}</p>`).join('')}`}
    <h3>See it</h3>${choices(
      'light',
      Object.entries(LIGHTS)
        .filter(([key]) => key !== 'real' || l.timed)
        .map(([key, text]) => [key, text, key === 'real' ? clock.full(l.at) : '', light === key]),
    )}
    <h3>What is real here</h3>${story(l.status === FAILED && HONESTLY.failed, ...honest, l.plan ? HONESTLY.told : HONESTLY.usual, flight.shape.guess && HONESTLY.guess, how && HONESTLY[how])}
    ${button('All about this launch', `liftoff:${esc(l.slug)}`, true)}`,
  ];
}

export function sayRide() {
  const r = state.ride;
  if (!r || r.waiting) return '';
  const { film, flight, moments, see } = r,
    t = now(r),
    m = moments[r.k];
  if (r.part) return `${r.parts[r.part].name}.`;
  if (!m && see && !see.near) return t < 0 ? `It leaves from ${r.launch.port.name}, beyond your horizon.` : 'It is on its way, still below your horizon.';
  if (!m) {
    const [first] = moments,
      left = Math.ceil(first.t - t);
    if (t < film.arrives - 1 || left > 90) return `${r.name} stands ready at ${r.launch.port.name}.`;
    return `${first.key === 'light' ? (first.name.startsWith('The engines') ? 'Its engines light' : 'Its engine lights') : 'It leaves'} in ${left} ${left === 1 ? 'second' : 'seconds'}.`;
  }
  // For how long the sentence about it has been there.
  const seconds = time.pace || !time.rate ? film.seen(t) - film.seen(m.t) : (t - m.t) / time.rate;
  if (['end', 'gone'].includes(m.key) || seconds < 4.4) return m.says;
  if (see) {
    const { el, km } = see.at(t),
      left = see.near && t > 0 && Math.ceil(see.sound - t);
    if (left > 0) return `Its sound gets here in ${plural(left, 'second')}.`;
    return `${el < 9.5 ? el.toFixed(1) : Math.round(el)}° above the horizon, ${distance(km)} away.`;
  }
  return `${heightOf(flight.climb.height(t))} up, at ${speedOf(flight.climb.speed(t))}\u00a0km an hour.`;
}
