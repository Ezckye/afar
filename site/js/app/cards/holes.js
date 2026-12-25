// What the card says about black holes: all of them, one of them, a part of the picture, or the way in.
import { state, scene } from '../state.js';
import { known } from '../know.js';
import { beatOf, farNow, isClose, radiusOf } from '../holes.js';
import { FROM, LAST_ORBIT, TAKES, fallTime, falling, filmTo, paceAt, roundAt, stretchAt, tornAt, weightAt } from '../../holes.js';
import { circlesDrawing, scaleDrawing } from './scale.js';
import { brief, distance, lasting, num, sizeIn } from '../../words.js';
import { esc, soft, story, link, button, back, toExplore, rows, doors, facts } from './parts.js';

const TITLE = 'Black holes';

export function hole() {
  const texts = known.about?.holes,
    c = state.hole;
  if (!texts || !c || c.waiting) return [TITLE, `${toExplore}<h2>${TITLE}</h2>${soft('Fetching the texts…')}`];
  return c.view === 'fall' ? falls(c, texts) : c.part ? part(c, texts) : c.key === 'all' ? all(texts) : one(c, texts);
}

// --- In words ------------------------------------------------------------------------------------------------------------------

/** "21 Suns", "4.3 million Suns" */
function heavy({ suns }) {
  if (suns < 0.01) return 'The Earth';
  if (suns === 1) return 'The Sun';
  const [much, word] = suns < 1e3 ? [suns, ''] : suns < 1e9 ? [suns / 1e6, ' million'] : [suns / 1e9, ' billion'];
  return `${much < 9.95 ? Number(much.toFixed(1)) : num(much)}${word} Suns`;
}
const wide = km => (km < 1e-3 ? `${(km * 1e5).toFixed(1)} cm` : km < 1e3 ? sizeIn(km) : distance(km));
/** Times as much, or a share: "130 million times as much", "42% as much". */
const times = x =>
  x < 0.995 ? `${Number((x * 100).toPrecision(2))}% as much` : `${x < 9.95 ? x.toFixed(1) : x < 1e6 ? num(Number(x.toPrecision(2))) : x < 1e9 ? `${num(x / 1e6)} million` : x < 1e12 ? `${num(x / 1e9)} billion` : `${num(x / 1e12)} trillion`} times as much`;
const pulled = g => (g < 0.01 ? 'Too little to feel' : g < 0.5 ? 'A slight tug' : g < 10 ? 'More than you could take' : 'It tears you apart');
const minutes = m => (m < 99.5 ? `${m.toFixed(1)} minutes` : `${(m / 60).toFixed(1)} hours`);

/** What it would be like where we are, as pairs: what, and how much. */
function gauges(c) {
  const { hole: h } = c,
    r = farNow(),
    km = r * radiusOf(h),
    from = ['From its middle', wide(km)],
    feet = ['From head to feet', pulled(stretchAt(h.suns, r))];
  if (c.view !== 'fall') return [from, ['An hour there is', `${minutes(60 / paceAt(r))} here`], ['You would weigh', times(weightAt(h.suns, r))], feet];
  const { energy, speed } = falling(r, FROM),
    // Whoever hovers there sees them come by so fast. And whoever is far away sees their watch go so slowly.
    fast = r > 1 ? Math.sqrt(1 - (1 - 1 / r) / energy ** 2) : 1,
    slow = r > 1 ? (1 - 1 / r) / (energy + speed) : 0;
  return [
    from,
    ['Your speed', r > 1 ? `${fast < 0.995 ? Math.round(fast * 100) : (fast * 100).toFixed(1)}% of light’s` : 'Not measurable'],
    ['Your watch, from afar', r > 1 ? (slow < 0.005 ? 'Nearly still' : `${Math.round(slow * 100)}% as fast`) : 'Out of sight'],
    feet,
  ];
}
const live = c => `<div data-live>${facts(gauges(c))}</div>`;
/** Those numbers change with every step, so only they are written again, and on the way in what is said about the moment. Called whenever we have moved. */
export function moveHoleGauges() {
  const c = state.hole,
    old = c && !c.waiting && document.querySelectorAll('[data-live] dd');
  if (!old?.length) return;
  gauges(c).forEach(([, text], i) => {
    if (old[i] && old[i].textContent !== text) old[i].textContent = text;
  });
  const said = c.view === 'fall' && document.querySelector('[data-moment]');
  if (!said) return;
  const { FALL } = known.about.holes,
    now = momentNow(c, known.about.holes);
  if (said.textContent === FALL[now][3]) return;
  said.textContent = FALL[now][3];
  document.querySelectorAll('[data-do^="holes:to:"]').forEach((b, i) => (i === now ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
}

// --- All of them -------------------------------------------------------------------------------------------------------------------

const row = h => [`hole:${h.key}`, esc(h.name), heavy(h), esc(h.line)];
function all(texts) {
  const { HOLES, KINDS, HONESTLY } = texts;
  return [
    TITLE,
    `${toExplore}<h2>${TITLE}</h2>
    <p>So much, in so little room, that not even light gets away. You can’t see a black hole. But you can see what it does to the light around it.</p>
    <p>Most of these are real. Go around them, go closer, and watch the sky bend.</p>
    ${button('Fall into one', 'holes:fall')}${button('When two of them meet', 'open:waves', true)}
    ${Object.entries(KINDS).map(([kind, name]) => `<h3>${name}</h3>${rows(HOLES.filter(h => h.kind === kind).map(row))}`).join('')}
    <h3>How true this is</h3>${story(...HONESTLY)}`,
  ];
}

// --- One of them --------------------------------------------------------------------------------------------------------------------

const BALL = { high: 1, path: 'M0 .5a.5 .5 0 1 0 1 0a.5 .5 0 1 0 -1 0Z', look: 'hole' };
/** How large it is, next to things that everybody knows. */
function size(h) {
  const km = radiusOf(h) * 2,
    { svg, names } = km > 1e-3 && km < 2000 ? scaleDrawing(km * 1000, km * 1000, BALL, esc(h.name)) : circlesDrawing(km, esc(h.name));
  return `<h3>How large it is</h3>${svg}<p class="soft">${wide(km)} across at its horizon, next to ${names}. Whatever gets in there doesn’t come out again.</p>`;
}
const VIEWS = { side: 'From the side', above: 'From above', home: 'From the Earth’s side', close: 'From right above the horizon' };
/** How to look at it. */
const looks = (c, texts) => {
  const { gas, line } = scene.holes;
  return `<p class="links" style="margin-top:12px">${Object.entries(VIEWS)
    .filter(([side]) => side !== c.side || c.free)
    .map(([side, name]) => link(name, `holes:side:${side}`))
    .join('')}${c.hole.gas ? link(gas ? 'Without the gas' : 'With the gas', 'holes:gas') : ''}${link(`${line ? 'Hide' : 'Show'} the last orbit`, 'holes:orbit')}</p>${line ? soft(esc(texts.PARTS.orbit[2])) : ''}${c.side === 'close' ? soft(esc(texts.PARTS.window[2])) : ''}`;
};
/** The pictures that eight radio telescopes took: their names at ESO, which gives them to everybody under CC BY 4.0. */
const REAL = { m87: 'eso1907a', 'sagittarius-a': 'eso2208-eht-mwa' };
let lost = false; // those pictures can't be had here
const real = ({ key, name }) =>
  !REAL[key] || lost ? '' : `<div data-real><h3>The real picture</h3><a class="real" href="https://www.eso.org/public/images/${REAL[key]}/" target="_blank" rel="noopener"><img src="https://cdn.eso.org/images/screen/${REAL[key]}.jpg" alt="${esc(name)}, as radio telescopes saw it" loading="lazy" decoding="async"></a>${soft('Photo: EHT Collaboration, CC BY 4.0. Look at it from the Earth’s side to compare. All those telescopes together still see less sharply than this drawing is.')}</div>`;
addEventListener(
  'error',
  ({ target }) => {
    const box = target.closest?.('[data-real]');
    if (!box) return;
    lost = true;
    box.remove();
  },
  true,
);
const others = (h, { HOLES }) => `<h3>More black holes</h3><p class="links">${HOLES.filter(o => o !== h).map(o => link(esc(o.name), `hole:${o.key}`)).join('')}</p>`;
const away = h => (h.ly ? (h.old ? `Its light set out ${num(h.ly / 1e9)} billion years ago` : `${h.ly < 1e6 ? num(h.ly) : `${Number((h.ly / 1e6).toFixed(1))} million`} light-years away`) : 'This one isn’t real');

function one(c, texts) {
  const { hole: h } = c,
    beat = beatOf(h);
  return [
    h.name,
    `${back('All black holes')}<h2>${esc(h.name)}</h2>${soft(away(h))}
    ${story(...h.story)}
    ${button('Fall in', 'holes:fall')}${looks(c, texts)}
    ${size(h)}
    ${facts([
      ['As heavy as', heavy(h)],
      ['Closest orbit', `${wide(radiusOf(h) * LAST_ORBIT)} from its middle`],
      ['One round there', brief(beat * roundAt(LAST_ORBIT))],
    ])}
    <h3>Where you are now</h3>${live(c)}${soft('For somebody who stays there, with an engine or on a platform. Come closer, and all of it changes.')}
    ${h.mate ? `<h3>${texts.PARTS.mate[0]}</h3>${story(h.star)}` : ''}
    ${real(h)}
    ${h.seen ? `<h3>How anybody knows</h3>${story(h.seen)}` : ''}
    ${h.ly ? `${button('See where it is in the sky', `holes:sky`, true)}` : ''}${h.galaxy ? button('See its galaxy', `galaxy:${h.galaxy}`, true) : ''}
    <h3>How true this is</h3>${story(h.drawn, ...texts.HONESTLY)}
    ${doors([[h.source[0], 'Where this is from', esc(h.source[1])]])}
    ${others(h, texts)}`,
  ];
}

/** What there is to see at this one, as its names on the picture say. */
const partsOf = h => ['shadow', 'ring', ...(h.gas && scene.holes.gas ? [...(h.gas.radio ? [] : ['far']), 'coming', 'leaving'] : []), ...(h.mate ? ['mate'] : []), 'window'];
/** Something on the picture that was pressed. */
function part(c, texts) {
  const { hole: h, part: id } = c,
    [name, , more] = texts.PARTS[id],
    rest = partsOf(h).filter(p => p !== id);
  return [
    name,
    `${back(esc(h.name))}<h2>${esc(name)}</h2>${story(id === 'mate' ? h.star : more)}
    ${rest.length ? `<h3>What else there is to see</h3>${rows(rest.map(p => [`holes:part:${p}`, esc(texts.PARTS[p][0]), '', esc(texts.PARTS[p][1])]))}` : ''}`,
  ];
}

// --- Falling in --------------------------------------------------------------------------------------------------------------------

/** The last of the moments that has come, by its place in the list. */
export const momentNow = (c, { FALL }) => Math.max(0, FALL.findLastIndex(([r]) => c.t >= filmTo(r) - 0.01));
/** Whether anybody would live through it. */
function survive(h) {
  const torn = tornAt(h.suns),
    km = torn * radiusOf(h);
  return torn > 1
    ? `Not with this one. Already ${wide(km)} from its middle, long before you get to the horizon, your feet would be pulled so much harder than your head that it tears you apart. The heavier a hole is, the later that comes. Into the one in the middle of our Galaxy, you could fall in one piece.`
    : `For a while, yes. The heavier a hole is, the gentler its horizon, and at this one you would feel nothing at all. Only ${wide(km)} from the middle, ${brief(beatOf(h) * (fallTime(FROM) - fallTime(FROM, torn)))} before the end, your feet would be pulled so much harder than your head that it tears you apart.`;
}
function falls(c, texts) {
  const { hole: h } = c,
    { FALL } = texts,
    beat = beatOf(h),
    in1 = beat * (fallTime(FROM) - fallTime(FROM, 1)),
    to1 = beat * fallTime(FROM, 1),
    i = momentNow(c, texts);
  return [
    `Falling into ${h.name}`,
    `${back(esc(h.name))}<h2>Falling into ${esc(h.name)}</h2>
    <p data-moment>${esc(FALL[i][3])}</p>
    ${c.ready ? `${button(c.over ? 'Fall in again' : c.runs ? 'Stop' : 'Play', 'holes:play')}${c.free ? button('Look ahead', 'holes:follow', true) : ''}` : ''}
    ${live(c)}
    <h3>On the way</h3><ul class="rows marked">${FALL.map(([r, , line], n) => `<li><button data-do="holes:to:${n}"${n === i ? ' aria-current="true"' : ''}><b>${esc(line)}</b><em>${r > 0.05 ? `${r} ${r === 1 ? 'radius' : 'radii'}` : ''}</em></button></li>`).join('')}</ul>
    <h3>How long it takes</h3><p>On your own watch, ${brief(to1)} from where you let go to the horizon, and then ${brief(in1)} to the middle. This film takes ${lasting(TAKES)} for any of them, and goes slower where most happens.</p>
    <p>The line on the strip below shows how fast your watch seems to go when somebody far away looks at it. For them, you never get past the horizon. Your light only gets redder and fainter, until it is gone.</p>
    <h3>Would you live through it?</h3>${story(survive(h))}
    <h3>How true this is</h3>${story('The sky is what you would see if you fell freely, without an engine, from so far away. It moves together and turns blue on one side because you are so fast.', ...texts.HONESTLY)}`,
  ];
}

// --- One line for the picture --------------------------------------------------------------------------------------------------------

export function sayHoles() {
  const texts = known.about?.holes,
    c = state.hole;
  if (!texts || !c || c.waiting) return '';
  if (c.view === 'fall') return c.ready ? texts.FALL[momentNow(c, texts)][2] : '';
  if (c.part) return texts.PARTS[c.part][1];
  if (isClose()) return texts.PARTS.window[1];
  return c.key === 'all' ? 'Light bends around it, so we see what is behind it.' : c.hole.line;
}
