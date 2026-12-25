// Small pieces the cards are built from.
import { SURVEYS } from '../../gl/tiles.js';
import { photoUrl } from '../../photos.js';
import { scene } from '../state.js';
import { pathTo } from '../landmarks.js';
import { esc } from '../../words.js';
import { EDGES } from '../../scene/restless.js';

export { esc };
export const soft = text => `<p class="soft">${text}</p>`;
/** Our own words about something, a paragraph each. */
export const story = (...texts) =>
  texts
    .filter(Boolean)
    .map(t => `<p>${esc(t).replaceAll(' °C', '&nbsp;°C')}</p>`)
    .join('');
export const link = (text, what) => `<button class="link" data-do="${what}">${text}</button>`;
/** Keeps the comma or the full stop behind a link in its line. Safari would begin the next one with it. */
export const tied = html => html.replace(/(<button class="link"[^>]*>[^<]*<\/button>)([,.;:?!]+)/g, '<span class="tied">$1$2</span>');
export const button = (text, what, second = false, more = '') =>
  `<button class="act${second ? ' second' : ''}" data-do="${what}"${more}>${text}</button>`;
export const back = (text = 'Back') => `<button class="back" data-do="back">${text}</button>`;
/** The same on the first page of a feature: to the page with all of them. */
export const toExplore = '<button class="back" data-do="explore">Explore</button>';
/** A list you can press. Each row: what it does, its name, a short note on the right, and a longer one below. */
export const rows = list =>
  `<ul class="rows">${list
    .map(
      ([what, name, note = '', more = '']) =>
        `<li><button data-do="${what}"><b>${name}</b><em>${note}</em>${more ? `<span>${more}</span>` : ''}</button></li>`,
    )
    .join('')}</ul>`;
/** The same for places outside of this page. Each row: its address, its name, and a short note on the right. */
export const doors = list =>
  `<ul class="rows doors">${list.map(([url, name, note = '']) => `<li><a href="${esc(url)}" target="_blank" rel="noopener"><b>${name}</b><em>${note}</em></a></li>`).join('')}</ul>`;
/** Pairs of facts. Anything empty is left out. */
export const facts = pairs =>
  `<dl>${pairs
    .filter(p => p && p[1])
    .map(([name, value]) => `<dt>${name}</dt><dd>${value}</dd>`)
    .join('')}</dl>`;
/** To type in another city. */
export const placeForm =
  () => `<div class="field"><input id="where" placeholder="Type a city" autocomplete="off" aria-label="Your city"></div>
  <div class="choices"></div><p style="margin-top:8px">${link('Use my exact location', 'locate')}</p>`;
/** What opens a place on the ground. */
export const toLandmark = m => `landmark:${pathTo(m).map(esc).join(':')}`;
/** What the colors of a line or a sign mean: [color, name] for each. */
export const key = list => `<ul class="key">${list.map(([color, name]) => `<li><i style="background:rgb(${color.map(c => Math.round(c * 255))})"></i>${name}</li>`).join('')}</ul>`;
/** Whether to draw the edges of the Earth's plates, and what their colors mean. */
export const edges = () =>
  `<div class="checks"><label><input type="checkbox" data-now="edges" ${scene.restless.shown.edges ? 'checked' : ''}>Edges of the plates</label></div>${key(EDGES.map((color, i) => [color, ['Plates move apart', 'Slide past each other', 'Push together'][i]]))}`;
export const thumbs = photos =>
  `<div class="photos">${photos
    .map(
      p =>
        `<button data-do="photo:${p.tel}:${esc(p.id)}" title="${esc(p.title)}" aria-label="${esc(p.title)}" style="background-image:url(${photoUrl(p, 'thumb300y')})"></button>`,
    )
    .join('')}</div>`;
export const surveys = () =>
  `<h3>See the sky in</h3><div class="checks">${Object.entries(SURVEYS)
    .map(
      ([key, s]) =>
        `<label><input type="radio" name="survey" data-survey="${key}" ${scene.sky.survey === key ? 'checked' : ''}>${s.name}<small>${s.short}</small></label>`,
    )
    .join(
      '',
    )}<label><input type="checkbox" data-lines ${scene.sky.lines ? 'checked' : ''}>Constellations</label></div>`;
