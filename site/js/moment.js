// The clock that everything on the picture moves by. It is the browser's own, in milliseconds since the page was opened, except while a clip is being
// made: then it goes on from one picture of the clip to the next, however long each of them takes to draw.
let held = null, // the moment that is being drawn for a clip
  ahead = 0, // a clip may be made in less time than it lasts. So that nobody goes back in time afterwards, this is how much the browser's clock is behind
  given = 0; // when the last clip gave the clock back

export const moment = () => held ?? performance.now() + ahead;
/** The browser says when it asked for a picture. This is what our own clock said then, but never a moment that a clip has shown already. */
export const since = stamp => Math.max(given, stamp + ahead);
/** Take the clock over. From now on it stands at `ms`, until it is told to go on. */
export const holdAt = ms => (held = ms);
export function letRun() {
  if (held === null) return;
  ahead = Math.max(ahead, held - performance.now());
  given = held;
  held = null;
}
