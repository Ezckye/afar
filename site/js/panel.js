// What the panel with the graphics settings says: a few ways to draw, and then each thing by itself. Only makes the text. See app/settings.js.
import { BRIGHT, CHOICES, WAYS, isUsual, wayOf } from './settings.js';
import { num } from './words.js';

/** The ways to draw: what each is called, and a line about it. */
export const WAY = {
  auto: ['Automatic', 'As sharp as your device can draw without getting jerky.'],
  light: ['Save power', 'Fewer pixels, and 30 pictures a second. Your battery lasts longer.'],
  even: ['Balanced', 'Sharp enough, and smooth on most computers.'],
  best: ['Best', 'All that your screen can show. That takes a strong graphics card.'],
  own: ['Your own', 'As set below.'],
};
/** What can be set by itself: what it is called, what each choice is called, in the order of CHOICES, and a line about it. */
export const ONE = {
  sharp: ['Resolution', ['Automatic', '50%', '75%', 'Full'], 'How many of your screen’s pixels are drawn.'],
  rate: ['Frame rate', ['Automatic', '30', '60', 'Most'], 'Pictures a second. With more of them, things move more smoothly.'],
  detail: ['Detail', ['Automatic', 'Low', 'Normal', 'High'], 'How finely gas, dust, clouds and the ground are drawn.'],
  bright: ['Brightness', [], 'For a dark screen, or a bright room.'],
  names: ['Names on the picture', ['All', 'Main ones', 'None'], ''],
  motion: ['Motion', ['Automatic', 'Less', 'Full'], 'Less of it means no flights from place to place, and nothing turns by itself.'],
  data: ['Data', ['Automatic', 'Less', 'Full'], 'Less of it leaves out the largest maps.'],
};

const soft = text => (text ? `<p class="soft">${text}</p>` : ''),
  radio = (group, value, on) => `<input type="radio" name="set-${group}" value="${value}" data-set="${group}"${on ? ' checked' : ''}>`;

const way = (key, on) => `<li><label>${radio('way', key, on)}<span><b>${WAY[key][0]}</b><small>${WAY[key][1]}</small></span></label></li>`;
function one(key, own, notes) {
  const [name, called, line] = ONE[key],
    chosen =
      key === 'bright'
        ? `<input type="range" min="${BRIGHT.least}" max="${BRIGHT.most}" step="${BRIGHT.step}" value="${own.bright}" data-set="bright" aria-label="${name}" aria-valuetext="${percent(own.bright)}" style="--at:${share(own.bright)}">`
        : `<div class="either">${CHOICES[key].map((value, i) => `<label>${radio(key, value, own[key] === value)}<span>${called[i]}</span></label>`).join('')}</div>`;
  return `<fieldset><legend>${name}${key === 'bright' ? `<em>${percent(own.bright)}</em>` : ''}</legend>${chosen}${soft(notes?.[key] ?? line)}</fieldset>`;
}
const percent = x => `${Math.round(x * 100)}%`,
  share = bright => percent((bright - BRIGHT.least) / (BRIGHT.most - BRIGHT.least));

/** All of the panel. `ratio` is how many pixels the screen has for one of the page's, and `notes` are lines that fit this device better than the usual ones. */
export function panel(own, { ratio, live, notes }) {
  const now = wayOf(own, ratio) ?? 'own',
    ways = Object.keys(WAYS);
  return `<div class="gauges">${gaugesOf(live).map(([what, value, note]) => `<p data-gauge="${what}"><b>${value}</b><span>${note}</span></p>`).join('')}</div>
    <ul class="ways" role="radiogroup" aria-label="How to draw">${[...ways, ...(now === 'own' ? ['own'] : [])].map(key => way(key, key === now)).join('')}</ul>
    ${Object.keys(ONE).map(key => one(key, own, notes)).join('')}
    <div class="last">${isUsual(own) ? '' : '<button class="act second" data-do="settings:usual">Back to automatic</button>'}${soft('What you choose is kept in this browser.')}</div>`;
}

/** What is being drawn right now: { w, h } in pixels, how many the screen has, and how many pictures a second. Each: what it is, a number and a note. */
export function gaugesOf({ w, h, whole, rate }) {
  const dots = w * h,
    part = dots / whole;
  return [
    ['dots', dots < 9.95e5 ? num(Math.round(dots / 1e4) * 1e4) : `${(dots / 1e6).toFixed(1)} million`, part > 0.97 ? 'pixels, as many as your screen has' : `pixels, ${percent(part)} of what your screen has`],
    ['rate', rate ? num(rate) : '…', 'pictures a second, right now'],
  ];
}
