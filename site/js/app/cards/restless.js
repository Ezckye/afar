// What the card says about the restless Earth: this week's earthquakes, one of them as its waves go by, and the plates of the crust.
import { state, scene } from '../state.js';
import { time, clock, DAY } from '../time.js';
import { known } from '../know.js';
import { arrival } from '../../inside.js';
import { EDGES } from '../../scene/restless.js';
import { LEAST, often, homes, noticed, sizeWord, small } from '../../quakes.js';
import { clockIn, count, lasting, num, plural, stop, upper } from '../../words.js';
import { esc, soft, story, link, button, back, rows, facts } from './parts.js';

const great = () => known.about?.quakes.GREAT ?? [];
/** Long ago, only the date matters, as it is in the history books. */
const old = q => Date.now() - q.ms > 300 * DAY;
const when = q => (old(q) ? `on ${clockIn('UTC').long(q.ms)}` : clock.soon(q.ms));
const about = km => num(km < 100 ? km : Math.round(km / 10) * 10);

/** In a list: how strong, where, and when. */
const row = q => [`quake:${q.id}`, `${q.mag.toFixed(1)} ${esc(q.name)}`, old(q) ? clockIn('UTC').long(q.ms).slice(-4) : clock.soon(q.ms).replace(/ at .*/, ''), esc(q.line ?? `${about(q.deep)} km down`)];

const SHOW = [
  ['quakes', 'Earthquakes'],
  ['edges', 'Edges of the plates'],
];
const show = () =>
  `<h3>Show</h3><div class="checks">${SHOW.map(([key, name]) => `<label><input type="checkbox" data-now="${key}" ${scene.restless.shown[key] ? 'checked' : ''}>${name}</label>`).join('')}</div>
  <ul class="key">${EDGES.map((color, i) => `<li><i style="background:rgb(${color.map(c => Math.round(c * 255))})"></i>${['Plates move apart', 'Slide past each other', 'Push together'][i]}</li>`).join('')}</ul>`;

const plateUnder = place => known.plates?.byCode.get(known.plates.under(place));
const plateLink = p => link(`${esc(p.name)} Plate`, `plate:${p.code}`);
/** For the view of the Earth from space: the strongest lately, and the way to the rest. */
export function lately() {
  const recent = state.quakes?.filter(q => Date.now() - q.ms < 2 * DAY).slice(0, 2) ?? [];
  return `<h3>Happening on Earth</h3>${recent.length ? rows(recent.map(row)) : ''}${button('Earthquakes and plates', 'happening', true)}`;
}

export function sayNow() {
  const { quakes } = state;
  if (!quakes?.length) return '';
  const day = quakes.filter(q => Date.now() - q.ms < DAY).length;
  return day ? `The Earth has shaken ${count(day, 'time').toLowerCase().replace(/^one time$/, 'once')} since yesterday.` : `${count(quakes.length, 'earthquake')} this week.`;
}
export function now() {
  const { quakes, quakesShown } = state,
    title = 'Happening on Earth',
    mine = plateUnder(state.place);
  const list = !quakes
    ? soft(state.down.has('earthquakes') ? 'The US Geological Survey isn’t answering. Trying again.' : 'Asking the US Geological Survey…')
    : `<p>${count(quakes.length, 'earthquake')} of magnitude ${LEAST} or more in the last seven days. ${quakes.length > 200 ? 'That is more than usual: a great one is followed by hundreds of smaller ones.' : quakes.length < 60 ? 'That is fewer than usual.' : 'That is an ordinary week.'}</p>${rows(quakes.slice(0, quakesShown).map(row))}${
        quakes.length > quakesShown ? `<p style="margin-top:8px">${link('Show more', 'morequakes')}</p>` : ''
      }`;
  return [
    title,
    `${back()}<h2>${title}</h2>${list}
    <h3>Why there?</h3><p>The Earth’s crust is broken into plates that creep along by a few centimeters a year. Where they meet, they stick, and then they slip all at once.${mine ? ` ${esc(state.place.name)} rides on the ${plateLink(mine)}.` : ''} Press anywhere on the globe to see what it rides on.</p>
    <h3>Great ones to play again</h3>${great().length ? rows(great().map(row)) : soft('Loading…')}
    ${show()}
    <p class="soft" style="margin-top:12px">Orange rings are from the last day, and paler ones from the days before. Earthquakes are measured by the <a href="https://earthquake.usgs.gov/" target="_blank" rel="noopener">US Geological Survey</a>.</p>`,
  ];
}

/** What its depth means. */
function depthOf({ deep, mag }) {
  if (deep >= 300) return 'So deep, rock is too hot to snap. Only a slab of old sea floor that is sinking into the Earth stays cold enough, and even there nobody is sure how it breaks.';
  if (deep >= 70) return 'That is far below the crust. A slab of old sea floor is sinking into the Earth there, still cold enough to break.';
  return mag >= 6.5 ? 'It was close under the ground, where earthquakes do the most harm.' : null;
}
/** What the visitor's own place noticed of it. */
function hereOf(q) {
  const { p, s, slow, km, degrees, sway } = noticed(q, state.place),
    home = esc(state.place.name),
    past = q.ms + slow * 1000 < Date.now(),
    passed = p ?? s ?? slow;
  if (degrees < 1.5) return past ? `This was close to ${home}.` : '';
  const first = `Its first waves ${past ? 'got' : 'get'} to ${home} after ${lasting(passed)}${p ? `, straight through ${about(km * 0.9)} km and more of rock` : ''}.`;
  return `${first}${sway ? ` Later, the slow ones ${past ? 'moved' : 'move'} the ground there up and down by ${small(sway)}. That takes about 20 seconds each time, so nobody ${past ? 'felt' : 'feels'} it.` : ''}`;
}

export function quake({ quake: q }) {
  if (state.shake) return waves(state.shake);
  const { deep, mag, off, felt, alert } = q;
  return [
    q.name,
    `${back('All earthquakes')}<h2>${esc(q.name)}</h2>
    <p>A ${sizeWord(mag)} earthquake${off ? `, ${esc(off)}` : ''}. It struck ${stop(when(q))}</p>
    ${story(...(q.text ?? [depthOf(q)]))}
    ${facts([
      ['Magnitude', mag.toFixed(1)],
      ['Depth', `${deep === 10 && !q.text ? 'About ' : ''}${about(deep)} km`],
      ['As strong or stronger', upper(often(mag))],
      ['Energy of its waves', `What ${homes(mag)} American homes use in a year`],
      felt > 0 && ['Felt by', `${plural(felt, 'person', 'people')} who told the Survey`],
      (alert === 'orange' || alert === 'red') && ['Expected harm', alert === 'red' ? 'Severe' : 'Serious'],
    ])}
    <p style="margin-top:12px">${hereOf(q)}</p>
    ${button('Watch its waves cross the Earth', 'waves')}${button('Cut the Earth open', 'cut', true)}
    ${deep === 10 && !q.text ? soft('When its depth is hard to tell, the Survey puts it down as 10 km.') : ''}
    ${q.text ? '' : `<p style="margin-top:12px"><a href="https://earthquake.usgs.gov/earthquakes/eventpage/${esc(q.id)}" target="_blank" rel="noopener">More at the US Geological Survey</a></p>`}`,
  ];
}

/** Minutes and seconds since the earthquake. */
const since = q => (time.ms - q.ms) / 1000;
const minutes = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** What to look at now, while its waves are on their way. */
export function sayQuake() {
  if (!state.shake) return '';
  const { q, cut } = state.shake,
    t = since(q),
    home = state.place.name,
    n = noticed(q, state.place);
  if (t < 0) return '';
  if (cut) {
    const through = arrival('p', 180, q.deep),
      [wall, inner] = [450, 670].map(at => at - q.deep * 0.11);
    if (t < 170) return 'The deeper they get, the faster they go.';
    if (t < wall) return 'Rock lets both kinds of wave through.';
    if (t < inner) return 'P waves cross into the core. It is liquid iron.';
    if (t < through) return 'S waves can’t follow: a liquid won’t carry them.';
    if (t < through + 230) return `${Math.round(through / 60)} minutes, and they have crossed the whole Earth.`;
    return 'Where nothing arrives is the shadow of the core.';
  }
  const slow = t > 5000;
  if (t < 25) return `Magnitude ${q.mag.toFixed(1)}. Its waves are on their way.`;
  if (n.p && t < n.p) return `P waves reach ${home} in ${lasting(n.p - t)}.`;
  if (n.s && t < n.s) return `S waves reach ${home} in ${lasting(n.s - t)}.`;
  if (t < n.slow) return `Surface waves reach ${home} in ${lasting(n.slow - t)}.`;
  return slow ? 'On the far side of the Earth, the slow waves meet.' : 'The slow waves go all the way around.';
}
/** While we watch: which waves have reached the visitor's place, and what is what. */
function waves({ q, cut }) {
  const t = since(q),
    n = noticed(q, state.place),
    home = esc(state.place.name),
    { WAVES, LAYERS, SHADOW } = known.about?.quakes ?? {},
    title = cut ? 'Through the Earth' : 'Around the Earth',
    done = !time.rate && !time.live;
  const arrive = (key, seconds) => {
    const [name, text] = WAVES[key],
      left = seconds - t;
    return `<li><i class="${key}"></i><b>${name}</b><em>${seconds === null ? 'Kept away by the core' : left > 0 ? (t < 0 ? `After ${lasting(seconds)}` : `In ${lasting(left)}`) : `Passed after ${lasting(seconds)}`}</em><span>${text}</span></li>`;
  };
  return [
    title,
    `${back(esc(q.name))}<h2>${title}</h2><p>Magnitude ${q.mag.toFixed(1)}${t < 0 ? '. About to begin.' : `, <b class="count">${minutes(t)}</b> minutes after it struck.`}</p>
    ${button(done ? 'Play it again' : 'From the start', cut ? 'cut' : 'waves')}${button(cut ? 'Close it, and see them on the ground' : 'Cut the Earth open', cut ? 'waves' : 'cut', true)}
    ${WAVES ? `<h3>On their way to ${home}</h3><ul class="waves">${arrive('push', n.p)}${arrive('shear', n.s)}${cut ? '' : arrive('slow', n.slow)}</ul>` : ''}
    ${
      cut && LAYERS
        ? `<h3>What is down there</h3>${LAYERS.map(([name, deep, text]) => `<p class="layer"><b>${name}</b> <em>down to ${deep}</em><br>${text}</p>`).join('')}<h3>How we know</h3>${story(...SHADOW)}`
        : `<p class="soft" style="margin-top:12px">They are drawn far longer than they are, or you could not see them. When they get where is real.</p>`
    }
    ${cut ? soft('The colors are ours: nobody has seen it. How deep each layer goes, and when the waves pass, is real. The cut runs through the earthquake, the middle of the Earth and your own place.') : ''}`,
  ];
}

/** How fast two plates move, given in mm a year. */
const yearly = mm => (mm < 1 ? 'Hardly at all' : mm < 10 ? `${Math.round(mm)} mm a year` : `${(mm / 10).toFixed(mm < 99.5 ? 1 : 0).replace('.0', '')} cm a year`);
export function plate({ plate: code }) {
  const { plates, about } = known;
  if (!plates) return ['Plates', `${back('Happening on Earth')}<h2>Plates</h2>${soft('Loading…')}`];
  const { name, area } = plates.byCode.get(code),
    near = plates.neighbors(code).sort((a, b) => b.long - a.long),
    named = n => `${esc(plates.byCode.get(n.other).name)} Plate`,
    { PLATES, MOVES } = about.plates,
    here = plates.under(state.place) === code;
  return [
    `${name} Plate`,
    `${back('Happening on Earth')}<h2>${esc(name)} Plate</h2>
    ${story(...(PLATES[code]?.text ?? [`One of the small pieces that the Earth’s crust is broken into. It is caught between the ${plates.byCode.get(near[0].other).name} Plate and the ${plates.byCode.get(near[1].other).name} Plate.`]))}
    ${here ? `<p>${esc(state.place.name)} rides on it.</p>` : ''}
    ${facts([
      ['Size', area < 1 ? `${num(area * 1e6)} square km` : `${area} million square km`],
      ['Part of the Earth’s surface', area > 0.05 && `${(area / 5.1).toFixed(area > 2.5 ? 0 : area > 0.5 ? 1 : 2)}%`],
    ])}
    <h3>Its longest edges</h3>${rows(near.slice(0, 7).map(n => [`plate:${n.other}`, named(n), yearly(n.pace), MOVES[n.kind]]))}
    <p class="soft" style="margin-top:12px">How fast they move against each other is worked out from the sea floor, from the way the ground slips in earthquakes, and from satellites. The edges are from <a href="https://doi.org/10.1029/2001GC000252" target="_blank" rel="noopener">Peter Bird’s map of 52 plates</a>.</p>`,
  ];
}
