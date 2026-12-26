// Where every deep-space craft is, from JPL Horizons. Positions are J2000 equatorial, in km.
import { get, save, sleep } from '../lib.mjs';
import { fromJulian } from '../horizons.mjs';

// around: what the positions are measured from. days: how often to sample. dsn: names the antenna feed uses.
// In a close orbit around another world, a craft is drawn at that world, so it needs no samples (at).
// CAPSTONE and the ARTEMIS pair swing so far from the Moon that this would be up to 10 degrees wrong as seen from Earth.
export const CRAFT = [
  {
    key: 'voyager1',
    id: -31,
    name: 'Voyager 1',
    dsn: ['VGR1'],
    launched: 1977,
    around: 'sun',
    days: 20,
    what: 'The farthest thing people have ever made. It flew past Jupiter and Saturn and left the Sun’s bubble in 2012.',
  },
  {
    key: 'voyager2',
    id: -32,
    name: 'Voyager 2',
    dsn: ['VGR2'],
    launched: 1977,
    around: 'sun',
    days: 20,
    what: 'The only craft to visit Uranus and Neptune. It has been in interstellar space since 2018.',
  },
  {
    key: 'newhorizons',
    id: -98,
    name: 'New Horizons',
    dsn: ['NHPC'],
    launched: 2006,
    around: 'sun',
    days: 20,
    what: 'Flew past Pluto in 2015, then the small icy world Arrokoth in 2019.',
  },
  {
    key: 'pioneer10',
    id: -23,
    name: 'Pioneer 10',
    dsn: [],
    launched: 1972,
    around: 'sun',
    days: 30,
    silent: 2003,
    what: 'The first craft to fly past Jupiter. Its last faint signal was heard in 2003.',
  },
  {
    key: 'pioneer11',
    id: -24,
    name: 'Pioneer 11',
    dsn: [],
    launched: 1973,
    around: 'sun',
    days: 30,
    silent: 1995,
    what: 'The first craft to fly past Saturn. It went quiet in 1995.',
  },
  {
    key: 'juno',
    id: -61,
    name: 'Juno',
    dsn: ['JNO'],
    launched: 2011,
    at: 'jupiter',
    what: 'Orbits Jupiter pole to pole to see beneath the clouds.',
  },
  {
    key: 'juice',
    id: -28,
    name: 'Juice',
    dsn: ['JUIC', 'JUICE'],
    launched: 2023,
    around: 'sun',
    days: 2,
    what: 'Europe’s mission to Jupiter’s icy moons. It arrives in 2031.',
  },
  {
    key: 'clipper',
    id: -159,
    name: 'Europa Clipper',
    dsn: ['EURC'],
    launched: 2024,
    around: 'sun',
    days: 2,
    what: 'On its way to find out whether Jupiter’s moon Europa could support life. It arrives in 2030.',
  },
  {
    key: 'lucy',
    id: -49,
    name: 'Lucy',
    dsn: ['LUCY'],
    launched: 2021,
    around: 'sun',
    days: 4,
    what: 'Among the Trojan asteroids that share Jupiter’s path around the Sun.',
  },
  {
    key: 'psyche',
    id: -255,
    name: 'Psyche',
    dsn: ['PSYC'],
    launched: 2023,
    around: 'sun',
    days: 3,
    what: 'Heading for a metal-rich asteroid with the same name.',
  },
  {
    key: 'hera',
    id: -91,
    name: 'Hera',
    dsn: ['HERA'],
    launched: 2024,
    around: 'sun',
    days: 2,
    what: 'At the pair of asteroids that NASA’s DART hit in 2022, to see what the crash did.',
  },
  {
    key: 'hayabusa2',
    id: -37,
    name: 'Hayabusa2',
    dsn: ['HYB2'],
    launched: 2014,
    around: 'sun',
    days: 3,
    what: 'Brought pieces of the asteroid Ryugu back to Earth in 2020, then kept going.',
  },
  {
    key: 'apex',
    id: -64,
    name: 'OSIRIS-APEX',
    dsn: ['ORX'],
    launched: 2016,
    around: 'sun',
    days: 2,
    what: 'Delivered a sample of the asteroid Bennu in 2023. Next it meets Apophis in 2029.',
  },
  {
    key: 'mmx',
    id: -239,
    name: 'MMX',
    dsn: ['MMX'],
    launched: 2026,
    around: 'sun',
    days: 2,
    what: 'Japan’s mission to bring back a piece of Mars’s moon Phobos.',
  },
  {
    key: 'escapadeb',
    id: -9,
    name: 'ESCAPADE Blue',
    dsn: ['ESCB'],
    launched: 2025,
    around: 'sun',
    days: 1,
    what: 'One of two small twins on their way to Mars, to study how the Sun strips its air away.',
  },
  {
    key: 'escapadeg',
    id: -10,
    name: 'ESCAPADE Gold',
    dsn: ['ESCG'],
    launched: 2025,
    around: 'sun',
    days: 1,
    what: 'One of two small twins on their way to Mars, to study how the Sun strips its air away.',
  },
  {
    key: 'parker',
    id: -96,
    name: 'Parker Solar Probe',
    dsn: ['SPP'],
    launched: 2018,
    around: 'sun',
    days: 0.25,
    what: 'The fastest thing people have ever made. It flies through the Sun’s outer atmosphere.',
  },
  {
    key: 'solo',
    id: -144,
    name: 'Solar Orbiter',
    dsn: ['SOLO'],
    launched: 2020,
    around: 'sun',
    days: 1,
    what: 'Takes the closest pictures of the Sun and looks at its poles.',
  },
  {
    key: 'stereoa',
    id: -234,
    name: 'STEREO-A',
    dsn: ['STA'],
    launched: 2006,
    around: 'sun',
    days: 3,
    what: 'Watches the Sun from the side, so storms heading for Earth can be seen in profile.',
  },
  {
    key: 'bepi',
    id: -121,
    name: 'BepiColombo',
    dsn: ['BEPI'],
    launched: 2018,
    at: 'mercury',
    what: 'Europe and Japan’s mission to Mercury. It arrived in November 2026.',
  },
  {
    key: 'mro',
    id: -74,
    name: 'Mars Reconnaissance Orbiter',
    dsn: ['MRO', 'MROS'],
    launched: 2005,
    at: 'mars',
    what: 'Has photographed Mars in sharper detail than any other orbiter.',
  },
  {
    key: 'maven',
    id: -202,
    name: 'MAVEN',
    dsn: ['MVN'],
    launched: 2013,
    at: 'mars',
    silent: 2025,
    what: 'For eleven years it studied how Mars lost its air. NASA lost contact in December 2025.',
  },
  {
    key: 'odyssey',
    id: -53,
    name: 'Mars Odyssey',
    dsn: ['M01O', 'M01S'],
    launched: 2001,
    at: 'mars',
    silent: 2026,
    what: 'Worked at Mars for 25 years, longer than any other craft. NASA ended the mission in December 2026.',
  },
  {
    key: 'mex',
    id: -41,
    name: 'Mars Express',
    dsn: ['MEX'],
    launched: 2003,
    at: 'mars',
    what: 'Europe’s first mission to another planet.',
  },
  {
    key: 'tgo',
    id: -143,
    name: 'Trace Gas Orbiter',
    dsn: ['TGO'],
    launched: 2016,
    at: 'mars',
    what: 'Sniffs the Martian air for rare gases and relays data from the rovers.',
  },
  {
    key: 'hope',
    id: -62,
    name: 'Hope',
    dsn: ['EMM'],
    launched: 2020,
    at: 'mars',
    what: 'The United Arab Emirates’ weather watcher at Mars.',
  },
  {
    key: 'curiosity',
    id: -76,
    name: 'Curiosity',
    dsn: ['MSL'],
    launched: 2011,
    at: 'mars',
    what: 'Climbing a mountain on Mars since 2014.',
  },
  {
    key: 'perseverance',
    id: -168,
    name: 'Perseverance',
    dsn: ['M20'],
    launched: 2020,
    at: 'mars',
    what: 'Collecting rock samples on Mars, looking for signs of ancient life.',
  },
  {
    key: 'webb',
    id: -170,
    name: 'Webb',
    dsn: ['JWST'],
    launched: 2021,
    around: 'earth',
    days: 1,
    what: 'The largest telescope in space. It sees in infrared, from a spot four times farther than the Moon.',
  },
  {
    key: 'roman',
    id: -211,
    name: 'Roman',
    dsn: ['RST'],
    launched: 2026,
    around: 'earth',
    days: 1,
    what: 'NASA’s newest space telescope. One picture covers 100 times more sky than Hubble’s.',
  },
  {
    key: 'euclid',
    id: -680,
    name: 'Euclid',
    dsn: ['EUCL'],
    launched: 2023,
    around: 'earth',
    days: 1,
    what: 'Mapping the shapes of billions of galaxies to study dark matter.',
  },
  {
    key: 'soho',
    id: -21,
    name: 'SOHO',
    dsn: ['SOHO'],
    launched: 1995,
    around: 'earth',
    days: 2,
    what: 'Has watched the Sun without a break for most of three decades.',
  },
  {
    key: 'ace',
    id: -92,
    name: 'ACE',
    dsn: ['ACE'],
    launched: 1997,
    around: 'earth',
    days: 2,
    what: 'Samples the solar wind before it reaches Earth.',
  },
  {
    key: 'wind',
    id: -8,
    name: 'Wind',
    dsn: ['WIND'],
    launched: 1994,
    around: 'earth',
    days: 2,
    what: 'Samples the solar wind before it reaches Earth.',
  },
  {
    key: 'dscovr',
    id: -78,
    name: 'DSCOVR',
    dsn: ['DSCO'],
    launched: 2015,
    around: 'earth',
    days: 2,
    what: 'Photographs the whole sunlit side of Earth, and tastes the solar wind.',
  },
  {
    key: 'swfo',
    id: -231,
    name: 'SOLAR-1',
    dsn: ['SWFO'],
    launched: 2025,
    around: 'earth',
    days: 1,
    what: 'NOAA’s storm watch. The solar wind numbers here come from it.',
  },
  {
    key: 'imap',
    id: -43,
    name: 'IMAP',
    dsn: ['IMAP'],
    launched: 2025,
    around: 'earth',
    days: 1,
    what: 'Mapping the edge of the Sun’s bubble.',
  },
  {
    key: 'aditya',
    id: -156,
    name: 'Aditya-L1',
    dsn: ['ADL1', 'AL1'],
    launched: 2023,
    around: 'earth',
    days: 2,
    what: 'India’s first solar observatory.',
  },
  {
    key: 'tess',
    id: -95,
    name: 'TESS',
    dsn: ['TESS'],
    launched: 2018,
    around: 'earth',
    days: 0.25,
    span: 70,
    what: 'Watches whole swathes of stars for the tiny dips that give away planets.',
  },
  {
    key: 'carruthers',
    id: -171,
    name: 'Carruthers',
    dsn: ['CGO'],
    launched: 2025,
    around: 'earth',
    days: 2,
    what: 'Photographs the faint glow of hydrogen that surrounds Earth.',
  },
  {
    key: 'lro',
    id: -85,
    name: 'Lunar Reconnaissance Orbiter',
    dsn: ['LRO'],
    launched: 2009,
    at: 'moon',
    what: 'Has mapped nearly all of the Moon.',
  },
  {
    key: 'danuri',
    id: -155,
    name: 'Danuri',
    dsn: ['KPLO'],
    launched: 2022,
    at: 'moon',
    what: 'South Korea’s first Moon orbiter.',
  },
  {
    key: 'capstone',
    id: -1176,
    name: 'CAPSTONE',
    dsn: ['CAPS'],
    launched: 2022,
    around: 'earth',
    days: 0.125,
    span: 70,
    what: 'A microwave-sized craft testing an unusual orbit around the Moon.',
  },
  {
    key: 'ch2',
    id: -152,
    name: 'Chandrayaan-2',
    dsn: ['CH2', 'CH2O'],
    launched: 2019,
    at: 'moon',
    what: 'India’s Moon orbiter.',
  },
  {
    key: 'thb',
    id: -192,
    name: 'ARTEMIS P1',
    dsn: ['THB'],
    launched: 2007,
    around: 'earth',
    days: 0.125,
    span: 70,
    what: 'Studies how the solar wind meets the Moon.',
  },
  {
    key: 'thc',
    id: -193,
    name: 'ARTEMIS P2',
    dsn: ['THC'],
    launched: 2007,
    around: 'earth',
    days: 0.125,
    span: 70,
    what: 'Studies how the solar wind meets the Moon.',
  },
  {
    key: 'biosentinel',
    id: -70007,
    name: 'BioSentinel',
    dsn: ['BIOS'],
    launched: 2022,
    around: 'sun',
    days: 4,
    what: 'Carried living yeast into deep space to measure radiation.',
  },
  {
    key: 'roadster',
    id: -143205,
    name: 'Tesla Roadster',
    dsn: [],
    launched: 2018,
    around: 'sun',
    days: 5,
    silent: 2018,
    what: 'An actual car, with a mannequin at the wheel. It was the first Falcon Heavy’s test cargo.',
  },
];

const API = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const DAY = 864e5;
const iso = ms => new Date(ms).toISOString().slice(0, 16).replace('T', ' ');

export async function vectors(c, start, stop) {
  const centre = c.around === 'earth' ? '500@399' : '500@10';
  const step = c.days >= 1 ? `${c.days}d` : `${c.days * 24}h`;
  for (let i = 0; i < 4; i++) {
    const q = new URLSearchParams({
      format: 'json',
      COMMAND: `'${c.id}'`,
      OBJ_DATA: `'NO'`,
      MAKE_EPHEM: `'YES'`,
      EPHEM_TYPE: `'VECTORS'`,
      CENTER: `'${centre}'`,
      START_TIME: `'${iso(start)}'`,
      STOP_TIME: `'${iso(stop)}'`,
      STEP_SIZE: `'${step}'`,
      REF_PLANE: `'FRAME'`,
      REF_SYSTEM: `'ICRF'`,
      VEC_TABLE: `'2'`,
      VEC_CORR: `'NONE'`,
      CSV_FORMAT: `'YES'`,
      TIME_TYPE: `'TDB'`,
    });
    const { result = '', error = '' } = await get(`${API}?${q}`, { as: 'json', maxAge: 24 * 6 });
    const text = result + error;
    // Horizons says where its trajectory starts or ends when we ask for too much.
    const late = text.match(/No ephemeris for target .* after A\.D\. (\d{4}-[A-Za-z]{3}-\d{2} \d{2}:\d{2})/);
    const early = text.match(
      /No ephemeris for target .* prior to A\.D\. (\d{4}-[A-Za-z]{3}-\d{2} \d{2}:\d{2})/,
    );
    if (late) {
      stop = Date.parse(late[1] + 'Z') - 36e5;
      continue;
    }
    if (early) {
      start = Date.parse(early[1] + 'Z') + 36e5;
      continue;
    }
    const body = text.split('$$SOE')[1]?.split('$$EOE')[0];
    if (!body) throw new Error(text.trim().split('\n').slice(-4).join(' ').slice(0, 200));
    const rows = body
      .trim()
      .split('\n')
      .map(l => l.split(',').map(s => s.trim()));
    return { t0: Math.round(fromJulian(+rows[0][0])), rows: rows.map(r => r.slice(2, 8).map(Number)) };
  }
  throw new Error('trajectory limits did not settle');
}

export async function spacecraft(now = Date.now()) {
  const list = [],
    blocks = [];
  let offset = 0;
  for (const c of CRAFT) {
    const { days, id: _id, span, ...info } = c;
    if (c.at) {
      list.push(info);
      continue;
    }
    try {
      const slow = days >= 10;
      const v = await vectors(
        c,
        now - (slow ? 1100 : span ? 10 : 40) * DAY,
        now + (slow ? 900 : (span ?? 400)) * DAY,
      );
      const block = new Float32Array(v.rows.length * 6);
      v.rows.forEach((r, i) => block.set(r, i * 6));
      list.push({ ...info, track: { t0: v.t0, step: days * DAY, n: v.rows.length, offset } });
      blocks.push(block);
      offset += block.length;
      console.log(
        `  ${c.name}: ${v.rows.length} points to ${iso(v.t0 + (v.rows.length - 1) * days * DAY).slice(0, 10)}`,
      );
    } catch (e) {
      console.warn(`  ${c.name}: no path, ${e.message}`);
      if (c.dsn.length) list.push({ ...info, around: undefined });
    }
    await sleep(250);
  }
  const wanted = CRAFT.filter(c => !c.at).length;
  if (blocks.length < wanted * 0.8) throw new Error(`paths for only ${blocks.length} of ${wanted} craft`);
  const all = new Float32Array(offset);
  let at = 0;
  for (const b of blocks) {
    all.set(b, at);
    at += b.length;
  }
  await save('spacecraft.bin', new Uint8Array(all.buffer));
  await save('spacecraft.json', { from: 'JPL Horizons', at: new Date(now).toISOString(), craft: list });
}
