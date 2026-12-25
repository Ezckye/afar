// Makes the stars of another place away from the page, and counts them: there are up to a million to look through until those are found that can be seen from there.
import { deskFor } from './elsewhere.js';
import { starColor } from './stars.js';

const desk = deskFor(starColor);
onmessage = ({ data: { id, ...job } }) => {
  try {
    const answer = desk(job);
    postMessage({ id, answer }, answer.data ? [answer.data.buffer] : []);
  } catch (e) {
    postMessage({ id, failed: e.message });
  }
};
