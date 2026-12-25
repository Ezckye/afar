// The files the page starts with. They are all asked for at once, before the code that uses them has arrived, and counted as they come in.

/**
 * What the page can't open without. Each one's size in KB: first as it is sent, which sets its share of the work, then unpacked, which
 * tells how much of it is here.
 */
export const SIZES = {
  'art/sky-2k.webp': [99, 99],
  'art/earth-2k.webp': [164, 164],
  'art/night-2k.webp': [84, 84],
  'art/sea-2k.webp': [78, 78],
  'art/earth-relief-2k.webp': [93, 93],
  'data/stars.bin': [184, 206],
  'data/spacecraft.bin': [177, 187],
  'data/places.json': [125, 354],
};
/** The first thing to be seen. */
const SKY = 'art/sky-2k.webp';
/** What follows right behind, once most of the others are here. On a slow connection the page doesn't wait for these. */
export const NEXT = ['art/worlds-small.webp', 'art/sun304.webp', 'art/sun195.webp', 'data/satellites.json', 'data/objects.json', 'data/photos.json'];
const early = new Map(), // downloads nobody has collected yet
  arrived = new Map(); // how much of each is here, 0 to 1

/** A signal that gives up after so many ms. iPhones have AbortSignal.timeout since iOS 16. */
export function within(ms) {
  if (AbortSignal.timeout) return AbortSignal.timeout(ms);
  const over = new AbortController();
  setTimeout(() => over.abort(new DOMException('It took too long.', 'TimeoutError')), ms);
  return over.signal;
}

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
/** Start downloading. Returns a function that says how much of what the page needs has arrived, 0 to 1. */
export function fetchEarly() {
  const start = (url, download) => {
    download.catch(() => {}); // whoever collects it deals with that
    early.set(url, download);
  };
  const urls = Object.keys(SIZES),
    whole = urls.reduce((sum, url) => sum + SIZES[url][0], 0),
    share = () => urls.reduce((sum, url) => sum + SIZES[url][0] * (arrived.get(url) ?? 0), 0) / whole;
  for (const url of urls) start(url, counted(url, { priority: url === SKY ? 'high' : 'low' })); // the code goes first, and then the sky
  // Whatever is on its way at the same time shares the connection, so the rest waits its turn. If something got lost, it doesn't wait for ever.
  const turn = new Promise(done => {
    const look = setInterval(() => (share() > 0.8 || performance.now() > 15e3) && done(clearInterval(look)), 40);
  });
  for (const url of NEXT) start(url, turn.then(() => counted(url)));
  return share;
}
