// Volcanoes: what the Smithsonian's lists and weekly reports say about them.

/**
 * What tools/make-volcanoes.py packed, a row for each: how `high` it is in meters, or how deep under the sea with a minus, the year it `last`
 * erupted, and the `largest` eruption that we know of, on a scale to 8, with its year. Years before Christ are negative.
 */
export const volcanoesFrom = ({ volcanoes }) =>
  volcanoes.map(([number, name, where, lat, lon, high, form, last, largest, largestIn]) => ({ number, name, where, lat, lon, high, form, last, largest, largestIn }));

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '’', nbsp: ' ', deg: '°', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: ', ' },
  decode = s => s.replace(/&(#x?)?(\w+);/g, (all, code, name) => (code ? String.fromCodePoint(parseInt(name, code === '#' ? 10 : 16)) : (NAMED[name] ?? all)));
/** The feed holds web pages inside its own markup, and has lost a few apostrophes on the way. */
const plain = s =>
  decode(decode(s.replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, '')).replace(/<[^>]+>/g, ' '))
    .replace(/(\p{L})[?\ufffd'`](?=\p{L})/gu, '$1’')
    .replace(/\s+/g, ' ')
    .trim();
/** Whole sentences, as many as fit in so many letters, and at least one. */
export function beginning(text, most) {
  let out = '';
  for (const sentence of text.replace(/([a-z0-9)’”][a-z0-9)’”%][.])\s+(?=[A-Z])/g, '$1\n').split('\n')) {
    if (out && out.length + sentence.length > most) break;
    out = `${out} ${sentence}`.trim();
  }
  return out;
}

/** When that was, in a sentence: “in 1707”, “around the year 850” or “about 7,700 years ago”. */
export function yearWords(year, now = new Date().getUTCFullYear()) {
  if (year > 1500) return `in ${year}`;
  if (year > 100) return `around the year ${year}`;
  const ago = now - year,
    step = ago > 1000 ? 100 : 10;
  return `about ${(Math.round(ago / step) * step).toLocaleString('en')} years ago`;
}

/** The Smithsonian's weekly report: which volcanoes did something, and what. `until` is the last day of that week. */
export function reportFrom(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].flatMap(([, item]) => {
    const part = tag => plain(item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1] ?? ''),
      number = +(`${part('guid')} ${part('link')}`.match(/vn[_=](\d+)/)?.[1] ?? 0),
      [, name, day, news = ''] = part('title').match(/^(.*?) \([^)]*\) - Report for .*?-\s*(\d+ \w+ \d{4})(?: - (.*))?$/) ?? [],
      text = beginning(part('description'), 420);
    return number && name && text ? [{ number, name, until: Date.parse(`${day} UTC`), fresh: /new/i.test(news), quiet: /unrest/i.test(news), text }] : [];
  });
}
