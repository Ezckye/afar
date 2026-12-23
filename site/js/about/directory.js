// What to say about something that was looked up in the astronomers' own directory, from the little that it tells.
import { lightYears, lightLeft, roughly } from './light.js';

/** What the directory's shorthand for a kind of thing means. The first that fits wins. See simbad.cds.unistra.fr/guide/otypes.htx */
const KINDS = [
  [/^(QSO|Bla|BLL)/, 'A quasar. In the middle of a far galaxy, gas falls into a giant black hole and glows brighter than all the stars around it.'],
  [/^(AGN|Sy|LIN|rG)/, 'A galaxy with a giant black hole at its center that is swallowing gas.'],
  [/^(ClG|SCG|PCG|CGG|GrG|IG|PaG)/, 'Galaxies that belong together.'],
  [/^(GlC|Gl\?)/, 'A globular cluster: a ball of many thousands of old stars.'],
  [/^(OpC|Cl\*|As\*|MGr)/, 'Stars that were born together from one cloud.'],
  [/^Pl/, 'A planet that circles another star.'],
  [/^(PN|pA\*)/, 'A star like the Sun that has died, and the gas it blew off.'],
  [/^(SNR|SR\?)/, 'What is left of a star that exploded.'],
  [/^SN/, 'A star that exploded.'],
  [/^(Psr|N\*)/, 'A neutron star: what is left of a heavy star after it exploded, heavier than the Sun and only as wide as a city.'],
  [/^(BH|gLe|LeI|LeG|LeQ|LS)/, 'Something so heavy that it bends the light of what lies behind it.'],
  [/^BD/, 'A brown dwarf: too big for a planet, too small to shine like a star.'],
  [/^WD/, 'A white dwarf: the hot core that is left when a star like the Sun dies, about as big as Earth.'],
  [/^(WR|WC|WN)/, 'A star that has blown off its outer layers. Such stars are heavy, very hot, and close to exploding.'],
  [/^(C\*|S\*)/, 'A red giant near the end of its life.'],
  [/^(Y\*|TT|Or\*|Ae\*)/, 'A young star, still settling down.'],
  [/^(Mi|LP)/, 'A red giant that swells and shrinks over many months, and its light with it.'],
  [/^(Ce|cC|RR|WV|dS)/, 'A star that swells and shrinks like a heartbeat, and its light with it.'],
  [/^(\*\*|SB|EB|El\*|CV|No|XB|LXB|HXB|Sy\*|RS|BY)/, 'Two stars that circle each other.'],
  [/^(HII|RNe|GNe|RfN|DNe|Cld|MoC|ISM|SFR|glb|cor|EmO|bub|HVC|HH)/, 'A cloud of gas and dust between the stars.'],
  [/^(G|EmG|SBG|bCG|LSB|H2G|BiC|GiG|GiC|GiP)/, 'A galaxy: a city of billions of stars.'],
  [/\*|^V/, 'A star.'],
];

/** How long light from a redshift has been on its way, in years, in a universe with 31% matter that expands at 67.7 km/s/Mpc. */
export function travelled(z) {
  const age = x => (2 / 3 / Math.sqrt(0.69)) * Math.asinh(Math.sqrt(0.69 / 0.31) * (1 + x) ** -1.5);
  return 14.44e9 * (age(0) - age(z));
}

/** `found` is what live.find returns. */
export function describe({ type, parallax, error, z }) {
  const kind = KINDS.find(([re]) => re.test(type ?? '')),
    ly = parallax > 0 && error < parallax * 0.2 ? 3261.56 / parallax : null,
    years = !ly && z > 0.002 ? travelled(z) : null;
  return {
    text: [kind?.[1]].filter(Boolean),
    facts: [
      ly && ['Distance', lightYears(ly)],
      ly && ['Light left it', lightLeft(ly)],
      years && ['Light left it', `About ${years < 1e9 ? `${roughly(years / 1e6)} million` : `${roughly(years / 1e9)} billion`} years ago`],
    ],
  };
}
