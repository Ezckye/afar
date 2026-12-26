// What the card, the big sentence and the bar over the foot of the picture say about a photo that Voyager 1 sends home.
import { scene, state } from '../state.js';
import { clock, time } from '../time.js';
import { known } from '../know.js';
import { shown, sinceIt } from '../postcard.js';
import { sent } from '../mail.js';
import { AU, C } from '../../astro.js';
import { BITS, DAY, HOUR, RATE, SENDERS, SIDE, WHOLE, momentOf, phaseAt, photonsFor, postcardWhat, rayAt, shiftsOf, stateAt } from '../../postcard.js';
import { clamp } from '../../math.js';
import { count, distance, lasting, num } from '../../words.js';
import { button, doors, esc, facts, rows, soft, story, toExplore } from './parts.js';

const about = () => known.about?.postcard ?? {},
  texts = () => about().POSTCARD ?? { text: [], honest: '', faint: [], before: [], packed: '', cameras: '', marks: '', how: [], others: {}, from: [] },
  TITLES = { film: 'A postcard from Voyager 1', live: 'Your photo in real time', long: 'How long is a photo?' },
  fill = (text = '', values = {}) => text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
/** What has really been sent, and how far it has got: `ready` if there is nothing. */
const phaseOf = w => (sent() ? phaseAt(w.flight, (Date.now() - w.flight.ms) / 1000) : 'ready');

// --- The bar ---------------------------------------------------------------------------------------------------------------------------------------
/** What there is to do: [what, name], the first one large. */
function waysOf(w) {
  const photo = shown(w),
    choose = ['choose', photo?.own ? 'Another photo' : 'Take your photo'],
    next = scene.calm && ['next', w.over ? 'From the start' : 'Next'];
  if (w.way !== 'live') return [choose, next].filter(Boolean);
  const phase = phaseOf(w);
  return phase === 'ready' ? [['send', 'Send it'], choose] : phase === 'here' ? [['keep', 'Save the postcard']] : [['remind', 'Remind me']];
}
export function postcardBar() {
  const w = state.postcard,
    ways = { film: ['The way home', 'as a film'], live: ['In real time', !sent() ? 'in 33 hours' : Date.now() < sent().home ? 'on its way' : 'it is here'], long: ['As a ray', 'how long it is'] };
  if (w.waiting) return [];
  return [
    'echo',
    `<div class="speak">${waysOf(w).map(([what, name]) => `<button data-do="postcard:do:${what}">${name}</button>`).join('')}</div>
    <div class="picks calls" role="group" aria-label="How to watch">${Object.entries(ways).map(([way, [name, more]]) => `<button data-do="postcard:${postcardWhat({ way })}" aria-pressed="${way === w.way}"><b>${name}</b>${more}</button>`).join('')}</div>`,
  ];
}

// --- What the sentences leave a gap for ------------------------------------------------------------------------------------------------------------
const kept = new WeakMap();
/** What stays the same for one flight. */
function always(flight) {
  if (!kept.has(flight)) kept.set(flight, { shifts: shiftsOf(flight), photons: num(Math.round(photonsFor(flight.trip * C, 70) / 10) * 10) });
  return kept.get(flight);
}
/** Whether another station takes over while the photo comes in. */
function shiftAt({ flight, t }) {
  const { SHIFTS } = about(),
    { shifts } = always(flight),
    i = Math.max(0, shifts.findLastIndex(s => t >= s.from)),
    [now, next] = [shifts[i], shifts[i + 1]];
  if (!SHIFTS) return '';
  if (next) return fill(SHIFTS.before, { next: next.name, soon: lasting(next.from - t) });
  return fill(i ? SHIFTS.after : SHIFTS.same, { station: now.name, first: shifts[0].name });
}
function valuesOf(w) {
  const { flight, t, way } = w;
  if (way === 'long') return { times: count(Math.round(SENDERS.at(-1).long / rayAt(flight, 0).far), 'time').toLowerCase() };
  const { ms, trip, last } = flight,
    { left, here } = stateAt(flight, t),
    { photons, shifts } = always(flight),
    when = s => clock.soon(ms + s * 1000);
  return {
    times: num((trip * C) / AU),
    lines: num(Math.floor(left / SIDE)),
    dots: num(left),
    here: num(Math.floor(here / SIDE)),
    front: distance(C * Math.min(t, trip)),
    time: lasting(t),
    left: lasting(Math.max(0, trip - t)),
    rest: lasting(Math.max(0, last - t)),
    alone: Math.round((trip - WHOLE) / HOUR),
    station: shifts[0].name,
    photons,
    km: distance(trip * C),
    all: lasting(last),
    whole: lasting(WHOLE),
    trip: lasting(trip),
    shift: shiftAt(w),
    first: when(trip),
    home: when(last),
    sent: when(0),
  };
}
export function sayPostcard() {
  const w = state.postcard,
    { SAY, LONG, WAITS } = about();
  if (w?.trouble) return ['The example photo didn’t get here.', 'Take one of your own, or load the page again.'];
  if (!SAY || !w || w.waiting) return [`${TITLES[w?.way] ?? TITLES.film}${w?.way === 'long' ? '' : '.'}`, ''];
  const phase = w.way === 'live' && time.live && phaseOf(w),
    // Whoever looks ahead sees what the film shows then, but nothing goes by in slow motion.
    { line, why, lost } = w.way === 'long' ? LONG[w.stage] : phase ? WAITS[phase] : SAY[w.way === 'live' && w.stage === 'first' ? 'stations' : w.stage],
    values = valuesOf(w);
  return [fill(line, values), fill((phase && sent()?.lost && lost) || why, values)];
}

// --- The card --------------------------------------------------------------------------------------------------------------------------------------
/** A list of things to go to: [what stands in the address, name, value, text]. The one that is on the picture now has a dot. */
const marked = (list, now) => `<ul class="rows marked">${list.map(([what, name, value, text]) => `<li><button data-do="postcard:${what}"${what === now ? ' aria-current="true"' : ''}><b>${esc(name)}</b><em>${esc(value)}</em><span>${esc(text)}</span></button></li>`).join('')}</ul>`;
/** What there is to see, and when. */
function stages(w) {
  const see = about().SEE ?? {},
    values = valuesOf(w),
    list = w.stages.filter(([key]) => see[key]).map(([key, from]) => [postcardWhat({ at: momentOf(w.flight, from) }), see[key][0], sinceIt(from), fill(see[key][1], values), from]);
  return marked(list, list.findLast(([, , , , from]) => from <= w.t + 1e-3)?.[0]);
}
/** Where all of its dots are at this moment. */
function whereNow({ flight, t }) {
  const { left, here, long } = stateAt(flight, t),
    lines = n => `${num(Math.floor(n / SIDE))} of 800 lines`;
  return facts([
    ['Has left', lines(left)],
    ['Is on its way', lines(left - here)],
    ['Is here', lines(here)],
    ['The ray is', long > 0 ? `${distance(long)} long` : left ? 'Gone' : 'Not there yet'],
  ]);
}
/** The other two ways to watch, and Voyager 1 itself. */
function others(w, values) {
  const list = Object.entries(texts().others).filter(([way]) => way !== w.way);
  return `<h3>There is more</h3>${rows([...list.map(([way, [name, text]]) => [`postcard:${postcardWhat({ way })}`, name, '', fill(text, values)]), ['craft:voyager1', 'Voyager 1 itself', '', 'Where it is, and what it is doing right now.']])}`;
}
/** So long it takes to send: "0.02 s", "43 min", "8 h 53 min", "7 days". */
const takesFor = s => (s < 1 ? `${Number(s.toPrecision(1))} s` : s < 2 * DAY ? sinceIt(s) : `${Math.round(s / DAY)} days`);
/** How long the photo is, by who sends it. */
function longCard(w, head, choose) {
  const { LONG = {}, RAY = { text: [], how: [], from: [] } } = about(),
    values = valuesOf(w),
    list = SENDERS.filter(({ key }) => LONG[key]).map(({ key, takes }) => [`long/${key}`, LONG[key].name, takesFor(takes), fill(LONG[key].text, values)]);
  return `${head}${story(RAY.text[0])}
    ${choose}${soft(texts().honest)}
    <h3>How long it takes, and how long it is</h3>${marked(list, `long/${w.stage === 'start' ? SENDERS[0].key : w.stage}`)}
    <h3>Why they differ so much</h3>${story(RAY.text[1])}
    ${others(w, { all: '33 hours' })}
    <h3>How right is this?</h3>${story(...RAY.how)}
    <h3>Where this comes from</h3>${doors(RAY.from)}`;
}
/** When what happens: [what, when]. */
const dates = ({ flight: { ms, trip, last } }) =>
  facts(
    [
      ['First dot sent', 0],
      ['All sent', WHOLE],
      ['First dot here', trip],
      ['All here', last],
    ].map(([name, s]) => [name, clock.full(ms + s * 1000)]),
  );
/** The same photo, but a second is a second. */
function liveCard(w, head, choose) {
  const { REAL = { ready: [], under: [], here: [] } } = about(),
    values = valuesOf(w),
    phase = phaseOf(w),
    say = list => story(...list.map(text => fill(text, values))),
    act = (name, what, second) => button(name, `postcard:do:${what}`, second);
  if (phase === 'ready') return `${head}${say(REAL.ready)}${act('Send it', 'send')}${choose}${soft(REAL.honest)}${others(w, values)}`;
  return `${head}${say(phase === 'here' ? REAL.here : REAL.under)}
    ${phase === 'here' ? act('Save the postcard', 'keep') : act('Remind me', 'remind')}${soft(sent().lost ? REAL.lost : REAL.honest)}
    <h3>What happens when</h3>${dates(w)}
    <h3>Where your photo is ${time.live ? 'now' : 'then'}</h3>${whereNow(w)}
    <h3>Something else</h3>${act(phase === 'here' ? 'Send another one' : 'Throw it away, and send another one', 'forget', true)}
    ${others(w, values)}`;
}
export function postcard() {
  const w = state.postcard,
    t = texts(),
    title = TITLES[w.way],
    head = `${toExplore}<h2>${title}</h2>`;
  if (w.waiting) return [title, `${head}${story(t.text[0])}`];
  const photo = shown(w),
    choose = button(photo?.own ? 'Take another photo' : 'Take your photo', 'postcard:do:choose', w.way === 'live');
  if (w.way === 'long') return [title, longCard(w, head, choose)];
  if (w.way === 'live') return [title, liveCard(w, head, choose)];
  const values = valuesOf(w),
    say = list => story(...list.map(text => fill(text, { ...values, packed }))),
    packed = photo ? fill(t.packed, { less: Math.round(clamp(1 - photo.bits / BITS) * 100), time: lasting(photo.bits / RATE) }) : '';
  return [
    title,
    `${head}${say(t.text)}
    ${choose}${soft(t.honest)}
    <h3>Where your photo is now</h3>${whereNow(w)}
    <h3>What happens when</h3>${stages(w)}
    ${button('Save it as a postcard', 'postcard:do:keep', true)}
    ${others(w, values)}
    <h3>What comes in down here</h3>${say(t.faint)}
    <h3>It was faster once</h3>${say(t.before)}
    <h3>One more photo?</h3>${say([t.cameras, t.marks])}
    <h3>How right is this?</h3>${say(t.how)}
    <h3>Where this comes from</h3>${doors(t.from)}`,
  ];
}
