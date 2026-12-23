// What the card says about everything that is happening on Earth now, with a page for each kind. The pages are in the files beside this one.
import { state, scene } from '../state.js';
import { DAY } from '../time.js';
import { erupting } from '../nature.js';
import { count, num, upper } from '../../words.js';
import { inWords, whereAt } from '../../cyclones.js';
import { inCountry } from '../landmarks.js';
import { known } from '../know.js';
import { esc, button, back, rows } from './parts.js';
import { earthquakes, row as quakeRow, sayQuakes, sinceYesterday } from './quakes.js';
import { row as stormRow, sayStorms, storms, stormsNow } from './cyclones.js';
import { row as volcanoRow, sayVolcanoes, volcanoes } from './volcanoes.js';
import { icebergs, largest, sayIce } from './ice.js';
import { fires, sayFires } from './fires.js';

const lead = names => (names.length > 3 ? `${names.slice(0, 2).join(', ')} and ${count(names.length - 2, 'more', 'more').toLowerCase()}` : names.join(', '));
/** One line for each kind: its page, its name, how many there are, and the most remarkable one. */
function kinds() {
  const turning = stormsNow(),
    [strongest] = state.quakes ?? [],
    busy = state.nature?.erupting ?? [],
    giant = largest(),
    { ice } = state.nature ?? {},
    { fires: f } = state;
  const list = [
    ['storms', 'Storms', state.nature && (turning.length ? `${turning.length} now` : 'None now'), turning.length ? `${esc(turning[0].name)} is a ${inWords(whereAt(turning[0].path, Date.now()))}` : 'And great ones of the past'],
    ['earthquakes', 'Earthquakes', state.quakes && `${num(state.quakes.length)} this week`, strongest ? `The strongest: ${strongest.mag.toFixed(1)}, ${esc(strongest.name)}` : 'Asking the US Geological Survey…'],
    ['volcanoes', 'Volcanoes', busy.length && `${busy.length} in the news`, busy.length ? esc(lead(busy.map(v => v.name))) : 'And 1,200 that are quiet'],
    ['icebergs', 'Icebergs', ice && `${ice.length} giants`, giant ? `${giant.name} is the largest: ${known.about?.icebergs.compare(giant.area) ?? `${num(giant.area)} km²`}` : 'All around Antarctica'],
    ['fires', 'Fires', f && `${num(f.count)} a day`, f ? `Most of them in ${esc(inCountry(f.countries[0][0]))}` : 'Seen from space by their heat'],
  ];
  return rows(list.map(([topic, name, note, more]) => [`happening:${topic}`, name, note || '', upper(more)]));
}
const SHOW = { storms: 'Storms', quakes: 'Earthquakes', volcanoes: 'Volcanoes', ice: 'Icebergs', fires: 'Fires' };
function everything() {
  return [
    'Happening on Earth',
    `${back()}<h2>Happening on Earth</h2>
    <p>Storms turn, the ground shakes, and volcanoes glow. All of it is real, and from the last few days. Press any sign on the globe.</p>
    ${kinds()}
    <h3>Show</h3><div class="checks">${Object.entries(SHOW)
      .map(([kind, name]) => `<label><input type="checkbox" data-now="${kind}" ${scene.restless.shown[kind] ? 'checked' : ''}>${name}</label>`)
      .join('')}</div>`,
  ];
}
const PAGES = { all: everything, earthquakes, storms, volcanoes, icebergs, fires };
/** The page about a topic. The topics are in scene/signs.js. */
export const now = ({ now: topic }) => PAGES[topic]();

function sayAll() {
  if (!state.nature) return sayQuakes();
  const turning = stormsNow().length,
    busy = state.nature.erupting.length;
  return turning ? `${count(turning, 'storm')} and ${count(busy, 'restless volcano', 'restless volcanoes').toLowerCase()} right now.` : sayQuakes();
}
const SAY = { all: sayAll, earthquakes: sayQuakes, storms: sayStorms, volcanoes: sayVolcanoes, icebergs: sayIce, fires: sayFires };
export const sayNow = topic => SAY[topic]();

/** For the view of the Earth from space: the most remarkable things right now, and the way to the rest. */
export function lately() {
  const quake = state.quakes?.find(q => Date.now() - q.ms < 2 * DAY),
    [storm] = stormsNow(),
    volcano = erupting().find(m => !m.now.quiet);
  const list = [storm && stormRow(storm), quake && quakeRow(quake), volcano && volcanoRow(volcano, 'Erupting')].filter(Boolean);
  return `<h3>Happening on Earth</h3>${list.length ? rows(list) : ''}${button('Storms, earthquakes, volcanoes…', 'happening', true)}`;
}
