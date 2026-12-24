// What the card, the big sentence and the bar over the foot of the picture say about calling the Moon, and everybody farther away.
import { state } from '../state.js';
import { clock } from '../time.js';
import { known } from '../know.js';
import { backAt, lineUp, mostFor, nameOf, quick, waiting } from '../echo.js';
import { shortly } from '../../echo.js';
import { SITES } from '../../dsn.js';
import { BODIES } from '../../astro.js';
import { distance, lasting, num } from '../../words.js';
import { button, doors, esc, facts, rows, soft, story, toExplore } from './parts.js';

/** What it is called in the bar. */
const shortOf = key => (key === 'sun' || key === 'moon' ? BODIES[key].name.replace('The ', '') : nameOf(key));
export const titleOf = key => `Call ${nameOf(key)}`;

/** How long it takes, in words that can be read at a glance: "2.4 seconds", "16 minutes", "2.6 hours", "2 days". */
export function waitOf(s) {
  if (s < 9.95) return `${s.toFixed(1)} seconds`;
  if (s < 90 * 60) return lasting(s);
  const h = s / 3600;
  return h < 9.95 ? `${+h.toFixed(1)} hours` : h < 47 ? `${Math.round(h)} hours` : `${Math.round(h / 24)} days`;
}
/** Two digits after the point, as long as it is short. */
const exactly = s => (s < 60 ? `${s.toFixed(2)} seconds` : waitOf(s));

// --- The buttons -------------------------------------------------------------------------------------------------------------------------
/** What can be pressed, by what is going on: [text, what, more attributes]. The first one is the one that matters. */
function choices() {
  const { phase, key, call, film } = state.echo,
    closed = ' disabled';
  if (phase === 'asking') return [['Speak', 'call:speak', closed]];
  if (phase === 'open') return [['Listening', 'call:speak', ` data-phase="open" aria-label="Listening. Press to turn the microphone off."`]];
  if (phase === 'voice') return [['Listening', 'call:speak', ` data-phase="voice" style="--most:${mostFor(call).toFixed(2)}s" aria-label="Listening. Press when you are done."`]];
  if (phase === 'back') return [['Listen', 'call:speak', closed]];
  if (phase === 'away' && (film || quick(call))) return [['On its way', 'call:speak', closed]];
  if (phase === 'away') return [['Run the clock ahead', 'call:ahead'], ['Speak again', 'call:speak']];
  if (phase === 'due') return [['Listen', `call:hear:${key}`]];
  if (phase === 'heard') return [['Speak again', 'call:speak'], ['Play it again', 'call:again']];
  if (phase === 'deaf' || phase === 'silent') return [['Try again', 'call:speak'], ['Knock instead', 'call:knock']];
  return [['Speak', 'call:speak']];
}
export function echoBar() {
  const { key } = state.echo;
  return [
    'echo',
    `<div class="speak">${choices().map(([text, what, more = '']) => `<button data-do="${what}"${more}>${text}</button>`).join('')}</div>
    <div class="picks calls" role="group" aria-label="Whom to call">${lineUp().map(({ key: k, call }) => `<button data-do="echo:${k}" aria-pressed="${k === key}"><b>${shortly(call.all)}</b>${shortOf(k)}</button>`).join('')}</div>`,
  ];
}
/** On the first page: something is back and hasn't been heard yet. */
export function echoSoonBar() {
  const [next] = waiting();
  return next?.ready ? `${button(`Your echo from ${nameOf(next.v.to)} is back`, `call:hear:${next.v.to}`)}` : '';
}

// --- The sentence ------------------------------------------------------------------------------------------------------------------------
const KEPT_HERE = 'Nothing is really sent. Your voice stays on this device.';
/** The sentence on the picture, and a smaller one below it. */
export function sayEcho(key) {
  const { phase, call, voice, film } = state.echo,
    name = nameOf(key);
  if (phase === 'asking') return ['Allow the microphone, and wait for the beep.', KEPT_HERE];
  if (phase === 'open' || phase === 'voice') return ['Speak now.', KEPT_HERE];
  if (phase === 'deaf')
    return state.echo.why === 'NotAllowedError' ? ['Afar may not use the microphone.', 'You can allow it in your browser, next to the address of this page. Or knock instead.'] : ['There is no microphone here.', 'You can knock instead: that sends “HI” in Morse code.'];
  if (phase === 'silent') return ['We didn’t hear anything.', 'Is the right microphone on? You can also knock.'];
  if (phase === 'away') {
    if (film) return [`On its way to ${name} and back. ${waitOf(voice.out + voice.back)} pass in 15 seconds.`];
    const what = voice.knock ? 'Your “HI”' : 'Your voice';
    if (quick(call)) return [`${what} is on its way to ${name}.`];
    return [`${what} is on its way to ${name}. It is back ${backAt(voice)}.`, state.echo.lost ? 'Your browser doesn’t let Afar keep it, so leave this page open.' : 'You can close Afar meanwhile. It is kept on this device.'];
  }
  if (phase === 'due') return [`Your echo from ${name} is back.`, `You called ${clock.soon(voice.at)}.`];
  if (phase === 'back') return [quick(call) ? `That was you, ${exactly(voice.out + voice.back)} ago.` : film ? `So it will sound when it is back, ${backAt(voice)}.` : `That was you, ${clock.soon(voice.at)}.`];
  if (phase === 'heard') return [`There and back: ${distance((voice.out + voice.back) * 299792.458)} in ${exactly(voice.out + voice.back)}.`, film ? `The real echo is back ${backAt(voice)}.` : ''];
  return [`Say something to ${name}. You hear it again ${waitOf(call.all)} later.`, KEPT_HERE];
}

// --- The card ----------------------------------------------------------------------------------------------------------------------------
const whereOf = site => (site.key ? `The antenna at ${site.name}, ${SITES[site.key].where}` : esc(site.name));
function whence({ from, km }, name) {
  const far = `${distance(km / 2)} away.`;
  if (!from.key) return `From ${esc(from.name)}, ${far}`;
  return `${name[0].toUpperCase()}${name.slice(1)} is below the horizon of ${esc(state.place.name)}, so the call leaves from the antenna at ${from.name} in ${SITES[from.key].where}. From there it is ${far}`;
}
function onTheirWay() {
  const list = waiting();
  if (!list.length) return '';
  return `<h3>On their way</h3>${rows(
    list.map(({ v, due, ready }) => [ready ? `call:hear:${v.to}` : `echo:${v.to}`, shortOf(v.to), ready ? 'It is back' : clock.soon(due).replace(/^(today|this \w+|tonight) at /, ''), ready ? 'Press to listen.' : `Back in ${waitOf((due - Date.now()) / 1000)}. You called ${clock.soon(v.at)}.`]),
  )}`;
}
export function echo({ echo: key }) {
  const { phase, call, voice, film } = state.echo,
    { CALLS, HOW, SOURCES } = known.about?.echo ?? {},
    name = nameOf(key),
    done = phase === 'heard' && voice,
    [there, home] = [call.out, call.back].map(exactly);
  return [
    titleOf(key),
    `${toExplore}<h2>${titleOf(key)}</h2>${soft(whence(call, name))}
    ${story(`Say something, and your voice sets out at the speed of light. You hear it again when an echo from ${name} would be back: after ${exactly(call.all)}, as things stand at this moment.`)}
    ${choices().map(([text, what, more], i) => button(text, what, i > 0, more)).join('')}
    ${['ready', 'heard'].includes(phase) ? button('Knock instead', 'call:knock', true) : ''}${done && !film ? button('Save the sound', 'call:save', true) : ''}
    ${soft('Your voice is not sent anywhere. It stays on this device.')}
    ${facts([
      ['There', there],
      ['And back', home],
      ['Both ways', distance(call.km)],
      ['Leaves from', whereOf(call.from)],
      [call.home.name !== call.from.name && 'Comes back to', call.home.name !== call.from.name && whereOf(call.home)],
      ['A spoken second', `${num(300000)} km long`],
    ])}
    ${onTheirWay()}
    ${CALLS?.[key] ? `<h3>When people really tried</h3>${story(...CALLS[key].text)}${doors(CALLS[key].doors)}` : ''}
    ${!state.tour && !state.news ? '' : `<h3>Somebody else</h3>${rows(lineUp().map(c => [`echo:${c.key}`, shortOf(c.key), shortly(c.call.all)]))}`}
    ${HOW ? `<h3>How true this is</h3>${story(...HOW)}${doors(SOURCES)}` : ''}`,
  ];
}
/** For the page with what is coming up: echoes that are not back yet. */
export const echoesAhead = () => waiting().map(({ v, due, ready }) => ({ at: due, row: [ready ? `call:hear:${v.to}` : `echo:${v.to}`, `Your echo from ${nameOf(v.to)}`, ready ? 'It is back' : clock.soon(due)] }));
