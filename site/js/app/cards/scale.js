// A drawing of how large something is, next to things that everybody knows.

const at = (x, y, r, high = r) => `M${x - r} ${y}a${r} ${high} 0 1 0 ${2 * r} 0a${r} ${high} 0 1 0 ${-2 * r} 0Z`,
  boxes = (from, step, n, y, wide, high) => Array.from({ length: n }, (_, i) => `M${from + i * step} ${y}h${wide}v${high}h${-wide}Z`).join('');
/**
 * What to compare with: how long and how high it is, in meters, its name, its outline, with the ground at 0 and up being more, and its wheels.
 * The largest are as they look on a map, in km, from Natural Earth (public domain).
 */
const THINGS = [
  { long: 0.22, high: 0.22, name: 'a soccer ball', path: `${at(0.11, 0.11, 0.11)}M.11 .15L.148 .122 .133 .078 .087 .078 .072 .122Z` },
  { long: 0.55, high: 1.75, name: 'a person', path: `${at(0.275, 1.61, 0.135)}M.1 1.4Q.275 1.48 .45 1.4L.53 .82 .44 .8 .39 1.12 .385 0 .29 0 .275 .74 .26 0 .165 0 .16 1.12 .11 .8 .02 .82Z` },
  { long: 4.5, high: 1.45, name: 'a car', path: `M.05 .4L.08 .8Q.4 .98 1.05 1.02L1.65 1.4Q2.4 1.5 3.1 1.4L3.75 1Q4.35 .9 4.45 .7V.4ZM1.42 1.02L1.78 1.29Q2 1.33 2.2 1.33V1.02ZM2.36 1.02V1.33Q2.7 1.33 2.98 1.27L3.36 1.02Z`, wheels: [[0.95, 0.33], [3.55, 0.33]] },
  { long: 12, high: 3.2, name: 'a bus', path: `M.2 .5H11.8Q12 .5 12 .8V2.9Q12 3.2 11.7 3.2H.3Q0 3.2 0 2.9V.8Q0 .5 .2 .5Z${boxes(0.45, 1.6, 7, 1.7, 1.3, 1)}`, wheels: [[2.4, 0.5], [9.4, 0.5]] },
  { long: 37.6, high: 11.8, name: 'an airliner', path: `M0 4.1Q.7 5.9 4.4 6.1H30L37.5 5.6 30.6 2.8Q28.4 2.2 26 2.1H4.4Q1 2.3 0 4.1ZM30.2 6L34.4 11.8H37L35.7 5.8ZM12.6 1.7Q12.6 .6 14.4 .6T17.3 1.7 14.4 2.5 12.6 1.7Z${at(5.4, 0.45, 0.45)}M5.25 .5h.3v1.7h-.3Z${at(19, 0.55, 0.55)}M18.8 .5h.4v1.7h-.4Z${boxes(5.6, 1.15, 20, 4.4, 0.5, 0.6)}` },
  {
    long: 28,
    high: 93,
    name: 'the Statue of Liberty',
    path: 'M0 0H28V9H24V20H20.6L19.6 42H21V47H7V42H8.4L7.4 20H4V9H0ZM9.6 47L10.4 63 10 73 9.1 80.5 8 86.6 7 88.6H9.6L10.2 87 11.4 80.8 12.8 79.7 13 81Q12 82.6 12.8 84.4L11.2 86.4 13.4 85.4 13.6 87.8 14.4 85.6 15.8 87.4 15.6 84.8 17.6 85.4 15.9 83.6Q16.3 82.2 15.4 81L15.6 79.8 18 77.6 19.4 69 18 64 18.8 47ZM7.3 88.8Q6.4 91.2 8.3 93 10.3 91 9.3 88.8Z',
  },
  {
    long: 125,
    high: 330,
    name: 'the Eiffel Tower',
    path: 'M0 0Q20 28 29 57H27V62H33Q40 88 45.5 115H44V120H48Q56 190 58.5 276H57V281H60L61 300 62 330H63L64 300 65 281H68V276H66.5Q69 190 77 120H81V115H79.5Q85 88 92 62H98V57H96Q105 28 125 0H100Q92 42 62.5 43 33 42 25 0ZM46 64L54.5 112H70.5L79 64ZM56 123L61.3 236H63.7L69 123Z',
  },
  {
    long: 140,
    high: 828,
    name: 'the Burj Khalifa',
    path: 'M0 0V70H14V140H24V215H33V290H41V370H48V440H54V512H59V585H63V640H66V700H68.6V828H71.4V700H74V668H77V612H81V548H86V476H92V405H99V330H107V252H116V178H126V104H140V0Z',
  },
  {
    long: 2737,
    high: 227,
    name: 'the Golden Gate Bridge',
    thin: true, // the cables hang between two towers that are 1,280 m apart
    path: 'M0 60V82H2737V60ZM712 0V227H744V0ZM1992 0V227H2024V0ZM385 84Q556 135 728 227 1368 -35 2008 227 2180 135 2351 84V68Q2180 119 2008 205 1368 -53 728 205 556 119 385 68Z',
  },
  { long: 8400, high: 19700, name: 'Manhattan', km: true, path: 'M7 10.8L3.8 4.6 3.8 3.1 3.5 1.6 0 0 .4 3.4 1.2 6.3 6.6 17.1 7.5 19.7 8.3 19.4 8.4 18.1 6.6 14.3 6.5 12.7Z' },
  {
    long: 56400,
    high: 80100,
    name: 'Luxembourg',
    km: true,
    path: 'M28.9 75.1L27.4 67.1 32.1 55.4 42.2 43.5 56.2 39.6 56.4 30 49.4 23.7 50.5 21.9 45.7 13.9 45.3 1.6 34.4 6.4 30.3 6 26.1 1.2 17.7 0 15.3 4.5 9 6.5 5.4 10.7 8.8 13.2 12.3 22.4 9.4 24.9 9.7 30.2 6.5 31 .9 39.7 1.2 46.3 3.1 46.1 0 48.7 7 59.3 11.3 72.5 17.7 80.1 26.5 79.4Z',
  },
  {
    long: 131000,
    high: 149000,
    name: 'the island of Hawaii',
    km: true,
    path: 'M122 73L131 66 124 56 101 42 81 39 58 26 40 0 19 14 15 26 18 50 0 91 24 118 25 123 17 137 19 149 34 148 50 135 67 131 94 115 102 106 102 91 112 91 115 81Z',
  },
  {
    long: 343000,
    high: 219000,
    name: 'Switzerland',
    km: true,
    path: 'M343 115L342 79 323 89 311 79 317 45 302 61 273 53 265 75 252 73 232 0 214 18 217 30 189 46 186 70 162 50 164 34 143 10 121 18 84 8 62 35 63 66 50 70 26 63 25 46 0 34 14 60 12 84 82 167 69 170 77 184 98 176 128 196 198 196 202 203 185 204 198 219 223 203 253 202 281 180 268 137 297 132 317 113 337 130Z',
  },
  {
    long: 959000,
    high: 1153000,
    name: 'Italy',
    km: true,
    path: 'M34 1025L100 1024 145 1083 193 1013 216 1088 280 1058 276 1092 309 1093 310 1129 354 1118 449 1153 467 1110 571 1091 544 1065 583 987 525 1008 447 957 477 919 456 904 464 840 565 764 602 657 655 600 768 582 751 533 918 442 959 385 945 348 906 401 830 419 796 345 850 304 854 263 804 237 763 142 727 150 743 220 774 243 726 378 697 373 658 444 623 433 634 451 599 457 573 508 519 506 407 622 363 634 314 695 281 815 174 860 118 801 72 789 85 832 30 840 32 904 0 934 41 951 14 1009ZM719 182L683 91 703 39 684 0 469 126 493 170 579 146ZM257 431L239 276 194 288 195 259 164 244 128 476 154 461 212 509Z',
  },
];
const size = thing => Math.max(thing.long, thing.high);

/** The outline of a lump of rock, one wide, standing on the ground. */
const LUMP = (() => {
  const points = Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * 2 * Math.PI,
        r = 1 + 0.1 * Math.cos(2 * a + 0.5) + 0.06 * Math.cos(3 * a + 2) + 0.035 * Math.cos(5 * a + 1) + 0.02 * Math.cos(9 * a);
      return [r * Math.cos(a), r * Math.sin(a) * 0.8];
    }),
    [xs, ys] = [points.map(p => p[0]), points.map(p => p[1])],
    [x0, y0] = [Math.min(...xs), Math.min(...ys)],
    long = Math.max(...xs) - x0;
  return {
    high: (Math.max(...ys) - y0) / long,
    path: `M${points.map(([x, y]) => `${((x - x0) / long).toFixed(3)} ${((y - y0) / long).toFixed(3)}`).join('L')}Z`,
    dents: `${at(0.36, 0.42, 0.11, 0.09)}${at(0.62, 0.26, 0.07, 0.055)}${at(0.68, 0.52, 0.05, 0.045)}${at(0.22, 0.25, 0.04, 0.035)}`,
  };
})();

/** Which two of them say the most about something so many meters wide: the one nearest in size, and one that is smaller, unless that would be too small to see. */
export function companions(meters) {
  const off = thing => Math.abs(Math.log(size(thing) / meters)),
    near = THINGS.reduce((a, b) => (off(b) < off(a) ? b : a)),
    i = THINGS.indexOf(near),
    [less, more] = [THINGS[i - 1], THINGS[i + 1]],
    other = more && (!less || (size(less) < meters * 0.12 && size(near) < meters * 1.2)) ? more : less;
  return [near, other].sort((a, b) => size(b) - size(a));
}
/** The outline of a small world as it is in data/small.json, one long, standing on the ground. */
export const outlineOf = line => ({
  high: Math.max(...line.filter((_, i) => i % 2)) / 1000,
  path: `M${line.map(v => v / 1000).join(' ')}Z`,
});
/**
 * A rock that is between `from` and `to` meters wide, next to two things. Returns the drawing, and what is on it in words. Without its `outline`
 * it is a lump like any other.
 */
export function scaleDrawing(from, to = from, outline = LUMP, name = 'The rock') {
  const [W, H] = [320, 132],
    beside = companions(Math.sqrt(from * to)),
    gap = 20,
    parts = [{ long: to, high: to * outline.high }, ...beside],
    scale = Math.min((W - gap * parts.length) / parts.reduce((sum, p) => sum + p.long, 0), (H - 8) / Math.max(...parts.map(p => p.high))),
    whole = parts.reduce((sum, p) => sum + p.long * scale + gap, -gap),
    names = beside.map(p => p.name).join(' and '),
    /** An outline that is `size` meters long if it is one long as drawn. */
    place = (x, size, path, look) => `<path transform="translate(${x.toFixed(1)} ${H - 3}) scale(${(size * scale).toFixed(5)} ${(-size * scale).toFixed(5)})" d="${path}" class="${look}" fill-rule="${look.includes('thin') ? 'nonzero' : 'evenodd'}" vector-effect="non-scaling-stroke"/>`;
  let x = (W - whole) / 2;
  const drawn = parts.map((p, i) => {
    const left = x;
    x += p.long * scale + gap;
    const wheels = grown => (p.wheels ?? []).map(([x, r]) => at(x, r, r * grown)).join('');
    if (i) return place(left, p.km ? 1000 : 1, p.path, p.thin ? 'thing thin' : 'thing') + (p.wheels ? place(left, 1, wheels(1.22), 'gap') + place(left, 1, wheels(0.94), 'thing') : '');
    const inner = left + ((to - from) / 2) * scale;
    return `${to > from * 1.05 ? place(left, to, outline.path, 'most') : ''}${place(inner, from, outline.path, outline.look ?? 'lump')}${outline.dents ? place(inner, from, outline.dents, 'dents') : ''}`;
  });
  return {
    names,
    svg: `<svg class="scale" viewBox="0 0 ${W} ${H}" role="img" aria-label="${name} next to ${names}">${drawn.join('')}<path class="floor" d="M0 ${H - 2.5}H${W}"/></svg>`,
  };
}

/** Round things to compare with, by how wide they are, in km. Those with a `path` are ways around the Sun. */
const ROUND = [
  { wide: 4.27e-5, name: 'a golf ball' },
  { wide: 1.3927e6, name: 'the Sun' },
  { wide: 1.158e8, name: 'the path of Mercury', path: true },
  { wide: 2.992e8, name: 'the path of the Earth', path: true },
  { wide: 1.557e9, name: 'the path of Jupiter', path: true },
  { wide: 8.99e9, name: 'the path of Neptune', path: true },
];
/** Something round that is so many km wide, next to one or two of those: the next larger one and the next smaller one, as far as they can be seen beside it. */
export function circlesDrawing(km, name) {
  const [W, H, gap] = [320, 132, 24],
    less = ROUND.findLast(t => t.wide < km && t.wide > km / 120),
    more = ROUND.find(t => t.wide >= km && t.wide < km * 120),
    beside = [less, more].filter(Boolean),
    all = [{ wide: km, hole: true }, ...beside.sort((a, b) => a.wide - b.wide)],
    scale = Math.min((H - 6) / Math.max(...all.map(t => t.wide)), (W - gap * (all.length - 1) - 6) / all.reduce((sum, t) => sum + t.wide, 0)),
    whole = all.reduce((sum, t) => sum + t.wide * scale + gap, -gap),
    names = beside.map(t => t.name).join(' and ');
  let x = (W - whole) / 2;
  const drawn = all.map(({ wide, hole, path }) => {
    const r = Math.max((wide * scale) / 2, 0.9),
      at = x + (wide * scale) / 2;
    x += wide * scale + gap;
    return `<circle cx="${at.toFixed(1)}" cy="${H / 2}" r="${r.toFixed(1)}" class="${hole ? 'hole' : path ? 'path' : 'thing'}"${path && r < 9 ? ' style="stroke-dasharray:none"' : ''}/>`;
  });
  return { names, svg: `<svg class="scale" viewBox="0 0 ${W} ${H}" role="img" aria-label="${name} next to ${names}">${drawn.join('')}</svg>` };
}
