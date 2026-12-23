// Find anything: a planet, a craft, one of 17,000 satellites, a star, a galaxy, a photograph.
import { state, scene, $ } from './state.js';
import { choose } from './navigate.js';
import { PLANETS } from '../astro.js';
import { clamp, fromSky } from '../math.js';
import { fold } from '../place.js';
import { live } from '../feeds.js';
import { esc } from '../words.js';

const dialog = $('#find'),
  box = $('#find input'),
  list = $('#find ul');
let found = [],
  chosen = 0,
  asking;

/** How well a name fits what was typed: the whole of it, its start, the start of a word, or anywhere. */
function fit(name, typed) {
  const n = fold(name);
  if (n === typed) return 4;
  if (n.startsWith(typed)) return 3;
  if (n.split(/[\s(-]/).some(word => word.startsWith(typed))) return 2;
  return typed.length > 2 && n.includes(typed) ? 1 : 0;
}

export function search(text) {
  const typed = fold(text.trim()),
    out = [];
  if (!typed) return out;
  const add = (score, bonus, name, what, pick) => score && out.push({ name, what, pick, score: score + bonus });
  const spot = (name, what, ra, dec, more) => ({
    spot: { name, what, ra, dec, dir: fromSky(ra, dec), ...more },
  });

  add(fit('Sun', typed), 5, 'The Sun', 'Our star', { world: 'sun' });
  add(fit('Moon', typed), 5, 'The Moon', 'Our moon', { world: 'moon' });
  for (const [key, p] of Object.entries(PLANETS))
    add(fit(p.name, typed), 5, p.name, key === 'pluto' ? 'Dwarf planet' : 'Planet', { world: key });
  for (const c of scene.signals.fleet.list) add(fit(c.name, typed), 4, c.name, 'Spacecraft', { craft: c.key });
  for (const [name, code, kind, ra, dec, size] of state.data.objects ?? []) {
    const score = Math.max(fit(name, typed), fit(code, typed), fit(code.replace(/\s/g, ''), typed));
    add(
      score,
      2,
      name,
      code === name ? kind : `${kind}, ${code}`,
      spot(name, kind, ra, dec, { size, fov: clamp((size / 60) * 1.7, 0.12, 14) }),
    );
  }
  for (const c of scene.sky.constellations ?? [])
    add(
      Math.max(fit(c.name, typed), fit(c.en, typed)),
      2,
      c.name,
      c.en === c.name ? 'Constellation' : `Constellation, the ${c.en}`,
      spot(c.name, `The constellation of the ${c.en}`, c.ra, c.dec, { fov: 42 }),
    );
  for (const [i, name] of scene.sky.names ?? []) {
    const score = fit(name, typed),
      star = scene.sky.stars[i];
    if (score > 1) add(score, 1, name, 'Star', spot(name, 'Star', star.ra, star.dec, { fov: 6 }));
  }
  const satellites = state.data.satellites;
  if (satellites && typed.length > 1) {
    let n = 0;
    for (let i = 0; i < satellites.count && n < 40; i++) {
      const name = scene.satellites.nameOf(i),
        score = String(satellites.id[i]) === typed ? 4 : fit(name, typed);
      if (score < 2) continue;
      add(score, satellites.kind[i] === 0 ? 5 : 0, name, 'Satellite', { sat: i });
      n++;
    }
  }
  if (typed.length > 3)
    for (const p of (state.data.photos?.photos ?? []).filter(p => p.dir && fit(p.title, typed)).slice(0, 12))
      add(fit(p.title, typed), -0.5, p.title, p.tel === 'w' ? 'Webb photo' : 'Hubble photo', { photo: p });
  // Some objects go by two names. Keep the better match for each spot in the sky.
  const spots = new Set(),
    once = ({ pick: { spot: s }, what }) => {
      const at = s && `${s.ra.toFixed(1)} ${s.dec.toFixed(1)} ${what.split(',')[0]}`;
      return !at || (!spots.has(at) && !!spots.add(at));
    };
  return out
    .sort((a, b) => b.score - a.score || a.name.length - b.name.length)
    .filter(once)
    .slice(0, 9);
}

function show(note = '') {
  list.innerHTML =
    found
      .map(
        (r, i) =>
          `<li><button data-found="${i}" aria-selected="${i === chosen}"><b>${esc(r.name)}</b><span>${esc(r.what)}</span></button></li>`,
      )
      .join('') + (note ? `<li><p>${note}</p></li>` : '');
}
function open(i) {
  if (!found[i]) return;
  dialog.close();
  choose(found[i].pick);
}
export function openSearch() {
  dialog.showModal();
  box.value = '';
  found = [];
  show('Any planet, craft or satellite. Any star, nebula or galaxy.');
  box.focus();
}

box.addEventListener('input', () => {
  const typed = box.value.trim();
  found = search(typed);
  chosen = 0;
  clearTimeout(asking);
  if (found.length || typed.length < 3) {
    show();
    return;
  }
  // Not one of ours. Astronomers keep a directory of millions more.
  show('Looking it up…');
  asking = setTimeout(async () => {
    const r = await live.find(typed).catch(() => undefined);
    if (box.value.trim() !== typed) return;
    if (r)
      found = [
        {
          name: r.name,
          what: 'From the astronomers’ directory',
          pick: { spot: { ...r, dir: fromSky(r.ra, r.dec), fov: 0.5 } },
        },
      ];
    show(
      r
        ? ''
        : r === null
          ? 'Nothing by that name. Try a catalog number, like NGC 1300.'
          : 'Not one of ours, and the astronomers’ directory isn’t answering right now.',
    );
  }, 500);
});
dialog.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    chosen = clamp(chosen + (e.key === 'ArrowDown' ? 1 : -1), 0, Math.max(0, found.length - 1));
    show();
  } else if (e.key === 'Enter' && e.target === box) {
    e.preventDefault();
    open(chosen);
  }
});
list.addEventListener('click', e => {
  const b = e.target.closest('[data-found]');
  if (b) open(+b.dataset.found);
});
