// The signs on the ground of the restless Earth: storms that turn, rings where it shook, volcanoes and icebergs, and a rocket where rockets
// leave. What each looks like, what it is called, and what opens when it is pressed.
import { clamp, lerp } from '../math.js';
import { compass } from '../astro.js';
import { strength, whereAt } from '../cyclones.js';
import { QUAKE, STORM, VOLCANO, ICE, ROCKET } from '../gl/pins.js';

const HOUR = 36e5,
  FRESH = [1, 0.36, 0.16],
  OLDER = [1, 0.72, 0.4];
/** The colors of storms, from less than a tropical storm to category 5. */
export const STRENGTHS = [
  [0.49, 0.72, 1],
  [0.27, 0.9, 0.8],
  [1, 0.92, 0.55],
  [1, 0.78, 0.3],
  [1, 0.6, 0.18],
  [1, 0.38, 0.16],
  [1, 0.16, 0.24],
];
export const tint = knots => STRENGTHS[strength(knots) + 1];

/** What each page about the restless Earth shows. The first is the one that shows a little of everything. */
export const TOPICS = {
  all: ['fires', 'volcanoes', 'ice', 'quakes', 'storms'],
  earthquakes: ['edges', 'quakes'],
  storms: ['storms'],
  volcanoes: ['edges', 'volcanoes'],
  icebergs: ['ice'],
  fires: ['fires'],
  launches: ['ports'],
};

const upAt = place => compass(place.lat, place.lon).up;
/**
 * For each kind: the way `up` where it is, half its `size` in CSS pixels, how much of that is `solid`, and its `look`: a color, and what
 * pins.js wants to know. Some also say how large the `real` thing is, in km from its middle: once that looks larger than the sign, there is
 * only a ring around it. `name` is what is written beside it, or nothing, and `rank` settles who gets the room. `i` counts from the most
 * important one. `all` is true on a page of their own, where there is room for more, and `close` when we are close to the ground there.
 */
export const SIGNS = {
  volcanoes: {
    kind: VOLCANO,
    up: m => m.up,
    /** Elsewhere, only the ones that are doing something. */
    here: (m, all) => all || !!m.now,
    size: m => (m.now ? 17 : m.last >= 1800 ? 9.5 : 7.5),
    solid: 0.7,
    look: (m, { seconds }) => (m.now ? { color: [1, 0.42, 0.2], fresh: m.now.quiet ? 0.35 : 1, pulse: (seconds * 0.22 + m.number * 0.37) % 1 } : m.last >= 1800 ? { color: [1, 0.68, 0.44], alpha: 0.95 } : { color: [0.88, 0.8, 0.76], alpha: 0.72 }),
    name: (m, all, i, close) => (m.now || close || (all && m.noted)) && m.name,
    rank: m => (m.now ? 7 : 3) + (m.noted ? 1 : 0),
    id: m => m.id,
    opens: m => ({ landmark: m }),
  },
  ice: {
    kind: ICE,
    up: b => upAt({ lat: b.path.at(-1)[1], lon: b.path.at(-1)[2] }),
    size: b => 8 + Math.sqrt(b.area ?? 100) / 4,
    real: b => (b.long ?? 30) / 2 + 12, // it may have drifted a little since it was last seen
    solid: 0.7,
    look: (b, { i }) => ({ color: [0.8, 0.93, 1], turn: (i * 2.399) % 6.28 }), // each lies a little differently
    name: b => b.name,
    rank: (b, i) => 7 - Math.min(4, i * 0.2),
    id: b => 'berg' + b.id,
    opens: b => ({ berg: b }),
  },
  quakes: {
    kind: QUAKE,
    up: upAt,
    size: q => 9 + 9 * Math.max(0, q.mag - 4) ** 1.5,
    solid: 0.4,
    look(q, { now, seconds }) {
      const fresh = clamp(1.15 - (now - q.ms) / HOUR / 30);
      return { color: OLDER.map((v, i) => lerp(v, FRESH[i], fresh)), alpha: lerp(0.5, 1, Math.max(fresh, clamp((q.mag - 4.4) / 1.6))), fresh, pulse: (seconds * 0.45 + q.lon * 0.37 + 100) % 1 };
    },
    name: (q, all, i) => (all ? q.mag >= 5.5 || i < 8 : q.mag >= 6 || i < 2) && `${q.mag.toFixed(1)} ${q.name}`,
    rank: q => 4 + q.mag,
    id: q => 'quake' + q.id,
    opens: q => ({ quake: q }),
  },
  storms: {
    kind: STORM,
    up: (c, ms) => upAt(whereAt(c.path, ms)),
    moves: true,
    here: (c, all) => all || !c.over,
    size: (c, ms) => 17 + 3.4 * (strength(whereAt(c.path, ms).knots) + 1),
    real: () => 210,
    solid: 0.8,
    /** The stronger, the faster. South of the equator they turn the other way. */
    look(c, { seconds, ms }) {
      const { lat, knots } = whereAt(c.path, ms),
        turn = 0.001 + ((seconds * (0.45 + 0.16 * (strength(knots) + 1))) % (2 * Math.PI));
      return { color: tint(knots), alpha: c.over ? 0.5 : 1, turn: lat < 0 ? -turn : turn };
    },
    name: c => c.name,
    rank: c => 12 - (c.over ? 5 : 0),
    id: c => 'cyclone' + c.id,
    opens: c => ({ cyclone: c }),
  },
  /** Spaceports. `soon` says that a rocket leaves in the next days, `next` that one is planned at all, and `label` is the name with the time. See app/liftoffs.js. */
  ports: {
    kind: ROCKET,
    up: upAt,
    size: p => (p.soon ? 19 : p.next ? 15 : 11),
    solid: 0.8,
    look: (p, { seconds, i }) => (p.soon ? { color: [1, 0.7, 0.34], fresh: 1, pulse: (seconds * 0.4 + i * 0.37) % 1 } : p.next ? { color: [1, 1, 1] } : { color: [0.78, 0.82, 0.88], alpha: 0.8 }),
    name: (p, all, i, close) => (p.next || p.lately || close) && p.label,
    rank: (p, i) => (p.soon ? 9 : p.next ? 6 : 3) - Math.min(1, i * 0.02),
    id: p => 'port' + p.key,
    opens: p => ({ liftoff: `port/${p.key}` }),
  },
};
