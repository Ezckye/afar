// The page with everything there is, a picture and a line for each. It also remembers, in this browser only, what has been opened already, so
// that what is new can be pointed out until then.
import { state, onChange, openPage, scene, store, $ } from './state.js';
import { GROUPS, THINGS, firstOf, fresh, inGroup, thingAt } from '../explore.js';
import { photoUrl } from '../photos.js';
import { partOf, photosOf } from '../days.js';
import { MAPS } from '../gl/closeup.js';
import { esc } from '../words.js';

const dialog = $('#explore'),
  sheet = $('.sheet', dialog),
  index = $('.index', dialog),
  PAUSE = 1500; // ms that a page has to stay open to count as seen

const seen = new Set(store.get('seen') ?? []);
/** What is new here for this visitor. */
export const news = () => fresh(seen, Date.now());
/** What the first card points at: { name, things }, or null if there is nothing new and enough has been opened. */
export const toBegin = () => firstOf(seen, Date.now(), [3, 2, 1]);
/** What this visitor hasn't opened yet. */
export const unseen = (most = 3) => THINGS.filter(t => !seen.has(t.key)).slice(0, most);

let later;
onChange(() => {
  clearTimeout(later);
  if (state.view)
    later = setTimeout(() => {
      const thing = thingAt(decodeURI(location.hash.slice(1)));
      if (!thing || seen.has(thing.key)) return;
      seen.add(thing.key);
      store.set('seen', [...seen]);
      mark();
    }, PAUSE);
});
/** The dot on the button, for as long as there is something new. */
const mark = () => $('.everything').classList.toggle('news', news().length > 0);
mark();

/**
 * Some of the pictures come from where the pages themselves get them: Irma near its strongest, the Golden Gate from above, and photos of Webb and
 * Hubble. The number says which part of a square one to show, from 0 at the top to 100. The Pinwheel is flattened instead, which lays it down.
 */
const LIVE = {
  storms: () => [partOf(photosOf('2017-09-05')[0], [-66.9, 12.1, -50.9, 22.1], 640), 50],
  low: () => [MAPS.land.at(10, 204, 185), 60],
  photos: small => [photoUrl({ tel: 'w', id: 'weic2216a' }, small ? 'thumb300y' : 'screen'), 12],
  upclose: small => [photoUrl({ tel: 'h', id: 'opo0907h' }, small ? 'thumb300y' : 'screen'), 50, 'fill'],
  flight: small => [photoUrl({ tel: 'h', id: 'opo0501a' }, small ? 'thumb300y' : 'screen'), 50],
};
/** Until one of those is here, and wherever it can't be had, there is a picture of our own behind it. */
const pictureOf = ({ key }, small) => {
  const own = `art/explore/${key}.webp`,
    [live, part, fit = 'cover'] = LIVE[key]?.(small) ?? [];
  return `<img src="${esc(live ?? own)}"${live ? ` data-over style="background-image:url(${own});object-position:50% ${part}%;object-fit:${fit}"` : ''} alt="" width="640" height="400" loading="lazy" decoding="async">`;
};
/** One dot that can be seen through. */
const NOTHING = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
addEventListener(
  'error',
  ({ target }) => {
    if (target.dataset?.over !== undefined && target.src !== NOTHING) target.src = NOTHING; // or the browser puts its sign for a broken picture there
  },
  true,
);

/** A row for a card, with its picture. */
export const row = t => `<li><button data-do="open:${t.to}">${pictureOf(t, true)}<b>${t.name}</b><span>${t.line}</span></button></li>`;

const tile = (t, novel) =>
  `<li><a href="#${encodeURI(t.to)}" data-do="open:${t.to}">${pictureOf(t)}<b>${t.name}${novel.has(t.key) ? ' <em class="new">New</em>' : ''}</b><span>${t.line}</span></a></li>`;
/** Whether the page is open, and hides the picture. */
export const exploring = () => dialog.open;
/** One part of it. On a phone it is a row to push along, and a button shows all of it. */
function part({ key, name, far, things }, novel) {
  const large = { 3: 'three', 4: 'four', 8: 'four' }[things.length] ?? '';
  return `<section id="part-${key}" class="${large}"><div><h3 tabindex="-1">${name}</h3><p>${far}</p>${
    things.length > 2 ? `<button class="link" data-do="explore:${key}:all" aria-expanded="false">All ${things.length}</button>` : ''
  }</div><ul>${things.map(t => tile(t, novel)).join('')}</ul></section>`;
}
/** Open it, or if it is open, go to one of its parts. */
export function openExplore(key) {
  if (!dialog.open) {
    const novel = new Set(news().map(t => t.key)),
      first = firstOf(seen, Date.now()),
      parts = [...(first ? [{ key: 'first', ...first }] : []), ...GROUPS.map(g => ({ ...g, things: inGroup(g.key) }))];
    sheet.innerHTML = parts.map(p => part(p, p.key === 'first' ? new Set() : novel)).join('');
    index.innerHTML = parts.map(p => `<button data-do="explore:${p.key}">${p.name}</button>`).join('');
    openPage(dialog);
    dialog.scrollTop = 0;
    reach();
  }
  const to = key && $(`#part-${key}`);
  if (!to) return;
  dialog.scrollTo({ top: to.offsetTop - index.parentElement.offsetHeight + 1, behavior: scene.calm ? 'auto' : 'smooth' });
  $('h3', to).focus({ preventScroll: true });
}
/** Show all of a part, or make it a row again. */
export function unfold(key) {
  const to = $(`#part-${key}`),
    all = to.classList.toggle('all'),
    b = $('.link', to);
  b.setAttribute('aria-expanded', all);
  b.textContent = all ? 'Less' : `All ${to.querySelectorAll('li').length}`;
}
/** Which part of the page is at its top right now. */
function reach() {
  const top = dialog.scrollTop + index.parentElement.offsetHeight + 80,
    end = dialog.scrollTop + dialog.clientHeight > dialog.scrollHeight - 4,
    parts = [...sheet.children],
    at = end ? parts.at(-1) : (parts.filter(p => p.offsetTop < top).at(-1) ?? parts[0]);
  for (const b of index.children) {
    const here = `part-${b.dataset.do.split(':')[1]}` === at.id;
    if (here === b.hasAttribute('aria-current')) continue;
    if (!here) b.removeAttribute('aria-current');
    else {
      b.setAttribute('aria-current', 'true');
      index.scrollTo({ left: b.offsetLeft - (index.clientWidth - b.offsetWidth) / 2, behavior: scene.calm ? 'auto' : 'smooth' });
    }
  }
}
dialog.addEventListener('scroll', reach, { passive: true });
