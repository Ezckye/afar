// Every Webb and Hubble picture ESA has published with a known place in the sky.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { get, save, sleep, round, DATA } from '../lib.mjs';

const SITES = [
  { tel: 'w', base: 'https://esawebb.org', from: 'ESA/Webb' },
  { tel: 'h', base: 'https://esahubble.org', from: 'ESA/Hubble' },
];

const plain = html =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;|\u00a0/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;/g, '’')
    .replace(/\s+/g, ' ')
    .trim();
/** The first sentence or two, short enough to read at a glance. */
export function gist(html, max = 260) {
  const text = plain(html)
    .replace(/\[[^\]]*Image description.*$/i, '')
    .trim();
  let out = '';
  for (const s of text.match(/[^.!?]+[.!?]+(?=\s|$)/g) ?? [text]) {
    if (out && (out + s).length > max) break;
    out += s;
    if (out.length > max * 0.6) break;
  }
  return out.trim().slice(0, 420);
}

export function entry(c, tel) {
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
    credit: plain(c.Credit ?? ''),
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

export async function photos({ all = false } = {}) {
  const old = await readFile(join(DATA, 'photos.json')).then(JSON.parse, () => ({ photos: [] }));
  const seen = new Map(old.photos.map(p => [p.tel + p.id, p]));
  for (const { tel, base, from } of SITES) {
    let url = `${base}/images/d2d/`,
      page = 0;
    while (url && (all || page < 2)) {
      const d = await get(url, { as: 'json', maxAge: page ? 24 * 7 : 6 });
      for (const c of d.Collections) {
        const e = entry(c, tel);
        if (e) seen.set(tel + e.id, e);
      }
      page++;
      url = d.Next;
      if (all) await sleep(200);
    }
    console.log(`  ${from}: ${page} pages`);
  }
  const list = [...seen.values()].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  // The same picture is sometimes on both sites. Keep the one from its own telescope's site.
  const placed = list.filter(p => p.ra !== undefined);
  // Recent pictures are listed even without a place; old ones without one are of no use here.
  const recent = list.filter(p => p.ra === undefined && Date.now() - Date.parse(p.date) < 120 * 864e5);
  const keep = new Set([...placed, ...recent]);
  await save('photos.json', {
    from: 'ESA/Webb and ESA/Hubble, CC BY 4.0',
    at: new Date().toISOString(),
    photos: list.filter(p => keep.has(p)),
  });
  return { total: list.length, placed: placed.length };
}
