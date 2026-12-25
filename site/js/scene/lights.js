// An aurora over the visitor's city. How far it comes and how bright it gets is worked out in ../lights.js, how the field lies there in ../magnet.js, and gl/lights.js draws it.
import { northern } from '../gl/lights.js';
import { lineBatch } from './frame.js';
import { heightOf, latOfDip, luxUnder, shellAt, shellOn, upTo } from '../lights.js';
import { EARTH_R, bodyTurn, ground } from '../astro.js';
import { RAD, add, apply, clamp, cross, lerp, mul, smooth } from '../math.js';

/** Seconds until another storm has taken the place of the one before. */
const TURNS = 2.4;

export function lightsLayer(studio) {
  const { gl, draw } = studio;
  let paint = null,
    now = null, // what is drawn, on its way to what is asked for
    shown = null,
    lines = null; // for the view from space
  const painter = () => (paint ??= northern(gl)),
    /** In the end, all that both views need to know about how the light looks. */
    looksOf = ({ shell, wide, long, green, red, violet }, off = 0) => ({ uBand: [shell, wide, 1.6, off], uArc: long, uHues: [green, red, violet] });
  const layer = {
    /**
     * What to draw, or null: { field, light, come, bright, camera, twin }. `field` is how the field of the Earth lies there (see magnet.js), `light` what there would be to see (see
     * lightOver), `come` how far it has come and `bright` how bright it is by now (see courseOf), `camera` whether a camera looks instead of an eye, and `twin` the name of the place
     * where the line over the city comes down again. `marks` are lines across the sky for how high the light of other storms stood, toward the pole: [{ key, el }].
     */
    show: null,
    /** How high the light stands at this moment, in degrees from the horizon there, and how much of it there is, in lux. */
    seen: null,
    /** Whether the light is on its way to another storm. */
    busy: false,
    /** The map of the lines, see feeds.js. */
    setLines(rows) {
      lines = painter().lines(rows);
    },
    prepare(f) {
      f.lights = null;
      const { show } = layer;
      if (!show) return void ((now = layer.seen = null), (layer.busy = false));
      if (f.away) return;
      const { light, field } = show,
        want = { shell: light.shell, wide: light.wide, long: light.long, power: light.power, green: light.green, red: light.red, violet: light.violet, camera: show.camera ? 1 : 0 };
      if (!now || now.field !== field) now = { field, want, from: { ...want, power: f.calm ? want.power : 0 }, at: f.seconds };
      else if (Object.keys(want).some(k => want[k] !== now.want[k])) now = { field, want, from: { ...shown }, at: f.seconds };
      const gone = f.calm ? 1 : smooth(0, 1, (f.seconds - now.at) / TURNS);
      shown = Object.fromEntries(Object.keys(want).map(k => [k, lerp(now.from[k], want[k], gone)]));
      layer.busy = gone < 1;
      const shell = shellOn(shown, show.come ?? 1),
        power = shown.power * (show.bright ?? 1),
        stands = heightOf({ shell, wide: shown.wide }, field.lat);
      layer.seen = { ...stands, lux: luxUnder({ power, long: shown.long }, upTo(stands)) };
      f.lights = { ...shown, ...layer.seen, shell, power, field, twin: show.twin, marks: show.marks ?? [], seconds: f.calm ? 40 : f.seconds };
    },
    /** Over the place we stand on. */
    draw(f, here) {
      const { lights } = f,
        { field } = lights,
        side = Math.sign(field.lat || 1),
        lat = Math.max(1, Math.abs(latOfDip(field.dip))),
        toPole = mul(add(mul(here.north, Math.cos(field.turned * RAD)), mul(here.east, Math.sin(field.turned * RAD))), side),
        pole = add(mul(here.up, Math.sin(lat * RAD)), mul(toPole, Math.cos(lat * RAD))),
        over = add(mul(here.up, Math.cos(lat * RAD)), mul(toPole, -Math.sin(lat * RAD))),
        less = Math.max(1, f.px.ratio * (f.quality > 1.2 ? 1.25 : f.quality < 0.8 ? 2.2 : 1.6));
      painter().draw(f, {
        ...looksOf(lights, shellAt(Math.abs(field.lat), 250) - shellAt(lat, 250)),
        uPole: pole,
        uOver: over,
        uAlong: cross(pole, over),
        uSee: [lights.power * f.exposure, lights.camera, 1, (f.fov * RAD * less) / f.px.h],
        uTime: lights.seconds,
        uSteps: Math.round(44 * clamp(f.quality ?? 1, 0.6, 1.4)),
        less,
        fade: f.ground * (1 - f.daylight),
      });
      name(f, here, toPole);
    },
    /** From space, right after the Earth: the light all around both poles, and the line of the field that runs from over the city to its other end. */
    drawOutside(f, { at, radius }) {
      const { lights } = f,
        { field, twin } = lights,
        turn = bodyTurn('earth', f.ms),
        out = p => add(at, mul(apply(turn, p), f.scale)),
        near = f.space * smooth(40, 25, f.dist / EARTH_R);
      if (radius && lines) painter().drawAround(f, { at, radius, turn, sun: f.sun, fade: f.space }, { ...looksOf(lights), uLines: lines, uTime: lights.seconds, uHues: [lights.green, lights.red, lights.violet].map(v => v * 0.62 * lights.power ** 0.25) });
      if (!field.twin || near <= 0) return;
      const batch = lineBatch(f.px.ratio);
      batch.path([ground(field.place.lat, field.place.lon), ...field.path, ground(field.twin.lat, field.twin.lon)].map(out), [1, 1, 1, 0.75 * near], { width: 1.6 });
      draw.drawLines(f, batch.list);
      const end = out(ground(field.twin.lat, field.twin.lon)),
        on = !f.hidden(end) && f.screen(end);
      if (on) f.label({ id: 'lights:twin', ...on, text: twin ?? 'The other end', kind: 'mark', rank: 16, fade: near });
    },
  };
  /** How high the light of the great storms stood, as short lines one above the other toward the pole, and where its rays seem to come together. */
  function name(f, here, toPole) {
    const { marks, field, el } = f.lights,
      fade = f.ground * f.sky * (1 - smooth(0.2, 0.7, f.daylight)),
      side = cross(toPole, here.up),
      toward = (az, el) => add(mul(add(mul(toPole, Math.cos(az * RAD)), mul(side, Math.sin(az * RAD))), Math.cos(el * RAD)), mul(here.up, Math.sin(el * RAD))),
      batch = lineBatch(f.px.ratio);
    if (fade <= 0) return;
    marks.forEach(({ key, el }, i) => {
      const from = i % 2 ? -4 : 2; // on two sides, because some of them are close together
      batch.path([0, 1, 2].map(k => mul(toward(from + k, el), 50)), [1, 1, 1, 0.8 * fade], { width: 1.4 });
      const end = toward(i % 2 ? from : from + 2, el),
        on = !f.behindHouses(end) && f.screen(end);
      if (on) f.label({ id: 'lights:' + key, ...on, text: key, kind: 'reach', rank: 14 - i * 0.1, fade, sides: [i % 2 ? ' flip' : ''], act: { lights: key } });
    });
    draw.drawLines(f, batch.list);
    const meet = el > 60 && !f.behindHouses(toward(180, Math.abs(field.dip))) && f.screen(toward(180, Math.abs(field.dip)));
    if (meet) f.label({ id: 'lights:meet', ...meet, text: 'The rays meet here', kind: 'reach', rank: 13, fade });
  }
  return layer;
}
