// The gravitational wave of two black holes or neutron stars that circle each other, faster and faster, until they are one.
//
// All of it follows from one question: at this pitch, how fast is the pitch rising? On the way in, the answer is a formula of Einstein's gravity
// for slow orbits (TaylorT4, as in Boyle and others 2007). At the end the new black hole rings like a struck bell, and its pitch climbs to that of
// the bell the way McWilliams (2019) describes. We simply add up how long both of them would need, which turns out to follow published
// waves to within a tenth of a turn, from two equal holes to one with nine times the mass of the other. (test/chirp.test.js checks it.)
//
// Times are in units of the total mass until the very end, because a mass is also a time: the Sun's is five millionths of a second.

/** The mass of the Sun as a time and as a length: GM/c³ in seconds, and GM/c² in km. */
export const SUN_S = 4.925491e-6,
  SUN_KM = 1.476625;
/** Kilometers in a megaparsec, and light-years in one. */
const MPC = 3.0856776e19;
export const MPC_LY = 3.2615638e6;

const { PI, sqrt, exp, log, cosh, max, min } = Math,
  EULER = 0.5772156649,
  /** Three places within a step, and how much each counts, that add up a curve as well as a hundred evenly spread ones. */
  GAUSS = [
    [-sqrt(0.6), 5 / 9],
    [0, 8 / 9],
    [sqrt(0.6), 5 / 9],
  ];

/** Black holes weigh more than this. Lighter things are taken for neutron stars, about 12 km from their middle to the ground. */
const HEAVIEST_STAR = 3,
  STAR_KM = 12;

/**
 * How fast the pitch rises on the way in, for two masses with the share `nu` = m1 m2 / (m1 + m2)² and the spin `chi` along the orbit. The
 * pitch `w` is that of the wave, in radians, and it comes twice for each time around. The formula is slow for unequal pairs close to the end, which
 * the last line makes up for.
 */
function climb(nu, chi) {
  const turning = chi * (113 / 12 - (19 / 3) * nu),
    a = [
      -743 / 336 - (11 / 4) * nu,
      4 * PI - turning,
      34103 / 18144 + (13661 / 2016) * nu + (59 / 18) * nu ** 2,
      -PI * (4159 / 672 + (189 / 8) * nu),
      16447322263 / 139708800 - (1712 / 105) * EULER + (16 / 3) * PI ** 2 + ((451 / 48) * PI ** 2 - 56198689 / 217728) * nu + (541 / 896) * nu ** 2 - (5605 / 2592) * nu ** 3,
      -PI * (4415 / 4032 - (358675 / 6048) * nu - (91495 / 1512) * nu ** 2),
    ];
  return w => {
    const s = (w / 2) ** (1 / 3),
      x = s * s,
      sum = 1 + x * (a[0] + s * (a[1] + s * (a[2] + s * (a[3] + s * (a[4] - (856 / 105) * log(16 * x) + s * a[5])))));
    return (192 / 5) * nu * x ** 5 * s * sum * (1 + (192 * (1 - 4 * nu) * x ** 3) / (1 + 30 * x ** 3));
  };
}
/** How strong the wave is on the way in, seen from right above the orbit, as a share of GM / (c² distance). */
function strength(nu, w) {
  const x = (w / 2) ** (2 / 3);
  return 4 * nu * x * (1 + x * (-107 / 42 + (55 / 42) * nu) + PI * w + x * x * (-2173 / 1512 - (1069 / 216) * nu + (2047 / 1512) * nu ** 2));
}
/** How strong it gets at most, and its pitch then: between what computers find for two equal holes and for a tiny one that falls into a large one. */
const highest = nu => 0.6308 * nu * (1.45 + 0.5 * nu),
  pitchThen = (nu, chi) => 0.2734 * (1 + 0.84 * nu + 1.7 * nu ** 2) * (1 + 0.25 * chi);

/** The black hole that is left: its share of the mass, and its spin (0 to 1). */
export function leftover(nu, chi = 0) {
  return {
    mass: 1 + (sqrt(8 / 9) - 1) * nu - 0.4333 * nu ** 2 - 0.4392 * nu ** 3,
    spin: max(-0.95, min(0.95, sqrt(12) * nu - 3.871 * nu ** 2 + 4.028 * nu ** 3 + chi * (1 - 2.8 * nu))),
  };
}
/** How a black hole rings: the turns of its wave per unit of its own mass, times 2 pi, and how long it takes to fade to a third (Berti, Cardoso and Will 2006). */
export function ringing(spin) {
  const pitch = 1.5251 - 1.1568 * (1 - spin) ** 0.1292;
  return { pitch, fades: (2 * (0.7 + 1.4187 * (1 - spin) ** -0.499)) / pitch };
}

/**
 * The wave of two masses, counted in Suns, as it arrives here. `z` is how much the universe has stretched it on its way, `chi` how fast they
 * spin along with the orbit, `mpc` how far away they were, and `mf` and `af` what was left, if that is known. It begins so many seconds before the end.
 *
 * `at(t)` answers { size, turns, pitch } for a moment in seconds, where 0 is when it is strongest: how much it stretches things, how far
 * it has turned in radians, and how many times a second it does. `from` and `to` are the moments that we know, and `peak` is the most it stretches.
 */
export function chirp({ m1, m2, z = 0, chi = 0, mpc, mf, af }, seconds = 8) {
  const total = m1 + m2,
    nu = (m1 * m2) / total ** 2,
    second = total * (1 + z) * SUN_S,
    fall = climb(nu, chi),
    stars = m1 < HEAVIEST_STAR,
    guess = leftover(nu, chi),
    left = { mass: mf ? mf / total : guess.mass, spin: af ?? guess.spin },
    bell = ringing(left.spin),
    last = bell.pitch / left.mass,
    fades = bell.fades * left.mass,
    /** How fast the pitch rises: it takes as long as the fall and the bell need together. */
    rise = stars ? fall : w => 1 / (1 / fall(w) + (2 * fades) / (w * (1 - (w / last) ** 4))),
    // Two stars touch, and nobody has heard yet what follows. For black holes, begin where the wave is strongest.
    end = stars ? 2 * ((total * SUN_KM) / (2 * STAR_KM)) ** 1.5 : pitchThen(nu, chi),
    top = stars ? strength(nu, end) : highest(nu),
    tamed = strength(nu, end) / top - 1, // the formula for slow orbits gets too loud toward the end
    loud = w => min(top, strength(nu, w) / (1 + tamed * (w / end) ** 2.5));

  // From there back to where it began, in steps that grow with the time that is left.
  const t = [0],
    turns = [0],
    pitch = [end],
    size = [top];
  for (let w = end; -t.at(-1) * second < seconds && w > 1e-6; ) {
    const next = w * 0.98,
      half = (w - next) / 2;
    let took = 0,
      turned = 0;
    for (const [g, share] of GAUSS) {
      const at = (w + next) / 2 + half * g,
        dt = (half * share) / rise(at);
      took += dt;
      turned += at * dt;
    }
    t.push(t.at(-1) - took);
    turns.push(turns.at(-1) - turned);
    pitch.push(next);
    size.push(loud(next));
    w = next;
  }
  for (const list of [t, turns, pitch, size]) list.reverse();

  // And on from there. Stars are torn apart and mixed within a thousandth of a second. Black holes ring.
  if (stars) {
    const gone = 0.0004 / second;
    for (let i = 1; i <= 24; i++) {
      const s = (i / 24) * 4 * gone;
      t.push(s);
      turns.push(end * s);
      pitch.push(end);
      size.push(top * exp(-((s / gone) ** 2)));
    }
  } else {
    const step = fades / 24;
    let w = end,
      turned = 0;
    for (let i = 1; i <= 24 * 9; i++) {
      const a = rise(w),
        b = rise(w + (a * step) / 2),
        c = rise(w + (b * step) / 2),
        next = min(last * 0.99999, w + (step * (a + 4 * b + c)) / 6),
        mid = (w + next) / 2 + ((a - c) * step) / 8;
      turned += (step * (w + 4 * mid + next)) / 6;
      w = next;
      t.push(i * step);
      turns.push(turned);
      pitch.push(w);
      size.push(top / cosh(i / 24));
    }
  }

  const scale = mpc ? (total * (1 + z) * SUN_KM) / (mpc * MPC) : 1,
    n = t.length;
  let near = 0;
  function at(seconds) {
    const s = seconds / second;
    if (s < t[0] || s >= t[n - 1]) return { size: 0, turns: s < 0 ? turns[0] : turns[n - 1], pitch: 0 };
    if (t[near] > s || t[near + 1] <= s) {
      let low = 0,
        high = n - 1;
      while (high - low > 1) {
        const mid = (low + high) >> 1;
        if (t[mid] <= s) low = mid;
        else high = mid;
      }
      near = low;
    }
    const i = near,
      h = t[i + 1] - t[i],
      u = (s - t[i]) / h,
      v = 1 - u;
    return {
      size: scale * (size[i] * v + size[i + 1] * u),
      // a curve through two points whose slopes we know, because the pitch is the slope of the turns
      turns: turns[i] * v * v * (1 + 2 * u) + turns[i + 1] * u * u * (3 - 2 * u) + h * u * v * (pitch[i] * v - pitch[i + 1] * u),
      pitch: (pitch[i] * v + pitch[i + 1] * u) / second / (2 * PI),
    };
  }
  return { at, from: t[0] * second, to: t[n - 1] * second, peak: scale * top, stars, left: { mass: left.mass * total, spin: left.spin } };
}
