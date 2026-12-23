// What to do with each of NASA's models. (See make-models.mjs.)
//
// `axes` says which way of the file is forward, left and up for the craft, and `metres` how long one of its units is.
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
};
