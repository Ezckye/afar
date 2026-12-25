// Looks for the stars in a photo, away from the page, so that the page goes on moving meanwhile. It knows nothing but what the page sends: first
// the stars, then photos. What it says about a photo carries the photo's number, because somebody may have chosen another one by then.
import { atlasOf, dotsIn, grayOf, readStars, recognize } from './plate.js';
import { cleaned, painted } from './mine.js';

let atlas = null;

onmessage = ({ data }) => {
  if (data.stars) atlas = atlasOf(data.stars.dirs, data.stars.mags);
  if (data.paint) paint(data);
  if (data.photo) look(data);
};

/** Paints a photo for somebody who has none. */
function paint({ id, paint: { pose, up, seed, colors, planets } }) {
  const stars = Array.from({ length: colors.length / 3 }, (_, i) => ({ dir: atlas.star(i), mag: atlas.mags[i], color: colors.subarray(i * 3, i * 3 + 3) })),
    rgba = painted(pose, [...planets, ...stars], { up, seed });
  postMessage({ id, painted: { rgba, w: pose.w, h: pose.h } }, [rgba.buffer]);
}

function look({ id, photo: rgba, w, h, mm }) {
  const dots = dotsIn(grayOf(rgba), w, h);
  postMessage({ id, dots: dots.slice(0, 400).map(({ x, y }) => [x, y]), many: dots.length });
  let told = 0;
  const found = recognize(dots, w, h, atlas, {
    mm,
    tell: part => {
      if (part - told > 0.02) postMessage({ id, part: (told = part) });
    },
  });
  if (!found || found.unsure) return postMessage({ id, lost: { dots: dots.length, odds: found?.odds ?? 0 } });
  const { pose, pairs, off } = readStars(found, dots, atlas),
    own = pairs.map(([dot]) => dots[dot]),
    { plate, reach } = cleaned(rgba, w, h, own);
  postMessage(
    {
      id,
      found: {
        pose: { turn: pose.turn, lens: pose.lens, bend: pose.bend, wave: pose.wave, edge: pose.edge, mid: pose.mid, w, h },
        off,
        odds: found.odds,
        /** For each star: its number, then where its dot is and how far its light reaches, in pixels. */
        stars: pairs.map(([, star], i) => [star, own[i].x, own[i].y, reach[i]]),
        dots: dots.length,
      },
      plate,
    },
    [plate.buffer],
  );
}
