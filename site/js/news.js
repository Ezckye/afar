// Space news: what agencies, observatories and newsrooms write, tidied up for this page. Headlines and first sentences stay as they made them,
// and every story keeps its source and its address. The same code runs in the job that collects stories four times a day (see
// tools/sources/news.mjs) and in the browser, which asks for the newest ones itself.
// https://api.spaceflightnewsapi.net/v4/docs/
import { fold } from './place.js';
import { HIDDEN } from './words.js';

const DAY = 864e5,
  API = 'https://api.spaceflightnewsapi.net/v4/articles/';
/** The newest stories of the Spaceflight News API: so many, but at most 500, or all since a time. */
export const newsUrl = (most, since) => `${API}?ordering=-published_at&limit=${most}${since ? `&published_at_gte=${encodeURIComponent(new Date(since).toISOString())}` : ''}`;
/** Those who are not in there have feeds of their own. Browsers may not read them, so only the job does. Observatories write seldom, so theirs stay longer. */
export const FEEDS = [
  { from: 'Universe Today', url: 'https://www.universetoday.com/feed/', days: 10 },
  { from: 'ESO', url: 'https://feeds.feedburner.com/EsoTopNews', days: 120 },
  { from: 'ESA/Webb', url: 'https://feeds.feedburner.com/esawebb/news/', days: 120 },
  { from: 'ESA/Hubble', url: 'https://feeds.feedburner.com/esahubble/news', days: 120 },
];
/** For how many days all others stay. */
export const KEPT = 10;

/* ---------- Words ---------- */

const NAMED = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ', shy: '', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»',
    deg: '°', times: '×', plusmn: '±', micro: 'µ', middot: '·', bull: '•', trade: '™', reg: '®', copy: '©', eacute: 'é', egrave: 'è', ecirc: 'ê', aacute: 'á', agrave: 'à', acirc: 'â', auml: 'ä', aring: 'å', aelig: 'æ', ccedil: 'ç',
    iacute: 'í', icirc: 'î', ntilde: 'ñ', oacute: 'ó', ocirc: 'ô', ouml: 'ö', oslash: 'ø', uacute: 'ú', ucirc: 'û', uuml: 'ü', szlig: 'ß',
  },
  decode = text =>
    text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,8}));/gi, (all, dec, hex, name) => {
      if (name) return NAMED[name] ?? NAMED[name.toLowerCase()] ?? all;
      const code = dec ? +dec : parseInt(hex, 16);
      return code > 31 && code < 0x110000 && !(code > 0xd7ff && code < 0xe000) ? String.fromCodePoint(code) : ' ';
    });
/** Quotation marks the way they are printed. Headlines come with all kinds of them. */
const printed = text =>
  text
    .replace(/(^|[\s([{—–-])"(?=\S)/g, '$1“')
    .replace(/"/g, '”')
    .replace(/(^|[\s([{“—–-])'(?=\S)/g, '$1‘')
    .replace(/'/g, '’');
/** What a feed has written, as one line of nothing but words: no markup, no pictures, and no letters that nobody sees. */
export function lineOf(text) {
  const bare = decode(String(text ?? '').slice(0, 3e4).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'))
    .replace(/<(script|style|figure|figcaption|table)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<\/?(?:p|div|br|li|ul|ol|h\d|img|hr|blockquote)\b[^<>]*>/gi, ' ')
    .replace(/<\/?[a-z!][^<>]*>/gi, '');
  return printed(
    decode(bare)
      .replace(HIDDEN, '')
      .replace(/(?![©®™])\p{Extended_Pictographic}/gu, '')
      .replace(/\s+/g, ' ')
      .trim(),
  );
}
/** As much of it as there is room for, up to the end of a word. */
const upTo = (text, most) => (text.length <= most ? text : `${text.slice(0, most - 1).replace(/[\s,;:–—-]+\S*$/, '')}…`);
/** Letters and digits only, to see whether two lines are the same. */
const bones = text => fold(text).replace(/[^\p{L}\p{N}]+/gu, '');

const DATELINE = /^[A-Z][A-Z.’ -]{2,28}(?:, [A-Z][\w.’ ]{1,18})?(?: \([A-Z]{2,12}\))? ?(?:—|–|--) ?(?=\S)/, // "TAMPA, Fla. — "
  ENDS = /[.!?][”’")\]]*(?= ["“‘(]?[\p{Lu}\d])/gu,
  // What ends in a dot but no sentence does.
  SHORT = /(?:^|[\s(“‘])(?:\p{Lu}|U\.S|U\.K|E\.U|a\.m|p\.m|Dr|Mr|Ms|Mrs|Prof|St|Mt|Ft|No|Nos|Inc|Corp|Co|Ltd|vs|Jr|Sr|Gen|Lt|Col|Sgt|Capt|Maj|Adm|Sen|Rep|Gov|Fla|Calif|Ala|Va|Md|Jan|Feb|Aug|Sept|Oct|Nov|Dec|approx|ca|cf|e\.g|i\.e|etc|al)\.$/u;
/** The first sentences of a story as it has them itself, as many as there is room for. Empty if there is nothing in it but the headline. */
export function teaserOf(text, title, most = 280) {
  const line = lineOf(text)
    .replace(/ ?The post .{3,300} (?:appeared first|first appeared) on .{2,80}$/, '')
    .replace(/ ?(?:Continue reading|Read more|Read full (?:article|story))\b.{0,200}$/, '')
    .replace(/ ?(?:\[ ?(?:…|\.{3}) ?\]|\.{3})$/, '…')
    .replace(DATELINE, '')
    .trim();
  const [own, head] = [line, title].map(bones);
  if (own.length < 24 || own === head || (own.startsWith(head) && own.length < head.length + 24)) return '';
  if (line.length <= most) return line;
  let end = 0;
  for (const { index, 0: mark } of line.matchAll(ENDS)) {
    if (index + mark.length > most) break;
    if (!SHORT.test(line.slice(0, index + 1))) end = index + mark.length;
  }
  return end >= 70 ? line.slice(0, end) : upTo(line, most);
}

/** An address on the web without what it says about its reader, or null if it is none. */
export function plainUrl(text) {
  try {
    const url = new URL(decode(String(text ?? '').trim()));
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null;
    for (const name of [...url.searchParams.keys()]) if (/^(utm_|fbclid|gclid|mc_|cmpid|ref$)/i.test(name)) url.searchParams.delete(name);
    url.protocol = 'https:';
    return url.href;
  } catch {
    return null;
  }
}
/** Who wrote it, if it says so: "Jeff Foust", or "Jeff Foust and Sandra Erwin". An address or the name of the source again is of no use. */
function writers(names, from) {
  const good = names
    .map(lineOf)
    .map(name => name.replace(/^by /i, '').replace(/ ?\(?\S+@\S+\)? ?/g, '').replace(/^\((.+)\)$/, '$1').trim())
    .filter(name => /^\p{Lu}[^@/]{2,48}$/u.test(name) && !/\b(?:editor|admin|staff|team|newsroom|press office|contributor|unknown)\b/i.test(name) && !bones(from).includes(bones(name)) && !bones(name).includes(bones(from)));
  return good.length > 2 ? `${good[0]} and others` : good.join(' and ');
}

/* ---------- Stories ---------- */

/**
 * One story: { id, title, url, from, at, by, text, launches, events, top }. `from` is its source, `by` who wrote it, `text` its first sentences,
 * and `launches` and `events` are numbers of the launch library. Null if it lacks something that we can't do without.
 */
function storyOf({ id, title, url, from, at, by = [], text, launches = [], events = [], top }) {
  const s = { id: String(id ?? ''), title: upTo(lineOf(title), 220), url: plainUrl(url), from: lineOf(from), at: Date.parse(at) };
  if (!/^[\w-]{1,80}$/.test(s.id) || s.title.length < 8 || !s.url || !s.from || !(s.at > 0)) return null;
  const more = { by: writers(by, s.from), text: teaserOf(text, s.title), launches, events, top: !!top };
  for (const [key, value] of Object.entries(more)) if (value && value.length !== 0) s[key] = value;
  return s;
}
/** What the Spaceflight News API answers. */
export const fromApi = answer =>
  (answer?.results ?? [])
    .map(r => storyOf({ id: r.id, title: r.title, url: r.url, from: r.news_site, at: r.published_at, by: (r.authors ?? []).map(a => a.name), text: r.summary, launches: (r.launches ?? []).map(l => l.launch_id), events: (r.events ?? []).map(e => e.event_id), top: r.featured }))
    .filter(Boolean);
/** A feed of the kind that observatories and blogs have, in RSS. `from` is whose it is. */
export function fromFeed(xml, from) {
  const inside = (item, name) => item.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`))?.[1],
    page = item => decode((inside(item, 'link') ?? inside(item, 'guid') ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/, '$1').trim());
  return [...String(xml).matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)]
    .map(([, item]) =>
      storyOf({
        id: (page(item).split(/[?#]/)[0].split('/').filter(Boolean).pop() ?? '').toLowerCase().replace(/[^a-z\d-]+/g, '-').slice(0, 80),
        title: lineOf(inside(item, 'title')).replace(/^(?:Science|Photo|Organisation|Announcement|Image) Release: /, ''),
        url: page(item),
        from,
        at: inside(item, 'pubDate'),
        by: [inside(item, 'dc:creator') ?? inside(item, 'author') ?? ''],
        text: inside(item, 'description'),
      }),
    )
    .filter(Boolean);
}

/** Shopping, films and games are in the same feeds, but they are not what somebody comes here for. */
const OFF =
  /\d% off\b|\bsave (?:up to )?[$£]|\bfor (?:under|just|only) [$£]|\b(?:black friday|cyber monday|prime day|lego|star wars|star trek|doctor who|sci-?fi|science fiction|trailer|video ?games?|netflix|hulu|paramount\+|disney\+|box office|star projectors?|binoculars)\b|\bbest (?:\w+ ){0,2}(?:telescopes?|cameras?|gifts?|deals?|movies?|books?|games?)\b|\bdeals?\b.*\b(?:telescopes?|cameras?|drones?)\b|\b(?:telescopes?|cameras?|drones?)\b.*\bdeals?\b/i;
export const isNews = s => !OFF.test(s.title);

/** Several lists as one, newest first. A story that is in two of them stays as it is in the first. Of two with the same headline, the one that came out first stays. */
export function merge(...lists) {
  const place = url => url.replace(/^https:\/\/(?:www\.)?/, '').replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase(),
    seen = new Set(),
    all = [];
  for (const s of lists.flat()) {
    const marks = [`#${s.id}`, place(s.url)];
    if (marks.some(m => seen.has(m))) continue;
    for (const m of marks) seen.add(m);
    all.push(s);
  }
  const first = new Map();
  for (const s of all.sort((a, b) => a.at - b.at)) if (!first.has(bones(s.title))) first.set(bones(s.title), s);
  return [...first.values()].reverse();
}
/** Those that are still news. Whoever writes about once a month stays longer. */
export const recent = (stories, now) => {
  const long = new Map(FEEDS.map(f => [f.from, f.days]));
  return stories.filter(s => s.at < now + DAY / 4 && s.at > now - (long.get(s.from) ?? KEPT) * DAY);
};
/** What a source has sent earlier and is too old for its list by now stays. What it has taken back since does not. If it sends nothing at all, everything stays. */
export function carriedOn(old, fresh) {
  const since = fresh.length ? Math.min(...fresh.map(s => s.at)) : Infinity;
  return old.filter(s => s.at < since);
}
