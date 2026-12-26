// Spacecraft beyond Earth, the journeys that took them there, and the radio signals crossing between them and home.
import { DAY, EARTH_R, earth, moon, earthTurn, ground, lightTrip } from '../astro.js';
import { add, sub, mul, cross, len, unit, clamp, mix, smooth, apply } from '../math.js';
import { SITES } from '../dsn.js';
import { lineBatch, SIGNAL, DASHED } from './frame.js';
import { shownRadius } from './worlds.js';

const GOLD = [1, 0.86, 0.52],
  BLUE = [0.55, 0.86, 1],
  CORAL = [1, 0.55, 0.45];

export function signalLayer(studio) {
  const { draw } = studio;
  const layer = {
    fleet: null,
    /** What the antennas are doing: { craft, site, up, down }. */
    links: [],
    /** A message on its way: { to, at, trip, text }. */
    hello: null,
    /** The whole path of the chosen craft: { key, points: [[ms, position]…] }. */
    journey: null,

    /** Where a craft is. One with no published path is placed where its antenna points, at a guessed distance. */
    at(c, ms) {
      const p = c.where(ms);
      if (p) return p;
      const aimed = c.aim && Math.abs(c.aim.ms - ms) < DAY / 24;
      return aimed ? add(earth(ms), mul(c.aim.dir, 4e5)) : null;
    },
    /** The links that are up. Only known for right now, so none at any other time. */
    linksAt: ms =>
      Math.abs(ms - Date.now()) < DAY / 12 ? layer.links.filter(l => l.craft && (l.up || l.down)) : [],

    drawJourney(f, fade) {
      const j = layer.journey;
      if (!j || fade <= 0) return;
      const lines = lineBatch(f.px.ratio),
        past = [],
        ahead = [];
      const spot = j.home ? p => f.rel(add(earth(f.ms), p)) : p => f.rel(f.squash(p));
      let lastYear = 0;
      for (const [ms, p] of j.points(f.ms)) {
        const at = spot(p);
        (ms <= f.ms ? past : ahead).push(at);
        if (j.years && ms <= f.ms) {
          const year = new Date(ms).getUTCFullYear();
          if (year % j.years === 0 && year !== lastYear) {
            const on = f.screen(at);
            if (on) f.label({ id: `year${year}`, ...on, text: String(year), kind: 'year', rank: 6, fade });
            lastYear = year;
          }
        }
      }
      if (past.length && ahead.length) ahead.unshift(past.at(-1));
      lines.path(past, [...GOLD, 0.75 * fade], { width: 1.8 });
      lines.path(ahead, [...GOLD, 0.3 * fade], { width: 1.2 });
      draw.drawLines(f, lines.list);
    },
    /** The Moon's path around Earth, for scale. */
    drawMoonPath(f, fade) {
      if (fade <= 0) return;
      const home = earth(f.ms),
        now = sub(moon(f.ms), home),
        before = sub(moon(f.ms - DAY), earth(f.ms - DAY)),
        x = unit(now),
        axis = unit(cross(before, now)),
        y = cross(axis, x),
        lines = lineBatch(f.px.ratio),
        ring = Array.from({ length: 121 }, (_, i) => {
          const a = (i / 120) * 2 * Math.PI;
          return f.rel(add(home, mul(add(mul(x, Math.cos(a)), mul(y, Math.sin(a))), len(now))));
        });
      lines.path(ring, [0.78, 0.85, 1, 0.3 * fade]);
      draw.drawLines(f, lines.list);
    },

    /** `only` leaves out all but one, and what the antennas are doing: somebody is about to call it. */
    draw(f, { where, chosen, only, fade = 1 }) {
      if (!layer.fleet) return;
      const lines = lineBatch(f.px.ratio),
        turn = earthTurn(f.ms),
        home = where('earth', f.ms, f.k),
        stretch = shownRadius(f, 'earth', len(sub(home, f.eye))) / EARTH_R,
        talking = new Map();
      for (const l of only ? [] : layer.linksAt(f.ms)) {
        if (!talking.has(l.craft)) talking.set(l.craft, []);
        talking.get(l.craft).push(l);
      }
      for (const c of layer.fleet.list) {
        if (only && c.key !== only) continue;
        const real = layer.at(c, f.ms),
          p = real && where(c.key, f.ms, f.k);
        if (!p) continue;
        const at = f.rel(p),
          on = f.screen(at),
          links = talking.get(c),
          mine = chosen === c.key || only === c.key,
          local = c.around === 'earth' || c.at === 'moon',
          crowded = c.at || (c.around === 'earth' && f.dist > 4e7), // its name would sit on top of a planet's
          near = local ? smooth(2e5, 6e5, f.dist) : smooth(2e7, 1e8, f.dist);
        if (on && !(crowded && !links && !mine))
          f.label({
            id: 'craft' + c.key,
            ...on,
            text: c.name,
            kind: links ? 'craft talking' : 'craft',
            act: { craft: c.key },
            on: mine,
            rank: mine ? 20 : links ? 8 : crowded ? 1 : c.silent ? 2 : 4,
            fade: f.space * (mine ? 1 : near) * fade,
          });
        for (const l of links ?? []) drawLink(c, l, at, on, real, mine);
      }

      function drawLink(c, l, at, on, real, mine) {
        const site = SITES[l.site],
          from = f.rel(add(home, mul(apply(turn, ground(site.lat, site.lon, 5)), stretch)));
        if (!c.trip || Math.abs(c.trip.ms - f.ms) > 6e4)
          c.trip = { ms: f.ms, s: lightTrip(t => layer.at(c, t) ?? real, earth(f.ms), f.ms) };
        // Waves run along the line so that each takes exactly as long to cross as the real signal does.
        const a = f.screen(from),
          apart = a && on ? Math.hypot(a.x - on.x, a.y - on.y) : 700,
          waves = Math.max(1, Math.round(clamp(apart, 60, 2600) / 85)),
          phase = ((((f.ms / 1000 / c.trip.s) * waves) % 1) + 1) % 1,
          strong = (mine ? 1 : chosen ? 0.35 : 0.85) * f.space;
        if (l.down)
          lines.add(at, from, [...GOLD, strong], {
            kind: SIGNAL,
            from: 1 - phase,
            to: 1 - phase + waves,
            width: mine ? 2.6 : 1.8,
          });
        if (l.up)
          lines.add(from, at, [...BLUE, strong * 0.8], {
            kind: SIGNAL,
            from: 1.5 - phase,
            to: 1.5 - phase + waves,
            width: mine ? 2.2 : 1.4,
          });
      }

      const h = layer.hello,
        to = h && layer.fleet.byKey.get(h.to),
        goal = to && layer.at(to, h.at + h.trip * 1000);
      if (goal && f.ms >= h.at) {
        const done = clamp((f.ms - h.at) / 1000 / h.trip),
          a = f.rel(home),
          b = f.rel(f.squash(goal)),
          m = mix(a, b, done),
          on = f.screen(m);
        lines.add(a, m, [...CORAL, 0.9 * f.space], { width: 2 });
        lines.add(m, b, [...CORAL, 0.35 * f.space], { width: 1.4, kind: DASHED, to: 40 });
        if (on)
          f.label({
            id: 'hello',
            ...on,
            text: h.text || 'Hello',
            kind: 'hello',
            rank: 30,
            fade: f.space,
            act: { hello: true },
          });
      }
      draw.drawLines(f, lines.list);
    },

    /** Send a message at the speed of light. Returns how long it takes, in seconds. */
    tripTo(c, ms) {
      const p = layer.at(c, ms) ?? layer.at(c, Date.now());
      return p && lightTrip(t => layer.at(c, t) ?? p, earth(ms), ms, 'up');
    },
    /** Kilometres from Earth to a craft now, or null if only its direction is known. */
    distance(c, ms) {
      const p = c.where(ms);
      return p && len(sub(p, earth(ms)));
    },
  };
  return layer;
}
