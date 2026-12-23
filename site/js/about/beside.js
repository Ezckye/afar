// Spacecraft up close: what to say about each one, and about its parts. `whole` is what to call it in a sentence, and `model` says what
// about our picture is not as it really is at this moment.
//
// `at` is where a part is, in meters from the middle of the model: forward, to the left and up. If it moves, `on` is the joint it hangs
// on, and `at` is its place when that joint is at rest. `size` is how large it is, `from` the best side to look at it (degrees to the
// left of straight ahead, and degrees up; null for the sunny side), and `rank` settles which names get the room. What is deep `inside` the
// craft needs a light of our own.
import { STATION } from './station.js';
import { HUBBLE, WEBB, CHANDRA } from './telescopes.js';
import { VOYAGER_1, VOYAGER_2, PIONEER_10, PIONEER_11, PARKER } from './probes.js';

export const UP_CLOSE = {
  25544: STATION,
  20580: HUBBLE,
  webb: WEBB,
  voyager1: VOYAGER_1,
  voyager2: VOYAGER_2,
  parker: PARKER,
  25867: CHANDRA,
  pioneer10: PIONEER_10,
  pioneer11: PIONEER_11,
};
