// Standing at your own place, looking up: the hills, the compass, and the path a satellite will take across the sky.
import { standing } from '../camera.js';
import { sub, mul, unit } from '../math.js';
import { earth } from '../astro.js';
import { lineBatch } from './frame.js';

const WINDS = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'];

export function groundLayer(studio) {
  const { land, draw } = studio;
  const layer = {
    /** A pass to show: { i, path: [[ms, bearing, height, seen]…], marks: [{ az, alt, text }] }, where i is the satellite. */
    pass: null,
    /** What the horizon needs to know about this place and moment. A place that moves may keep the hills of another one. */
    look(f, place) {
      const s = standing(place, f.ms),
        { lat, lon } = place.hills ?? place,
        seed = (Math.abs(lat * 7.31 + lon * 3.17) % 40) + 1;
      return { ...s, sun: unit(mul(earth(f.ms), -1)), centre: mul(sub(earth(f.ms), f.eye), f.scale), seed };
    },
    drawPass(f, here) {
      if (!layer.pass) return;
      const lines = lineBatch(f.px.ratio),
        seen = [],
        unseen = [];
      for (const [, az, alt, visible] of layer.pass.path) {
        const at = alt > 0 ? here.toward(az, alt) : null;
        seen.push(visible ? at : null);
        unseen.push(visible ? null : at);
      }
      lines.path(unseen, [0.8, 0.88, 1, 0.4 * f.ground], { width: 1.4 });
      lines.path(seen, [1, 0.84, 0.46, 0.95 * f.ground], { width: 3.4 });
      draw.drawLines(f, lines.list);
      layer.pass.marks.forEach((m, i) => {
        const on = f.screen(here.toward(m.az, m.alt));
        if (on) f.label({ id: 'mark' + i, ...on, text: m.text, kind: 'mark', rank: 16, fade: f.ground });
      });
    },
    draw(f, here) {
      const { east, north, up, sun, seed } = here,
        { street } = f,
        [over, eclipsed] = f.air.uLit;
      // A picture of a real place takes the place of the hills, and a photo leaves them standing at its sides.
      if (!street || street.far < 1 || street.show.pose)
        land(f, {
          ...{ uEast: east, uNorth: north, uZenith: [...up, 1], uSun: sun, uSeed: seed, uFade: f.ground, uGlass: f.through, ...f.air },
          ...{ uLit: [over, eclipsed, f.lens], uHole: street?.far ?? 0, ...(street && { uTurn: street.turn, uWide: street.wide }) },
        });
      layer.drawWinds(f, here);
    },
    /** The names of the winds, along the horizon. */
    drawWinds(f, here) {
      if (f.street?.show.pose?.known === false) return; // nobody knows which way that photo looks
      WINDS.forEach((text, i) => {
        const on = f.screen(here.toward(i * 45, -3.2));
        if (on)
          f.label({
            id: 'wind' + i,
            ...on,
            text,
            kind: i % 2 ? 'wind small' : 'wind',
            rank: 14 - (i % 2) * 6,
            fade: f.ground,
          });
      });
    },
  };
  return layer;
}
