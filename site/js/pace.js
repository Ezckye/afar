// Finds the sharpest picture that a device can draw without the movement getting jerky, and keeps looking: a black hole asks for far more
// than a starry sky. Knows nothing about the page, so that it can be tested.
//
// All it has to go by is how long each picture took. It draws less when they come too slowly, and dares to draw more again after a while.
// Some devices simply show 30 pictures a second, such as a phone that saves power. Drawing less doesn't help there, so then it goes back.

/** Milliseconds between two pictures that still look smooth. */
const SMOOTH = 21,
  /** How long to look before making up our mind, in ms and in pictures. */
  LOOK = 450,
  PICTURES = 9,
  /** Those that come very slowly don't need as many. */
  SOONER = 1200,
  FEWER = 4,
  /** A single picture that takes this long is a hiccup: something was loaded, or the page was in the background. One after the other, they are not. */
  HICCUP = 250;
/** Steps to try before we believe that drawing less doesn't help. */
const TRIES = 3;

/** How long pictures take as a rule. The slowest few don't count: they are there whenever something new arrives. */
function usual(gaps) {
  const sorted = gaps.toSorted?.((a, b) => a - b) ?? [...gaps].sort((a, b) => a - b),
    most = sorted.slice(0, Math.ceil(sorted.length * 0.8));
  return most.reduce((sum, g) => sum + g, 0) / most.length;
}

/** `steps` is how many ways to draw there are, from 0, the sharpest, to the last, the lightest. */
export function makePace(steps, { at = 0, smooth = SMOOTH } = {}) {
  let step = Math.min(at, steps - 1),
    gaps = [],
    long = 0, // hiccups in a row
    since = 0, // when we began to look
    slow = 0, // how many looks in a row were too slow, or quick enough to dare more
    quick = 0,
    going = null, // on the way down: { from, was, tries }
    limit = 0, // as fast as this device goes, however little we draw
    dared = 0, // when we last dared to draw more, or 0 if that is settled
    patience = 8e3;
  const barred = new Map(); // steps that were too much, and until when
  const move = to => {
    step = to;
    gaps = [];
    since = 0;
    slow = quick = 0;
    return true;
  };

  /** Time to decide: pictures come every `t` ms. */
  function judge(t, now) {
    const enough = Math.max(smooth, limit * 1.25);
    if (limit && t < limit * 0.8) limit = 0; // it can do better after all
    if (t <= enough) {
      going = null;
      slow = 0;
      quick = t < enough * 0.88 ? quick + 1 : 0;
      if (dared > 0 && now - dared > 20e3) [dared, patience] = [0, 8e3]; // that went well
      if (!step || quick < 4 || barred.get(step - 1) > now) return false;
      dared = now;
      return move(step - 1);
    }
    quick = 0;
    if (dared && now - dared < 5e3 && step < steps - 1 && !going) {
      // That was too much. The next try takes longer to come, and longer each time.
      barred.set(step, now + patience);
      patience = Math.min(patience * 2, 240e3);
      dared = 0;
      return move(step + 1);
    }
    if (++slow < 2 && !going) return false;
    if (!going) going = { from: step, was: t, tries: 0 };
    else if (t < going.was * 0.9) going = { from: step, was: t, tries: 0 }; // it helps
    else if (++going.tries >= TRIES || step === steps - 1) {
      // It makes no difference, so something else holds us up.
      const { from } = going;
      going = null;
      limit = t;
      return from !== step && move(from);
    }
    return step < steps - 1 && move(Math.min(steps - 1, step + (t > enough * 5 ? 3 : t > enough * 2.5 ? 2 : 1))); // whoever is far behind doesn't have to go down one by one
  }

  return {
    get step() {
      return step;
    },
    /** Call this with every picture that came as soon as it could. `gap` is the time since the one before. Returns true if the step changed. */
    note(gap, now) {
      long = gap > HICCUP ? long + 1 : 0;
      if (long && long < 4) {
        gaps = [];
        return false;
      }
      if (!gaps.length) since ||= now + 150; // the first ones after a change don't count
      if (now < since) return false;
      gaps.push(gap);
      if ((gaps.length < PICTURES || now - since < LOOK) && (gaps.length < FEWER || now - since < SOONER)) return false;
      const t = usual(gaps);
      gaps = [];
      since = now;
      return judge(t, now);
    },
    /** We look at something else, which may be easier to draw. */
    elsewhere() {
      barred.clear();
      patience = 8e3;
      quick = 0;
    },
  };
}
