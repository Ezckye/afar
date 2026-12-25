// What the card, the big sentence and the bar over the foot of the picture say about words on the Moon.
import { state } from '../state.js';
import { time, clock, HOUR, DAY } from '../time.js';
import { known } from '../know.js';
import { isUp, nextDawn, nightsOf, turnedNow } from '../words.js';
import { MOST_LETTERS, PLACES, WEIGHT, YEARLY, lensFor, sightOf } from '../../carve.js';
import { num, upper } from '../../words.js';
import { button, doors, esc, facts, rows, soft, story, toExplore } from './parts.js';

export const TITLE = 'Write on the Moon';
/** No more digits than make sense: 105, 57, 1,900. */
const about = n => num(+n.toPrecision(n < 1000 ? 3 : 2));
const kmOf = km => `${km < 9.95 ? +km.toFixed(1) : about(Math.round(km))} km`;
/** "33 hours", "10 days". */
const longOf = ms => (ms < 72 * HOUR ? `${Math.round(ms / HOUR)} hours` : `${Math.round(ms / DAY)} days`);
/** What it takes to read letters of such a size, by how many times it magnifies. */
const glasses = lens => (lens === 1 ? 'Bare eyes' : `${lens}× ${lens < 50 ? 'binoculars' : 'telescope'}`);
/** "860 billion tonnes", "190 trillion tonnes". `n` is in billions. */
const tonnesOf = n => (n < 1000 ? `${about(n)} billion tonnes` : `${n < 1e4 ? +(n / 1000).toFixed(1) : about(n / 1000)} trillion tonnes`);

// --- The bar ------------------------------------------------------------------------------------------------------------------------------
const PENCIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.5L16.4 4.1a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L8.5 19zM14.2 6.3l3.5 3.5"/></svg>';
export function wordsBar() {
  const { key, text, fit, how, film } = state.words,
    { first, last } = nextDawn(),
    hidden = PLACES[key].behind,
    lens = lensFor(fit.high, PLACES[key]),
    ways = [
      ['near', kmOf(fit.high), 'Up close', how === 'near' && !film],
      ['film', longOf(last - first), 'Sunrise', !!film],
      ['far', hidden ? 'Never' : lens === 1 ? 'Bare eyes' : `${lens}×`, state.place.name.length > 13 ? 'From the Earth' : `From ${esc(state.place.name)}`, how === 'far'],
    ];
  return [
    'echo',
    `<form class="speak letter" data-words><label>${PENCIL}<input id="carved" value="${esc(text)}" maxlength="${MOST_LETTERS}" placeholder="Write something" aria-label="What to write on the Moon" autocomplete="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="done"></label><button type="button" data-do="words:send">Send it</button></form>
    <div class="picks calls" role="group" aria-label="Ways to look at it">${ways.map(([what, number, name, on]) => `<button data-do="words:${what}" aria-pressed="${on}"${what === 'far' && hidden ? ' disabled' : ''}><b>${number}</b>${name}</button>`).join('')}</div>`,
  ];
}

// --- The sentence -------------------------------------------------------------------------------------------------------------------------
/** The sentence on the picture, and a smaller one below it. */
export function sayWords() {
  const w = state.words,
    { name, behind, whole } = PLACES[w.key],
    city = state.place.name,
    lens = lensFor(w.fit.high, PLACES[w.key]),
    next = nightsOf(w)[0],
    look = next && `From ${city}, look up ${on(next.ms)}.`;
  if (!w.text.trim()) return ['Write something.', 'It is dug into the ground of the Moon as you type.'];
  if (w.film) {
    const { film } = w,
      risen = time.ms > film.last,
      fast = `${longOf(film.to - film.from)} in 22 seconds.`;
    if (w.sent) return risen ? ['Somebody has written on the Moon for you.', look ?? ''] : ['Somebody has written on the Moon for you. Wait for the Sun.', fast];
    return [`The Sun comes up over ${whole ? 'your words' : name}.`, fast];
  }
  if (w.how === 'far') {
    if (!isUp()) return [`The Moon is below the horizon of ${city} at this hour.`, look ?? ''];
    const hold = 'Hold the screen at arm’s length.',
      seen = lens === 1 ? `With bare eyes. ${hold}` : `${lens < 50 ? 'In binoculars that magnify' : 'In a telescope that magnifies'} ${lens} times. ${hold}`;
    return [Math.abs(turnedNow(w)) > 120 ? `From ${city} the Moon stands on its head, and so do your words.` : `This is how it looks from ${city}.`, seen];
  }
  if (behind) return ['Nobody on the Earth will ever read this.', 'The far side of the Moon never turns our way.'];
  if (w.sent) return ['Somebody has written on the Moon for you.', look ?? ''];
  return [lens === 1 ? 'Bare eyes are enough to read this from the Earth.' : `You need ${lens === 10 ? 'binoculars' : lens === 20 ? 'large binoculars' : 'a telescope'} to read this from the Earth.`, look ?? ''];
}
/** "tonight at 9:12 PM", "on Mon, Dec 28 at 4:07 AM". */
const on = ms => clock.soon(ms).replace(/^(?!to|this|yes)/, 'on ');

// --- The card -----------------------------------------------------------------------------------------------------------------------------
/** How the words stand on such a night, in a few words. */
function standing(w, ms) {
  const { el } = sightOf(PLACES[w.key], state.place, ms),
    turned = turnedNow(w, ms),
    lies = Math.abs(turned) > 150 ? 'upside down' : Math.abs(turned) > 60 ? 'on their side' : Math.abs(turned) > 22 ? `leaning to the ${turned > 0 ? 'right' : 'left'}` : 'upright';
  return `${Math.round(el)}° high. The words stand ${lies}.`.replace('stand on their side', 'lie on their side').replace('stand leaning', 'lean').replace('stand upside down', 'stand on their head');
}
const LIGHT = new Map([
  [true, 'The Sun comes up'],
  [false, 'The Sun goes down'],
  [null, 'Full Moon'],
]);
export function words() {
  const w = state.words,
    { fit, dug, sent, key } = w,
    { name, behind, whole } = PLACES[key],
    { THERE, LASTS, OTHERS, HOW, SOURCES } = known.about?.words ?? {},
    lens = lensFor(fit.high, PLACES[key]),
    tonnes = (dug?.km3 ?? 0) * WEIGHT, // 0 as long as nothing is written
    next = nightsOf(w),
    city = esc(state.place.name);
  return [
    TITLE,
    `${toExplore}<h2>${TITLE}</h2>${soft(sent ? 'These words came with the link that you opened. They are not Afar’s.' : 'In the real ground, in the light of the real Sun')}
    ${story(sent ? 'Every hill, crater and ridge around these words is really there, measured with a laser from above. Only the words are not. Type something else, and it is dug there instead.' : 'Type something, and it is dug into the Moon. Every hill, crater and ridge around it is really there, measured with a laser from above. Only your words are not.')}
    ${button('Send it to somebody', 'words:send')}${sent ? button('Write your own', 'words:own', true) : button('Watch the Sun come up', 'words:film', true)}
    ${soft('Whoever opens the link sees the Moon in the dark first, and then the light arrives.')}
    <h3>When to look up from ${city}</h3>${
      behind
        ? story('Never. The Moon always shows us the same side, and this is the other one.')
        : `${story(whole ? 'Low light can’t be everywhere at once over a whole Moon. When it is full, the fresh ground shows because it is lighter.' : 'On these nights the Sun is low over the words, so that their shadows are long, and the Moon is high in a dark sky.')}${rows(
            next.map(({ ms, dawn }, i) => [`words:far:${i}`, clock.full(ms), LIGHT.get(dawn), standing(w, ms)]),
          )}`
    }
    <h3>Where to write</h3>${rows(Object.entries(PLACES).filter(([k]) => k !== key).map(([k, p]) => [`words:place:${k}`, upper(p.name.replace(/^the /, '')), THERE?.[k][0] ?? '', THERE?.[k][1] ?? '']))}
    <h3>${upper(name.replace(/^the /, ''))}</h3>${THERE ? story(THERE[key][1]) : ''}
    ${facts([
      ['A capital letter', `${kmOf(fit.high)} high`],
      tonnes > 0 && ['The trenches', `${kmOf(dug.deepest)} deep`],
      ['To read it from the Earth', behind ? 'Not possible' : glasses(lens)],
      tonnes > 0 && ['Ground to dig out', tonnesOf(tonnes)],
      tonnes > 0 && ['People take as much from the Earth', `in ${about(tonnes / YEARLY)} years`],
    ])}
    ${tonnes > 0 ? soft('That counts everything: sand, metal, oil and coal, but also wood and crops.') : ''}
    ${LASTS ? `<h3>How long it would last</h3>${story(...LASTS)}<h3>Who has written there</h3>${story(...OTHERS)}<h3>How true this is</h3>${story(...HOW)}${doors(SOURCES)}` : ''}`,
  ];
}
