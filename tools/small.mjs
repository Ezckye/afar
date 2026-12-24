// The small worlds you can look at up close: where each comes from in Celestia's catalogs, and what we do with it. For make-small.mjs.
//
// Most shapes are in kilometers already. `times` makes the others as large as the catalog says. `named` is what its shape is called, where
// that is not its key. `turned` has to be set where a shape was made by hand and turned into place later: its map then goes by the marks
// in the file instead of by longitude and latitude, and we draw it again, the way that all others are.
//
// `calm` is how often to smooth out single corners that stick out, once if nothing is said.
//
// What the photos do not show is made up, very faintly: `rocks` says how much of it are boulders, and `holes` how much craters.

/** How often each kind of world has boulders and craters too small to see. */
const RUBBLE = { rocks: 1, holes: 0.1 },
  STONE = { rocks: 0.45, holes: 0.7 },
  DUST = { rocks: 0.12, holes: 0.55 };

export const SMALL = {
  // Near the Earth
  ky26: { of: 'Sol/1998 KY26', name: '1998 KY26', kind: 'near', times: 0.3752, mpc: 'J98K26Y', ...STONE },
  kamooalewa: { of: "Sol/469219 Kamo'oalewa", name: 'Kamoʻoalewa', kind: 'near', times: 0.01636, turned: true, painted: true, ...RUBBLE },
  dimorphos: { of: 'Sol/Didymos/Dimorphos', name: 'Dimorphos', kind: 'near', beside: 'didymos', ...RUBBLE },
  apophis: { file: 'apophis', times: 0.2502, name: 'Apophis', kind: 'near', number: 99942, ...RUBBLE },
  bennu: { of: 'Sol/101955 Bennu', name: 'Bennu', kind: 'near', ...RUBBLE },
  itokawa: { of: 'Sol/25143 Itokawa', name: 'Itokawa', kind: 'near', ...RUBBLE },
  golevka: { of: 'Sol/6489 Golevka', name: 'Golevka', kind: 'near', ...STONE },
  didymos: { of: 'Sol/65803 Didymos', name: 'Didymos', kind: 'near', ...RUBBLE },
  torifune: { of: 'Sol/98943 Torifune', name: 'Torifune', kind: 'near', times: 0.6353, turned: true, ...RUBBLE },
  ryugu: { of: 'Sol/162173 Ryugu', name: 'Ryugu', kind: 'near', ...RUBBLE },
  bacchus: { of: 'Sol/2063 Bacchus', name: 'Bacchus', kind: 'near', ...STONE },
  moshup: { of: 'Sol/66391 Moshup', name: 'Moshup', kind: 'near', ...STONE },
  castalia: { of: 'Sol/4769 Castalia', name: 'Castalia', kind: 'near', ...STONE },
  sn263: { of: 'Sol/(153591) 2001 SN263', name: '2001 SN263', kind: 'near', named: '153591alpha', ...STONE },
  toutatis: { of: 'Sol/4179 Toutatis', name: 'Toutatis', kind: 'near', ...STONE },
  geographos: { of: 'Sol/1620 Geographos', name: 'Geographos', kind: 'near', ...STONE },
  eros: { of: 'Sol/433 Eros', name: 'Eros', kind: 'near', ...STONE },
  // The belt between Mars and Jupiter
  dinkinesh: { of: 'Sol/152830 Dinkinesh', name: 'Dinkinesh', kind: 'belt', times: 0.4632, turned: true, ...RUBBLE },
  steins: { of: 'Sol/2867 Steins', name: 'Šteins', kind: 'belt', turned: true, ...STONE },
  donaldjohanson: { of: 'Sol/52246 Donaldjohanson', name: 'Donaldjohanson', kind: 'belt', ...STONE },
  gaspra: { of: 'Sol/951 Gaspra', name: 'Gaspra', kind: 'belt', ...STONE },
  ida: { of: 'Sol/243 Ida', name: 'Ida', kind: 'belt', ...STONE },
  mathilde: { of: 'Sol/253 Mathilde', name: 'Mathilde', kind: 'belt', ...STONE },
  nysa: { of: 'Sol/44 Nysa', name: 'Nysa', kind: 'belt', ...STONE },
  lutetia: { of: 'Sol/21 Lutetia', name: 'Lutetia', kind: 'belt', ...STONE },
  elektra: { of: 'Sol/130 Elektra', name: 'Elektra', kind: 'belt', ...STONE },
  eugenia: { of: 'Sol/45 Eugenia', name: 'Eugenia', kind: 'belt', ...STONE },
  kleopatra: { of: 'Sol/216 Kleopatra', name: 'Kleopatra', kind: 'belt', ...STONE },
  iris: { of: 'Sol/7 Iris', name: 'Iris', kind: 'belt', ...STONE },
  psyche: { of: 'Sol/16 Psyche', name: 'Psyche', kind: 'belt', ...STONE },
  juno: { of: 'Sol/3 Juno', name: 'Juno', kind: 'belt', ...STONE },
  interamnia: { of: 'Sol/704 Interamnia', name: 'Interamnia', kind: 'belt', ...STONE },
  sylvia: { of: 'Sol/87 Sylvia', name: 'Sylvia', kind: 'belt', ...STONE },
  hygiea: { of: 'Sol/10 Hygiea', name: 'Hygiea', kind: 'belt', ...STONE },
  pallas: { of: 'Sol/2 Pallas', name: 'Pallas', kind: 'belt', ...STONE },
  vesta: { of: 'Sol/4 Vesta', name: 'Vesta', kind: 'belt', calm: 2, ...STONE },
  ceres: { of: 'Sol/Ceres', name: 'Ceres', kind: 'belt', number: 1, ball: true, triangles: 9e4, calm: 0, ...STONE },
  // Comets
  '67p': { of: 'Sol/67P Churyumov-Gerasimenko', name: 'Churyumov–Gerasimenko', kind: 'comet', color: [1, 0.87, 0.75], rocks: 1, holes: 0.1 }, // its color as Rosetta's camera measured it (Fornasier and others, 2015)
  halley: { of: 'Sol/1P Halley', name: 'Halley', kind: 'comet', rocks: 0.5, holes: 0.2 },
  // Moons
  deimos: { of: 'Sol/Mars/Deimos', name: 'Deimos', kind: 'moon', ...DUST },
  phobos: { of: 'Sol/Mars/Phobos', name: 'Phobos', kind: 'moon', ...STONE },
  metis: { of: 'Sol/Jupiter/Metis', name: 'Metis', kind: 'moon', times: 120.2323, turned: true, ...DUST },
  thebe: { of: 'Sol/Jupiter/Thebe', name: 'Thebe', kind: 'moon', ...DUST },
  amalthea: { of: 'Sol/Jupiter/Amalthea', name: 'Amalthea', kind: 'moon', times: 23.8455, ...DUST },
  daphnis: { of: 'Sol/Saturn/Daphnis', name: 'Daphnis', kind: 'moon', ...DUST },
  pan: { of: 'Sol/Saturn/Pan', name: 'Pan', kind: 'moon', ...DUST },
  calypso: { of: 'Sol/Saturn/Calypso', name: 'Calypso', kind: 'moon', ...DUST },
  telesto: { of: 'Sol/Saturn/Telesto', name: 'Telesto', kind: 'moon', ...DUST },
  atlas: { of: 'Sol/Saturn/Atlas', name: 'Atlas', kind: 'moon', ...DUST },
  helene: { of: 'Sol/Saturn/Helene', name: 'Helene', kind: 'moon', ...DUST },
  pandora: { of: 'Sol/Saturn/Pandora', name: 'Pandora', kind: 'moon', ...DUST },
  prometheus: { of: 'Sol/Saturn/Prometheus', name: 'Prometheus', kind: 'moon', ...DUST },
  epimetheus: { of: 'Sol/Saturn/Epimetheus', name: 'Epimetheus', kind: 'moon', ...DUST },
  janus: { of: 'Sol/Saturn/Janus', name: 'Janus', kind: 'moon', ...DUST },
  phoebe: { of: 'Sol/Saturn/Phoebe', name: 'Phoebe', kind: 'moon', ...STONE },
  hyperion: { of: 'Sol/Saturn/Hyperion', name: 'Hyperion', kind: 'moon', ...DUST },
  puck: { of: 'Sol/Uranus/Puck', name: 'Puck', kind: 'moon', times: 24.6799, turned: true, ...DUST },
  larissa: { of: 'Sol/Neptune/Larissa', name: 'Larissa', kind: 'moon', ...DUST },
  proteus: { of: 'Sol/Neptune/Proteus', name: 'Proteus', kind: 'moon', times: 7.7935, ...DUST },
  nix: { of: 'Sol/Pluto/Nix', name: 'Nix', kind: 'moon', times: 0.5, ...DUST },
  hydra: { of: 'Sol/Pluto/Hydra', name: 'Hydra', kind: 'moon', ...DUST },
  // Beyond Neptune
  arrokoth: { of: 'Sol/486958 Arrokoth', name: 'Arrokoth', kind: 'far', ...DUST },
  // Those that only come along with another
  selam: { of: 'Sol/Dinkinesh/Selam', name: 'Selam', kind: 'with', beside: 'dinkinesh', times: 0.473, turned: true, ...RUBBLE },
  squannit: { of: 'Sol/Moshup/Squannit', name: 'Squannit', kind: 'with', beside: 'moshup', ...STONE },
  beta: { of: 'Sol/2001 SN263/2001 SN263 Beta', name: 'Beta', kind: 'with', beside: 'sn263', named: '153591beta', ...STONE },
  gamma: { of: 'Sol/2001 SN263/2001 SN263 Gamma', name: 'Gamma', kind: 'with', beside: 'sn263', named: '153591gamma', ...STONE },
};
