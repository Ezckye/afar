// What the card says about the galaxies: all of them, a place among them, one of them, a slice through them, or the way out to them.
import { state, scene, changed } from '../state.js';
import { known } from '../know.js';
import { farNow, files, flight, howFar, isShaped, lookOf, stageNow, titleOf } from '../galaxies.js';
import { agoOf, lightOf, slugOf } from '../../galaxies.js';
import { LY } from '../../stars.js';
import { inPhoto } from '../../gl/tiles.js';
import { photoUrl } from '../../photos.js';
import { MLY, farAway } from '../../scene/galaxies.js';
import { DEG, clamp, fromSky, len, sub, toSky, unit } from '../../math.js';
import { num, plural } from '../../words.js';
import { esc, soft, story, link, button, back, toExplore, rows, doors, facts } from './parts.js';

const TITLE = 'Galaxies around us';

export function galaxy() {
  const texts = known.about?.galaxies,
    c = state.galaxies;
  if (!texts || !c || c.waiting) return [TITLE, `${toExplore}<h2>${TITLE}</h2>${soft(files.trouble ? 'The map can’t be fetched right now. Trying again…' : 'Fetching the map…')}`];
  if (c.view === 'zoom') return film(c, texts);
  if (c.view === 'slice') return slice(c, texts);
  if (c.view === 'place') return place(c, texts);
  if (c.view === 'photos') return gallery(c, texts);
  return c.view === 'one' ? one(c, texts) : all(texts);
}

// --- In words ------------------------------------------------------------------------------------------------------------------

/** When its light set out, and what was happening here at that time. */
const setOut = far => known.about.light.lightLeft(agoOf(far) * 1e6);
/** How much light it gives, next to our own Galaxy. Nobody knows it well enough for a number that looks exact. */
function shining(x) {
  if (x > 1.4) return `${x < 9.5 ? num(Math.round(x)) : num(Number(x.toPrecision(1)))} times as much as our own galaxy`.replace(/^1 times/, 'More').replace('More as much as', 'More than');
  if (x > 0.7) return 'About as much as our own galaxy';
  if (x > 0.42) return 'About half as much as our own galaxy';
  const n = 1 / x;
  return `A ${n < 10 ? ['', '', '', 'third', 'quarter', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][Math.round(n)] : `${num(Number(n.toPrecision(1)))}th`} of our own galaxy’s`;
}
const roughly = mly => `About ${known.about.light.roughly(mly * 1e6)} light-years`;
const sources = list => `<h3>Where this is from</h3>${doors(list.map(([url, name]) => [url, esc(name)]))}`;

// --- All of them -------------------------------------------------------------------------------------------------------------------

/** How many there are so far. */
function counted() {
  const { near, parts, most } = files;
  if (!near) return soft(files.trouble ? 'The map can’t be fetched right now. Trying again…' : 'Fetching the map…');
  const n = near.n + scene.galaxies.sloan.reduce((sum, part) => sum + part.n, 0);
  return soft(`${num(n)} galaxies${files.quasars ? ` and ${num(files.quasars.length)} quasars` : ''} ${parts && parts < most ? 'so far, the rest is on its way' : 'are here'}.${parts >= most && most < 3 ? ' To save data, that is a third of the whole map.' : ''}`);
}
const placeRow = p => [`galaxy:${p.to ?? p.key}`, esc(p.name), '', esc(p.line)];
function all(texts) {
  const { PLACES, GROUPS, FAMOUS, HONESTLY, SOURCES } = texts;
  return [
    TITLE,
    `${toExplore}<h2>${TITLE}</h2>
    <p>Every dot is a galaxy, at its real distance. They form walls and chains, with great empty spaces in between. Turn it, go closer, and press any of them.</p>
    ${counted()}
    ${button('Zoom out from the Earth', 'galaxies:open:zoom')}${button('Galaxies up close', 'galaxies:open:photos', true)}${button('Cut a slice', 'galaxies:open:slice', true)}${button('Galaxies that collide', 'crash:all', true)}
    ${Object.entries(GROUPS).map(([kind, name]) => `<h3>${name}</h3>${rows(PLACES.filter(p => p.kind === kind).map(placeRow))}`).join('')}
    <h3>Famous galaxies</h3>${rows(FAMOUS.map(([slug, name, line]) => [`galaxy:@${slug}`, esc(name), '', esc(line)]))}
    <h3>How true this is</h3>${story(...HONESTLY)}
    ${sources(SOURCES)}`,
  ];
}

/** From our own Galaxy and from Andromeda to what may become of the two. */
const toAndromeda = button('Will they collide?', 'crash:andromeda');
/** The way to the black hole in its middle, if that has a page. */
function holeIn(pages) {
  const h = known.about.holes?.HOLES.find(o => pages.includes(o.galaxy));
  return h ? button('Fly to the black hole in its middle', `hole:${h.key}`) : '';
}

// --- A place among them ------------------------------------------------------------------------------------------------------------

const nearRow = i => [`galaxy:g${i}`, esc(files.names[i]?.[0] ?? 'Without a name'), '', esc(known.about.galaxies.KIND[files.near.of(i).kind][0])];
function place(c, texts) {
  const { place: p } = c,
    far = len(p.at),
    ours = p.kind === 'home' || p.key === 'oldest-light',
    others = texts.PLACES.filter(o => o.kind === p.kind && o.key !== p.key);
  return [
    p.name,
    `${back('All galaxies')}<h2>${esc(p.name)}</h2>${ours ? '' : soft(`${farAway(far)} away`)}
    ${story(...p.story)}
    ${facts([!ours && ['Its light left', setOut(far)], p.members && ['On this map', `${num(p.members.length)} of its galaxies`]])}
    ${holeIn([p.key])}${p.key === 'milky-way' ? toAndromeda : ''}${ours ? '' : button('See where it is in the sky', 'galaxies:sky', true)}
    ${p.members ? `<h3>The brightest of them</h3>${rows(p.members.slice(0, 6).map(nearRow))}` : ''}
    ${sources(p.sources)}
    ${others.length ? `<h3>${texts.GROUPS[p.kind]}</h3>${rows(others.map(placeRow))}` : ''}`,
  ];
}

// --- Those that have a photo to fly around ------------------------------------------------------------------------------------------

/** That photo as the background of something small, with the galaxy in its middle. */
function backdrop(i) {
  const { p } = scene.galaxies.photos.get(i),
    { ra, dec } = files.near.of(i),
    [x, y] = (inPhoto(p, fromSky(ra, dec)) ?? [0.5, 0.5]).map(v => Math.round(clamp(v) * 100));
  return `background-image:url(${photoUrl(p, 'thumb300y')});background-position:${x}% ${y}%`;
}
const nameIn = i => esc(files.names[i][0]);
const credit = p => `<p class="soft credit">${esc(p.credit)}</p>`;
function gallery(c, texts) {
  const { photos } = scene.galaxies,
    all = [...photos.keys()].map(i => [files.near.of(i).far, i]).sort(([a], [b]) => a - b),
    run = c.runs ? 'Stop' : scene.calm ? 'The next one' : 'Fly from one to the next';
  return [
    'Galaxies up close',
    `${back('All galaxies')}<h2>Galaxies up close</h2>
    <p>Hubble has taken photos of these ${num(all.length)} galaxies. Here every photo lies in the disk of its own galaxy, so you can fly around it and look at it from the side.</p>
    ${button(run, 'galaxies:play')}
    <p style="margin-top:14px">In the picture: ${link(nameIn(c.i), `galaxy:${c.id}`)}</p>${credit(photos.get(c.i).p)}
    <h3>On the flight</h3><ul class="rows pictured marked">${flight()
      .map(({ i, line }) => `<li><button data-do="galaxy:g${i}"${i === c.i ? ' aria-current="true"' : ''}><i style="${backdrop(i)}"></i><b>${nameIn(i)}</b><span>${esc(line)}</span></button></li>`)
      .join('')}</ul>
    <h3>All of them, the nearest first</h3><div class="photos">${all
      .slice(0, files.shown)
      .map(([, i]) => `<button data-do="galaxy:g${i}" title="${nameIn(i)}" aria-label="${nameIn(i)}" style="${backdrop(i)}"></button>`)
      .join('')}</div>${all.length > files.shown ? `<p style="margin-top:8px">${link('Show more', 'galaxies:more')} of ${num(all.length)}</p>` : ''}
    <h3>How true this is</h3>${story(...texts.LAID)}
    ${sources(texts.PHOTOS)}`,
  ];
}

// --- One galaxy ---------------------------------------------------------------------------------------------------------------------

/** Who cuts a real photo of any place in the sky out of a survey, for `wide` degrees of it. */
const CAMERAS = {
  sloan: {
    /** In color, but only of the third of the sky that this survey has seen. */
    from: (ra, dec, wide) => `https://skyserver.sdss.org/dr18/SkyServerWS/ImgCutout/getjpeg?ra=${ra}&dec=${dec}&scale=${((wide * 3600) / 640).toFixed(3)}&width=640&height=440`,
    credit: 'A real photo: Sloan Digital Sky Survey.',
  },
  plates: {
    from: (ra, dec, wide) => `https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=CDS%2FP%2FDSS2%2Fcolor&width=640&height=440&projection=TAN&fov=${wide.toFixed(4)}&ra=${ra}&dec=${dec}&format=jpg`,
    credit: 'A real photo: Digitized Sky Survey, STScI/NASA, colored by CDS, cut out by their service hips2fits.',
  },
};
const failed = { sloan: 0, plates: 0, esa: 0 }, // how many times in a row each had no photo
  blank = new Set(); // photos that couldn't be had
for (const [happens, act] of [
  ['error', (key, src) => (failed[key]++, blank.add(src), key === 'esa' && setTimeout(() => blank.delete(src), 60e3), changed())],
  ['load', key => (failed[key] = 0)],
])
  addEventListener(happens, ({ target: img }) => img.dataset?.photo && act(img.dataset.photo, img.getAttribute('src')), true);
/** A real photo of that place in the sky. If one of them has none, the next is asked, and if nobody has one, there is none. */
function photo({ ra, dec }, wide, name, keys) {
  const at = [ra.toFixed(5), dec.toFixed(5)],
    key = keys.find(k => failed[k] < 3 && !blank.has(CAMERAS[k].from(...at, wide)));
  if (!key) return '';
  const { from, credit } = CAMERAS[key];
  return `<a class="real" href="https://aladin.cds.unistra.fr/AladinLite/?target=${encodeURIComponent(`${at[0]} ${dec < 0 ? '' : '+'}${at[1]}`)}&fov=${Math.max(wide, 0.02).toFixed(2)}&survey=${encodeURIComponent('CDS/P/DSS2/color')}" target="_blank" rel="noopener"><img src="${esc(from(...at, wide))}" data-photo="${key}" alt="${esc(name)} in a photo of the sky" width="640" height="440" decoding="async"></a>${soft(credit)}`;
}

/** What there is to know about the one that is open, whichever list it is from. */
function about(c, texts) {
  const { g, quasar } = c,
    at = scene.galaxies.placeOf(c.id),
    sky = g ?? toSky(unit(at)),
    far = g?.far ?? len(at);
  if (g) {
    const wide = clamp((g.wide / g.far) * DEG * 1.7, 0.03, 12);
    return { sky, far, seen: wide, cameras: ['plates'], kind: texts.KIND[g.kind], light: g.light, how: g.how };
  }
  if (quasar) return { sky, far, seen: 0.03, cameras: ['plates'], kind: texts.KIND.quasar, how: 'redshift' };
  const [hue, light] = lookOf(c.id);
  return { sky, far, seen: 0.03, cameras: ['sloan', 'plates'], kind: texts.KIND[hue > 160 ? 'golden' : hue < 90 ? 'blue' : 'mixed'], light: lightOf(light), how: 'redshift' };
}
/** The large ones closest to it: [number, how far from it]. */
function nextTo({ i, g }, most = 4) {
  const { near } = files,
    at = k => [near.place[3 * k], near.place[3 * k + 1], near.place[3 * k + 2]],
    here = at(i),
    found = [];
  for (let k = 0; k < near.n; k++) {
    if (k === i || near.light[k] < 0.08 || !files.names[k] || (g.group && near.groups[k] === g.group)) continue;
    const d = len(sub(at(k), here));
    if (d < 40) found.push([k, d]);
  }
  return found.sort((a, b) => a[1] - b[1]).slice(0, most);
}
/** Where it belongs: a cluster of ours with a page, or a group that is only a number. */
function family({ i, g }, texts) {
  const { near, hosts } = files,
    home = hosts[i],
    small = Object.entries(hosts).filter(([, of]) => of === i).map(([k]) => +k),
    p = g.group && scene.galaxies.places.find(o => o.members?.includes(i)),
    out = [];
  if (home !== undefined) out.push(`<h3>Whose it is</h3><p>${home < 0 ? `It goes around our own galaxy, ${link('the Milky Way', 'galaxy:milky-way')}.` : `It goes around ${link(esc(files.names[home][0]), `galaxy:g${home}`)}.`}</p>`);
  if (p) out.push(`<h3>Where it belongs</h3>${rows([placeRow(p)])}`);
  else if (g.group) {
    const mates = [];
    for (let k = 0; k < near.n; k++) if (near.groups[k] === g.group && k !== i) mates.push(k);
    mates.sort((a, b) => near.light[b] - near.light[a]);
    out.push(`<h3>Where it belongs</h3><p>To a group of ${num(mates.length + 1)} that gravity holds together, or that are at least close to each other.</p>${rows(mates.slice(0, 5).map(nearRow))}`);
  }
  if (small.length) {
    small.sort((a, b) => near.light[b] - near.light[a]);
    out.push(`<h3>Small ones around it</h3>${soft(`${plural(small.length, 'one is', 'are')} known. These are the brightest.`)}${rows(small.slice(0, 5).map(nearRow))}`);
  }
  const next = nextTo({ i, g });
  if (next.length) out.push(`<h3>Next to it</h3>${rows(next.map(([k, d]) => [`galaxy:g${k}`, esc(files.names[k][0]), `${d < 0.95 ? `${num(Number((d * 1e6).toPrecision(2)))}` : `${num(Number(d.toPrecision(2)))} million`} light-years`]))}`);
  return out.join('');
}
function one(c, texts) {
  const name = titleOf(c),
    { sky, far, seen, cameras, kind, light, how } = about(c, texts),
    { g } = c,
    names = c.i === undefined ? [] : (files.names[c.i] ?? []),
    { STORY } = known.about.objects,
    told = names.map(n => STORY[n] ?? STORY[n.replace(/^M (?=\d)/, 'M')]).find(Boolean),
    p = texts.PLACES.find(o => o.name === name),
    hole = holeIn([name, ...names].map(n => `@${slugOf(n)}`)),
    shaped = g && isShaped(c),
    real = scene.galaxies.photos.get(c.i)?.p, // the photo that it is made of here
    [, line] = (real && texts.UP_CLOSE.find(([slug]) => names.some(n => slugOf(n) === slug))) || [];
  return [
    name,
    `${back(c.via ? 'Galaxies up close' : 'All galaxies')}<h2>${esc(name)}</h2>${soft(`${kind[0]}, ${farAway(far)} away`)}
    ${real && blank.has(photoUrl(real, 'screen')) ? soft('ESA’s server doesn’t send its photo of this galaxy right now, so what you see is only a drawing of its kind.') : real ? `<button class="real" data-do="photo:h:${esc(real.id)}"><img src="${esc(photoUrl(real, 'screen'))}" data-photo="esa" crossorigin="anonymous" alt="${esc(real.title)}" width="${real.w}" height="${real.h}" decoding="async"></button>${credit(real)}` : photo(sky, seen, name, cameras)}
    ${story(line, ...(p?.story ?? [told]), !p && !told && real?.text, p ? '' : kind[1], g?.bar === 'strong' && !/ bar /.test(line) ? texts.BAR : '')}
    ${shaped ? `<p class="links">${link('As we see it', 'galaxies:side:home')}${link('From the side', 'galaxies:side:side')}${link('From above', 'galaxies:side:above')}${link('Stand back', 'galaxies:around')}</p>` : ''}
    ${facts([
      ['Its light left', setOut(far)],
      light && ['It shines', shining(light)],
      g?.wide && ['How wide it is', roughly(g.wide)],
      names.length > 1 && ['Also called', esc(names.slice(1, 5).join(', '))],
    ])}
    ${hole}${name === 'Andromeda Galaxy' ? toAndromeda : ''}${button('See where it is in the sky', 'galaxies:sky', true)}
    ${g ? family(c, texts) : ''}
    <h3>How anybody knows how far it is</h3>${story(texts.HOW[how])}
    ${real ? `<h3>How true the picture is</h3>${story(...texts.LAID)}` : shaped ? soft('How large it is and how it leans was measured. Its arms on the map are those of its kind. The photo shows the real ones.') : ''}
    ${real ? sources([...(p?.sources ?? []), [`https://esahubble.org/images/${encodeURIComponent(real.id)}/`, 'The photo and its story: ESA/Hubble', 'CC BY 4.0']]) : p ? sources(p.sources) : ''}`,
  ];
}

// --- The way out, and the slice ----------------------------------------------------------------------------------------------------------

/** The stages, with the one that we have come to marked. */
const stages = (texts, now) =>
  `<ul class="rows marked">${texts.ZOOM.map(([, km, , line], n) => `<li><button data-do="galaxies:to:${n}"${n === now ? ' aria-current="true"' : ''}><b>${esc(line)}</b><em>${howFar(km)}</em></button></li>`).join('')}</ul>`;
/** The mark moves on by itself while the film runs. Called whenever we have come to another stage. */
export function moveStages() {
  const now = stageNow(farNow());
  document.querySelectorAll('[data-do^="galaxies:to:"]').forEach((b, i) => (i === now ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
}
function film(c, texts) {
  return [
    'From the Earth to the edge',
    `${back('All galaxies')}<h2>From the Earth to the edge</h2>
    <p>One long way out, from the satellites around the Earth to everything that anybody can see. Each second, everything gets about twice as small.</p>
    ${c.ready ? button(c.over ? 'Again' : c.runs ? 'Stop' : 'Play', 'galaxies:play') : ''}${button('Begin with a photo of you', 'outward:', true)}
    <h3>On the way</h3>${stages(texts, stageNow(farNow()))}
    <h3>How true this is</h3>${story('Everything is where it is at this minute, or where it was when its light set out: the satellites, the planets, 26,000 stars around us, and the galaxies. The planets, and the Sun next to them, are drawn larger than they are, or you wouldn’t see them. Between the stars and the galaxies there is our own galaxy, which nobody has seen from outside.', texts.HONESTLY[0])}`,
  ];
}
function slice(c, texts) {
  const now = texts.CUTS.findIndex(([at]) => Math.abs(at - c.at) < 25);
  return [
    'A slice through the galaxies',
    `${back('All galaxies')}<h2>A slice through the galaxies</h2>
    <p>In the whole map, what is in front hides what is behind. So here is only a slice, 60 million light-years thick, seen from the north. Now the walls stand out, and the empty bubbles between them.</p>
    ${button(c.runs ? 'Stop' : 'Move through everything', 'galaxies:play')}
    <h3>Where to cut</h3><ul class="rows marked">${texts.CUTS.map(([at, name, line], n) => `<li><button data-do="galaxies:cut:${at}"${n === now ? ' aria-current="true"' : ''}><b>${esc(name)}</b><em></em><span>${esc(line)}</span></button></li>`).join('')}</ul>
    <h3>What you see</h3>${story('We are in the middle. The two fans on both sides are where the survey has looked. The dark parts in between are behind the disk of our own galaxy, or just haven’t been measured. Farther out it gets thinner, because only the brightest galaxies can be seen from there.', 'All walls and bubbles have about the same size, everywhere. On an even larger scale, the universe looks the same wherever you look.', texts.HONESTLY[1])}`,
  ];
}

// --- One line for the picture --------------------------------------------------------------------------------------------------------

export function sayGalaxies() {
  const texts = known.about?.galaxies,
    c = state.galaxies;
  if (!texts || !c || c.waiting) return '';
  if (c.view === 'zoom') {
    moveStages();
    return c.ready ? texts.ZOOM[stageNow(farNow())][3] : '';
  }
  if (c.view === 'slice') {
    const cut = texts.CUTS.find(([at]) => Math.abs(at - c.at) < 25);
    return cut ? `${cut[1]}.` : '';
  }
  if (c.view === 'place') return c.place.line;
  if (c.view === 'photos') return `${files.names[c.i][0]}\n${c.line} ${farAway(c.g.far)} from the Earth.`;
  if (c.view === 'one') return '';
  const { dist } = scene.camera.view;
  return dist > 3e5 * LY && dist < 0.5 * MLY ? texts.PLACES[0].line : dist > 1.5e8 * LY ? texts.ZOOM[stageNow(farNow())][3] : '';
}
