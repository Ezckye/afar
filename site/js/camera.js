// Where we are looking from. Three kinds of view: around something ("world"), outward at the sky ("sky"),
// and standing on the ground looking up ("ground").
import {
  RAD,
  DEG,
  add,
  sub,
  mul,
  dot,
  cross,
  unit,
  len,
  mix,
  lerp,
  clamp,
  smooth,
  slerp,
  fromSky,
  toSky,
  apply,
  transpose,
  spin,
  angle,
} from './math.js';
import { ECLIPTIC_UP, EARTH_R, BODIES, earth, earthTurn, bodyTurn, ground, compass } from './astro.js';
import { moment } from './moment.js';

/** Which way is up. Usually along Earth's axis or the solar system's, and among the stars the Galaxy's. Close to another world, along its own. */
export const UPS = { earth: [0, 0, 1], sun: ECLIPTIC_UP, galaxy: fromSky(192.8595, 27.1283) };
for (const key of Object.keys(BODIES)) UPS[key] ??= bodyTurn(key, Date.now()).map(row => row[2]);

/**
 * Pull distant things closer so the whole solar system fits on one screen. With k = 1 distances are true. With a smaller k they
 * are squeezed, more so the farther out they are. Earth never moves, whatever k is.
 */
export const squash = (p, k, ms) => (k === 1 ? p : mul(p, (Math.max(len(p), 1) / len(earth(ms))) ** (k - 1)));

/** Two axes to measure angles from, given which way is up. Next to a spacecraft all three are given. */
const frame = up => {
  if (up.z) return up;
  const x = unit(cross([0, 1, 0.0001], up));
  return { x, y: cross(up, x), z: up };
};
/** The direction that such angles mean. */
export const around = (up, lon, lat) => {
  const f = frame(up),
    c = Math.cos(lat * RAD);
  const flat = add(mul(f.x, c * Math.cos(lon * RAD)), mul(f.y, c * Math.sin(lon * RAD)));
  return add(flat, mul(f.z, Math.sin(lat * RAD)));
};
export const anglesOf = (up, dir) => {
  const f = frame(up);
  return {
    lon: Math.atan2(dot(dir, f.y), dot(dir, f.x)) * DEG,
    lat: Math.asin(clamp(dot(dir, f.z), -1, 1)) * DEG,
  };
};

/** Which way to look, with `up` above us, so that what is in the direction `there` shows so many degrees right of the middle and above it. */
export function facing(there, right, above, up) {
  const [x, y, z] = unit([Math.tan(right * RAD), Math.tan(above * RAD), 1]),
    lat = Math.asin(clamp(dot(there, up) / Math.hypot(y, z), -1, 1)) - Math.atan2(y, z),
    // Look anywhere at that height first, and then turn around until it is there.
    fwd = add(mul(frame(up).x, Math.cos(lat)), mul(up, Math.sin(lat))),
    side = unit(cross(fwd, up)),
    was = add(add(mul(side, x), mul(cross(side, fwd), y)), mul(fwd, z));
  return spin(fwd, up, Math.atan2(dot(up, cross(was, there)), dot(was, there) - dot(was, up) * dot(there, up)));
}

/** Someone standing at a place: where they are, and which way east, north and up are, against the stars. */
export function standing(place, ms) {
  const turn = earthTurn(ms),
    c = compass(place.lat, place.lon);
  const east = apply(turn, c.east),
    north = apply(turn, c.north),
    up = apply(turn, c.up);
  return {
    site: add(earth(ms), apply(turn, ground(place.lat, place.lon, 0.03))),
    east,
    north,
    up,
    /** Compass bearing and height above the horizon, in degrees, to a direction. */
    toward(az, alt) {
      const c = Math.cos(alt * RAD);
      const flat = add(mul(north, Math.cos(az * RAD) * c), mul(east, Math.sin(az * RAD) * c));
      return add(flat, mul(up, Math.sin(alt * RAD)));
    },
    /** And back again. */
    bearing(dir) {
      const az = (Math.atan2(dot(dir, east), dot(dir, north)) * DEG + 360) % 360;
      return { az, alt: Math.asin(clamp(dot(dir, up), -1, 1)) * DEG };
    },
  };
}

/**
 * `aside` says how far to slide the picture clear of the card, from 0 (not at all) to 1 (to the middle of what is left).
 * `roll` leans the camera, in degrees, so that horizons and orbits cut across the picture.
 * `turn` is the way we face, in degrees clockwise from north, and `tilt` how much more we look toward the horizon than usual. `skim` is for
 * a flight low over the hills of a small world: whatever comes, its horizon stays at the same height in the picture. `inside` is for looking around from
 * where we are, instead of at something from outside: then the picture follows the finger, and coming closer narrows the view. `held` is what is up in the
 * sky as long as somebody holds the picture some other way than with north at the top: the top of a photo, say. `along` keeps a camera over the same ground
 * from any height, while the world turns. `see` is how high something stands that a view from the ground is about, in degrees: a clip, where the words
 * take up more room, makes sure that it stays in the picture.
 */
const BLANK = {
  world: {
    mode: 'world',
    focus: 'earth',
    dist: 30000,
    lon: 0,
    lat: 20,
    up: 'earth',
    fov: 42,
    k: 0.42,
    aside: 0.4,
    roll: 0,
    turn: 0,
    tilt: 0,
    skim: false,
    inside: false,
    along: false,
  },
  sky: { mode: 'sky', ra: 0, dec: 0, fov: 60, aside: 1, roll: 0, held: null },
  /** `place` is where to stand, if that is not where the visitor is. `high` is how far our eyes are above the ground, in km, if that matters. */
  ground: { mode: 'ground', place: null, high: null, az: 180, alt: 24, fov: 62, roll: 0, aside: 1 },
};
const ease = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** Without the rush in the middle, for long ways. */
const easeLong = t => (1 - Math.cos(Math.PI * t)) / 2;
/** Blend sizes the way zooming feels: by ratio, not by difference. */
const blend = (a, b, t) => Math.exp(lerp(Math.log(a), Math.log(b), t));
/** The difference between two bearings, from -180 to 180. */
const apart = (a, b) => ((((a - b + 180) % 360) + 360) % 360) - 180;
/** The sky turns to show a photograph upright, and north comes back to the top as we step back. */
const skyRoll = v => v.roll * (1 - smooth(8, 40, v.fov));
/** A movement across a turned picture, as it would be if the picture were level. */
const untwist = (x, y, roll) => {
  const c = Math.cos(roll * RAD),
    s = Math.sin(roll * RAD);
  return [x * c - y * s, y * c + x * s];
};
/** Look elsewhere in the sky, by so many degrees to the left on the picture, and up. */
function lookOn(v, left, up) {
  if (v.held) {
    const { lon, lat } = anglesOf(v.held, fromSky(v.ra, v.dec));
    return { ...v, ...toSky(around(v.held, lon + left / Math.max(0.02, Math.cos(lat * RAD)), clamp(lat + up, -89.9, 89.9))) };
  }
  const [x, y] = untwist(left, up, skyRoll(v));
  return { ...v, ra: (v.ra + x / Math.max(0.02, Math.cos(v.dec * RAD)) + 360) % 360, dec: clamp(v.dec + y, -89.9, 89.9) };
}

/**
 * From far away we look straight at a world. On the last part of the way down the camera leans, until the horizon comes into view.
 * `high` is our height above the ground, counted in radii. The answer is 0 for straight down and 1 for straight at the horizon.
 */
const LEAN = 0.82;
const leanAt = high => LEAN * smooth(Math.log(0.8), Math.log(0.06), Math.log(Math.max(high, 1e-3)));
const highOver = (r, dist) => Math.max(dist / r - 1, 1e-3);
/** The same with the `tilt` that a view adds. */
const leanOf = (tilt, high) => clamp(leanAt(high) + tilt * smooth(1.6, 0.8, high), 0, 1.12);
/** How far a camera looks up from straight down, in radians, from so many radii above a ball. */
export const pitchOver = (tilt, high) => leanOf(tilt, high) * Math.asin(1 / (1 + high));
/** How far to look up from straight down, in radians, for a pose around a ball of radius r, or over hills that we have looked at already. */
function pitchOf({ r, tilt, ahead }, dist) {
  if (!r) return ahead ?? 0;
  return ahead ?? pitchOver(tilt, highOver(r, dist));
}

/**
 * The way from one world to another: back off until both are in the picture, slide across, and come down. Of all such ways this is the
 * smoothest (van Wijk and Nuij, "Smooth and efficient zooming and panning", 2003). `a` and `b` are how far we are from each, at the start
 * and at the end, and `gap` is how far apart they are. `long` says how long the way feels. `at(t)` gives, for t from 0 to 1, how far away
 * to be, how much of the gap we have crossed, and how much is left.
 */
export function crossing(a, b, gap) {
  const bend = 2, // how high to go. Its square root would be 1.42, which is what people like best
    q = Math.sqrt(bend),
    r0 = -Math.asinh((b * b - a * a + (bend * gap) ** 2) / (2 * a * bend * gap)),
    r1 = -Math.asinh((b * b - a * a - (bend * gap) ** 2) / (2 * b * bend * gap)),
    long = (r1 - r0) / q,
    // Counted from the nearer end, or the last bit would drown in rounding.
    crossed = (w, r, s) => (w / (bend * gap)) * (Math.cosh(r) * Math.tanh(q * s + r) - Math.sinh(r));
  return {
    long,
    at(t) {
      const s = t * long;
      return { dist: (a * Math.cosh(r0)) / Math.cosh(q * s + r0), done: crossed(a, r0, s), left: crossed(b, -r1, long - s) };
    },
  };
}

/**
 * `where(focus, ms, k, dist)` finds a thing to look at from so far away, `sizeOf(focus, out, ms)` its radius, and `turnOf(focus, ms)` how far it
 * has turned. Not everything is a ball, so `out` says on which side we are. `place()` is where the visitor is. `axesOf(name, ms)` gives the
 * axes of a spacecraft, for when we count angles from those, and with them how `low` we may go there, if not all the way around.
 * `horizonOf(focus, eye, up, way, ms)` says how far up from straight down the highest hill stands that is ahead of us, in radians, on a small world.
 * `nearOf(focus, dist)` is for things that fill the picture when we come close: how far to look up from them, in radians, and how wide a view to have.
 */
export function makeCamera(where, place, sizeOf = () => 0, turnOf = null, axesOf = () => null, horizonOf = () => null, nearOf = () => null) {
  let view = BLANK.world,
    from = null, // the pose we are flying from, if we are
    began = 0,
    span = 0,
    pace = null, // how far on the way we are after a share of the time, if somebody else says so
    glide = [0, 0],
    grip, // where on the picture the last finger was
    zoomed = -Infinity, // when it last moved closer or farther by enough to notice
    hills = null, // how high the hills ahead of us stand, on a flight low over them: { focus, to, now, at }
    drawnAt = 0; // the time in the last picture

  const upOf = (name, ms) => UPS[name] ?? axesOf(name, ms) ?? UPS.earth;
  /**
   * Which way is up from the ground on that side of a world. On a ball that is straight away from its middle. A small world may slope, and whoever looks
   * at the horizon there wants to have it level. So go by how far out the ground goes to all sides of us, `much` of the way.
   */
  function uprightAt(focus, out, r, ms, much) {
    const a = unit(cross(out, Math.abs(out[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])),
      b = cross(out, a),
      step = 0.16,
      slope = way => (sizeOf(focus, unit(add(out, mul(way, step))), ms) - sizeOf(focus, unit(sub(out, mul(way, step))), ms)) / (2 * step * r),
      [x, y] = [slope(a), slope(b)],
      steep = Math.hypot(x, y);
    return steep > 1e-6 ? unit(sub(out, mul(add(mul(a, x), mul(b, y)), much / Math.max(1, steep)))) : out;
  }
  /**
   * How far to look up from straight down, in radians, to have the horizon a little above the middle of the picture. `up` is away from the ground here, and
   * `way` where we are heading. Hills come up and go down again, and we follow them slowly.
   */
  function aheadOf(focus, eye, up, way, ms) {
    const at = moment();
    if (hills?.focus !== focus || at - hills.at > 1000) hills = null;
    if (!hills || at - hills.at > 40) {
      const to = horizonOf(focus, eye, up, way, ms) ?? 80 * RAD;
      hills = { focus, to, now: hills ? lerp(hills.now, to, 1 - Math.exp((hills.at - at) / 700)) : to, at };
    }
    return clamp(hills.now - 11 * RAD, 0, 1.7);
  }
  /** What a view means at a moment, in numbers that can be blended with another view's. */
  function poseOf(v, ms) {
    if (v.mode === 'sky') {
      const fwd = fromSky(v.ra, clamp(v.dec, -89.99, 89.99));
      return {
        base: earth(ms),
        back: mul(fwd, 24000),
        dist: 24000,
        fwd,
        up: v.held ?? UPS.earth,
        fov: v.fov,
        k: 1,
        sky: 1,
        ground: 0,
        aside: v.aside,
        roll: v.held ? 0 : skyRoll(v),
        turn: 0,
        r: 0,
      };
    }
    if (v.mode === 'ground') {
      const s = standing(v.place ?? place(), ms);
      return {
        base: v.high === null ? s.site : add(earth(ms), mul(s.up, EARTH_R + v.high - 2)),
        back: mul(s.up, 2),
        dist: 2,
        fwd: s.toward(v.az, v.alt),
        up: s.up,
        fov: v.fov,
        k: 1,
        sky: 1,
        ground: 1,
        aside: v.aside,
        roll: v.roll,
        turn: 0,
        r: 0,
      };
    }
    const own = upOf(v.up, ms),
      out = around(own, v.lon, v.lat),
      r = sizeOf(v.focus, out, ms),
      high = r ? highOver(r, v.dist) : Infinity,
      low = v.skim ? smooth(1.4, 0.4, high) : 0, // from higher up, it is a world like any other again
      lean = Math.max(low, Math.min(1, leanOf(v.tilt, high) / LEAN)),
      down = mul(lean ? uprightAt(v.focus, out, r, ms, lean) : out, -1),
      north = own.z ?? own,
      near = !r && nearOf(v.focus, v.dist),
      way = low && cross(spin(unit(cross(down, north)), down, v.turn * RAD), down);
    return {
      base: where(v.focus, ms, v.k, v.dist),
      back: mul(out, v.dist),
      dist: v.dist,
      fwd: down,
      up: north,
      fov: near ? Math.max(v.fov, near.fov) : v.fov,
      k: v.k,
      sky: 0,
      ground: 0,
      aside: v.aside,
      roll: r ? v.roll * (1 - leanAt(v.dist / r - 1) / LEAN) : v.roll, // close to the ground, horizons are level
      turn: v.turn,
      tilt: v.tilt,
      r,
      ...(near && { ahead: near.up }),
      ...(low && { ahead: low * (aheadOf(v.focus, mul(out, v.dist), mul(down, -1), way, ms) + v.tilt) }),
    };
  }
  /** Turn around, look up and lean over, in that order. `level` keeps how things were before, to fly on from. */
  function finish(p, pitch = pitchOf(p, p.dist)) {
    const across = unit(cross(p.fwd, p.up)),
      flat = p.turn ? spin(across, p.fwd, p.turn * RAD) : across,
      fwd = pitch ? add(mul(p.fwd, Math.cos(pitch)), mul(cross(flat, p.fwd), Math.sin(pitch))) : p.fwd,
      right = p.roll ? spin(flat, fwd, p.roll * RAD) : flat;
    return { ...p, eye: add(p.base, p.back), fwd, right, up: cross(right, fwd), pitch, level: { fwd: p.fwd, up: p.up } };
  }
  /** Where the ground is under a point of the picture, x and y pixels from its middle: a direction from the middle of the ball. */
  function groundAt(x, y, h) {
    const p = finish(poseOf(view, drawnAt)),
      s = (2 * Math.tan((view.fov * RAD) / 2)) / h,
      ray = unit(add(p.fwd, add(mul(p.right, x * s), mul(p.up, -y * s)))),
      ahead = -dot(p.back, ray),
      below = p.r ** 2 - dot(p.back, p.back) + ahead ** 2;
    return ahead > 0 && below > 0 ? anglesOf(upOf(view.up, drawnAt), unit(add(p.back, mul(ray, ahead - Math.sqrt(below))))) : null;
  }
  /** How far out the ground goes on the side where we are. */
  const below = () => (view.mode === 'world' ? sizeOf(view.focus, around(upOf(view.up, drawnAt), view.lon, view.lat), drawnAt) : 0);
  /** Our height above the ground, in radii. */
  const height = () => {
    const r = below();
    return r ? view.dist / r - 1 : Infinity;
  };
  /** Go to another side. Low over the hills of a small world, stay as high above them as we were. */
  const moveTo = (lon, lat) => {
    const was = below();
    view = { ...view, lon, lat: clamp(lat, upOf(view.up, drawnAt).low ?? -88, 88) };
    const now = below();
    if (now !== was) view.dist += now - was;
  };
  /** Move so that a spot on the ground comes to be under a point of the picture. Every round gets closer. */
  function bring(spot, x, y, h) {
    for (let i = 0; i < 4; i++) {
      const there = groundAt(x, y, h);
      if (!there) return;
      moveTo(view.lon + apart(spot.lon, there.lon), view.lat + spot.lat - there.lat);
    }
  }

  /** Close to a world we turn with its ground, so that it stays below us while day and night sweep over it. Farther out it turns under us, unless we are to stay `along`. */
  function carry(ms) {
    const near = turnOf && UPS[view.focus] && (view.along ? 1 : smooth(1.6, 0.7, height())),
      was = drawnAt;
    drawnAt = ms;
    if (!near || was === ms) return;
    const { focus, up, turn } = view,
      axes = upOf(up, was),
      out = around(axes, view.lon, view.lat),
      below = apply(transpose(turnOf(focus, was)), out), // the spot of the ground under us
      moved = apply(turnOf(focus, ms), below);
    if (up !== focus) {
      // From now on its own axis is up. Turn by the difference, so that nothing moves on the picture.
      const old = unit(cross(mul(out, -1), axes.z ?? axes)),
        own = unit(cross(mul(out, -1), UPS[focus]));
      view = { ...view, up: focus, turn: (turn - Math.atan2(dot(cross(old, own), mul(out, -1)), dot(old, own)) * DEG + 360) % 360 };
    }
    const { lon, lat } = anglesOf(UPS[focus], slerp(out, moved, near));
    moveTo(lon, lat);
  }

  const camera = {
    get view() {
      return view;
    },
    get moving() {
      return !!from || Math.abs(glide[0]) + Math.abs(glide[1]) > 0.01;
    },
    get flying() {
      return !!from;
    },
    /** How far down one can look from the ground, in degrees. There is only the ground, most of the time. */
    lowest: -12,
    /** Where on Earth we stand, or stood before we took off, if that is not where the visitor is. */
    get spot() {
      return (view.mode === 'ground' ? view : from?.home)?.place ?? null;
    },
    /** Is the view changing size? That is a bad moment for new names to turn up. */
    rushing: (now = moment()) => !!from || now - zoomed < 160,
    /** Fly somewhere. Anything left out stays as it is. `onto` points from the middle of a world to the spot to look at. */
    go(next, { seconds = 2.4, now = moment(), ms, onto, pace: own = null } = {}) {
      const same = from && now - began < 100, // two orders at almost the same moment: the first has hardly begun, so forget about it
        start = same ? from : camera.pose(ms, now),
        home = same ? from.home : !from && view, // the world we leave goes on moving
        mode = next.mode ?? view.mode;
      view = mode === view.mode ? { ...view, turn: 0, tilt: 0, skim: false, inside: false, along: false, see: null, ...(mode === 'sky' && { roll: 0, held: null }), ...(mode === 'ground' && { roll: 0 }), ...next } : { ...BLANK[mode], ...next };
      glide = [0, 0];
      from = seconds > 0 ? { ...start, home } : null;
      began = now;
      span = seconds * 1000;
      pace = own;
      if (from && start.sky && mode === 'world') {
        // If we start out from the same place that we will look on from, stay there, and only turn.
        const b = poseOf(view, ms);
        if (len(sub(add(b.base, b.back), start.eye)) < b.dist * 1e-3) Object.assign(from, { base: b.base, back: b.back, dist: b.dist, home: null });
      }
      if (from && !start.sky && mode === 'world' && !pace) {
        const { base, dist } = poseOf(view, ms),
          gap = len(sub(base, start.base));
        if (gap > dist * 0.05) span *= clamp(crossing(start.dist, dist, gap).long / 9, 1, 1.5);
      }
      if (!onto) return;
      const { lon, lat } = anglesOf(upOf(view.up, ms), onto);
      view = { ...view, lon, lat: clamp(lat, -88, 88) };
      const p = poseOf(view, ms),
        pitch = pitchOf(p, p.dist),
        ahead = p.r ? Math.asin(clamp((p.dist / p.r) * Math.sin(pitch))) - pitch : 0; // how far around the ball it is from below us to what we face
      view = { ...view, lat: clamp(lat - ahead * DEG * Math.cos(view.turn * RAD), -88, 88) }; // facing north or south
    },
    pose(ms, now = moment()) {
      carry(ms);
      const b = poseOf(view, ms);
      if (!from) return finish(b);
      const x = clamp((now - began) / span);
      if (x >= 1) {
        from = null;
        return finish(b);
      }
      const a = from.home ? { ...from, base: poseOf(from.home, ms).base } : from,
        gap = len(sub(b.base, a.base)),
        way = !a.sky && !b.sky && gap > b.dist * 0.05 ? crossing(a.dist, b.dist, gap) : null,
        t = pace ? pace(x) : way?.long > 7 ? easeLong(x) : ease(x);
      let dist = blend(a.dist, b.dist, t),
        base,
        left = 1,
        done = 1;
      if (way) {
        const on = way.at(t);
        ({ dist, left, done } = on);
        base = on.done < 0.5 ? add(a.base, mul(sub(b.base, a.base), on.done)) : sub(b.base, mul(sub(b.base, a.base), on.left));
      } else base = mix(a.base, b.base, Math.abs(b.dist - a.dist) > 0.6 * Math.max(a.dist, b.dist) ? clamp((dist - a.dist) / (b.dist - a.dist)) : t);
      let turn = t,
        fov = blend(a.fov, b.fov, t),
        settle = t;
      const gone = angle(a.level.fwd, b.fwd) * DEG;
      if (b.sky && !b.ground && gone > Math.max(a.fov, b.fov) * 0.4) {
        // Somewhere else in the sky: pull back, turn to it, then dive in. Otherwise we would race over empty sky at full zoom.
        const wide = Math.max(a.fov, b.fov, Math.min(gone * 0.7, 75));
        turn = ease(clamp(x / 0.6));
        settle = ease(clamp(x / 0.55));
        fov = x < 0.3 ? blend(a.fov, wide, ease(x / 0.3)) : blend(wide, b.fov, ease((x - 0.3) / 0.7));
      }
      const back = mul(slerp(unit(a.back), unit(b.back), t), dist),
        lean = p => pitchOf(p, len(sub(add(base, back), p.base))); // by our height above that world, not above where we look
      return finish(
        {
          base,
          back,
          dist,
          fwd: slerp(a.level.fwd, b.fwd, turn),
          up: slerp(a.level.up, b.up, turn),
          fov,
          k: lerp(a.k, b.k, t),
          sky: lerp(a.sky, b.sky, settle),
          ground: lerp(a.ground, b.ground, settle),
          aside: lerp(a.aside, b.aside, t),
          roll: a.roll + apart(b.roll, a.roll) * t,
          turn: a.turn + apart(b.turn, a.turn) * t,
          r: 0,
        },
        lerp(a.r ? lean(a) * left : a.pitch, lean(b) * done, t),
      );
    },
    /** Follow a finger or the mouse, in pixels. `h` is the height of the picture, and `at` where the finger is now, from the middle. */
    drag(dx, dy, h, at) {
      if (from) return;
      const s = view.fov / h;
      if (view.mode === 'sky') view = lookOn(view, dx * s, dy * s);
      else if (view.mode === 'ground') {
        const c = Math.max(0.15, Math.cos(view.alt * RAD));
        view = { ...view, az: (view.az - (dx * s) / c + 360) % 360, alt: clamp(view.alt + dy * s, camera.lowest, 89) };
      } else if (view.inside) {
        const c = Math.max(0.15, Math.cos(view.lat * RAD));
        view = { ...view, lon: view.lon + (dx * s) / c, lat: clamp(view.lat - dy * s, -88, 88) };
      } else {
        // A leaning camera still follows the finger, and so does one that faces another way.
        const { x, y } = at ?? { x: dx / 2, y: dy / 2 },
          high = height(),
          free = 0.28 * clamp(high / 2.2);
        let [lon, lat] = untwist(dx * free, dy * free, view.roll + view.turn);
        // Close by, the ground itself does. From farther away it runs ahead, or it would take many drags to see the other side.
        const spot = high < 12 && groundAt(x - dx, y - dy, h);
        if (spot && groundAt(x, y, h)) {
          const was = view;
          bring(spot, x, y, h);
          const quick = lerp(1, 2, smooth(0.4, 2.5, high)),
            most = 0.28 * Math.hypot(dx, dy);
          lon = apart(was.lon, view.lon) * quick;
          lat = (view.lat - was.lat) * quick;
          view = was;
          const much = Math.hypot(lon * Math.cos(view.lat * RAD), lat);
          if (much > most) [lon, lat] = [(lon * most) / much, (lat * most) / much];
        }
        moveTo(view.lon - lon, view.lat + lat);
      }
      glide = [dx, dy];
      grip = at;
    },
    still() {
      glide = [0, 0];
    },
    /** Go around what we look at, by so many degrees, up over it, and closer or farther if need be. Whatever a finger is doing goes on. */
    circle(by, dist = view.dist, rise = 0, fov = view.fov) {
      if (!from && view.mode === 'world') view = { ...view, lon: view.lon + by, lat: rise ? clamp(view.lat + rise, -88, 88) : view.lat, dist, fov };
    },
    /** Look a bit more closely, or a bit elsewhere in the sky. Whatever a finger is doing goes on. */
    look(ra, dec, fov) {
      if (!from && view.mode === 'sky') view = { ...view, ra, dec, fov };
    },
    /** The way things go by at a window: around a world, the slower the lower we are, or along the sky. `dt` is in seconds. */
    drift(dt) {
      if (from) return;
      const along = view.fov * 0.006 * dt;
      if (view.mode === 'world') moveTo(view.lon + 0.4 * dt * Math.min(1, height() * 3), view.lat);
      else if (view.mode === 'sky') view = view.held ? lookOn(view, along, 0) : { ...view, ra: (view.ra + along / Math.max(0.1, Math.cos(view.dec * RAD))) % 360 };
      else view = { ...view, az: (view.az + along) % 360 };
    },
    /** Close to the ground: turn around, or look up toward the horizon. In pixels too. Says whether it did. */
    lean(dx, dy) {
      if (from || height() > 1.2) return false;
      view = { ...view, turn: (view.turn + dx * 0.3 + 360) % 360, tilt: clamp(view.tilt - dy * 0.004, -LEAN, 0.4) };
      return true;
    },
    /** Zoom by a factor. `at` is the pixel, from the middle, that should stay put. Where it is empty for a long way, `limits.haste` is over 1. */
    zoom(factor, limits, at) {
      if (from) return;
      if (limits.haste) factor **= limits.haste;
      if (Math.abs(Math.log(factor)) > 0.004) zoomed = moment();
      if (view.mode === 'world' && !view.inside) {
        const r = below(),
          spot = at && height() < 2 ? groundAt(at.x, at.y, at.h) : null; // from farther away, keep the world in the middle instead
        view = { ...view, dist: clamp(r + (view.dist - r) * factor, limits.dist[0], limits.dist[1]) };
        if (spot) bring(spot, at.x, at.y, at.h);
        return;
      }
      const fov = clamp(view.fov * factor, limits.fov[0], limits.fov[1]);
      if (at && view.mode === 'sky') {
        const s = (view.fov - fov) / at.h;
        view = lookOn(view, -at.x * s, -at.y * s);
      }
      view = { ...view, fov };
    },
    /** Let a drag glide to a stop. */
    step(dt, h, held) {
      if (held || from) return;
      const f = Math.exp(-dt * 4.2),
        g = glide;
      if (Math.abs(g[0]) + Math.abs(g[1]) <= 0.05) {
        glide = [0, 0];
        return;
      }
      camera.drag(g[0] * dt * 54, g[1] * dt * 54, h, grip);
      glide = [g[0] * f, g[1] * f];
    },
  };
  return camera;
}
