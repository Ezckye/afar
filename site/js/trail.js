// The way of a visit through the pages, kept in the browser's history. What the visitor opens gets an entry of its own there, so that the back
// button, or the swipe that stands for it on a phone, leads to the page before and not out of here.

/** `history` is the browser's, `start` the address that the visit begins with, and `write(address)` makes a whole one of it. */
export function makeTrail(history, start, write = address => `#${address}`) {
  const trail = []; // the addresses of the entries, as far as we know them
  let at = history.state?.step ?? 0, // which one we are at. After a reload that need not be the first
    asked = false, // the visitor has done something since the last address was written
    going = false; // we are on the way back to the entry before
  trail[at] = start;
  if (history.state?.step === undefined) history.replaceState({ step: at }, '');
  return {
    /** The visitor has pressed or turned something, so what opens next is a step of theirs. */
    ask() {
      asked = true;
    },
    /** What opens next opens by itself. */
    settle() {
      asked = false;
    },
    /**
     * The page now shows what this address stands for. A step of the visitor gets an entry of its own, and all that the page does by itself changes the
     * one that is there. Whoever returns to the page before, as by closing (`closed`) what lay over it, goes back to its entry.
     */
    show(address, closed = false) {
      if (going || address === trail[at]) return;
      if ((asked || closed) && at && address === trail[at - 1]) {
        going = true;
        return history.back();
      }
      const own = asked;
      asked = false;
      if (own) trail.length = ++at;
      trail[at] = address;
      history[own ? 'pushState' : 'replaceState']({ step: at }, '', write(address));
    },
    /** The browser has gone to another entry, or to an address that someone typed. Returns whether we sent it there, so that there is nothing to open. */
    arrive(address) {
      const step = history.state?.step,
        sent = going;
      if (step === undefined) {
        trail.length = ++at;
        history.replaceState({ step: at }, '');
      } else at = step;
      trail[at] = address;
      going = asked = false;
      return sent;
    },
  };
}
/** Open an address, or as much of it as `open` can: without its last part, then without the one before that. Returns what was opened, or '' if nothing was. */
export function asFarAsItGoes(address, open) {
  for (let part = address; part; part = part.slice(0, Math.max(0, part.lastIndexOf('/')))) if (open(part)) return part;
  return '';
}
