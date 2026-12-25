// Digs words into the ground of the Moon away from the page, so that typing never has to wait for it. It gets a picture of the words, or a file with the
// heights of a piece of real ground, and sends back what a graphics card needs. Each answer carries the number of its question.
import { dug, unpacked } from './digging.js';

onmessage = async ({ data: { id, words, ground } }) => {
  try {
    const answer = words ? dug(words) : await unpacked(ground);
    postMessage({ id, ...answer }, answer.levels.map(l => l.data.buffer));
  } catch (e) {
    postMessage({ id, failed: e.message });
  }
};
