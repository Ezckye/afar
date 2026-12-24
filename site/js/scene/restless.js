// The restless Earth: storms, earthquakes, volcanoes, icebergs and fires, as they are now. The plates of its crust, the waves of one
// earthquake on their way around it and through it, and great storms of the past on their way across the sea. Also what people do on it: the
// places that rockets leave from, and which way they fly.
import { EARTH_R, bodyTurn, compass } from '../astro.js';
import { add, angle, apply, clamp, cross, dot, lerp, mul, slerp, smooth, sub, transpose, unit, DEG } from '../math.js';
import { ANGLES, CORE, DEPTHS, INNER_CORE, arrival, wavesFrom } from '../inside.js';
import { SLOW } from '../quakes.js';
import { whereAt } from '../cyclones.js';
import { gapAlong } from '../gl/shake.js';
import { RING } from '../gl/pins.js';
import { DASHED, PLAIN, lineBatch } from './frame.js';
import { SIGNS, TOPICS, tint } from './signs.js';

const R = 6371,
  HOUR = 36e5,
  OPEN = (62 * Math.PI) / 180; // how far the gap opens to either side
/** The edges of the plates, by what they do there: move apart, slide past each other, or push together. */
export const EDGES = [
  [0.36, 0.72, 1],
  [0.86, 0.86, 0.86],
  [1, 0.42, 0.36],
];

export function restlessLayer(studio) {
  const { globe, pins, seams, embers, draw: marks } = studio;
  let last = null, // where the Earth was in the last picture: { at, radius, turn }
    before = 0,
    signs = 1, // the marks on the ground, which make way for the waves
    numbers = new Map(), // of the plates, for the graphics card
    names = []; // of the large ones: { code, text, up }
  const things = Object.fromEntries(Object.keys(SIGNS).map(kind => [kind, []])), // of each kind, the most important first: { what, i, up }
    fades = {}; // how far each kind has faded in, from 0 to 1

  const layer = {
    /** Which page about the Earth itself we are on, shown instead of the satellites. See TOPICS in signs.js. `fade` follows it, from 0 to 1. */
    topic: null,
    fade: 0,
    /** What the visitor wants to see, on the page that shows a little of everything, and whether to draw the edges of the plates. */
    shown: { quakes: true, edges: true, storms: true, volcanoes: true, ice: true, fires: true },
    get on() {
      return !!layer.topic;
    },
    /** Dates along the way of the storm or iceberg that is open: { id, up, text }. */
    dates: [],
    /** A storm that is being shown again, and the moment it is at: { path, name, ms }. See app/cyclones.js. */
    story: null,
    /** The spaceport that is open, or that the launch that is open leaves from. */
    standout: null,
    /** The ways of rockets: { id, points, color, dashed }, with points in the Earth's own axes, in Earth radii from its middle. */
    arcs: [],
    /** The place under the mouse has its name on the map already. */
    pointed: null,
    /** See plates.js. Null until they are here. */
    plates: null,
    /** The one whose waves we are watching: { q, up, middle, toward, cut }. All its directions are in the Earth's own axes. */
    show: null,
    /** How far the Earth is cut open, from 0 to 1. */
    open: 0,
    frame: null, // the show we saw last, for the camera, which still flies away from it when it is over

    /** `spots` says where the names go: { code: [latitude, longitude] }. */
    setPlates(plates, spots) {
      layer.plates = plates;
      numbers = new Map([...plates.byCode.keys()].map((code, i) => [code, i]));
      names = Object.entries(spots).map(([code, [lat, lon]]) => nameOf(code, compass(lat, lon).up));
      seams.set(plates.edges.flatMap(e => e.points.slice(1).flatMap((p, i) => [...e.points[i], ...p, e.kind, numbers.get(e.left), numbers.get(e.right)])));
      studio.touch();
    },
    /** All there is of one kind, the most important first. */
    set(kind, list) {
      things[kind] = list.map((what, i) => ({ what, i, up: SIGNS[kind].moves ? null : SIGNS[kind].up(what) }));
      studio.touch();
    },
    /** Fires, as { lat, lon, heat }. */
    setFires(cells) {
      embers.set(cells.flatMap(({ lat, lon, heat }) => [...compass(lat, lon).up, heat]));
      studio.touch();
    },
    /** Start the waves of an earthquake. `side` points to the middle of the gap and `toward` to the visitor, both square to the way up there. */
    watch(q, side, cut, toward) {
      const up = compass(q.lat, q.lon).up;
      globe.shake.use(wavesFrom(q.deep));
      layer.show = layer.frame = { q, up, middle: unit(sub(side, mul(up, dot(side, up)))), toward, cut };
      studio.touch();
    },
    stop() {
      layer.show = null;
      studio.touch();
    },
    /** The axes to look at the cut from: the earthquake on top, and the gap in front. */
    axes(name, ms) {
      if (name !== 'quake' || !layer.frame) return null;
      const turn = bodyTurn('earth', ms),
        { up, middle } = layer.frame;
      return { x: apply(turn, middle), y: apply(turn, cross(up, middle)), z: apply(turn, up) };
    },
    /** What is missing from the Earth now, for whoever draws it. */
    gap(ms) {
      if (layer.open <= 0) return null;
      const { x, z } = layer.axes('quake', ms),
        { q } = layer.frame;
      return { ...gapAlong(z, x, OPEN * layer.open), wave: { axis: z, since: (ms - q.ms) / 1000, deep: q.deep / R } };
    },

    /** Once a frame, before anything is drawn. Things come and go gently. */
    step(f) {
      const dt = f.calm ? 1 : clamp(f.seconds - before, 0, 0.1);
      before = f.seconds;
      const ease = (now, to, pace) => (Math.abs(to - now) < 0.002 ? to : now + (to - now) * Math.min(1, dt * pace)),
        all = () => [layer.fade, layer.open, signs, ...Object.values(fades)],
        was = all();
      layer.fade = ease(layer.fade, layer.on ? 1 : 0, 4);
      layer.open = ease(layer.open, layer.show?.cut ? 1 : 0, 2.4);
      signs = ease(signs, layer.show || layer.story ? 0 : 1, 5);
      for (const kind of [...Object.keys(SIGNS), 'fires', 'edges']) {
        const wanted = layer.shown[kind] || (layer.topic !== 'all' && kind !== 'edges'); // a page of its own is about nothing else
        fades[kind] = ease(fades[kind] ?? 0, TOPICS[layer.topic]?.includes(kind) && wanted ? 1 : 0, 4);
      }
      if (all().some((v, i) => v !== was[i])) studio.touch();
    },
    /** `at` and `radius` are the Earth's in this frame, in drawing units. `chosen` is what is open in the card. */
    draw(f, { at, radius }, { chosen, fade }) {
      const turn = bodyTurn('earth', f.ms),
        ball = { at, radius, turn, sun: f.sun, fade, gap: layer.gap(f.ms) };
      last = { at, radius, turn };
      if (fade <= 0) return;
      const there = fade * layer.fade * signs;
      if (there > 0) {
        if (fades.edges > 0 && layer.plates) edges(f, ball, chosen?.plate, there * fades.edges);
        if (fades.fires > 0) embers.draw(f, ball, there * fades.fires * (isOwn('fires') ? 1 : 0.6)); // there are thousands, so among the rest they stay quiet
        paths(f, ball, chosen, there);
        if (fades.ports > 0) ways(f, ball, there * fades.ports);
        for (const kind of Object.keys(SIGNS)) if (fades[kind] > 0) putDown(f, kind, chosen, there * fades[kind]);
        pins(f, { at, radius, pole: turn.map(row => row[2]) }, list);
        list = [];
      }
      if (layer.show) waves(f, ball);
      if (layer.story) story(f, ball);
    },
    /** What is under a point of the picture: a storm, an earthquake, a volcano or an iceberg. */
    pick(f, x, y, reach) {
      if (!last || layer.fade < 0.5 || layer.show || layer.story) return null;
      let best = null,
        least = reach;
      for (const [kind, { size, solid, opens }] of Object.entries(SIGNS))
        if (fades[kind] > 0.5)
          for (const thing of things[kind]) {
            const on = isHere(kind, thing) && spotOn(f, upOf(kind, thing, f.ms)),
              off = on && Math.hypot(on.x - x, on.y - y) - size(thing.what, f.ms) * solid * 0.6;
            if (on && off < least) [best, least] = [opens(thing.what), off];
          }
      return best;
    },
    /** The plate under a point of the picture. */
    pickPlate(f, x, y) {
      if (!last || layer.show || !(fades.edges > 0.5) || !layer.plates) return null;
      const { at, radius, turn } = last,
        ray = f.ray(x, y),
        ahead = dot(at, ray),
        below = radius ** 2 - dot(at, at) + ahead ** 2;
      if (below < 0 || ahead < 0) return null;
      layer.pressed = unit(apply(transpose(turn), sub(mul(ray, ahead - Math.sqrt(below)), at)));
      const [a, b, c] = layer.pressed;
      return { plate: layer.plates.under({ lat: Math.asin(c) * DEG, lon: Math.atan2(b, a) * DEG }) };
    },
    pressed: null, // where that was
    /** Where one of these things is on the screen, or the ground that was pointed at. */
    spotOf(f, { quake, cyclone, berg, plate, liftoff }) {
      if (!last) return null;
      const port = liftoff && things.ports.find(({ what }) => liftoff === `port/${what.key}`);
      if (port) return spotOn(f, upOf('ports', port, f.ms));
      const what = quake ?? cyclone ?? berg;
      if (what) return spotOn(f, SIGNS[quake ? 'quakes' : cyclone ? 'storms' : 'ice'].up(what, f.ms));
      const on = plate && layer.pressed && spotOn(f, layer.pressed);
      return on && { ...on, size: 14 };
    },
  };

  /** A place on the ground, on our side of the Earth: where it is on the screen. */
  function spotOn(f, up) {
    const { at, radius, turn } = last,
      way = apply(turn, up),
      p = add(at, mul(way, radius));
    return dot(p, way) < -0.1 * Math.hypot(...p) ? f.screen(p) : null;
  }
  const nameOf = (code, up) => ({ code, text: `${layer.plates.byCode.get(code).name} Plate`, up });
  function edges(f, ball, chosen, fade) {
    seams.draw(f, ball, { colors: EDGES, chosen: numbers.get(chosen) ?? -1, fade });
    const list = !numbers.has(chosen) || names.some(n => n.code === chosen) ? names : [...names, nameOf(chosen, layer.plates.frame(chosen).middle)];
    for (const { code, text, up } of list) {
      const on = spotOn(f, up),
        mine = code === chosen;
      if (on) f.label({ id: 'plate' + code, ...on, text, kind: 'plate', rank: mine ? 25 : 3.4, on: mine, fade: fade * (chosen && !mine ? 0.7 : 1), act: { plate: code } });
    }
  }
  const isHere = (kind, { what }) => SIGNS[kind].here?.(what, isOwn(kind)) ?? true,
    /** Is this the page about them? */
    isOwn = kind => layer.topic !== 'all' && !!TOPICS[layer.topic]?.includes(kind),
    upOf = (kind, thing, ms) => thing.up ?? SIGNS[kind].up(thing.what, ms),
    /** Is this what is open in the card? */
    isOpen = (chosen, what) => !!chosen && (what === layer.standout || Object.values(chosen).includes(what));
  let list = []; // what goes to pins.js
  /** Put down all signs of one kind, with their names. */
  function putDown(f, kind, chosen, fade) {
    const { at, radius, turn } = last,
      { kind: sign, size, solid, real, look, name, rank, id, opens } = SIGNS[kind],
      own = isOwn(kind),
      when = { ms: f.ms, now: Date.now(), seconds: f.calm ? 0.8 : f.seconds },
      close = own && f.dist < 1.3 * EARTH_R, // there is room for every name
      { quake } = chosen ?? {},
      old = kind === 'quakes' && quake && !things.quakes.some(t => t.what === quake); // one from the history books
    let alive = false;
    for (const thing of old ? [{ what: quake, i: 0 }, ...things.quakes] : things[kind]) {
      if (!isHere(kind, thing)) continue;
      const { what, i } = thing,
        up = upOf(kind, thing, f.ms),
        way = apply(turn, up),
        p = add(at, mul(way, radius)),
        far = Math.hypot(...p);
      if (dot(p, way) > -0.02 * far) continue; // on the far side
      const mine = isOpen(chosen, what),
        half = size(what, f.ms),
        itself = real ? (real(what) / EARTH_R) * radius : 0,
        wide = f.pixels(itself, far),
        ring = wide > half * 1.5,
        { color, alpha = 1, fresh = 0, pulse = 0, turn: turned = 0 } = look(what, { ...when, i });
      alive ||= fresh > 0 || (turned !== 0 && kind === 'storms');
      const ground = kind === 'volcanoes'; // seen up close, there is something to see there
      if (ring) list.push(...way, itself / 0.8, ...color, fade * alpha, RING, 0, 0, 0);
      else if (!(mine && ground)) list.push(...way, f.radiusFor(half, far), ...color, fade * alpha, sign, fresh, pulse, turned);
      const text = mine || name(what, own, i, close),
        on = text && !(ground && (mine || what === layer.pointed)) && spotOn(f, up); // the map writes the name of a place that is open
      if (on) f.label({ id: id(what), ...on, text: mine ? name(what, true, 0, true) : text, kind: 'sign', rank: mine ? 26 : rank(what, i), on: mine, fade, room: Math.max(0, (ring ? wide : half * solid) - 5), act: opens(what) });
    }
    if (alive && !f.calm) studio.touch(); // something in them moves
  }
  /** Where storms and icebergs came from. */
  function paths(f, ball, chosen, fade) {
    const lines = lineBatch(f.px.ratio),
      open = chosen?.cyclone ?? chosen?.berg;
    if (fades.storms > 0)
      for (const { what } of things.storms) {
        if (!isHere('storms', { what })) continue;
        const mine = what === open;
        track(lines, ball, what.path.filter(p => p[0] <= f.ms && (isOwn('storms') || p[0] > f.ms - 60 * HOUR)), whereAt(what.path, f.ms), fade * fades.storms * (mine ? 1 : open ? 0.35 : isOwn('storms') ? 0.8 : 0.45), mine ? 3 : 2);
      }
    if (fades.ice > 0 && isOwn('ice'))
      for (const { what } of things.ice) {
        const mine = what === open;
        lines.path(
          what.path.map(([, lat, lon]) => onGround(ball, compass(lat, lon).up)),
          t => [0.72, 0.9, 1, fade * fades.ice * (mine ? lerp(0.35, 1, t) : open ? 0.12 : lerp(0.05, 0.5, t))],
          { width: mine ? 2.4 : 1.4 },
        );
      }
    marks.drawLines(f, lines.list);
    if (!open) return;
    for (const { id, up, text } of layer.dates) {
      const spot = spotOn(f, up);
      if (spot) f.label({ id: 'date' + id, ...spot, text, kind: 'date', rank: 8, fade });
    }
  }
  /** The ways of rockets, as high above the ground as they really are. They fade where the engines have stopped. */
  function ways(f, { at, radius, turn }, fade) {
    const lines = lineBatch(f.px.ratio);
    for (const { points, color, dashed, width } of layer.arcs) {
      let last = null;
      points.forEach((p, i) => {
        const on = add(at, mul(apply(turn, p), radius)),
          along = i / (points.length - 1);
        if (last) lines.add(last, on, [...color, fade * smooth(1, 0.55, along)], { width, kind: dashed ? DASHED : PLAIN, from: (i - 1) * 0.5, to: i * 0.5 });
        last = on;
      });
    }
    marks.drawLines(f, lines.list);
    for (const { id, up, text, high = 1 } of layer.dates) {
      const way = apply(turn, up),
        p = add(at, mul(way, radius * high)),
        spot = dot(p, way) < 0 && f.screen(p);
      if (spot) f.label({ id: 'date' + id, ...spot, text, kind: 'date', rank: 8, fade });
    }
  }
  const upAt = ({ lat, lon }) => compass(lat, lon).up;
  const onGround = ({ at, radius, turn }, up) => add(at, mul(apply(turn, up), radius * 1.0016));
  /** The way of a storm, in the color of how strong it was. `end` is where it is now. */
  function track(lines, ball, path, end, alpha, width) {
    const points = [...path.map(([, lat, lon, knots]) => ({ lat, lon, knots })), ...(end ? [end] : [])];
    points.slice(1).forEach((b, i) => {
      const a = points[i];
      lines.add(onGround(ball, upAt(a)), onGround(ball, upAt(b)), [...tint((a.knots + b.knots) / 2), alpha], { width });
    });
  }
  /** A storm on its way, from its first day to its last. A ring goes around it, so that nothing hides the clouds. */
  function story(f, ball) {
    const { path, name, ms } = layer.story,
      now = whereAt(path, ms),
      lines = lineBatch(f.px.ratio),
      { at, turn } = ball,
      up = upAt(now),
      way = apply(turn, up),
      far = Math.hypot(...add(at, mul(way, ball.radius))),
      ring = f.radiusFor(36, far),
      /** Its way up to the ring, or from there on. */
      part = sign => {
        let t = ms;
        while (t > path[0][0] && t < path.at(-1)[0] && angle(upAt(whereAt(path, t)), up) < (ring * 0.8) / ball.radius) t += sign * HOUR;
        const rest = path.filter(p => (p[0] - t) * sign > 0),
          { lat, lon, knots } = whereAt(path, t);
        return (rest.length && (sign < 0 ? [...rest, [t, lat, lon, knots]] : [[t, lat, lon, knots], ...rest])) || [];
      };
    track(lines, ball, part(1), null, 0.28 * ball.fade, 1.6);
    track(lines, ball, part(-1), null, 0.95 * ball.fade, 2.6);
    marks.drawLines(f, lines.list);
    pins(f, { at, radius: ball.radius, pole: turn.map(row => row[2]) }, [...way, ring, 1, 1, 1, 0.8 * ball.fade, RING, 0, 0, 0]);
    const spot = spotOn(f, up);
    if (spot) f.label({ id: 'story', ...spot, text: name, kind: 'sign', rank: 26, on: true, fade: ball.fade, room: 26 });
    for (const { id, up, text } of layer.dates) {
      const there = spotOn(f, up);
      if (there) f.label({ id: 'date' + id, ...there, text, kind: 'date', rank: 8, fade: ball.fade });
    }
  }

  /** The names of the waves, each at its front on the way to where the visitor is. */
  function waves(f, ball) {
    const { q, up, middle, toward } = layer.show,
      since = (f.ms - q.ms) / 1000;
    globe.shake.ground(f, ball, { axis: apply(ball.turn, up), since });
    if (since < 0) return;
    const { at, radius, turn, fade } = ball,
      place = (way, r = 1) => add(at, mul(apply(turn, way), radius * r)),
      name = (id, text, p, look = {}) => {
        const on = f.screen(p);
        if (on) f.label({ id: 'wave' + id, ...on, text, kind: 'wave ' + id, rank: 18, fade, ...look });
      };
    if (layer.open > 0.5) {
      // The waves on the side that goes through the visitor's place, and the names of the layers on the other.
      const there = fade * smooth(0.6, 1, layer.open),
        other = sub(mul(middle, 2 * dot(middle, toward)), toward);
      for (const [id, text, r, w] of [
        ['mantle', 'Mantle', (1 + CORE) / 2, 112],
        ['outer', 'Outer core', (CORE + INNER_CORE) / 2, 118],
        ['inner', 'Inner core', INNER_CORE * 0.55, 100],
      ])
        name(id, text, place(slerp(up, other, w / 90), r), { kind: 'layer', rank: 14, fade: there });
      const front = (id, text, wave, path) => {
        const on = frontOn(wave, since, q.deep, path);
        if (on) name(id, text, place(slerp(up, toward, on[1] / 90), on[0]), { fade: there });
      };
      front('push', 'P waves', 'p', t => [Math.hypot(1 - 2 * t, 0.14), Math.atan2(0.14, 1 - 2 * t) * DEG]); // down past the middle
      front('shear', 'S waves', 's', t => [0.78, t * 104]); // around it
      return;
    }
    for (const [id, text, degrees] of [
      ['push', 'P waves', frontAt('p', since, q.deep)],
      ['shear', 'S waves', frontAt('s', since, q.deep)],
      ['slow', 'Surface waves', (since * SLOW * 360) / (2 * Math.PI * R)],
    ]) {
      if (!(degrees > 1.5 && degrees < 178)) continue;
      const way = slerp(up, toward, degrees / 90),
        p = place(way);
      if (dot(p, apply(turn, way)) < -0.12 * Math.hypot(...p)) name(id, text, p);
    }
  }
  /** How far a wave has come along a path through the Earth. `path` takes 0 to 1 and gives radii from the middle and degrees from the earthquake. */
  function frontOn(wave, since, deep, path) {
    const { time, power } = wavesFrom(deep)[wave].straight,
      steps = 80;
    for (let i = 0, was = null; i <= steps; i++) {
      const [r, degrees] = path(i / steps),
        o = Math.round(Math.min(1, r) * (DEPTHS - 1)) * ANGLES + Math.round(degrees * 2);
      if (power[o] < 0.2) return null;
      if (time[o] > since) return was === null ? null : path((i - 1 + (since - was) / Math.max(1e-3, time[o] - was)) / steps);
      was = time[o];
    }
    return null;
  }
  /** How many degrees around the Earth a wave has come after so many seconds. */
  function frontAt(wave, since, deep) {
    let low = 0,
      high = 98; // past this, the core is in the way
    if (since <= (arrival(wave, 0, deep) ?? 0)) return 0;
    if (since >= (arrival(wave, high, deep) ?? 0)) return null;
    for (let i = 0; i < 14; i++) {
      const half = (low + high) / 2;
      if ((arrival(wave, half, deep) ?? Infinity) < since) low = half;
      else high = half;
    }
    return low;
  }
  return layer;
}
