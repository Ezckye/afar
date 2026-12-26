// How each rocket is built: its stages from the ground up, in meters, what burns in them, and for how long. Sources are in docs/sources.md.

/** What rockets burn. "Stored" are two liquids that catch fire when they meet, and can wait in the tank for months. "Wax" stands for solid fuel with liquid oxygen. */
export const KEROSENE = 'kerosene',
  HYDROGEN = 'hydrogen',
  METHANE = 'methane',
  PROPANE = 'propane',
  SOLID = 'solid',
  STORED = 'stored',
  WAX = 'wax';

/**
 * One stage, as much of it as can be seen: how `long` and `wide` it is, how many `engines` it has, and its `fuel`. It may also say `to`, how wide
 * it is at the top; `burn`, after how many seconds it stops, counted from when it starts; `late`, when it starts if that is not when its turn has
 * come; `later`, if it only starts after a rest; `cooled`, if its engines don’t glow; `inside`, if the nose hides it until then; `paint`, and `bands` of other colors, each
 * [from, to, paint], in meters from its lower end; `truss`, how much of its upper end is open struts; `bell`, how wide the mouth of each engine is;
 * `hot`, if the next one is lit while the two still hold on to each other, though nothing on it shows that; and `legs`, `grids`, `fins`, `wings` and the
 * like. `back` is for stages that are made to come back, though nothing on them shows it either.
 */
const stage = (long, wide, engines, fuel, more) => ({ long, wide, engines, fuel, paint: 'white', ...more }),
  /**
   * What is on top. `kind` is a "fairing" that opens like a shell, or a ship: "dragon", "starliner", "orion", "ship", "capsule", or "crew", with a
   * tower to pull it away. `off` and `tower` are when its shell and that tower leave, if that is known.
   */
  top = (long, wide, kind = 'fairing', more) => ({ long, wide, kind, paint: 'white', ...more }),
  /**
   * Rockets at its sides: how many, and then as for a stage. `cone` is how long their tip is, `turn` where the first one stands, in degrees, `up` how
   * high. `early` is how many seconds before it leaves they are lit, if that is known, and `stays` means that they fall away with the first stage.
   */
  sides = (n, long, wide, engines, fuel, more) => (n > 0 ? { n, long, wide, engines, fuel, paint: 'white', cone: wide * 1.4, turn: 0, up: 0, ...more } : null),
  /** `guess` means that nobody has told how long each stage is, and we went by pictures. */
  rocket = (stages, nose, by = null, more) => ({ stages, nose, sides: by, guess: false, ...more });

const falcon = (nose, by, burn = 147) =>
  rocket([stage(47.7, 3.66, 9, KEROSENE, { burn, bands: [[41.2, 47.7, 'black']], legs: 4, grids: 4 }), stage(9.2, 3.66, 1, KEROSENE, { bell: 2.6, burn: 365 })], nose, by);

/**
 * All of them, by the names that they have in about/rockets.js. Each is asked for the shape of one version: its `name` in the launch library, and
 * the name of the `ship` that it carries, if it carries one.
 */
export const SHAPES = {
  'falcon-9': (name, ship) => falcon(/Dragon/.test(ship) ? top(8.1, 3.9, 'dragon') : top(13.1, 5.2)),
  'falcon-heavy': () => falcon(top(13.1, 5.2), sides(2, 45.2, 3.66, 9, KEROSENE, { cone: 4, burn: 154, legs: 4, grids: 4 }), 187),
  starship: () =>
    rocket([stage(72.3, 9, 33, METHANE, { paint: 'steel', burn: 139, bell: 1.3, grids: 3, vents: 1.8 }), stage(34.1, 9, 6, METHANE, { paint: 'steel', tiles: true, cooled: true, burn: 340, bell: 1.9, flaps: 'rear' })], top(18, 9, 'ship', { paint: 'steel' })),
  electron: () => rocket([stage(13, 1.2, 9, KEROSENE, { paint: 'carbon', burn: 155 }), stage(2.4, 1.2, 1, KEROSENE, { paint: 'carbon', burn: 385 })], top(2.6, 1.2, 'fairing', { paint: 'carbon' })),
  haste: () => rocket([stage(13, 1.2, 9, KEROSENE, { paint: 'carbon', burn: 155 }), stage(2.4, 1.2, 1, KEROSENE, { paint: 'carbon', burn: 200 })], top(2.6, 1.2, 'fairing', { paint: 'carbon' })),
  vulcan(name) {
    const [, n = 2, size = 'S'] = name.match(/VC(\d)([SL])/) ?? [];
    return rocket(
      [stage(35.7, 5.4, 2, METHANE, { burn: 299, bell: 1.9, bands: [[2.2, 13, 'red'], [33.3, 35.7, 'gray']] }), stage(10.4, 5.4, 2, HYDROGEN, { burn: 900, bell: 2.1 })],
      top(size === 'L' ? 21.3 : 15.5, 5.4),
      sides(+n, 22, 1.62, 1, SOLID, { burn: 87, turn: n > 2 ? 30 : 0, cone: 2.8, spread: n > 2 ? 62 : 0 }),
    );
  },
  'atlas-v'(name) {
    const [, wide, n = 0] = name.match(/^Atlas V ([45N])(\d)/) ?? [],
      by = sides(+n, 20, 1.6, 1, SOLID, { burn: 94, cone: 2.6, turn: 20, spread: n > 1 ? 50 : 0 }),
      first = stage(32.5, 3.81, 2, KEROSENE, { paint: 'copper', burn: 253, bell: 1.45 }),
      centaur = stage(13.8, 3.05, wide === 'N' ? 2 : 1, HYDROGEN, { burn: 700, bell: 1.5, bands: [[0, 3.9, 'gray']] });
    if (wide === '5') return rocket([first, { ...centaur, long: 3.3, wide: 3.81, to: 5.4, hides: 10.5 }], top(26.5, 5.4), by);
    return rocket([first, centaur], wide === 'N' ? top(6.1, 4.56, 'starliner') : top(12, 4.2), by);
  },
  'new-glenn': () => rocket([stage(60.5, 7, 7, METHANE, { burn: 190, bell: 1.9, legs: 6, strakes: 2, vanes: 4, bands: [[57.5, 60.5, 'black']] }), stage(15.6, 7, 2, HYDROGEN, { burn: 640, bell: 2.4 })], top(21.9, 7)),
  sls: () =>
    rocket(
      [stage(64.6, 8.4, 4, HYDROGEN, { paint: 'foam', burn: 480, bell: 2.4, bands: [[0, 3.5, 'gray'], [36, 42, 'foam']] }), stage(14.8, 8.4, 1, HYDROGEN, { to: 5.1, taper: 8.3, burn: 1080, bell: 2.1, later: true })],
      top(18.6, 5.1, 'orion', { tower: 196 }),
      sides(2, 54, 3.71, 1, SOLID, { cone: 6, burn: 126, bell: 3.6 }),
    ),
  alpha: name => {
    const more = /Block 2/.test(name) ? 2.1 : 0;
    return rocket([stage(18.9 + more, 1.82, 4, KEROSENE, { burn: 158, bands: [[17.2 + more, 18.9 + more, 'black']] }), stage(5.6, 1.82, 1, KEROSENE, { burn: 330 })], top(5, 2.2));
  },
  minotaur: () => rocket([stage(8.6, 2.34, 1, SOLID, { burn: 57 }), stage(5.6, 2.34, 1, SOLID, { burn: 61 }), stage(3.2, 2.34, 1, SOLID, { burn: 72 })], top(6.5, 2.34)),
  /** Its nose stays on, and only opens to let the second stage out. */
  neutron: () => rocket([stage(35.8, 7, 9, METHANE, { to: 5.4, paint: 'carbon', burn: 150, fixed: 4, vanes: 2 }), stage(11.5, 4.9, 1, METHANE, { burn: 370, paint: 'carbon', inside: true })], top(7, 5.4, 'jaws', { paint: 'carbon' }), null, { guess: true }),
  nova: () => rocket([stage(27.1, 3.81, 7, METHANE, { burn: 150, paint: 'steel', back: true }), stage(6.1, 4, 1, HYDROGEN, { burn: 370, paint: 'steel', bell: 3.4 })], top(7, 4.2)),
  'rocket-4': () => rocket([stage(13, 1.8, 2, KEROSENE, { burn: 170 }), stage(2.4, 1.8, 1, KEROSENE, { burn: 340 })], top(3.5, 1.8), null, { guess: true }),
  'new-shepard': () => rocket([stage(14.8, 3.8, 1, HYDROGEN, { burn: 141, bell: 1.6, ring: true, fins: [4, 3, 1.4] })], top(4.4, 3.66, 'capsule')),
  /** It hangs below an aircraft, and starts its engine after it has been dropped. */
  pegasus: () => rocket([stage(10.3, 1.28, 1, SOLID, { burn: 69, wings: 6.7 }), stage(3.1, 1.28, 1, SOLID, { burn: 71 }), stage(1.4, 1.28, 1, SOLID, { burn: 67 })], top(2.8, 1.28)),

  'ariane-6': name =>
    rocket([stage(31.4, 5.4, 1, HYDROGEN, { burn: 468, bell: 2.1, bands: [[27.6, 31.4, 'gray']] }), stage(11.6, 5.4, 1, HYDROGEN, { burn: 700, bell: 1.8 })], top(20, 5.4), sides(/Ariane 64/.test(name) ? 4 : 2, 22, 3.4, 1, SOLID, { cone: 5, burn: 134, bell: 2, turn: /Ariane 64/.test(name) ? 45 : 0 })),
  'vega-c': () =>
    rocket([stage(15, 3.4, 1, SOLID, { to: 2.4, taper: 1.9, burn: 136, bell: 2 }), stage(7.9, 2.4, 1, SOLID, { to: 1.9, taper: 0.8, burn: 93 }), stage(2.8, 1.9, 1, SOLID, { burn: 120 })], top(9.1, 3.3)),
  spectrum: () => rocket([stage(18.2, 2, 9, PROPANE, { burn: 155 }), stage(4.4, 2, 1, PROPANE, { burn: 340 })], top(5.4, 2), null, { guess: true }),
  'miura-5': () => rocket([stage(24, 2, 5, KEROSENE, { burn: 182, back: true }), stage(5.3, 2, 1, KEROSENE, { burn: 420 })], top(6.4, 2)),
  'rfa-one': () => rocket([stage(18.5, 2, 9, KEROSENE, { paint: 'steel', burn: 160 }), stage(5, 2, 1, KEROSENE, { paint: 'steel', burn: 340 })], top(6.5, 2), null, { guess: true }),
  sr75: () => rocket([stage(10, 0.9, 1, WAX, { burn: 60, fins: [4, 1.2, 0.7] })], top(2, 0.9), null, { guess: true }),
  eris: () => rocket([stage(11.5, 2, 4, WAX, { to: 1.5, taper: 2, burn: 140 }), stage(5.5, 1.5, 1, WAX, { burn: 160 }), stage(1.5, 1.5, 1, KEROSENE, { burn: 230 })], top(6.5, 1.5), null, { guess: true }),

  'soyuz-5': () => rocket([stage(37.1, 4.1, 4, KEROSENE, { burn: 179, bell: 1.4 }), stage(7.8, 4.1, 4, KEROSENE, { burn: 393 })], top(17, 4.1)),
  /** The body in the middle gets wider toward the top, where the four at its sides end. */
  'soyuz-2'(name, ship) {
    const crew = /Soyuz/.test(ship),
      freight = /Progress/.test(ship);
    return rocket(
      [stage(28.2, 2.05, 4, KEROSENE, { to: 2.66, waist: [17.5, 2.95], burn: 286, bell: 0.72, paint: 'moss', truss: 1.1, bands: [[0, 2.4, 'orange']] }), stage(6.7, 2.66, 4, KEROSENE, { burn: 250, paint: 'moss', bell: 0.6 })],
      crew ? top(14.6, 3, 'crew', { tower: 114, off: 160 }) : freight ? top(11.4, 3) : top(11.4, /Fregat/.test(name) ? 4.11 : 3.7),
      sides(4, 19.6, 2.68, 4, KEROSENE, { drop: true, burn: 118, turn: 45, bell: 0.72, paint: 'moss', bands: [[0, 2.4, 'orange']], cone: 0 }),
    );
  },
  angara: name =>
    /1\.2/.test(name)
      ? rocket([stage(27, 2.9, 1, KEROSENE, { burn: 214, bell: 1.45 }), stage(6.4, 2.66, 1, KEROSENE, { burn: 280 })], top(8.1, 2.9))
      : rocket([stage(27, 2.9, 1, KEROSENE, { burn: 325, bell: 1.45 }), stage(6.9, 3.6, 1, KEROSENE, { burn: 420 })], top(21.5, 4.35), sides(4, 27.5, 2.9, 1, KEROSENE, { burn: 214, turn: 45, bell: 1.45 })),
  /** Six tanks around the first stage, each with an engine below it. */
  proton: () => rocket([stage(21.2, 4.1, 6, STORED, { burn: 123, bell: 1.45, tanks: 6 }), stage(14.6, 4.1, 4, STORED, { burn: 206 }), stage(6.5, 4.1, 1, STORED, { burn: 238 })], top(15.9, 4.35)),

  'long-march-2c': () => rocket([stage(25.7, 3.35, 4, STORED, { burn: 122, truss: 1.4 }), stage(6.9, 3.35, 1, STORED, { burn: 330 })], top(9.4, 3.35)),
  'long-march-2d': () => rocket([stage(27.9, 3.35, 4, STORED, { burn: 170, truss: 1.4 }), stage(6.2, 3.35, 1, STORED, { burn: 330 })], top(7, 3.35)),
  'long-march-2f': (name, ship) =>
    rocket([stage(25.5, 3.35, 4, STORED, { burn: 160, truss: 1.4 }), stage(13.7, 3.35, 1, STORED, { burn: 414 })], /Shenzhou/.test(ship) ? top(22.8, 3.8, 'crew', { tower: 156, off: 210 }) : top(16, 4.2), sides(4, 16.6, 2.25, 1, STORED, { burn: 153, turn: 45, fins: [1, 2, 0.9] })),
  'long-march-3'(name) {
    const n = /3A/.test(name) ? 0 : /3C/.test(name) ? 2 : 4;
    return rocket([stage(24.8, 3.35, 4, STORED, { burn: 158, truss: 1.4 }), stage(10, 3.35, 1, STORED, { burn: 185 }), stage(11.3, 3, 2, HYDROGEN, { burn: 280 })], top(10.2, 4), sides(n, 16.1, 2.25, 1, STORED, { burn: 141, turn: n > 2 ? 45 : 0, fins: [1, 2, 0.9] }));
  },
  'long-march-4': () => rocket([stage(27.9, 3.35, 4, STORED, { burn: 163, truss: 1.4 }), stage(7.6, 3.35, 1, STORED, { burn: 128 }), stage(3.2, 2.9, 2, STORED, { burn: 420 })], top(7.1, 3.35)),
  'long-march-5'(name) {
    const b = /5B/.test(name),
      first = stage(33.2, 5, 2, HYDROGEN, { burn: 480, bell: 1.5 });
    return rocket(b ? [first] : [first, stage(11.5, 5, 2, HYDROGEN, { burn: 700 })], b ? top(20.5, 5.2) : top(12.3, 5.2), sides(4, 27.6, 3.35, 2, KEROSENE, { burn: 173, turn: 45, cone: 5.6, slant: true }));
  },
  'long-march-6': () => rocket([stage(15.8, 3.35, 1, KEROSENE, { to: 2.25, taper: 1.6, burn: 155, bell: 1.45 }), stage(5.4, 2.25, 1, KEROSENE, { burn: 290 }), stage(1.9, 2.25, 4, KEROSENE, { burn: 350 })], top(5.9, 2.25), null, { guess: true }),
  'long-march-6a': () => rocket([stage(30, 3.35, 2, KEROSENE, { burn: 175, bell: 1.45 }), stage(8, 3.35, 1, KEROSENE, { burn: 430 })], top(12, 4.2), sides(4, 16.5, 2, 1, SOLID, { burn: 115, turn: 45 })),
  'long-march-6c': () => rocket([stage(25.5, 3.35, 2, KEROSENE, { to: 2.9, taper: 1.2, burn: 170, bell: 1.45 }), stage(7.5, 2.9, 1, KEROSENE, { burn: 400 })], top(10, 3.8), null, { guess: true }),
  'long-march-7': () => rocket([stage(28.2, 3.35, 2, KEROSENE, { burn: 180, bell: 1.45 }), stage(11.2, 3.35, 4, KEROSENE, { burn: 400 })], top(13.7, 4.2), sides(4, 27, 2.25, 1, KEROSENE, { burn: 175, turn: 45, bell: 1.45 })),
  'long-march-7a': () => rocket([stage(28.2, 3.35, 2, KEROSENE, { burn: 180, bell: 1.45 }), stage(9.5, 3.35, 4, KEROSENE, { burn: 220 }), stage(11.7, 3, 2, HYDROGEN, { burn: 280 })], top(10.7, 4.2), sides(4, 27, 2.25, 1, KEROSENE, { burn: 175, turn: 45, bell: 1.45 })),
  'long-march-8'(name) {
    const a = /8A/.test(name);
    return rocket([stage(26.6, 3.35, 2, KEROSENE, { ...(!a && { to: 3, taper: 1 }), burn: 185, bell: 1.45 }), stage(11.6, a ? 3.35 : 3, 2, HYDROGEN, { burn: 700 })], top(12.2, a ? 5.2 : 4.2), sides(2, 26.9, 2.25, 1, KEROSENE, { burn: 159, bell: 1.45 }));
  },
  'long-march-10'(name) {
    const first = stage(46.5, 5, 7, KEROSENE, { burn: 227, bell: 1.45, grids: 4 });
    if (/10A/.test(name)) return rocket([{ ...first, burn: 170 }, stage(9.5, 5, 1, KEROSENE, { burn: 380 })], top(11, 5), null, { guess: true });
    return rocket([first, stage(16, 5, 2, KEROSENE, { burn: 250 }), stage(10.5, 5, 3, HYDROGEN, { burn: 500 })], top(19.5, 5, 'crew'), sides(2, 48, 5, 7, KEROSENE, { burn: 173, bell: 1.45, grids: 4, cone: 6 }), { guess: true });
  },
  'long-march-11': () => rocket([stage(9.5, 2, 1, SOLID, { burn: 71 }), stage(3.6, 2, 1, SOLID, { burn: 60 }), stage(2.3, 2, 1, SOLID, { burn: 60 })], top(5.4, 2)),
  'long-march-12': name =>
    /12A/.test(name)
      ? rocket([stage(45, 3.8, 7, METHANE, { burn: 165, legs: 4, grids: 4 }), stage(11, 3.8, 1, METHANE, { burn: 380 })], top(14, 4.2), null, { guess: true })
      : rocket([stage(38.5, 3.8, 4, KEROSENE, { burn: 180, bell: 1.45 }), stage(9.5, 3.8, 2, KEROSENE, { burn: 390 })], top(14, 5.2), null, { guess: true }),

  kuaizhou: name =>
    /11/.test(name)
      ? rocket([stage(10.5, 2.2, 1, SOLID, { burn: 80 }), stage(5, 2.2, 1, SOLID, { burn: 70 }), stage(2.5, 2.2, 1, SOLID, { burn: 60 })], top(7, 2.6), null, { guess: true })
      : rocket([stage(8.9, 1.4, 1, SOLID, { burn: 65 }), stage(4, 1.4, 1, SOLID, { to: 1.2, taper: 0.6, burn: 62 }), stage(2, 1.2, 1, SOLID, { burn: 55 })], top(4.5, 1.4), null, { guess: true }),
  'kinetica-1': () => rocket([stage(11.5, 2.65, 1, SOLID, { burn: 82 }), stage(6.2, 2.65, 1, SOLID, { burn: 75 }), stage(3.2, 2.65, 1, SOLID, { burn: 70 })], top(8.8, 2.65), null, { guess: true }),
  'kinetica-2': () => rocket([stage(33, 3.35, 3, KEROSENE, { burn: 175 }), stage(8, 3.35, 1, KEROSENE, { burn: 400 })], top(12, 4.2), sides(2, 35.5, 3.35, 3, KEROSENE, { burn: 155 }), { guess: true }),
  'ceres-2': () => rocket([stage(12, 3.35, 1, SOLID, { to: 2.4, taper: 1.2, burn: 80 }), stage(6, 2.4, 1, SOLID, { burn: 70 }), stage(3, 2.4, 1, SOLID, { burn: 60 })], top(9, 3.35), null, { guess: true }),
  'ceres-1': () => rocket([stage(8.9, 1.4, 1, SOLID, { burn: 74 }), stage(4, 1.4, 1, SOLID, { burn: 70 }), stage(2, 1.4, 1, SOLID, { burn: 69 })], top(5.1, 1.6), null, { guess: true }),
  'pallas-1': () => rocket([stage(33, 3.35, 7, KEROSENE, { burn: 151, legs: 4, grids: 4 }), stage(8, 3.35, 1, KEROSENE, { burn: 380 })], top(11, 4.2), null, { guess: true }),
  'zhuque-2': () => rocket([stage(31, 3.35, 4, METHANE, { burn: 160 }), stage(11, 3.35, 1, METHANE, { burn: 380 })], top(13.9, 4.2), null, { guess: true }),
  'zhuque-3': () => rocket([stage(45, 4.5, 9, METHANE, { paint: 'steel', burn: 150, legs: 4, grids: 4 }), stage(9.5, 4.5, 1, METHANE, { paint: 'steel', burn: 380 })], top(11.4, 5.2), null, { guess: true }),
  'smart-dragon-3': () => rocket([stage(11, 2.64, 1, SOLID, { burn: 80 }), stage(6, 2.64, 1, SOLID, { burn: 75 }), stage(3, 2.64, 1, SOLID, { burn: 70 })], top(11, 3.35), null, { guess: true }),
  /** The four at its sides start first, and the three in the middle one after the other. */
  'gravity-1': () => rocket([stage(9, 2.65, 1, SOLID, { burn: 85, late: 85 }), stage(5.5, 2.65, 1, SOLID, { burn: 75 }), stage(3.4, 2.65, 1, SOLID, { burn: 70 })], top(11.5, 4.2), sides(4, 13, 2.65, 1, SOLID, { burn: 88, turn: 45 }), { guess: true }),
  'tianlong-3': () => rocket([stage(45.5, 3.8, 9, KEROSENE, { burn: 155, legs: 4, grids: 4 }), stage(11.5, 3.8, 1, KEROSENE, { burn: 380 })], top(14, 5.2), null, { guess: true }),
  'tianlong-2': () => rocket([stage(19.5, 3.35, 3, KEROSENE, { to: 2.9, taper: 1, burn: 160 }), stage(4.5, 2.9, 1, KEROSENE, { burn: 330 })], top(8.8, 3.35), null, { guess: true }),
  hyperbola: name =>
    /-?3/.test(name)
      ? rocket([stage(44, 4.2, 9, METHANE, { burn: 155, legs: 4, grids: 4 }), stage(11, 4.2, 1, METHANE, { burn: 380 })], top(14, 5.2), null, { guess: true })
      : rocket([stage(10, 1.4, 1, SOLID, { burn: 56 }), stage(4.6, 1.4, 1, SOLID, { burn: 60 }), stage(3, 1.4, 1, SOLID, { burn: 56 })], top(6.4, 1.65), null, { guess: true }),

  h3(name) {
    const [, engines = 2, n = 2] = name.match(/^H3-(\d)(\d)/) ?? [],
      small = engines === '3';
    return rocket([stage(37, 5.2, +engines, HYDROGEN, { paint: 'foam', burn: small ? 225 : 300, bell: 1.8, bands: [[0, 2.4, 'white'], [33, 37, 'white']] }), stage(9.6, 5.2, 1, HYDROGEN, { paint: 'foam', burn: 600 })], top(small ? 10.4 : 16.4, 5.2), sides(+n, 15.5, 2.5, 1, SOLID, { burn: 110, turn: n > 2 ? 45 : 0, cone: 3.4 }));
  },
  epsilon: () => rocket([stage(13.1, 2.5, 1, SOLID, { burn: 108 }), stage(4.6, 2.5, 1, SOLID, { burn: 120 })], top(9.5, 2.5)),
  kairos: () => rocket([stage(8, 1.35, 1, SOLID, { burn: 100 }), stage(3.3, 1.35, 1, SOLID, { burn: 85 }), stage(2, 1.35, 1, SOLID, { burn: 70 })], top(4.7, 1.5), null, { guess: true }),

  /** The two at its sides lift it. The engines in the middle only start when those are nearly empty. */
  lvm3: (name, ship) => rocket([stage(21.4, 4, 2, STORED, { burn: 200, late: 108, bell: 1.75 }), stage(11.3, 4, 1, HYDROGEN, { burn: 640 })], /Gaganyaan/.test(ship) ? top(20.3, 4, 'crew') : top(10.75, 5), sides(2, 26.2, 3.2, 1, SOLID, { burn: 130, bell: 2.9, cone: 4.6 })),
  // The four at its sides burn longer than what is between them, and then they all fall away together.
  gslv: () => rocket([stage(20.2, 2.8, 1, SOLID, { burn: 106, bell: 2.4, hot: true }), stage(11.6, 2.8, 1, STORED, { burn: 145 }), stage(8.7, 2.8, 1, HYDROGEN, { burn: 800 })], top(8.6, 4), sides(4, 19.7, 2.1, 1, STORED, { burn: 150, turn: 45, bell: 1, stays: true, early: 4.8 })),
  pslv(name) {
    const n = /CA/.test(name) ? 0 : /DL/.test(name) ? 2 : /QL/.test(name) ? 4 : 6;
    return rocket([stage(20.3, 2.8, 1, SOLID, { burn: 110, bell: 2.4 }), stage(11.3, 2.8, 1, STORED, { burn: 148 }), stage(3.6, 2.8, 1, SOLID, { to: 2, taper: 0.9, burn: 110 })], top(8.8, 3.2), sides(n, 13.5, 1, 1, SOLID, { burn: 70, cone: 1.6, slant: true, turn: n > 2 ? 30 : 0 }));
  },
  sslv: () => rocket([stage(16.5, 2, 1, SOLID, { burn: 94 }), stage(4.3, 2, 1, SOLID, { burn: 113 }), stage(4.2, 1.7, 1, SOLID, { burn: 107 })], top(9, 2), null, { guess: true }),
  'vikram-1': () => rocket([stage(10, 1.7, 1, SOLID, { burn: 80 }), stage(3.5, 1.7, 1, SOLID, { to: 1.3, taper: 0.8, burn: 70 }), stage(2, 1.3, 1, SOLID, { burn: 108 })], top(4.5, 1.7), null, { guess: true }),

  nuri: () => rocket([stage(22.5, 3.5, 4, KEROSENE, { to: 2.6, taper: 1.4, burn: 127, bell: 1.3 }), stage(13.2, 2.6, 1, KEROSENE, { burn: 148 }), stage(3.5, 2.6, 1, KEROSENE, { burn: 500 })], top(8, 2.7)),
  hanbit: () => rocket([stage(13.5, 1.4, 1, WAX, { burn: 150 }), stage(3.3, 1.4, 1, WAX, { burn: 270 })], top(5, 1.4), null, { guess: true }),
  'chollima-1': () => rocket([stage(18, 2.6, 2, STORED, { burn: 140, bell: 1.1 }), stage(8, 2.5, 1, STORED, { burn: 170 }), stage(4, 2.1, 2, STORED, { burn: 300 })], top(8, 2.5), null, { guess: true }),
  simorgh: () => rocket([stage(17.8, 2.4, 4, STORED, { to: 1.5, taper: 1.2, burn: 120 }), stage(3.9, 1.5, 4, STORED, { burn: 320 })], top(4.2, 1.5)),
  'qaem-100': () => rocket([stage(8.5, 1.3, 1, SOLID, { burn: 70 }), stage(3.5, 1, 1, SOLID, { burn: 60 }), stage(1.4, 1, 1, SOLID, { burn: 50 })], top(3.1, 1), null, { guess: true }),
  shavit: () => rocket([stage(9.5, 1.35, 1, SOLID, { burn: 55 }), stage(7.5, 1.35, 1, SOLID, { burn: 55 }), stage(3.4, 1.35, 1, SOLID, { burn: 94 })], top(6, 1.6), null, { guess: true }),
};

/** One that nobody has told us about: go by its height and width, if the library knows them. */
function stranger({ long, wide, stages }) {
  const tall = long ?? (wide ? wide * 14 : 45),
    across = Math.min(wide ?? tall / 14, tall / 8),
    first = tall * (stages > 2 ? 0.48 : 0.58);
  return rocket([stage(first, across, 4, KEROSENE, { burn: 155 }), ...(stages > 2 ? [stage(tall * 0.2, across, 1, KEROSENE, { burn: 150 }), stage(tall * 0.1, across, 1, KEROSENE, { burn: 210 })] : [stage(tall * 0.2, across, 1, KEROSENE, { burn: 370 })])], top(tall * 0.22, across * 1.08), null, { guess: true, stranger: true });
}
/** The shape of a rocket: `key` as in about/rockets.js, and its record in the launch library. `ship` is what the ship it carries is called. */
export const shapeOf = (key, record = {}, ship = '') => SHAPES[key]?.(record.name ?? '', ship ?? '') ?? stranger(record);

/** How tall it stands. */
export const tallOf = ({ stages, nose }) => stages.reduce((sum, s) => sum + (s.inside ? 0 : s.long), 0) + nose.long;
/** How wide it is, with what stands at its sides. */
export const wideOf = ({ stages: [first], nose, sides }) => Math.max(first.wide + (first.tanks ? 3.3 : 0) + (sides ? 2 * sides.wide : 0), nose.wide);
/** We can’t show these leaving from a pad and going into orbit: one hangs below an aircraft at first, and two only go up and come down again. */
export const ODD = new Set(['pegasus', 'new-shepard', 'sr75']);
/** Whether a stage is made to come back. */
export const comesBack = s => !!(s.legs || s.grids || s.fixed || s.back);
/** How many engines push when it leaves. */
export const enginesOf = ({ stages: [first], sides }) => (first.late ? 0 : first.engines) + (sides ? sides.n * sides.engines : 0);
