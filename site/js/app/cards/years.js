// What the card says while the sky fills up.
import { state, scene, $ } from '../state.js';
import { years } from '../years.js';
import { clock } from '../time.js';
import { momentOf } from '../../launches.js';
import { num } from '../../words.js';
import { soft, story, button, back, rows } from './parts.js';
import { kinds } from './views.js';

const share = (year, { first, perYear }) => ((year - first) / perYear.length) * 100;
/** Launches in each year, as a row of columns. The ones still to come are dim. */
function chart(all) {
  const { first, perYear, busiest } = all,
    n = perYear.length,
    { at } = years(),
    steps = perYear.map((count, i) => (count ? `M${i} 100V${(100 - Math.max(1.2, (count / busiest.count) * 100)).toFixed(1)}h.8V100z` : '')).join(''),
    columns = `<svg viewBox="0 0 ${n} 100" preserveAspectRatio="none" aria-hidden="true"><path d="${steps}"/></svg>`,
    marks = [first, 1980, 2000, 2020].map(y => `<span style="left:${share(y, all).toFixed(1)}%">${y}</span>`).join('');
  return `<div class="years" style="--at:${share(at, all).toFixed(2)}%"><p><b>${Math.floor(at)}</b><span>${num(all.upBy(at))} satellites</span></p>
    <div>${columns}${columns}<i></i><input type="range" data-year min="${first}" max="${all.last.toFixed(3)}" step="any" value="${at.toFixed(3)}" aria-label="Year"></div>
    <p aria-hidden="true">${marks}</p></div>`;
}
/** Move the chart along without building the card again. Called whenever the year changes. */
export function moveYears() {
  const box = $('#card .years'),
    all = scene.satellites.launches;
  if (!box || !all) return;
  const { at } = years(),
    [year, count] = box.firstElementChild.children,
    slider = $('input', box);
  box.style.setProperty('--at', `${share(at, all).toFixed(2)}%`);
  year.textContent = Math.floor(at);
  count.textContent = `${num(all.upBy(at))} satellites`;
  if (document.activeElement !== slider || years().playing) slider.value = at;
}

const monthOf = year => clock.month(momentOf(year));
/** What to look out for on the way: a satellite by its number, or a year. Whatever has come down since drops out by itself. */
function stories(all, { id, name }) {
  const born = i => (i < 0 ? null : all.born[i] + 0.01), // a few days later it is there for sure
    one = number => born(id.indexOf(number)),
    starlink = born(name.findIndex(n => n.startsWith('STARLINK'))), // they are listed in the order they went up
    { half, busiest } = all;
  return [
    [one(900), 'Two metal balls', '', 'The oldest on the list. They do nothing at all: radars look at them to check that they measure correctly.'],
    [one(7530), 'OSCAR 7', '', 'Built by radio amateurs. It died in 1981, and came back to life in 2002.'],
    [one(20580), 'Hubble', '', 'The space telescope. Astronauts flew up five times to repair and improve it.'],
    [one(25544), 'The space station', '', 'Its first piece, which is still there.'],
    [starlink, 'Starlink', '', `The oldest that still work went up in ${monthOf(starlink ?? 0)}.`],
    [half, 'Halfway', monthOf(half), 'Half of today’s satellites have been launched since.'],
    [busiest.year + 0.999, 'The busiest year', '', `${num(busiest.count)} of today’s satellites went up in it.`],
  ]
    .filter(([year]) => year)
    .map(([year, title, when, what]) => [`year:${year.toFixed(3)}`, title, when || Math.floor(year), what]);
}

export function sayYears() {
  const all = scene.satellites.launches,
    { at, done } = years();
  if (!all || !at) return '';
  if (!all.upBy(at)) return `The first of them goes up in ${all.first}.`;
  return done ? `Half of today’s satellites were launched since ${monthOf(all.half)}.` : `By ${Math.floor(at)}, ${num(all.upBy(at))} of them were up.`;
}
export function yearsCard() {
  const all = scene.satellites.launches,
    title = 'The sky filling up';
  if (!all) return [title, `${back()}<h2>${title}</h2>${soft('Waiting for the list of satellites…')}`];
  const { at, playing, done } = years(),
    { sorted } = state.data.satellites,
    counts = [];
  sorted.forEach(({ kind }, i) => all.born[i] <= at && (counts[kind] = (counts[kind] ?? 0) + 1));
  return [
    title,
    `${back()}<h2>${title}</h2>${story(
      `There are ${num(sorted.length)} satellites on today’s list of active ones. Here each of them appears on the day it was launched.`,
    )}
    ${chart(all)}
    ${button(playing ? 'Stop' : done ? 'Play it again' : 'Play', 'years', true)}
    <h3>On the way</h3>${rows(stories(all, state.data.satellites))}
    ${kinds(counts)}
    <h3>What is missing</h3><p class="soft">All that have stopped working. Since 1957 about 28,800 satellites have been launched. Some 9,000 of them have burned up in the air, and about 4,000 are still up there, dead. <a href="https://sdup.esoc.esa.int/discosweb/statistics/">ESA counted them</a> in November 2026.</p>`,
  ];
}
