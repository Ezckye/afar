// Sharper maps for when we are close. NASA serves photographs of whole worlds cut into tiles. This finds the tiles in view, each as fine
// as the screen can show, and lays them out on a sheet the size of the screen. Whatever draws the ball then reads its ground from that
// sheet, pixel by pixel, so light, air and shadow are worked out the same way near and far.
import { program, sheetOf } from './core.js';
import { LENS } from './shared.js';
import { RAD, add, sub, mul, dot, len, unit, apply, transpose, angle, clamp } from '../math.js';
import { tileOf } from '../days.js';

const GIBS = 'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/',
  trek = layer => (z, x, y) => `https://trek.nasa.gov/tiles/${layer}/1.0.0/default/default028mm/${z}/${y}/${x}.jpg`;

/**
 * `across` is how many degrees a tile of level 0 covers, `size` how many pixels it has. Tiles of the next level are half as wide.
 * `first` is the first level that fits the ball exactly, and `last` the finest there is. Tiles finer than level `known` are from other
 * photographs, with colors of their own. They only add their lights and darks to the colors of that level. `bare` ground was photographed
 * in low sunlight, so we keep only the lights and darks that are finer than our own map, and light them again.
 */
export const MAPS = {
  land: {
    across: 288,
    size: 512,
    first: 3,
    known: 7, // 500 m a pixel
    last: 11, // 31 m: a year of Landsat, the clearest view of every spot
    at: (z, x, y) =>
      `${GIBS}${z > 7 ? 'Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/2000-12-01/31.25m' : 'BlueMarble_NextGeneration/default/500m'}/${z}/${y}/${x}.jpeg`,
  },
  clouds: {
    across: 288,
    size: 512,
    first: 3,
    last: 8, // 250 m
    at: (z, x, y, photo) => tileOf(photo, z, x, y), // of one day. See days.js
  },
  night: {
    across: 288,
    size: 512,
    first: 3,
    last: 6, // 1 km. These are heavy, and town lights are soft anyway
    at: (z, x, y) => `${GIBS}VIIRS_Black_Marble/default/2016-01-01/500m/${z}/${y}/${x}.png`,
  },
  moon: {
    bare: true,
    across: 180,
    size: 256,
    first: 2,
    last: 8, // 83 m
    at: trek('Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02'),
  },
  mars: {
    bare: true,
    across: 180,
    size: 256,
    first: 2,
    last: 7, // 325 m
    at: trek('Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m'),
  },
  mercury: {
    bare: true,
    across: 180,
    size: 256,
    first: 2,
    last: 7, // 234 m
    at: trek('Mercury/EQ/Mercury_MESSENGER_MDIS_Basemap_BDR_Mosaic_Global_166m'),
  },
};
export const BARE = Object.keys(MAPS).filter(name => MAPS[name].bare);
/** The worlds that look sharp from close by. */
export const SHARP = ['earth', ...BARE];

const CELLS = 8;
// A corner is where it is to within a few centimeters: `uCorner` is how far the northwestern one is from us, and the rest is counted from there.
const TILE_V = `${LENS}
uniform vec3 uCorner, uPatch; uniform mat3 uAxes; out vec2 vAt, vWhole;
void main() {
  int cell = gl_VertexID / 6, corner = gl_VertexID % 6; ivec2 c = ivec2(cell % ${CELLS}, cell / ${CELLS}) + ivec2(corner == 2 || corner == 3 || corner == 5, corner == 1 || corner > 3);
  vAt = vec2(c) / ${CELLS}.; vec2 by = uPatch.z * vAt, wide = 2. * sin(by * .5); float lat = uPatch.y - by.y; vWhole = vec2((uPatch.x + by.x) / 6.2831853 + .5, .5 - lat / 3.14159265);
  gl_Position = lens(uCorner + uAxes * vec3(wide.y * sin(uPatch.y - by.y * .5) - cos(lat) * wide.x * wide.x * .5, cos(lat) * sin(by.x), -wide.y * cos(uPatch.y - by.y * .5)));
}`;
const TILE_F = `in vec2 vAt, vWhole; out vec4 color; uniform sampler2D uPiece, uAround; uniform float uFade, uLit, uBare; uniform vec4 uKnown;
void main() {
  vec4 c = vec4(texture(uPiece, vAt).rgb, 1.);
  // From other photographs: how much lighter or darker this spot is than what is around it, times the color we know. uKnown says where this
  // tile lies on the one with that color, and how many levels finer it is. Where the satellite saw nothing, it is black.
  if (uKnown.w > 0.) {
    vec3 broad = textureLod(uPiece, vAt, uKnown.w + .5).rgb;
    c.rgb = texture(uAround, uKnown.xy + vAt * uKnown.z).rgb * mix(vec3(1.), clamp(pow((c.rgb + .03) / (broad + .03), vec3(1.25)), .15, 2.6), smoothstep(.015, .045, max(c.r, max(c.g, c.b)))); // and a little more, for what the air took
  }
  // Bare ground: how much lighter or darker this spot is than what is around it (half means the same), and which side it was lit from.
  if (uBare > 0.) c.rg = vec2(min(1., (c.r + .02) / (texture(uAround, vWhole).r + .02) * .5), uLit * .5 + .5);
  color = c * uFade;
}`;

const point = (lon, lat) => {
  const c = Math.cos(lat * RAD);
  return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)];
};
/** Where a tile lies, in degrees. */
export function patch(map, z, x, y) {
  const wide = map.across / 2 ** z;
  return { z, x, y, wide, west: x * wide - 180, north: 90 - y * wide };
}

/**
 * The tiles in view, each only as fine as the screen can show. `ours` is how many pixels our own map has all the way around: there is no
 * need for a tile that is no finer. `sun` points at the Sun, and `day` is false for a map of the night.
 */
export function tilesInView(map, f, { at, radius, turn, sun }, { ours, day = true }) {
  const { across, size, first, last } = map,
    toBall = transpose(turn), // into the ball's own axes, where its radius is 1
    eye = apply(toBall, mul(at, -1 / radius)),
    [right, up, fwd, sunward] = [f.right, f.up, f.fwd, sun].map(v => apply(toBall, v)),
    { uLens, uShift } = f.view,
    height = len(eye) - 1,
    horizon = Math.acos(1 / (1 + height)),
    pixels = (uLens[1] * f.px.h) / 2, // how many something takes that is as wide as it is far away
    sides = [
      [right, uLens[0], uShift[0]],
      [up, uLens[1], uShift[1]],
    ],
    most = size > 256 ? 70 : 170;
  let coarser = 1,
    found;
  const visit = (z, x, y) => {
    const t = patch(map, z, x, y),
      south = t.north - t.wide,
      mid = point(t.west + t.wide / 2, t.north - t.wide / 2),
      reach = Math.max(angle(mid, point(t.west, t.north)), angle(mid, point(t.west, south)));
    if (angle(mid, eye) - reach > horizon) return; // behind the edge of the ball
    const lit = angle(mid, sunward) / RAD;
    if (day ? lit - reach / RAD > 100 : lit + reach / RAD < 84) return;
    const v = sub(mid, eye),
      ahead = dot(v, fwd),
      round = 2 * Math.sin(reach / 2);
    for (const [axis, lens, shift] of sides)
      for (const side of [1, -1])
        if (side * (dot(v, axis) * lens + shift * ahead) - ahead > round * Math.hypot(lens, side * shift - 1)) return;
    const lean = clamp(dot(mid, unit(sub(eye, mid))) + reach, 0.12, 1),
      narrow = t.north * south < 0 ? 1 : Math.cos(Math.min(Math.abs(t.north), Math.abs(south)) * RAD), // tiles shrink toward the poles
      degree = (RAD * pixels * Math.sqrt(lean * narrow)) / Math.max(len(v) - round, height), // in pixels on the screen
      sharp = (0.4 + 0.6 * f.px.ratio) * (f.grain ?? 1); // the largest a dot may be there before it shows
    if ((360 / ours) * degree < sharp) return;
    if ((t.wide / size) * degree > sharp * coarser && z < last)
      for (const [i, j] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ])
        visit(z + 1, x * 2 + i, y * 2 + j);
    else if (360 / ours > (t.wide / size) * 1.1) found.push({ ...t, near: dot(unit(v), fwd) });
  };
  do {
    found = [];
    const wide = across / 2 ** first;
    for (let y = 0; y < 180 / wide; y++) for (let x = 0; x < 360 / wide; x++) visit(first, x, y);
    coarser *= 1.4;
  } while (found.length > most);
  return found;
}

/**
 * Which side a photograph of bare ground was lit from: 1 for the west, -1 for the east, 0 if it is hard to say. A slope that climbs
 * toward the east faces west, so if those are the bright ones the light came from there. Both are n by n: `light` is the photograph and
 * `climb` how steeply the measured ground rises to the east.
 */
export function litFrom(light, climb, n) {
  let both = 0,
    a = 0,
    b = 0;
  /** What is different here from a little way off, so that broad dark plains don't count. */
  const own = (d, i) => d[i] - (d[i - 3] + d[i + 3] + d[i - 3 * n] + d[i + 3 * n]) / 4;
  for (let y = 3; y < n - 3; y++)
    for (let x = 3; x < n - 3; x++) {
      const i = y * n + x,
        l = own(light, i) / (light[i] + 12),
        c = own(climb, i);
      both += l * c;
      a += l * l;
      b += c * c;
    }
  const alike = both / Math.sqrt(a * b || 1);
  return Math.abs(alike) < 0.4 ? 0 : Math.sign(alike);
}

/** `store` keeps the tiles. */
export function closeUps(gl, store) {
  const tile = program(gl, TILE_V, TILE_F),
    sheets = new Map(),
    broad = new Map(), // bare worlds as their photographs show them from afar, to compare each tile with
    whole = new Map(); // photographs that are asked for ahead of time, and whether all we need of them is here
  let clock = 0;

  /** A picture as big as the screen, ready to be drawn on. */
  function sheet(name, { w, h }) {
    let s = sheets.get(name);
    if (!s) sheets.set(name, (s = { picture: gl.createTexture(), frame: gl.createFramebuffer() }));
    s.used = clock;
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.frame);
    if (s.w !== w || s.h !== h) {
      Object.assign(s, { w, h });
      gl.bindTexture(gl.TEXTURE_2D, s.picture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      ])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.picture, 0);
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return s;
  }

  /** A whole bare world, as wide as our own map of it. It fills up tile by tile, wherever we look. */
  function broadOf(name, ours) {
    const known = broad.get(name);
    if (known) return known;
    const map = gl.createTexture(),
      n = 64,
      paper = sheetOf(n, n).getContext('2d', { willReadFrequently: true }),
      gray = (image, ...from) => {
        paper.drawImage(image, ...from, 0, 0, n, n);
        const { data } = paper.getImageData(0, 0, n, n);
        return Float32Array.from({ length: n * n }, (_, i) => data[i * 4]);
      };
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, ours, ours / 2);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const { size, across, at } = MAPS[name],
      z = Math.log2((ours * across) / size / 360),
      wide = across / 2 ** z,
      columns = 360 / wide;
    const made = {
      map,
      /** Ask for the tile that covers a place. `slopes` is the picture of its measured ground. */
      want: (x, y, slopes) =>
        store.want(`${name}/broad/${x}/${y}`, [at(z, x, y)], 3, image => {
          gl.bindTexture(gl.TEXTURE_2D, map);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, x * size, y * size, gl.RED, gl.UNSIGNED_BYTE, image);
          const w = slopes.width / columns;
          return { lit: litFrom(gray(image, 0, 0, size, size), gray(slopes, x * w, y * w, w, w), n) };
        }),
      /** Which side a tile was lit from, once everything it is compared with is here. Its edges are compared with the next one over. */
      under(t, slopes) {
        const edge = wide / size,
          of = degrees => Math.floor(degrees / wide),
          x0 = of(t.west + 180 - edge),
          x1 = of(t.west + 180 + t.wide + edge),
          y0 = Math.max(0, of(90 - t.north - edge)),
          y1 = Math.min(columns / 2 - 1, of(90 - t.north + t.wide + edge)),
          own = [of(t.west + 180 + t.wide / 2), of(90 - t.north + t.wide / 2)];
        let ready = true,
          lit = 0;
        for (let y = y0; y <= y1; y++)
          for (let x = x0; x <= x1; x++) {
            const o = made.want((x + columns) % columns, y, slopes);
            if (o.state !== 'ready') ready = false;
            else if (x === own[0] && y === own[1]) ({ lit } = o);
          }
        return ready ? lit : null;
      },
    };
    broad.set(name, made);
    return made;
  }

  return {
    /**
     * Lay out a map as the ball will be drawn: `f` is the view, `ball` where it is. `photo` says which photograph, for maps that have more
     * than one, and is null if there is none to show. The tiles of `next` are fetched too, and laid over those as far as `share` says, from
     * 0 to 1. Returns the sheet, or null if there is nothing to add to our own map.
     */
    lay(name, f, ball, { ours, photo = '', next, share = 0, slopes }) {
      const map = MAPS[name],
        tiles = tilesInView(map, f, ball, { ours, day: name !== 'night' });
      if (next) whole.set(next, true); // unless something is missing
      if (!tiles.length) return null;
      const around = map.bare ? broadOf(name, ours) : null,
        finest = Math.log2((map.across * ours) / map.size / 360), // the level our own map is as good as
        above = (t, by) => patch(map, t.z - by, t.x >> by, t.y >> by);
      /** The tiles to lay for one photograph, and whether all of them are here. `later` is for the next one: it can wait, and comes in all at once. */
      function gather(photo, later) {
        if (photo === null) return { laid: [], all: true };
        const nameOf = t => `${name}${photo}/${t.z}/${t.x}/${t.y}`,
          ask = (t, rank) => store.want(nameOf(t), [map.at(t.z, t.x, t.y, photo)], later ? rank - 2 : rank, image => store.keep(image, map.bare)),
          laid = new Map();
        let all = true;
        /** For a tile from other photographs, the one that has its colors. */
        const knownOf = t => (t.z > map.known ? above(t, t.z - map.known) : null);
        const lay = (t, o) => {
          const from = knownOf(t),
            known = from && store.get(nameOf(from));
          if (from && known?.state !== 'ready') return 0;
          const shown = later ? +(o?.state === 'ready') : store.shown(o);
          if (shown) laid.set(nameOf(t), { ...t, map: o.map, shown, known: from && { map: known.map, at: [(t.west - from.west) / from.wide, (from.north - t.north) / from.wide, t.wide / from.wide, t.z - from.z] } });
          return shown;
        };
        for (const t of tiles) {
          const from = knownOf(t);
          if (from && ask(from, 2.6 + t.near * 0.5).state === 'waiting') all = false;
          const own = ask(t, 1 + t.near * 0.5);
          if (own.state === 'waiting') all = false;
          if (lay(t, own) >= 1) continue;
          // Until it is here, whatever we have stands in: finer tiles if we are backing away, coarser ones if we are closing in.
          for (let i = 0; i < 4; i++) {
            const finer = patch(map, t.z + 1, t.x * 2 + (i & 1), t.y * 2 + (i >> 1));
            lay(finer, store.get(nameOf(finer)));
          }
          if (t.z - 2 > finest) ask(above(t, 2), 2 + t.near * 0.5); // one of these covers sixteen, so it comes first
          for (let by = 1; t.z - by > finest; by++) {
            const coarser = above(t, by);
            if (lay(coarser, store.get(nameOf(coarser))) >= 1) break;
          }
        }
        return { laid: [...laid.values()].sort((a, b) => a.z - b.z), all };
      }
      const first = gather(photo),
        then = next && gather(next, true);
      if (then) whole.set(next, then.all);
      if (!first.laid.length && !(share && then?.laid.length)) return null;
      const s = sheet(name, f.px),
        { turn, at, radius } = ball;
      gl.enable(gl.CULL_FACE); // leaves out the far side
      gl.bindVertexArray(gl.empty);
      const put = (list, part) => {
        for (const t of list) {
          const lit = around ? around.under(t, slopes) : 0,
            [c, s] = [Math.cos(t.west * RAD), Math.sin(t.west * RAD)];
          if (lit === null) continue;
          tile.use({
            ...f.view,
            uCorner: add(mul(at, 1 / radius), apply(turn, point(t.west, t.north))),
            uAxes: turn.map(([x, y, z]) => [x * c + y * s, y * c - x * s, z]), // turned to its western edge
            uPatch: [t.west * RAD, t.north * RAD, t.wide * RAD],
            uPiece: t.map,
            uAround: around?.map ?? t.known?.map ?? t.map,
            uKnown: t.known?.at ?? [0, 0, 1, 0],
            uBare: around ? 1 : 0,
            uLit: lit,
            uFade: t.shown * part,
          });
          gl.drawArrays(gl.TRIANGLES, 0, CELLS * CELLS * 6);
        }
      };
      put(first.laid, !share || then?.all ? 1 : 1 - share); // it has to go, also where the next one has nothing to cover it with yet
      if (share && then) put(then.laid, share);
      gl.disable(gl.CULL_FACE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return s.picture;
    },
    /** Ask for tiles that will be needed soon. Whoever still needs them asks again in every frame. Returns how many are on their way. */
    fetch(name, tiles, photo = '') {
      const map = MAPS[name],
        ask = t => store.want(`${name}${photo}/${t.z}/${t.x}/${t.y}`, [map.at(t.z, t.x, t.y, photo)], 0.5, image => store.keep(image, map.bare)).state === 'waiting',
        by = t => t.z - map.known;
      return tiles.reduce((sum, t) => sum + ask(t) + (by(t) > 0 && ask(patch(map, map.known, t.x >> by(t), t.y >> by(t)))), 0);
    },
    /** Is everything here that we would see of the photograph that was last asked for as the next one? */
    whole: photo => whole.get(photo) ?? false,
    /** Call once a frame. Sheets that have not been used for a while are thrown away. */
    tidy() {
      clock++;
      for (const [name, s] of sheets)
        if (s.used < clock - 300) {
          gl.deleteTexture(s.picture);
          gl.deleteFramebuffer(s.frame);
          sheets.delete(name);
        }
    },
  };
}
