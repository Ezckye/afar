// Stands in for the cards in later.js until they are here. Until then the sentence and the bar are empty, and the card says so. Once they are, the page is written again.
import { changed } from '../state.js';

let all = null,
  asked = null;
/** Fetch them. Whoever asks again gets the same answer, unless it failed. */
export const fetchCards = () =>
  (asked ??= import('./later.js').then(
    cards => {
      all = cards;
      changed();
      return cards;
    },
    e => {
      asked = null;
      throw e;
    },
  ));
/** What `name` in later.js says, or `empty` as long as it isn't here. */
const once =
  (name, empty) =>
  (...asks) => {
    if (all) return all[name](...asks);
    if (!asked) fetchCards().catch(e => console.warn('afar: cards:', e.message));
    return empty;
  };
const WAIT = ['One moment', '<h2>One moment</h2>'];

export const openSearch = () => (all ? all.openSearch() : fetchCards().then(cards => cards.openSearch()));
export const sayMine = once('sayMine', ['', '']);
export const sayLoose = once('sayLoose', ['', '']);
export const sayBoost = once('sayBoost', ['', '']);
export const sayThrough = once('sayThrough', ['', '']);
export const sayLife = once('sayLife', ['', '']);
export const sayUmbra = once('sayUmbra', ['', '']);
export const sayLights = once('sayLights', ['', '']);
export const sayRipples = once('sayRipples', ['', '']);
export const saySunless = once('saySunless', ['', '']);
export const sayPostcard = once('sayPostcard', ['', '']);
export const sayCrash = once('sayCrash', ['', '']);
export const sayBurst = once('sayBurst', ['', '']);
export const sayElsewhere = once('sayElsewhere', ['', '']);
export const sayWords = once('sayWords', ['', '']);
export const sayEyes = once('sayEyes', ['', '']);
export const sayOutward = once('sayOutward', ['', '']);
export const sayAboard = once('sayAboard', ['', '']);
export const sayHeart = once('sayHeart', ['', '']);
export const sayGrains = once('sayGrains', ['', '']);
export const sayVisitor = once('sayVisitor', ['', '']);
export const sayMirror = once('sayMirror', ['', '']);
export const saySmall = once('saySmall', ['', '']);
export const sayComets = once('sayComets', ['', '']);
export const sayRocks = once('sayRocks', ['', '']);
export const mineBar = once('mineBar', []);
export const looseBar = once('looseBar', []);
export const boostBar = once('boostBar', []);
export const throughBar = once('throughBar', []);
export const lifeBar = once('lifeBar', []);
export const umbraBar = once('umbraBar', []);
export const lightsBar = once('lightsBar', []);
export const ripplesBar = once('ripplesBar', []);
export const sunlessBar = once('sunlessBar', []);
export const postcardBar = once('postcardBar', []);
export const crashBar = once('crashBar', []);
export const burstBar = once('burstBar', []);
export const elsewhereBar = once('elsewhereBar', []);
export const wordsBar = once('wordsBar', []);
export const eyesBar = once('eyesBar', []);
export const outwardBar = once('outwardBar', []);
export const aboardBar = once('aboardBar', []);
export const heartBar = once('heartBar', []);
export const grainsBar = once('grainsBar', []);
export const visitorBar = once('visitorBar', []);
export const mirrorBar = once('mirrorBar', []);
export const mine = once('mine', WAIT);
export const loose = once('loose', WAIT);
export const boost = once('boost', WAIT);
export const through = once('through', WAIT);
export const life = once('life', WAIT);
export const umbra = once('umbra', WAIT);
export const lights = once('lights', WAIT);
export const ripples = once('ripples', WAIT);
export const sunless = once('sunless', WAIT);
export const postcard = once('postcard', WAIT);
export const crash = once('crash', WAIT);
export const burst = once('burst', WAIT);
export const elsewhere = once('elsewhere', WAIT);
export const words = once('words', WAIT);
export const eyes = once('eyes', WAIT);
export const outward = once('outward', WAIT);
export const aboard = once('aboard', WAIT);
export const heart = once('heart', WAIT);
export const grains = once('grains', WAIT);
export const visitor = once('visitor', WAIT);
export const mirror = once('mirror', WAIT);
export const small = once('small', WAIT);
export const comet = once('comet', WAIT);
export const rock = once('rock', WAIT);
