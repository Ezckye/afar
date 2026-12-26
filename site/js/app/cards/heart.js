// What the card, the big sentence and the bar say about the star that beats like a heart.
import { state } from '../state.js';
import { known } from '../know.js';
import { leftOver, neighborsOf, starFor } from '../heart.js';
import { FASTEST, HEARTS, SLOWEST, aboutStar, nameOf } from '../../heart.js';
import { digits, inWords } from '../../film.js';
import { num, whole } from '../../words.js';
import { button, doors, esc, facts, rows, soft, story, toExplore } from './parts.js';

const TITLE = 'The star that beats like you',
  about = () => known.about?.heart ?? {},
  fill = (text = '', values = {}) => text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? ''),
  perMinute = turn => (60 / turn).toFixed(60 / turn < 200 ? 2 : 0).replace(/\.?0+$/, m => (m.includes('.') ? '' : m)),
  seconds = s => (s < 0.1 ? s.toFixed(4) : s < 10 ? s.toFixed(3) : s.toFixed(1));
function valuesOf({ star, key, rate, mine }) {
  const { WHOSE = {} } = about(),
    a = aboutStar(star);
  return {
    name: nameOf(star),
    whose: fill(mine ? WHOSE.mine : Object.hasOwn(HEARTS, key) ? WHOSE[key] : rate ? WHOSE.rate : WHOSE.rest, { rate }),
    turn: seconds(star.turn),
    far: digits(star.ly),
    way: inWords(a.onTheWay),
    apart: digits(a.apart),
    later: (a.later * 1e9).toPrecision(2).replace(/^(\d+)\.0$/, '$1'),
    age: inWords(a.age),
    beats: inWords(a.beats),
    n: mine?.n,
    short: mine?.short.toFixed(2),
    long: mine?.long.toFixed(2),
  };
}
export function sayHeart() {
  const w = state.heart,
    { SAY } = about();
  if (!SAY || !w) return [`${TITLE}.`, ''];
  if (w.waiting) return Object.values(w.failed ? SAY.failed : SAY.wait);
  if (w.star) {
    const v = valuesOf(w),
      said = SAY[w.view];
    return [whole(fill(said.line, v)), fill(said.why, v)];
  }
  const left = leftOver(w);
  if (w.taps.length < 3) return [SAY.tap.line, fill(w.few && !w.taps.length ? SAY.few.why : SAY.tap.why, { all: num(left) })];
  const rate = Math.round((60000 * (w.taps.length - 1)) / (w.taps.at(-1) - w.taps[0]));
  return [fill(left < 2 ? SAY.going.one.line : SAY.going.line, { left: num(left) }), fill(SAY.going.why, { rate })];
}
export function heartBar() {
  const w = state.heart;
  if (w.waiting) return [];
  if (!w.star) return ['echo', '<div class="speak"><button data-do="heart:tap">Tap here at each beat</button></div>'];
  return [
    'echo',
    `<div class="picks calls" role="group" aria-label="What to look at">${[
      ['view:all', 'From afar', 'Where it is', w.view === 'all'],
      ['view:close', 'Up close', '24 km wide', w.view === 'close'],
      ['view:beam', 'Its beam', 'Beat by beat', w.view === 'beam'],
      ['sound', w.loud ? 'Sound off' : 'Sound on', 'Its knocks', w.loud],
      ['again', 'Tap', 'Your pulse', false],
    ].map(([what, name, more, on]) => `<button data-do="heart:${what}" aria-pressed="${on}"><b>${name}</b>${more}</button>`).join('')}</div>`,
  ];
}
export function heart() {
  const w = state.heart,
    t = about().HEART,
    head = `${toExplore}<h2>${TITLE}</h2>`;
  if (w.waiting || !t) return [TITLE, head + story(w.failed ? about().SAY?.failed.why ?? '' : 'Fetching the list of dead stars.')];
  const ask = `<form data-pulse><h3>I know my pulse</h3><div class="field"><input type="number" min="${SLOWEST}" max="${FASTEST}" step="0.1" inputmode="decimal" value="${w.mine ? esc(w.key) : ''}" placeholder="72" required aria-label="Beats a minute"></div><button class="act">Find its star</button></form>${soft(t.ask)}`,
    hearts = `<h3>Other hearts</h3>${rows(t.hearts.map(([key, name, text]) => [`heart:${key}`, name, `${num(HEARTS[key])} a minute`, `${text} ${nameOf(starFor(HEARTS[key]))}.`]))}`,
    foot = `<h3>${t.how.head}</h3>${story(...t.how.text)}<h3>More of this</h3>${rows(t.more.map(([to, name, text]) => [`open:${to}`, name, '', text]))}<h3>Where this comes from</h3>${doors(t.from)}`;
  if (!w.star) return [TITLE, `${head}${story(...t.text)}${ask}${hearts}${foot}`];
  const { star, mine } = w,
    v = valuesOf(w),
    a = aboutStar(star);
  return [
    TITLE,
    `${head}<h3>${esc(v.name)}</h3>
    ${story(fill(t.way, v), mine && fill(t.mine, v), star.slower ? fill(t.steady, v) : t.young)}
    ${facts([
      ['Turns once in', `${seconds(star.turn)} s`],
      ['Beats a minute', perMinute(star.turn)],
      ['Light-years', v.far],
      ['Its equator', `${digits(a.fast)} km/s`],
      ['Found in', star.year || ''],
      ['Belongs to', star.home && star.home.replace(/^the /, 'The ')],
      ['In the catalog', esc(star.name.replace('-', '−'))],
    ])}
    <p style="margin-top:12px">${button(mine ? 'Tap again' : 'Tap along with my heart', 'heart:again')}</p>
    <h3>Beats next to it</h3>${rows(neighborsOf(w).map(s => [`heart:${(60 / s.turn).toFixed(2)}`, nameOf(s), `${perMinute(s.turn)} a minute`, `${digits(s.ly)} light-years away.`]))}
    ${hearts}${ask}
    <h3>What it is</h3>${story(...t.text)}${foot}`,
  ];
}
