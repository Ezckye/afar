// What to do with each of NASA's models. (See make-models.mjs.)
//
// `axes` says which way of the file is forward, left and up for the craft, and `metres` how long one of its units is. `paint` changes
// materials by their name, and `named` gives a material another name where the file has the wrong one. Where a model is out of date, `without` leaves triangles out by where they are, and `add` puts something else in
// their place. All of those places are in meters, in the craft's own axes: forward, to the left and up.

/** A picture of solar cells, so many across and down. */
const cells = ({ across, down, dye, line, wide = 1024, tall = 384 }) => {
  const a = wide / across,
    b = tall / down,
    lines = [
      ...Array.from({ length: across + 1 }, (_, i) => `<path d="M${(i * a).toFixed(1)} 0V${tall}" stroke-width="${i % 6 ? 1.6 : 4}"/>`),
      ...Array.from({ length: down + 1 }, (_, i) => `<path d="M0 ${(i * b).toFixed(1)}H${wide}" stroke-width="${i % 5 ? 2.2 : 4}"/>`),
    ];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${tall}"><rect width="100%" height="100%" fill="${dye}"/><g stroke="${line}" fill="none">${lines.join('')}</g></svg>`;
};
/** Dark rings, as inside the tube of a telescope. */
const rings = n =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="1024"><rect width="100%" height="100%" fill="#0b0b0d"/>${Array.from({ length: n }, (_, i) => `<rect y="${((i + 0.5) * 1024) / n}" width="64" height="7" fill="#34353a"/>`).join('')}</svg>`;

/** One of the two solar wings that astronauts gave Hubble in 2002: four stiff panels on a mast. `side` is 1 on the left. */
const hubbleWing = side => [
  { shape: 'tube', skin: 'mast', from: [-0.7, side * 1.4, 0], to: [-0.7, side * 5.4, 0], r: 0.055 },
  ...[-1, 1].flatMap(i =>
    [-0.65, 0.65].flatMap(j => {
      const at = [-0.7 + i * 1.8, side * 4.05 + j, 0];
      return [
        { shape: 'box', skin: 'wing', joint: 'wings', at, size: [3.5, 1.27, 0.045] },
        { shape: 'sheet', skin: 'cells', joint: 'wings', at: [at[0], at[1], 0.026], across: [1.71, 0, 0], along: [0, 0.6, 0] },
      ];
    }),
  ),
];

export const MODELS = {
  iss: {
    // Made by NASA's own graphics lab in Houston. In the file it is mirrored, so the axes turn it back.
    file: 'International Space Station (ISS) (D) (IGOAL)/International Space Station (ISS).glb',
    axes: ['-x', '-z', 'y'],
    metres: 10,
    triangles: 280e3,
    error: 0.026,
    crumb: 0.1,
    // Six of the eight wings have their new roll-out wing in the model. The last two went up in 2026.
    copies: [
      { node: 'IROSA_Deployed_P64B', like: 'PORT_BETA_ROT_4B', on: 'PORT_BETA_ROT_2A' },
      { node: 'IROSA_Deployed_S41A', like: 'STBD_BETA_ROT_1A', on: 'STBD_BETA_ROT_3B' },
    ],
    joints: {
      port: { node: 'PORT_ALPHA_ROT' },
      starboard: { node: 'STBD_ALPHA_ROT' },
      '2A': { node: 'PORT_BETA_ROT_2A' },
      '4A': { node: 'PORT_BETA_ROT_4A' },
      '2B': { node: 'PORT_BETA_ROT_2B' },
      '4B': { node: 'PORT_BETA_ROT_4B' },
      '1A': { node: 'STBD_BETA_ROT_1A' },
      '3A': { node: 'STBD_BETA_ROT_3A' },
      '1B': { node: 'STBD_BETA_ROT_1B' },
      '3B': { node: 'STBD_BETA_ROT_3B' },
      portRadiator: { node: 'PORT_TRRJ_GAMMA_ROT' },
      starboardRadiator: { node: 'STBD_TRRJ_GAMMA_ROT' },
    },
  },
  hubble: {
    // This is Hubble as it was in the 1990s, with its door closed. Today's wings are smaller and stiff, and the door is open.
    file: 'Hubble Space Telescope (A)/Hubble Space Telescope (A).glb',
    axes: ['y', 'x', '-z'],
    metres: 0.0254,
    middle: [0, 0, 0],
    triangles: 30e3,
    error: 0.002,
    crumb: 0.004,
    without: (x, y, z) =>
      (Math.abs(y) > 1.5 && Math.hypot(x + 0.7, z) < 0.09) || // the old masts
      (Math.abs(y) > 2.35 && Math.abs(x + 0.7) < 0.3) || // the old wings
      (Math.abs(y) > 1.44 && Math.abs(x - 5.11) < 0.5 && Math.abs(z) < 0.5) || // four yellow dishes that Hubble does not have
      (Math.abs(y) > 2.15 && Math.abs(x + 2.46) < 0.35 && Math.abs(z) < 0.35),
    joints: {
      wings: { at: [-0.7, 0, 0], cut: () => false },
      door: { at: [6.57, 0, 1.46], cut: x => x > 6.55 },
    },
    add: [
      ...hubbleWing(1),
      ...hubbleWing(-1),
      // What there is to see inside the tube.
      { shape: 'tube', skin: 'baffle', from: [-1.1, 0, 0], to: [6.5, 0, 0], r: 1.41, sides: 48 },
      { shape: 'disc', skin: 'mirror', at: [-1.02, 0, 0], way: [1, 0, 0], r: 1.2, hole: 0.3, dip: 0.08, sides: 48 },
      { shape: 'disc', skin: 'black', at: [-1.09, 0, 0], way: [1, 0, 0], r: 1.41, sides: 48 },
      { shape: 'tube', skin: 'black', from: [-1.05, 0, 0], to: [2, 0, 0], r: 0.3, r2: 0.17, sides: 24 },
      { shape: 'tube', skin: 'black', from: [3.5, 0, 0], to: [4.1, 0, 0], r: 0.2, sides: 24 },
      { shape: 'disc', skin: 'black', at: [4.1, 0, 0], way: [1, 0, 0], r: 0.2 },
      { shape: 'disc', skin: 'mirror', at: [3.49, 0, 0], way: [-1, 0, 0], r: 0.16 },
      ...[1, -1].flatMap(s => [
        { shape: 'box', skin: 'black', at: [3.9, s * 0.8, 0], size: [0.12, 1.22, 0.02] },
        { shape: 'box', skin: 'black', at: [3.9, 0, s * 0.8], size: [0.12, 0.02, 1.22] },
      ]),
    ],
    paint: [
      [/^hbltel/, { color: [0.86, 0.86, 0.88], metal: 0.62, rough: 0.38, foil: 0.13, crumple: 4 }],
      [/^cells/, { color: [1, 1, 1], metal: 0.35, rough: 0.28, draw: cells({ across: 36, down: 12, dye: '#1c2238', line: '#717888' }) }],
      [/^wing/, { color: [0.62, 0.6, 0.55], metal: 0.1, rough: 0.6 }],
      [/^mast/, { color: [0.6, 0.6, 0.62], metal: 0.7, rough: 0.35 }],
      [/^baffle/, { color: [1, 1, 1], metal: 0, rough: 0.9, draw: rings(24) }],
      [/^black/, { color: [0.012, 0.012, 0.014], metal: 0, rough: 0.8 }],
      [/^mirror/, { color: [0.93, 0.93, 0.95], metal: 1, rough: 0.12 }],
    ],
  },
  webb: {
    file: 'James Webb Space Telescope (A)/James Webb Space Telescope (A).glb',
    axes: ['x', '-z', 'y'],
    middle: [0, 0, 4],
    triangles: 170e3,
    error: 0.006,
    crumb: 0.03,
    // One of the three panels of its flap drifted off in the file. The one across from it is the same. And two layers of the shield are
    // in there twice, once for each side.
    skip: /:flap1_rot$|:poly_p2_l[12]$/,
    copies: [{ node: 'James_Webb_Space_Telescope:flap2_rot', by: [0, 0, -1.58] }],
    // The file has the holder of the second mirror, but not the mirror.
    add: [{ shape: 'disc', skin: ':mirror_second', at: [8.29, 0, 6.34], way: [-1, 0, 0], r: 0.37, dip: -0.02, sides: 40 }],
    // On two of the five solar panels, the cells, the edges and the back have each other's looks.
    named: (node, name) => (/slrpnl[23]$/.test(node) ? { smli: 'sacells', gold: 'sc_rad_smli', linn: 'sa_edge_gold' }[name.slice(-4)] : null),
    paint: [
      [/./, { metal: 0.4, rough: 0.45 }],
      [/shld_silv/, { color: [0.8, 0.8, 0.83], metal: 0.75, rough: 0.34 }],
      [/shld_pink/, { color: [0.62, 0.4, 0.47], metal: 0.6, rough: 0.3 }],
      [/pink|pmli/i, { color: [0.6, 0.41, 0.47], metal: 0.6, rough: 0.36, foil: 0.06, crumple: 2.2 }],
      [/pnkmli/, { color: [0.6, 0.41, 0.47], metal: 0.6, rough: 0.34 }],
      [/:mirror_/, { color: [1, 0.71, 0.29], metal: 1, rough: 0.1 }],
      [/omnimirror/, { color: [0.9, 0.9, 0.9], metal: 0.6, rough: 0.3 }],
      [/blk_?mli|blkmli/, { color: [0.05, 0.05, 0.06], metal: 0.2, rough: 0.4 }],
      [/silver_?mli|silvermli|smli/, { color: [0.72, 0.72, 0.76], metal: 0.75, rough: 0.33, foil: 0.15, crumple: 7 }],
      [/ssm/, { color: [0.55, 0.65, 0.8], metal: 0.5, rough: 0.2 }],
      [/alum|_alu$/, { color: [0.6, 0.62, 0.65], metal: 0.8, rough: 0.35 }],
      [/graphite|carbon|black|blkblack/, { color: [0.045, 0.045, 0.05], metal: 0.1, rough: 0.5 }],
      [/white/, { color: [0.82, 0.82, 0.82], metal: 0, rough: 0.6 }],
      [/sacells/, { color: [1, 1, 1], metal: 0.35, rough: 0.24, draw: cells({ across: 13, down: 26, dye: '#151a30', line: '#5d6478', wide: 512, tall: 1024 }) }],
      [/sa_edge/, { color: [0.6, 0.5, 0.28], metal: 0.5, rough: 0.4 }],
      [/^lambert/, { color: [0.4, 0.4, 0.42], metal: 0.2, rough: 0.6 }],
    ],
  },
  voyager: {
    file: 'Voyager Probe (B)/Voyager Probe (B).glb',
    axes: ['y', '-x', 'z'],
    metres: 0.96, // so that the dish is 3.66 m wide
    middle: [0.5, 0, 0],
    triangles: 40e3,
    error: 0.0015,
    crumb: 0.003,
    paint: [[/./, { metal: 0.12, rough: 0.5 }]],
  },
  parker: {
    file: 'Parker Solar Probe/Parker Solar Probe.glb',
    axes: ['-z', '-x', 'y'],
    middle: [0, 0, 0],
    triangles: 50e3,
    error: 0.0012,
    crumb: 0.003,
    paint: [
      [/foil_silver/, { color: [0.9, 0.9, 0.92], metal: 0.7, rough: 0.34, foil: 0.3, crumple: 16 }],
      [/base metal/, { metal: 0.7, rough: 0.4 }],
      [/PSP/, { color: [0.72, 0.72, 0.72], metal: 0.1, rough: 0.5 }],
    ],
  },
  chandra: {
    file: 'Chandra X-ray Observatory/Chandra X-ray Observatory.glb',
    axes: ['-x', '-z', '-y'],
    middle: [-3, 0, 0],
    triangles: 50e3,
    error: 0.002,
    crumb: 0.005,
    joints: { wings: { at: [0, 0, 0], cut: (x, y) => Math.abs(y) > 2.1 } },
    paint: [
      [/foil_silver/, { color: [0.62, 0.62, 0.66], metal: 0.7, rough: 0.36, foil: 0.22, crumple: 5 }],
      [/foil_gold/, { color: [1, 0.72, 0.3], metal: 0.9, rough: 0.28, foil: 0.3, crumple: 7 }],
      [/shiny_panel/, { color: [0.95, 1.1, 1.75], metal: 0.3, rough: 0.26 }],
      [/AO_HRMA/, { color: [0.9, 0.88, 0.84], metal: 0.9, rough: 0.2 }],
    ],
  },
  pioneer: {
    file: 'Pioneer 10/Pioneer 10.glb',
    axes: ['-z', '-x', 'y'],
    middle: [0, 0, 0],
    triangles: 30e3,
    error: 0.001,
    crumb: 0.002,
    paint: [
      [/dish|other|RTG/, { color: [0.78, 0.78, 0.78] }],
      [/foil_gold/, { color: [1, 0.72, 0.3], metal: 0.9, rough: 0.28, foil: 0.3, crumple: 18 }],
      [/foil_silver|silver_0/i, { color: [0.85, 0.85, 0.87], metal: 0.75, rough: 0.33 }],
    ],
  },
};
