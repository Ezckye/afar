// Big pictures that come in small pieces, like the photographs of the whole sky and the maps of whole worlds. This asks for the pieces
// in view, a few at a time and the most useful first. It keeps what was used lately and forgets the rest.

import { own } from '../settings.js';
import { moment } from '../moment.js';

const down = new Map(); // servers that aren't answering, and when to try them again
/** How long a server may say nothing, in ms. Whoever is still sending may take as long as it takes, or nothing would ever arrive on a slow connection. */
const SILENT = 9e3;
/** Fetch a file for as long as more of it keeps coming. */
export async function patiently(address, silent = SILENT) {
  const stop = new AbortController(),
    parts = [];
  let timer;
  const wait = () => {
    clearTimeout(timer);
    timer = setTimeout(() => stop.abort(), silent);
  };
  wait();
  try {
    const r = await fetch(address, { signal: stop.signal });
    if (!r.ok) throw Object.assign(new Error(r.status), { status: r.status });
    for (const reader = r.body.getReader(); ; ) {
      const { done, value } = await reader.read();
      if (done) return new Blob(parts, { type: r.headers.get('content-type') ?? '' });
      parts.push(value);
      wait();
    }
  } finally {
    clearTimeout(timer);
  }
}
/** Fetch a picture from the first address that has it. */
async function load(addresses) {
  const host = a => new URL(a).host,
    answering = addresses.filter(a => !(down.get(host(a)) > performance.now()));
  let trouble;
  for (const address of answering.length ? answering : addresses)
    try {
      return await createImageBitmap(await patiently(address));
    } catch (e) {
      trouble = e;
      if (!(e.status < 500)) down.set(host(address), performance.now() + 60e3); // it is there, but doesn't have this one
    }
  throw trouble;
}

/** `changed` is called when a piece has arrived. */
export function pieceStore(gl, changed) {
  const cache = new Map(),
    queue = new Map(),
    touch = matchMedia('(pointer: coarse)').matches,
    most = () => (own.detail === 'low' || (touch && own.detail !== 'high') ? 180e6 : 390e6); // bytes on the graphics card
  let busy = 0,
    clock = 0;
  const drop = key => {
    const o = cache.get(key);
    if (o.map) gl.deleteTexture(o.map);
    o.free?.();
    cache.delete(key);
  };
  const pump = () => {
    while (busy < 12 && queue.size) {
      const [key, job] = [...queue].sort((a, b) => b[1].rank - a[1].rank)[0],
        o = cache.get(key);
      queue.delete(key);
      if (!o) continue;
      busy++;
      load(job.addresses)
        .then(image => {
          Object.assign(o, job.make(image), { state: 'ready', born: moment() });
          image.close();
          changed();
        })
        .catch(() => {
          o.state = 'missing';
          o.retry = performance.now() + 30e3;
        })
        .finally(() => {
          busy--;
          pump();
        });
    }
  };
  const store = {
    changed,
    /** A piece that was asked for before, if we still have it: { state, born, … } and whatever `make` returned. */
    get: key => cache.get(key),
    /**
     * Ask for a piece, or say that it is still needed. The highest `rank` goes first. `make` turns the picture into what should be
     * kept: { map: a texture, bytes, free() }, and anything else worth remembering.
     */
    want(key, addresses, rank, make) {
      let o = cache.get(key);
      if (!o || (o.state === 'missing' && performance.now() > o.retry)) {
        o ??= {};
        o.state = 'waiting';
        cache.set(key, o);
        queue.set(key, { addresses, rank, make });
      } else if (queue.has(key)) queue.get(key).rank = rank;
      o.used = clock;
      return o;
    },
    /** How far a piece has faded in, 0 to 1. */
    shown(o) {
      if (o?.state !== 'ready') return 0;
      const age = Math.min(1, (moment() - o.born) / 450);
      if (age < 1) changed();
      return age;
    },
    /** What has arrived is there at once, without fading in. For a clip, which waits for it. */
    ripen() {
      for (const o of cache.values()) if (o.born) o.born = -Infinity;
    },
    /** A picture as a texture, with smaller copies of it for when it is far away. */
    keep(image, gray = false) {
      const t = gl.createTexture(),
        [inside, from] = gray ? [gl.R8, gl.RED] : [gl.RGBA, gl.RGBA];
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, inside, from, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      for (const [k, v] of [
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      ])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      if (gl.slant) gl.texParameterf(gl.TEXTURE_2D, gl.slant.TEXTURE_MAX_ANISOTROPY_EXT, gl.mostSlant);
      return { map: t, bytes: ((image.width * image.height * 4) / 3) * (gray ? 1 : 4) };
    },
    /** Call once a frame, after everything has been asked for. Returns how many pieces are still on their way. */
    pump() {
      // Forget requests that nobody is waiting for any more.
      for (const key of queue.keys())
        if (cache.get(key).used < clock - 20) {
          queue.delete(key);
          drop(key);
        }
      pump();
      let bytes = 0;
      for (const o of cache.values()) bytes += o.bytes ?? 0;
      if (bytes > most())
        for (const [key, o] of [...cache].sort((a, b) => a[1].used - b[1].used)) {
          if (bytes < most() * 0.85 || o.used > clock - 5) break;
          if (o.state !== 'ready') continue;
          bytes -= o.bytes ?? 0;
          drop(key);
        }
      clock++;
      return busy + queue.size;
    },
  };
  return store;
}
