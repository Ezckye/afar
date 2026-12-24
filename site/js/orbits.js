// Satellite orbits, as CelesTrak publishes them, packed into columns. Used by the data scripts, and by the page when its own copy is old.
const START = Date.UTC(2020, 0, 1);

export function parseCSV(text) {
  const rows = [];
  let row = [],
    cell = '',
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n') {
      row.push(cell.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  const head = rows.shift() ?? [];
  return rows.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const COLUMNS = {
  name: s => s.OBJECT_NAME,
  id: s => +s.NORAD_CAT_ID,
  intl: s => s.OBJECT_ID,
  epoch: s => Math.round(((Date.parse(s.EPOCH + 'Z') - START) / 864e5) * 1e8) / 1e8, // days since 2020
  n: s => +s.MEAN_MOTION,
  e: s => +s.ECCENTRICITY,
  i: s => +s.INCLINATION,
  node: s => +s.RA_OF_ASC_NODE,
  peri: s => +s.ARG_OF_PERICENTER,
  m: s => +s.MEAN_ANOMALY,
  bstar: s => +s.BSTAR,
};
/** Turn CelesTrak's table into columns, which take far less room than a list of objects. */
export function packOrbits(csv) {
  const list = parseCSV(csv),
    columns = Object.fromEntries(Object.entries(COLUMNS).map(([key, read]) => [key, list.map(read)]));
  return { epoch0: new Date(START).toISOString(), count: list.length, ...columns };
}

/** Keep who owns each satellite and when it was launched, from an older copy that knew. */
export function rememberOwners(fresh, old) {
  const at = new Map(old.id.map((id, i) => [id, i])),
    keep = key => fresh.id.map(id => old[key]?.[at.get(id)] ?? '');
  return { ...fresh, owner: keep('owner'), launch: keep('launch'), site: keep('site') };
}

/** One satellite's orbit in the form the orbit library reads. */
export function elementsOf(d, i) {
  const at = Date.parse(d.epoch0) + d.epoch[i] * 864e5;
  return {
    at,
    OBJECT_NAME: d.name[i],
    OBJECT_ID: d.intl[i],
    EPOCH: new Date(at).toISOString().replace('Z', ''),
    MEAN_MOTION: d.n[i],
    ECCENTRICITY: d.e[i],
    INCLINATION: d.i[i],
    RA_OF_ASC_NODE: d.node[i],
    ARG_OF_PERICENTER: d.peri[i],
    MEAN_ANOMALY: d.m[i],
    BSTAR: d.bstar[i],
    NORAD_CAT_ID: d.id[i],
    EPHEMERIS_TYPE: 0,
    CLASSIFICATION_TYPE: 'U',
    ELEMENT_SET_NO: 999,
    REV_AT_EPOCH: 0,
    MEAN_MOTION_DOT: 0,
    MEAN_MOTION_DDOT: 0,
  };
}
