// The Sun's weather: the wind it blows and the clouds it throws.
import { DAY } from '../astro.js';
import { RAD, TAU, sub, mul, len, clamp, smooth } from '../math.js';
import { makeStorm, windAxes } from '../storm.js';

const HOUR = DAY / 24;

export function weatherLayer(studio) {
  const { flow } = studio;
  let next = null; // the next one to reach Earth
  const layer = {
    storms: [],
    /** Whether the solar wind is left out: from inside, its streaks would hide everything. */
    calm: false,
    /** Small, slow puffs that miss Earth are left out: there are several a day and they hide the ones that matter. */
    setStorms(list, wind) {
      layer.storms = list
        .filter(s => s.earth || (s.half >= 14 && s.v >= 380))
        .map((s, i) => ({ ...s, arrives: s.shock ?? s.earth, seed: 1 + (i % 60), model: makeStorm(s, wind) }));
      studio.touch();
    },
    setWind(map) {
      flow.setWind(map);
      studio.touch();
    },
    drawWind(f, fade) {
      if (layer.calm) return;
      const turn = (windAxes.turn * (f.ms / 1000)) % TAU;
      const thin = clamp(8e8 / f.dist, 0.08, 1); // from far away the same streaks would pile up into a white blur
      flow.wind(f, { days: (f.ms / DAY) % 20000, turn, fade, count: 26000 * f.quality * thin });
    },
    /** Eruptions in flight, with how far away each is, so they can be drawn in order with the planets. */
    inFlight(f, fade, chosen) {
      const out = [];
      next = layer.storms
        .filter(s => s.arrives > f.ms && s.start < f.ms)
        .sort((a, b) => a.arrives - b.arrives)[0];
      for (const s of layer.storms) {
        const reach = s.model.nose(f.ms);
        if (f.ms < s.start || reach <= 0) continue;
        const days = (f.ms - s.start) / DAY,
          mine = chosen === s,
          // One aimed at Earth stays until it has passed. The rest fade as they thin out.
          left = s.earth ? 1 - smooth(6 * HOUR, 40 * HOUR, f.ms - s.arrives) : 1 - smooth(1.2, 4.6, days),
          show = fade * smooth(-0.05, 0.1, days) * (mine ? Math.max(left, 1 - smooth(5, 7, days)) : left);
        if (show < 0.02) continue;
        const middle = f.squash(mul(s.model.dir, reach * 0.6));
        out.push({ d: len(sub(middle, f.eye)), storm: s, reach, fade: show, mine });
      }
      return out;
    },
    draw(f, { storm: s, reach, fade, mine }, chosen) {
      const strong = mine ? 1 : chosen ? 0.4 : s.earth ? 0.95 : 0.6;
      flow.eruption(f, {
        axis: s.model.dir,
        nose: reach,
        half: clamp(s.half, 12, 70) * RAD,
        fade: fade * strong * (s.earth || mine ? 1 : 1.5),
        grey: s.earth || mine ? 0 : 0.7, // the ones that miss us stay in the background
        seed: s.seed,
        heat: clamp((s.v - 300) / 1200),
      });
      const tip = f.screen(f.rel(f.squash(mul(s.model.dir, reach * 1.02))));
      if (tip && fade > 0.3 && f.dist < 6e9) {
        const leading = s === next;
        f.label({
          id: 'storm' + s.id,
          ...tip,
          text: leading ? 'Heading our way' : '',
          kind: 'storm',
          rank: leading ? 7 : 0.5,
          fade: fade * smooth(6e9, 3e9, f.dist),
          act: { storm: s.id },
        });
      }
    },
  };
  return layer;
}
