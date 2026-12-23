// What is happening on Earth now: storms, icebergs and erupting volcanoes. The site hears of them a few times a day, and passes them on.
import { state, scene, changed } from './state.js';
import { landmarksOn } from './landmarks.js';
import { local } from '../feeds.js';

/** The new list, but with the things we know already as the same objects, so that whatever is open stays open. */
export const renew = (before, after) => {
  const known = new Map(before?.map(o => [o.id, o]));
  return after.map(o => (known.has(o.id) ? Object.assign(known.get(o.id), o) : o));
};

/** Eruptions that are new come first, and volcanoes that only rumble last. */
const news = ({ fresh, quiet }) => (quiet ? 0 : fresh ? 2 : 1),
  byNews = (a, b) => news(b) - news(a);

let arrived;
/** For whoever has to wait for it, like a link to a storm. */
export const natureHere = new Promise(resolve => (arrived = resolve));
export function useNature({ at, storms, ice, erupting }) {
  state.nature = { at: Date.parse(at), storms: renew(state.nature?.storms, storms), ice: renew(state.nature?.ice, ice), erupting: erupting.sort(byNews) };
  scene.restless.set('storms', state.nature.storms);
  scene.restless.set('ice', state.nature.ice);
  markVolcanoes();
  arrived();
}
/** Tell the volcanoes which of them are in this week's report. The signs on the globe need the busy ones first, then the famous. */
export function markVolcanoes() {
  const all = landmarksOn('earth').filter(m => m.number),
    reports = new Map(state.nature?.erupting.map(e => [e.number, e]));
  for (const m of all) m.now = reports.get(m.number) ?? null;
  const order = m => (m.now ? 1e7 : 0) + (m.noted ? 1e6 : 0) + (m.last ?? -2e4);
  scene.restless.set('volcanoes', all.sort((a, b) => order(b) - order(a)));
}
/** The volcanoes of this week's report. */
export const erupting = () =>
  landmarksOn('earth')
    .filter(m => m.now)
    .sort((a, b) => byNews(a.now, b.now));

let asked;
/** Fires are a larger file, so it is only fetched once somebody opens a page that shows them. */
export function askFires(then) {
  asked ??= local.fires().then(
    d => {
      state.fires = d;
      scene.restless.setFires(d.cells);
      changed();
    },
    e => {
      asked = null;
      console.warn('afar: fires:', e.message);
    },
  );
  asked?.then(() => state.fires && then?.());
}

let notes, reading;
/** What the Smithsonian writes about a volcano. Undefined until it is here. */
export function noteOn(number) {
  reading ??= local.volcanoTexts().then(
    d => {
      notes = d;
      changed();
    },
    () => (reading = null),
  );
  return notes?.[number];
}
