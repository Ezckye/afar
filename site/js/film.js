// A clip of what is on the picture: how large it is, how the camera moves, and what is written on it. It is not a recording of the screen. Afar draws every
// picture of it by itself, one after the other, as many as a clip needs and as large as it needs them. So it runs smoothly, however slow the device is.
// Knows nothing about the page, so that it can be tested.
import { AU } from './astro.js';
import { DEG, RAD, clamp, lerp } from './math.js';
import { lasting, num } from './words.js';

/** Pictures a second. That is what Reels, Shorts and TikTok show. */
export const FPS = 30;
/** How long a clip can be, in seconds. */
export const LENGTHS = [6, 10, 15, 30, 60];
/**
 * How a film can be written, best first, by the names that browsers know the ways by. H.264 opens everywhere. The last one, VP9, is for browsers that can't write that.
 */
export const CODECS = ['avc1.640028', 'avc1.64002a', 'avc1.640032', 'avc1.4d4028', 'avc1.42e028', 'vp09.00.40.08'];
/** Bits a second: a fifth of one for every pixel, so that faint stars don't drown. But no clip gets much larger than 75 MB. */
export const bitsFor = ({ wide, high }, long) => Math.round(Math.min(0.2 * wide * high * FPS, (75e6 * 8) / long));
/** How many pictures one has to look back to see what an encoder is up to. */
export const LOOKS_BACK = 45;
/**
 * Whether an encoder has spent far too many bits, on a swarm of stars for example, and now saves them on what comes next, which then falls into squares. `sizes` are the bytes of the pictures since it began, and `bits` is how many it may
 * spend in a second. A new encoder knows nothing of that debt.
 */
export function starves(sizes, bits) {
  const spent = n => sizes.slice(-n).reduce((sum, size) => sum + size, 0) / n / (bits / 8 / FPS);
  return sizes.length >= LOOKS_BACK && spent(LOOKS_BACK) > 1.4 && spent(4) < 0.5;
}

/**
 * How large a clip is, in pixels. `ratio` of them are one of the page's, so that letters come out as large as they are on a phone. The apps lay their
 * buttons and captions over the edges of an upright clip, so words keep `clear` of those, in pixels of the page. Instagram names no numbers for that. People who have
 * measured say 250 at the top, 280 to 350 at the foot and 90 on the right, out of 1080 by 1920. `words` is how much room they have above the foot when they change
 * in the course of a clip.
 */
export const SHAPES = {
  upright: { name: 'Upright', note: 'For Reels, Shorts and TikTok.', wide: 1080, high: 1920, ratio: 2.5, clear: { top: 100, right: 44, bottom: 140, left: 26 }, words: 176 },
  square: { name: 'Square', note: 'For a post.', wide: 1080, high: 1080, ratio: 2, clear: { top: 24, right: 28, bottom: 26, left: 28 }, words: 146 },
  wide: { name: 'Wide', note: 'For YouTube, or a talk.', wide: 1920, high: 1080, ratio: 2, clear: { top: 30, right: 36, bottom: 32, left: 36 }, words: 146 },
};
/** How large the picture is, in pixels of the page. */
export const frameOf = shape => {
  const { wide, high, ratio } = SHAPES[shape];
  return { w: wide / ratio, h: high / ratio };
};
/** How much of the picture the words take up at its foot, as a share of its height, if they are `high` pixels high. What we look at stands in the middle of the rest. */
export const underWords = (shape, high) => (SHAPES[shape].clear.bottom + high) / frameOf(shape).h;

/**
 * From the ground: how high the camera has to look, in degrees, so that the land ends right above the words. It is dark there anyway, and the sky is what one came for.
 * `covered` is how much of the picture the words take up, as above, and `fov` how much of the sky fits into its height.
 */
export const landUnder = (fov, covered) => Math.atan((0.98 - covered) * Math.tan((fov * RAD) / 2)) * DEG;
/** With the land there, how much of the sky has to fit into the picture so that something `el` degrees high doesn't stand at its upper edge. At least `fov`. */
export function wideFor(el, fov, covered) {
  const at = f => Math.tan((el - landUnder(f, covered)) * RAD) / Math.tan((f * RAD) / 2) + covered; // 1 is the upper edge
  while (fov < 100 && at(fov) > 0.72) fov += 1;
  return fov;
}

/** Slowly at first, and slowly at the end. */
export const gently = x => (1 - Math.cos(Math.PI * clamp(x))) / 2;
/** Off quickly, and down slowly, because the last stretch is where there is something to see. */
export const landing = x => 1 - (1 - clamp(x) ** 1.6) ** 2.6;

/**
 * The way from somebody's own city to somewhere else: up from the ground until all of the Earth is there, on to where we are going, and a while to look around.
 * In seconds, for a clip that lasts so many.
 */
export function wayHome(long) {
  const up = 0.28 * long,
    stay = Math.max(1, 0.12 * long);
  return { up, on: long - up - stay, stay };
}
/** How high above the city the clip begins, in km. The map of the lights at night isn't as sharp as the one of the day, so it begins higher then. */
export const LOW = { day: 110, night: 420 };
/** How high we are after so many seconds, on the way from `low` up to `top`. Each second takes us as many times higher as the last one did. */
export const highAt = (t, up, low, top) => low * (top / low) ** gently(t / up);
/** How far from the middle of a ball of radius `r` we have to be, so that it takes up this share of the narrower side of a picture that sees `fov` degrees from top to foot. */
export function wholeAt(r, share, fov, { w, h }) {
  const half = Math.atan(Math.tan((fov * Math.PI) / 360) * Math.min(1, w / h) * share);
  return r / Math.sin(half);
}
/**
 * The clip has another shape than the page. What we look at should fill as much of it as it does there, across whichever side is narrower. So how much farther away
 * to look from, or how much wider. `open` is the part of the page that nothing covers.
 */
export const wider = (open, frame) => Math.min(open.w, open.h) / open.h / (Math.min(frame.w, frame.h) / frame.h);

/**
 * Among the planets, the page squeezes far distances toward the Sun by a power `k`, and a clip shows them as they are. So this is how far away to look from, that
 * what was at the edge of the picture still is. `half` is half of its width, `dist` away from us, as a part of that.
 */
export const unsqueezed = (dist, k, half) => dist * Math.max(1, ((dist * half) / AU) ** (1 / k - 1));

// --- What is written on it -------------------------------------------------------------------------------------------------

const LIGHT = 299792.458, // km a second
  YEAR = 365.25 * 86400,
  THOUSANDS = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion', 'sextillion', 'septillion'];
/** Three digits that count, and zeros after them: "25,400,000,000". */
export const digits = n => num(n < 1000 ? n : Number(n.toPrecision(3)));
/** The same in words: "25.4 billion". Below a million, digits are as easy to read. */
export function inWords(n) {
  const x = Number(n.toPrecision(3));
  if (x < 1e6) return digits(x);
  const i = Math.min(THOUSANDS.length - 1, Math.floor(Math.log10(x) / 3 + 1e-9));
  return `${Number((x / 1000 ** i).toPrecision(3))} ${THOUSANDS[i]}`;
}
/** How long light needs for so many km: "0.012 seconds", "33 minutes", "4.2 years", "2.5 million years". */
export function lightFor(km) {
  const s = km / LIGHT,
    years = s / YEAR;
  if (s < 10) return `${s.toFixed(s < 0.0995 ? 3 : 1)} seconds`;
  return years < 2 ? lasting(s) : `${years < 9.95 ? years.toFixed(1) : inWords(years)} years`;
}
const THE = /^(Bahamas|Galápagos|Great .+|(Strait|Meeting|Gulf|Sea|Bay) of .+)$|\b(Structure|Canyon|Delta|Reef|Sea|Plateau|Field|Estuary|Shelf|Pole|Dam|Canal)$/;
/** A thing in the middle of a sentence: "the Moon" and "the Grand Canyon", but "Voyager 1" and "Mount Fuji". */
export const midway = name =>
  name === 'Space station' ? 'the Space Station' : THE.test(name) ? `the ${name}` : name.replace(/^(The|A|An) (?=\S)/, (_, word) => `${word.toLowerCase()} `);
/** And a galaxy, if it is called after what it looks like: "the Whirlpool", but "Andromeda", "Bode’s Galaxy" and "NGC 1300". */
export const midGalaxy = name => (/\d|’s |'s | [A-Z]$|^(Andromeda|Triangulum)$|^(The|A|An) /.test(name) ? midway(name) : `the ${name}`);

/** The first sentence of a text, if it isn't too long to be read in passing. */
export function firstOf(text, most = 135) {
  const s = text.trim().match(/^.+?[.!?”](?=\s|$)/)?.[0] ?? text.trim();
  return s.length > most ? '' : s;
}

const ASKS = /^(Press|Tap|Drag|Pick|Type|Turn|Choose|Pull|Point at|Come closer)\b/;
/** Nobody can press anything on a clip, so the sentences that ask for it stay out. */
export function plainly(text) {
  const parts = text.split(/([.!?]”?(?:\s+|$))/); // a sentence, what ends it, a sentence…
  return parts
    .filter((_, i) => !ASKS.test(parts[i - (i % 2)]))
    .join('')
    .trim();
}

/** Cut a text into rows that fit. `wide` measures one. A last row of a single short word looks lost, so then the rows are made more even. */
export function rowsOf(text, room, wide) {
  const words = text.split(' '),
    fill = room => {
      const rows = [];
      for (const word of words) {
        const longer = rows.length ? `${rows.at(-1)} ${word}` : word;
        if (rows.length && wide(longer) <= room) rows[rows.length - 1] = longer;
        else rows.push(word);
      }
      return rows;
    },
    rows = fill(room);
  if (rows.length < 2) return rows;
  // The narrowest room that needs no more rows.
  let [lo, hi] = [room * 0.5, room];
  for (let i = 0; i < 7; i++) {
    const mid = lerp(lo, hi, 0.5);
    if (fill(mid).length > rows.length) lo = mid;
    else hi = mid;
  }
  const even = fill(hi);
  return wide(rows.at(-1)) < room * 0.4 && even.length === rows.length ? even : rows;
}

/** What a file is called: "Afar, Saturn.mp4". */
export const fileName = title => `Afar, ${title.replace(/[^\p{L}\p{N} ,.()-]/gu, '').trim().slice(0, 80) || 'a clip'}.mp4`;
/** How large a file is: "14 MB". */
export const sizeOf = bytes => `${bytes < 1e7 ? (bytes / 1e6).toFixed(1) : Math.round(bytes / 1e6)} MB`;
