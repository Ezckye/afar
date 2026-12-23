// The files the page cannot open without. They are all asked for at once, before the code that uses them has arrived, and counted
// as they come in.

/** Each one's size in KB: first as it is sent, which sets its share of the work, then unpacked, which tells how much of it is here. */
export const SIZES = {
  'art/galaxy-4k.webp': [324, 324],
  'art/earth.webp': [660, 660],
  'art/night.webp': [308, 308],
  'art/sea.webp': [190, 190],
  'art/earth-relief.webp': [296, 296],
  'art/sky-2k.webp': [99, 99],
  'art/earth-2k.webp': [164, 164],
  'art/night-2k.webp': [84, 84],
  'art/sea-2k.webp': [78, 78],
  'art/earth-relief-2k.webp': [100, 100],
  'art/sun304.webp': [44, 44],
  'art/sun195.webp': [21, 21],
  'data/satellites.json': [648, 2312],
  'data/photos.json': [319, 1282],
  'data/stars.bin': [184, 206],
  'data/spacecraft.bin': [177, 187],
  'data/places.json': [111, 311],
  'data/objects.json': [19, 55],
};
const early = new Map(), // downloads nobody has collected yet
  arrived = new Map(); // how much of each is here, 0 to 1

async function counted(url, options) {
  const r = await fetch(url, options);
  if (!SIZES[url] || !r.ok || !r.body) return r;
  let bytes = 0;
  const count = new TransformStream({
    transform(piece, out) {
      bytes += piece.byteLength;
      arrived.set(url, Math.min(0.96, bytes / 1024 / SIZES[url][1]));
      out.enqueue(piece);
    },
    flush: () => void arrived.set(url, 1),
  });
  return new Response(r.body.pipeThrough(count), { headers: r.headers });
}
/** Like fetch, but collects the download that is already on its way, if there is one. */
export function fetched(url, options) {
  const started = early.get(url);
  early.delete(url);
  return started ?? counted(url, options);
}
/** Start downloading. Returns a function that says how much of it all has arrived, 0 to 1. */
export function fetchEarly(urls) {
  for (const url of urls) {
    const download = counted(url);
    download.catch(() => {}); // whoever collects it deals with that
    early.set(url, download);
  }
  const whole = urls.reduce((sum, url) => sum + SIZES[url][0], 0);
  return () => urls.reduce((sum, url) => sum + SIZES[url][0] * (arrived.get(url) ?? 0), 0) / whole;
}
