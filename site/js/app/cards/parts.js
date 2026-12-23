// Small pieces the cards are built from.
import { SURVEYS } from '../../gl/tiles.js';
import { photoUrl } from '../../photos.js';
import { scene } from '../state.js';
import { esc } from '../../words.js';

export { esc };
export const soft = text => `<p class="soft">${text}</p>`;
/** Our own words about something, a paragraph each. */
export const story = (...texts) =>
  texts
    .filter(Boolean)
    .map(t => `<p>${esc(t)}</p>`)
    .join('');
export const link = (text, what) => `<button class="link" data-do="${what}">${text}</button>`;
export const button = (text, what, second = false) =>
  `<button class="act${second ? ' second' : ''}" data-do="${what}">${text}</button>`;
export const back = (text = 'Back') => `<button class="back" data-do="back">${text}</button>`;
/** A list you can press. Each row: what it does, its name, a short note on the right, and a longer one below. */
export const rows = list =>
  `<ul class="rows">${list
    .map(
      ([what, name, note = '', more = '']) =>
        `<li><button data-do="${what}"><b>${name}</b><em>${note}</em>${more ? `<span>${more}</span>` : ''}</button></li>`,
    )
    .join('')}</ul>`;
/** Pairs of facts. Anything empty is left out. */
export const facts = pairs =>
  `<dl>${pairs
    .filter(p => p && p[1])
    .map(([name, value]) => `<dt>${name}</dt><dd>${value}</dd>`)
    .join('')}</dl>`;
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
