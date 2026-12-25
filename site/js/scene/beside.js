// Next to a spacecraft: where it is, which way it is turned, the light that falls on it, and the names of its parts.
import { CLOSE, jointRows, sunlightAt, AIR, LONGER } from '../attitude.js';
import { models, bathe } from '../gl/model.js';
import { download, fileOf } from '../model.js';
import { AU, BODIES, earth, dayTurn, bodyTurn } from '../astro.js';
import { add, sub, mul, dot, len, unit, apply, transpose, smooth, clamp, lerp } from '../math.js';
import { moment } from '../moment.js';

/** How much light each world throws back, by color. */
const TINT = { earth: [0.3, 0.36, 0.46] };
/** A little light from nowhere, so that the dark side can be made out. It is more in Earth's shadow, close to a part, and far from any world. */
const FILL = [0.012, 0.0135, 0.016],
  NIGHT = [0.05, 0.057, 0.07],
  VOID = [0.05, 0.053, 0.058];
/** Far from any world there is nothing to light the dark side of a craft, so we bring a lamp: soft, and from behind our shoulder. In km. */
const LONELY = [1.2e4, 5e4],
  ALONE = 3e5, // from here on, Earth is not even a reflection
  LAMP = [1, 0.99, 0.98];
/** What a camera looks at is called "by/" and the name of the craft, with the name of a part behind it if it looks at one. */
export const beside = (id, part) => `by/${id}${part ? `/${part}` : ''}`;
const read = focus => {
  const [by, id, part] = focus.split('/');
  return by === 'by' && CLOSE[id] ? { id, part } : null;
};

export function besideLayer(studio, { satellites, signals }) {
  const gpu = models(studio.gl),
    kept = new Map(); // models that are here or on their way: { model, share, since, whole, trouble }
  let now = null, // what the last frame worked out about the craft beside us
    spots = []; // where its parts are on the screen

  /** Where a craft is, in km from the Sun. Null while its orbit is still being worked out. */
  function placeOf(id, ms) {
    if (!/^\d/.test(id)) {
      const c = signals.fleet?.byKey.get(id);
      return c ? signals.at(c, ms) : null;
    }
    const i = satellites.list?.id.indexOf(+id) ?? -1,
      p = i < 0 ? null : satellites.at(i, ms);
    return p && add(earth(ms), apply(dayTurn(ms), p));
  }
  /** Where it is, and which way it is turned. The same answer for all who ask during one frame. */
  function stateOf(id, ms) {
    if (now?.id === id && now.ms === ms) return now;
    const at = placeOf(id, ms);
    if (!at) return null;
    const before = placeOf(id, ms - 400) ?? at,
      after = placeOf(id, ms + 400) ?? at,
      from = sub(at, earth(ms)),
      sun = unit(mul(at, -1)),
      up = unit(from),
      along = unit(sub(sub(after, earth(ms + 400)), sub(before, earth(ms - 400))));
    now = { id, ms, at, from, sun, up, along, turn: layer.turnOf(id, { up, along, sun, from, ms }) };
    return now;
  }
  const entryOf = id => kept.get(CLOSE[id]?.model);
  /** How far each joint has turned. */
  const rowsOf = (s, model) => (s.rows ??= jointRows(model, CLOSE[s.id], s.sun, s.turn));
  /** Where a part is, in meters from the middle of the craft, along the axes of the sky. */
  function spotOn(s, { at, on }) {
    const model = layer.modelOf(s.id),
      j = on && model ? model.joints.findIndex(j => j.name === on) + 1 : 0;
    if (!j) return apply(s.turn, at);
    const m = rowsOf(s, model).subarray(j * 12);
    return apply(s.turn, [0, 4, 8].map(i => m[i] * at[0] + m[i + 1] * at[1] + m[i + 2] * at[2] + m[i + 3]));
  }

  const layer = {
    /** How much sunlight shone right into the lens in the last picture, from 0 to 1. */
    glare: 0,
    /** The parts of each craft that have a name, by the name of the craft. See about/beside.js. */
    parts: {},
    /** What the telescopes look at: for each, a direction in the sky at a moment, or null if nobody knows. */
    aims: {},
    /** Which way a craft is turned, if we know where it is: { up, along, sun, from, ms }. */
    turnOf: (id, state) => CLOSE[id].turn({ ...state, aim: layer.aims[id]?.(state.ms) }),
    /** The model of a craft, if it has arrived. */
    modelOf: id => entryOf(id)?.model ?? null,
    /** How that is going: how much has been downloaded, from 0 to 1, if that is the `whole` of it, and what the `trouble` is, if any. */
    progressOf: id => entryOf(id) ?? { share: 0, whole: false, trouble: null },
    /** Start fetching a model, if that has not been done. Done once there is something to see. */
    fetch(id) {
      const name = CLOSE[id].model;
      if (kept.has(name) && !kept.get(name).trouble) return kept.get(name).ready;
      const { model = null, since = 0 } = kept.get(name) ?? {}, // if some of it came the last time, show that until there is more
        entry = { model, share: 0, since, whole: false, trouble: null },
        failed = (kind, e) => {
          console.warn('afar: the model:', e.message);
          entry.trouble = { kind, text: e.message };
        };
      kept.set(name, entry);
      entry.ready = (async () => {
        try {
          gpu.ready();
        } catch (e) {
          failed('graphics', e);
          throw e;
        }
        try {
          entry.model = await gpu.load(download(fileOf(name), { tell: share => (entry.share = share) }), { smaller: !studio.big, step: studio.touch });
        } catch (e) {
          failed('connection', e);
          throw e;
        }
        entry.since ||= moment();
        studio.touch();
        entry.model.whole.then(
          () => (entry.whole = true),
          e => failed('connection', e),
        );
        return entry.model;
      })();
      return entry.ready;
    },
    /** For the camera: where the thing it looks at is, and the axes that its angles are counted from. 0 is straight ahead of a craft. */
    where(focus, ms) {
      const { id, part } = read(focus),
        s = stateOf(id, ms),
        spot = layer.parts[id]?.[part];
      return s && (spot ? add(s.at, mul(spotOn(s, spot), 1e-3)) : s.at);
    },
    axes(focus, ms) {
      const s = read(focus) && stateOf(read(focus).id, ms);
      if (!s) return null;
      const [x, y, z] = transpose(s.turn);
      return { x, y, z };
    },
    /** Which way the Sun is, in the axes of the craft. Null while we do not know where it is. */
    sunFrom(id, ms) {
      const s = stateOf(id, ms);
      return s && apply(transpose(s.turn), s.sun);
    },
    /** How much sunlight reaches it: red, green and blue, from 0 to 1. */
    sunlight(id, ms) {
      const s = stateOf(id, ms);
      return s && sunlightAt(s.from, s.sun);
    },
    /** How close and how far the camera may go, in km, if it is looking at a craft. */
    reach(focus) {
      const { id, part } = read(focus ?? '') ?? {};
      return id && [layer.parts[id]?.[part] ? 0.004 : CLOSE[id].far * 0.0002, CLOSE[id].far * 0.02];
    },
    /** How close we are to a craft that we can see: 0 from afar, 1 next to it. */
    nearness(f, focus) {
      const model = focus && layer.modelOf(read(focus)?.id);
      return model ? smooth(model.radius * 0.09, model.radius * 0.03, f.dist) : 0;
    },

    /** Draw it. `focus` is what the camera looks at, `maps` what the Earth looks like, and `chosen` the name of the part that is open. */
    draw(f, focus, maps, chosen, named) {
      const { id } = read(focus),
        entry = entryOf(id),
        model = entry?.model,
        s = stateOf(id, f.ms);
      spots = [];
      layer.glare = 0;
      if (!model || !s) return;
      const look = lookFrom(f, s, read(focus).part),
        at = mul(add(look, mul(f.back, 1000)), -1), // from the eye to the middle of the craft, in meters
        away = len(at);
      if (away > model.radius * 90 || dot(at, f.fwd) < -model.radius) return;
      const light = sunlightAt(s.from, s.sun),
        bright = Math.max(...light),
        alone = len(s.from) > ALONE,
        lonely = smooth(...LONELY, len(s.from)),
        near = smooth(0, 0.3, bright) * smooth(0.1, 0.9, (f.dist * 1000) / model.radius),
        far = len(s.at) / AU,
        world = !alone && {
          at: mul(s.from, -1 / BODIES.earth.r),
          tint: TINT.earth,
          turn: bodyTurn('earth', f.ms),
          map: maps?.map,
          clouds: maps?.clouds,
          air: AIR.map(k => k * LONGER),
        },
        shown = clamp((moment() - entry.since) / 700);
      if (shown < 1) studio.touch();
      const parts = findParts(f, s, at, chosen),
        wide = Math.asin(Math.min(1, BODIES.sun.r / len(s.at)));
      layer.glare = gpu.draw(f, model, {
        at,
        turn: s.turn,
        joints: rowsOf(s, model),
        sun: s.sun,
        light: light.map(v => v * 1.9),
        around: bathe({ ...world, sun: s.sun, fill: FILL.map((v, i) => lerp(lerp(NIGHT[i], v, near), VOID[i], lonely)), lamp: lonely && lampFor(f, s, away, lonely) }),
        world,
        look: { at: look, dist: f.dist * 1000 },
        // The middle of a part is inside it, so ask about a point on this side of it.
        points: parts.map(({ key, part, p, d }) => ({ key: s.id + key, at: mul(p, 1 - Math.min(part.size / 2, 4) / d) })),
        // From far away the Sun is only a very bright star.
        glare: { wide, color: bright ? mul(light, 1 / bright) : [0, 0, 0], power: bright, big: far ** -0.3 },
        stars: alone ? { map: maps?.sky, power: 2.4 } : null,
        sheen: lerp(0.25, 1, lonely),
        torch: torchFor(f, s, read(focus).part, bright),
        fade: f.space * shown * smooth(model.radius * 90, model.radius * 60, away),
      }) * Math.min(1, 1 / far);
      nameParts(f, s, parts, chosen, named);
    },
    /** The part under a finger or the mouse. */
    pick(x, y, reach) {
      let best = null,
        least = 1;
      for (const { key, on, size } of spots) {
        const far = on ? Math.hypot(on.x - x, on.y - y) / Math.max(reach, Math.min(size * 0.35, 60)) : 1;
        if (far < least) [best, least] = [key, far];
      }
      return best && { part: best };
    },
    spotOf: key => spots.find(s => s.key === key)?.on ?? null,
  };

  /**
   * What the camera looks at, in meters from the middle of the craft. Out where the Voyagers are, places counted from the Sun are only good
   * to a few millimeters, and up close that would show. So where we can, we do without them.
   */
  function lookFrom(f, s, part) {
    const look = mul(sub(f.base, s.at), 1000),
      spot = layer.parts[s.id]?.[part],
      exact = spot ? spotOn(s, spot) : [0, 0, 0];
    return len(sub(look, exact)) < 0.05 ? exact : look;
  }
  /** Our lamp. The side in the shade needs most of it. */
  function lampFor(f, s, away, power) {
    const shade = smooth(0.35, -0.25, dot(mul(f.fwd, -1), s.sun)),
      close = smooth(CLOSE[s.id].far * 0.6, CLOSE[s.id].far * 0.15, away);
    return {
      from: unit(add(mul(f.fwd, -1), add(mul(f.right, -0.5), mul(f.up, 0.45)))),
      color: mul(LAMP, power * (lerp(CLOSE[s.id].shady ? 0.3 : 0.07, CLOSE[s.id].shady ? 1.1 : 0.42, shade) + 0.05 * close)),
    };
  }

  /** Close to a part we hold up a light of our own, if it is in the shade, or deep `inside` the craft. */
  function torchFor(f, s, part, bright) {
    const { far } = CLOSE[s.id],
      close = smooth(far * 0.75, far * 0.3, f.dist * 1000),
      shade = smooth(0.35, -0.25, dot(mul(f.fwd, -1), s.sun)),
      inside = layer.parts[s.id]?.[part]?.inside ? 1 : 0;
    return close * lerp(0.04, 0.42, Math.max(shade, 1 - bright, inside));
  }

  /** The parts in the picture, and where they are: `p` in meters from the eye, and `d` how far that is. */
  function findParts(f, s, at, chosen) {
    return Object.entries(layer.parts[s.id] ?? {})
      .map(([key, part]) => {
        const p = add(at, spotOn(s, part));
        return { key, part, p, d: len(p), on: f.screen(p) };
      })
      .filter(({ key, d, on }) => on && (!chosen || key === chosen || d < f.dist * 1900)); // next to a part, what lies far behind it would only confuse
  }
  /** Write the names of the parts that can be seen. */
  function nameParts(f, s, parts, chosen, named) {
    for (const { key, part, d, on } of parts) {
      const size = f.pixels(part.size / 2, d) * 2,
        open = key === chosen;
      if (!open && !gpu.seen.get(s.id + key)) continue;
      spots.push({ key, on, size });
      if (named || open)
        f.label({
          id: 'part' + key,
          ...on,
          text: part.name,
          kind: 'part',
          rank: open ? 25 : part.rank,
          on: open,
          act: { part: key },
          fade: f.by * (open ? 1 : smooth(part.rank > 6 ? 14 : 50, part.rank > 6 ? 24 : 80, size) * (size > f.px.h / f.px.ratio * 1.2 ? 0 : 1)),
        });
    }
  }
  return layer;
}
