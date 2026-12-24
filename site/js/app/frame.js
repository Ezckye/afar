// Afar without anything around it, for the app: behind the icons of a desktop, or over the whole screen while nobody is there.
// The app itself is in the folder `desktop`. It calls `looking`, `hang` and `coming` through `window.afar`, and gets nothing else from the page.
import { state, scene } from './state.js';
import { time, DAY } from './time.js';
import { sit } from './seat.js';
import { files } from './liftoffs.js';
import { ahead } from '../liftoffs.js';

let every = 0; // ms between two pictures

/** How long to wait at least until the next picture. Behind the icons, one a second is enough for the Earth. A flight still runs smoothly. */
export const resting = () => (scene.camera.flying ? 0 : every);

/** Where we are looking, so that the app can look there again. */
export const looking = () => ({ hash: location.hash, view: JSON.parse(JSON.stringify(scene.camera.view)) });

/** Nothing but the picture from now on. `view`: from where. `rest`: ms between two pictures. `drift`: let the view go by, as in the window seat. */
export function hang({ view = null, rest = 0, drift = false } = {}) {
  sit();
  document.body.classList.add('hung');
  document.body.classList.toggle('adrift', drift);
  every = rest;
  if (view) scene.camera.go({ ...scene.camera.view, ...view }, { seconds: 0, ms: time.ms });
  scene.touch();
}

/** What comes next where the visitor lives, for the menu bar: bright satellites and rockets of the next ten days, soonest first. */
export const coming = (now = Date.now()) => ({
  place: state.place?.name ?? null,
  passes: (state.passes ?? []).filter(p => p.end.ms > now).map(p => ({ name: p.name, from: p.start.ms, to: p.end.ms, high: Math.round(p.top.el) })),
  launches: ahead(files.list ?? [], now)
    .filter(l => l.timed && l.at < now + 10 * DAY)
    .map(l => ({ name: l.name, at: l.at, hash: `#launch/${l.slug}` })),
});
