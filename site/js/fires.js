// Fires, as satellites see them by their heat. A day has close to a hundred thousand of them, so they are gathered in cells of a fifth of
// a degree, about 20 km wide, and packed into six bytes each: which cell it is, how much heat comes from it, and how many fires are in it.
const CELL = 0.2,
  WIDE = 360 / CELL;

/** From NASA's list, one line for each spot of heat, to cells. */
export function fireCells(csv) {
  const [head, ...lines] = csv.trim().split('\n'),
    names = head.trim().split(','),
    [lat, lon, frp, sure, date] = ['latitude', 'longitude', 'frp', 'confidence', 'acq_date'].map(name => names.indexOf(name)),
    cells = new Map();
  let count = 0,
    day = '';
  for (const line of lines) {
    const f = line.split(',');
    if (f[sure]?.[0] === 'l' || !(Math.abs(f[lat]) <= 90) || !(Math.abs(f[lon]) <= 180)) continue; // “low” may be sunlight on a roof
    const at = Math.floor((90 - f[lat]) / CELL) * WIDE + (Math.floor((+f[lon] + 180) / CELL) % WIDE),
      cell = cells.get(at) ?? { at, heat: 0, count: 0 };
    cell.heat += +f[frp] || 0;
    cell.count++;
    cells.set(at, cell);
    count++;
    if (f[date] > day) day = f[date];
  }
  return { count, day, cells: [...cells.values()].sort((a, b) => a.at - b.at) };
}
/** The middle of a cell. */
export const placeOf = at => ({ lat: 90 - (Math.floor(at / WIDE) + 0.5) * CELL, lon: ((at % WIDE) + 0.5) * CELL - 180 });

/** Heat is kept in sixteen steps for every doubling, up to a large power station's worth. */
const pack = mw => Math.min(255, Math.max(0, Math.round(16 * Math.log2(1 + mw)))),
  unpack = byte => 2 ** (byte / 16) - 1;
export function packFires(cells) {
  const out = new DataView(new ArrayBuffer(cells.length * 6));
  cells.forEach(({ at, heat, count }, i) => {
    out.setUint32(i * 6, at, true);
    out.setUint8(i * 6 + 4, pack(heat));
    out.setUint8(i * 6 + 5, Math.min(255, count));
  });
  return new Uint8Array(out.buffer);
}
export function unpackFires(buffer) {
  const d = new DataView(buffer);
  return Array.from({ length: d.byteLength / 6 }, (_, i) => {
    const at = d.getUint32(i * 6, true);
    return { ...placeOf(at), heat: unpack(d.getUint8(i * 6 + 4)), count: d.getUint8(i * 6 + 5) };
  });
}
