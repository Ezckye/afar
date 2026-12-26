// Straight up from a photo in the grass, out to the edge of everything. The ground below you, up to where the real map takes over, is painted by gl/plan.js, and all the rest is what the other layers show from there. Where the camera
// is on the way is worked out in ../outward.js, and app/outward.js says how far it has come.
import { plans } from '../gl/plan.js';
import { lawnOf, paperOf, paperSheet } from '../lawn.js';
import { texture } from '../gl/core.js';
import { MAPS, tilesInView } from '../gl/closeup.js';
import { FADES, OPENS, heightAt, poseAt, spotAt } from '../outward.js';
import { EARTH_R, bodyTurn, earth } from '../astro.js';
import { add, clamp, dot, mul, smooth, unit } from '../math.js';
import { standing } from '../camera.js';

/** Is that something that this page looks at? */
export const isOut = key => /^out:/.test(key);
/** The heights from which the map is fetched before the camera gets there, in km. */
const AHEAD = [1.2, 3, 7, 15, 30, 60, 120, 240, 480, 960, 2000, 4200];

export function outwardLayer(studio, galaxies) {
  const { gl } = studio;
  let paint = null,
    lawn = null,
    print = null, // the photo that lies there, and the paper around it
    many = 0,
    since = 0,
    soon = null; // the tiles of the map that will be needed
  const places = {};
  const layer = {
    /**
     * What there is to see, or null: { place, ground, light, town, snow, photo, by, text, face }. `ground` is false on the way from another page to something far away, `light` comes from lightAt() in ../outward.js, `town` says whether there are houses around, `snow` whether nothing grows there, `photo` is a picture that can be drawn, `by`
     * how far its middle is from the spot that the camera looks at, and `text` what stands on the paper below it, in the typeface `face`.
     */
    show: null,
    focus: 'out:0',
    on: 0,
    get busy() {
      return layer.on > 0 && (layer.on < 1 || !layer.show || layer.runs);
    },
    /** Go to a place. Everything is counted from the photo that lies there. */
    open(place) {
      layer.focus = `out:${++many}`;
      places[layer.focus] = place;
      soon = null;
    },
    /** The spot that the camera looks at from so far away. */
    where(key, ms, dist) {
      const place = places[key];
      return place ? add(galaxies.where('deep:home', ms, dist), spotAt(dist, place, ms)) : null;
    },
    leave() {
      layer.show = null;
      layer.runs = false;
      soon = null;
    },
    /** Whether nothing else can be seen: right above the ground, all of that is made up. */
    alone: f => layer.on === 1 && !!layer.show?.ground && f.dist < OPENS[0] && !f.among && steep(f) === 1,
    prepare(f, view) {
      const here = !!layer.show && view.mode === 'world' && view.focus === layer.focus,
        step = clamp((f.seconds - since) / 0.6);
      since = f.seconds;
      layer.on = f.calm ? +here : clamp(layer.on + step * (here ? 1 : -1));
      f.outward = layer.on;
      if (here && layer.show.ahead) fetchSoon(f);
    },
    draw(f) {
      const { show } = layer,
        high = show && heightAt(f.dist),
        on = show?.ground ? f.outward * steep(f) : 0;
      if (on < 0.01 || high > FADES[1]) return;
      paint ??= plans(gl);
      lawn ??= repeated(texture(gl, lawnOf(), { wrap: true }));
      if (print?.of !== show.photo || print.text !== show.text || print.snow !== show.snow) lay(show);
      const { east, north, up } = standing(show.place, f.ms),
        way = mul(f.fwd, -f.dist * 1e3),
        { light } = show;
      paint(f, {
        eye: [dot(way, east), dot(way, north), dot(way, up) - (f.dist - high) * 1e3],
        look: [east, north, up].map(axis => [f.right, f.up, f.fwd].map(v => dot(v, axis))),
        lawn,
        photo: print.photo,
        paper: print.paper,
        sizes: print.sizes,
        by: show.by,
        sun: light.way,
        light: light.sun,
        fill: light.sky,
        air: light.air,
        open: smooth(OPENS[1], OPENS[0], high) * on,
        fade: smooth(FADES[1], FADES[0], high) * on,
        town: show.town,
        snow: +show.snow,
        time: f.view.uTime,
      });
    },
    /** How clearly Voyager 1 shows, the farthest thing that people have built: only where the way to it fits into the picture. */
    farthest: f => f.outward * smooth(9e9, 2.4e10, f.dist) * smooth(4e12, 6e11, f.dist),
    /** The place on the map, once that can be seen. */
    name(f) {
      const { show } = layer,
        fade = show ? f.outward * smooth(9, 24, f.dist) * smooth(3e5, 1.6e5, f.dist) : 0;
      if (fade < 0.05) return;
      const p = f.rel(add(earth(f.ms), mul(standing(show.place, f.ms).up, EARTH_R))),
        on = !f.hidden(p) && f.screen(p);
      if (on) f.label({ id: 'out place', ...on, text: show.place.name, kind: 'here', rank: 24, fade, ours: true });
    },
  };

  /** The made-up ground is only made for looking down on it. On the way from another page one may look along it for a moment. */
  const steep = f => smooth(0.5, 0.74, -dot(f.fwd, standing(layer.show.place, f.ms).up));
  /** Put a photo there, on its paper. */
  function lay({ photo, text, face, snow }) {
    if (print) for (const t of [print.photo, print.paper]) gl.deleteTexture(t);
    const aspect = photo.width / photo.height;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const paper = texture(gl, paperSheet(aspect, text, face, { grass: !snow }));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    print = { of: photo, text, snow, photo: texture(gl, photo), paper, sizes: paperOf(aspect) };
  }
  function repeated(t) {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    return t;
  }
  /** Ask for the map as it will be needed on the way up, so that it is here by then. The finest parts come last, because they are needed first and there are only few of them. */
  function fetchSoon(f) {
    soon ??= tilesFor(f);
    layer.missing = studio.fetchAhead('land', soon);
  }
  function tilesFor(f) {
    const found = new Map(),
      turn = bodyTurn('earth', f.ms),
      { place } = layer.show;
    for (const high of AHEAD) {
      const p = poseAt(Math.log10(high), place, f.ms),
        dir = standing(place, f.ms).up, // near enough, also where the camera has begun to swing
        fwd = mul(dir, -1),
        right = unit(standing(place, f.ms).east),
        up = standing(place, f.ms).north,
        ball = { at: mul(dir, -(EARTH_R + heightAt(p.dist)) / p.dist), radius: EARTH_R / p.dist, turn, sun: f.sun };
      for (const t of tilesInView(MAPS.land, { ...f, right, up, fwd }, ball, { ours: studio.earthWide() })) found.set(`${t.z}/${t.x}/${t.y}`, t);
    }
    return [...found.values()];
  }
  return layer;
}
