// Webb and Hubble pictures live on ESA's servers. These are their addresses.
const site = p => `esa${p.tel === 'w' ? 'webb' : 'hubble'}.org`;
export const photoUrl = (p, size) =>
  `https://cdn.${site(p)}/archives/images/${size}/${encodeURIComponent(p.id)}.jpg`;
export const photoPage = p => `https://${site(p)}/images/${encodeURIComponent(p.id)}/`;

/** The big ones are also kept in squares, in several sizes, each half of the next. Then a close look needs only a few of them. */
const SQUARE = 256;
const squares = p => `https://cdn.${site(p)}/archives/images/zoomable/${encodeURIComponent(p.id)}`;
export const planUrl = p => `${squares(p)}/ImageProperties.xml`;
/** Reads that plan: every size the picture is kept in, smallest first. Null if this isn't the same picture. */
export function sizesFrom(plan, p) {
  const read = name => Number(plan.match(new RegExp(`\\b${name}="(\\d+)"`, 'i'))?.[1]),
    full = [read('WIDTH'), read('HEIGHT')];
  if (!(Math.min(...full) > 0 && Math.max(...full) < 1e6) || read('TILESIZE') !== SQUARE) return null;
  if (Math.abs((full[0] / full[1] / p.w) * p.h - 1) > 0.01) return null;
  // Halves of odd numbers get rounded down or up. How many squares there are in all tells which.
  for (const half of [n => Math.floor(n / 2), n => n / 2]) {
    const sizes = [full];
    while (Math.max(...sizes[0]) > SQUARE) sizes.unshift(sizes[0].map(half));
    let before = 0;
    const list = sizes.map(([w, h]) => {
      const size = { w, h, across: Math.ceil(w / SQUARE), down: Math.ceil(h / SQUARE), before };
      before += size.across * size.down;
      return size;
    });
    if (before === read('NUMTILES')) return list;
  }
  return null;
}
/** The address of one square, and which part of the picture it shows: left, top, width and height, from 0 to 1. */
export const squareUrl = (p, sizes, z, x, y) =>
  `${squares(p)}/TileGroup${Math.floor((sizes[z].before + y * sizes[z].across + x) / 256)}/${z}-${x}-${y}.jpg`;
export function squarePart({ w, h }, x, y) {
  const left = (x * SQUARE) / w,
    top = (y * SQUARE) / h;
  return [left, top, Math.min(1, left + SQUARE / w) - left, Math.min(1, top + SQUARE / h) - top];
}

/** Several crops of one picture are often published together (potm2611a, potm2611b). They share this. */
export const family = p => p.tel + p.id.replace(/(\d)[a-z]$/, '$1');

/** ESA's list of pictures, newest first, about a hundred at a time. */
export const catalogue = tel => `https://${site({ tel })}/images/d2d/`;
const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
const SIGNS = { nbsp: ' ', quot: '"', lt: '<', gt: '>', mdash: '—', ndash: '–', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', deg: '°', times: '×', eacute: 'é', uuml: 'ü', ouml: 'ö', auml: 'ä' };
/** Signs that a page writes as words, such as &mdash;, and names that ran together where a line ended. */
const tidied = text =>
  text
    .replace(/&#39;/g, '’')
    .replace(/&#(\d+);/g, (_, n) => (n > 31 ? String.fromCodePoint(n) : ' '))
    .replace(/&([a-z]+);/gi, (sign, name) => SIGNS[name] ?? sign)
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .replace(/([^\s.,;:]) ?(?=Acknowledge?ment)/g, '$1. ')
    .replace(/([.,;:])(?=Acknowledge?ment)/g, '$1 ')
    .trim();
/** Who it is by, without the word that says so. */
const credited = text => text.replace(/^(?:(?:image|photo)(?: credits?)?|credits?): ?/i, '');
const plain = html => tidied(html.replace(/<\/?(p|br|div|li|ul|ol|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, ''));
/** The first sentence or two, short enough to read at a glance. A point inside of a number, as in 2.5, doesn’t end one. */
function gist(html, max = 260) {
  const text = plain(html)
    .replace(/\[[^\]]*Image description.*$/i, '')
    .trim();
  let out = '';
  for (const s of text.match(/(?:[^.!?]|[.!?](?![.!?\s]|$))+[.!?]+(?=\s|$)/g) ?? [text]) {
    if (out && (out + s).length > max) break;
    out += s;
    if (out.length > max * 0.6) break;
  }
  return out.trim().slice(0, 420);
}

/** One of ESA's records, trimmed down to what the page uses. Null for videos and the like. */
export function photoFrom(c, tel) {
  const a = c.Assets?.[0];
  const s = a?.ObservationData?.Spatial ?? a?.Spatial;
  const pick = t => a.Resources.find(r => r.ResourceType === t);
  const small = pick('Small'),
    large = pick('Large') ?? pick('Original');
  if (!small || !large) return null;
  const e = {
    id: c.ID,
    tel,
    title: plain(c.Title),
    date: c.PublicationDate.slice(0, 10),
    credit: credited(plain(c.Credit ?? '')),
    w: large.Dimensions[0],
    h: large.Dimensions[1],
    text: gist(c.Description ?? ''),
  };
  if (s?.ReferenceValue && s?.Scale && s?.ReferenceDimension?.[0]) {
    const [ra, dec] = s.ReferenceValue,
      px = Math.abs(s.Scale[1]),
      [rw, rh] = s.ReferenceDimension;
    // Keep where the reference pixel sits as a fraction of the picture: the coordinates may be for a differently sized copy.
    Object.assign(e, {
      ra: round(ra, 6),
      dec: round(dec, 6),
      sw: round(px * rw, 7),
      sh: round(px * rh, 7),
      rot: round(s.Rotation ?? 0, 3),
      rx: round((s.ReferencePixel?.[0] ?? rw / 2) / rw, 4),
      ry: round((s.ReferencePixel?.[1] ?? rh / 2) / rh, 4),
    });
    if (!(e.sw > 0 && e.sw < 40 && Math.abs(e.dec) <= 90))
      for (const k of ['ra', 'dec', 'sw', 'sh', 'rot', 'rx', 'ry']) delete e[k];
  }
  return e;
}

/**
 * A record that was made before December 25, 2026. At that time a number such as 2.5 broke a text apart, and half of a sentence was lost. Cut away what
 * is left of it, at the beginning or in the middle. (30 Doradus and 2MASX are names.)
 */
export function mended(p) {
  const text = tidied(p.text).replace(/([a-z)][.!?])(?=[\dA-Z+-]).*$/, '$1'),
    torn = /^[\da-z,]/.test(text) && !/^(30 Dor|2MASX)/.test(text);
  return { ...p, title: tidied(p.title), credit: credited(tidied(p.credit)), text: torn ? text.replace(/^.*?[.!?](\s+|$)/, '') : text };
}

/** Add newly found pictures to a list, newest first. Old ones without a place in the sky are of no use here. */
export function mergePhotos(list, found, now = Date.now()) {
  const all = new Map(list.map(p => [p.tel + p.id, p]));
  for (const p of found) if (p) all.set(p.tel + p.id, p);
  return [...all.values()]
    .filter(p => p.ra !== undefined || now - Date.parse(p.date) < 120 * 864e5)
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}
