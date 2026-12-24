// Space news: what agencies, observatories and newsrooms write, tidied up for this page. Headlines and first sentences stay as they made them,
// and every story keeps its source and its address. The same code runs in the job that collects stories every three hours (see
// tools/sources/news.mjs) and in the browser, which asks for the newest ones itself.
// https://api.spaceflightnewsapi.net/v4/docs/
import { fold } from './place.js';
import { HIDDEN } from './words.js';

const DAY = 864e5,
  API = 'https://api.spaceflightnewsapi.net/v4/articles/';
/** The newest stories of the Spaceflight News API: so many, but at most 500, or all since a time. */
export const newsUrl = (most, since) => `${API}?ordering=-published_at&limit=${most}${since ? `&published_at_gte=${encodeURIComponent(new Date(since).toISOString())}` : ''}`;
/** A single one of them, however old it is. */
export const storyUrl = id => `${API}${encodeURIComponent(id)}/`;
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
/** Some headlines come all in capitals. The way the others are written, they are easier to read. */
const LOUD = new Set('NASA ESA ISS SLS JAXA ISRO CNSA NOAA FAA FCC GAO DOD USSF NRO EU UK US USA UAE UN SPACEX ULA AI II III IV VI'.split(' ')),
  BRANDS = { SPACEX: 'SpaceX' },
  SMALL = new Set('a an and as at by for from in into of on or the to with'.split(' '));
const calm = title =>
  /\p{Ll}/u.test(title) || !/\p{Lu}{4}/u.test(title)
    ? title
    : title.replace(/[\p{L}’]+/gu, (word, i) => (LOUD.has(word) ? (BRANDS[word] ?? word) : i && SMALL.has(word.toLowerCase()) ? word.toLowerCase() : word[0] + word.slice(1).toLowerCase()));
/** A headline as we show it: what stands for the Astronomy Picture of the Day and its date becomes words. */
const headline = title => calm(lineOf(title)).replace(/^APOD: \d{4} \p{L}+ \d+ ?[–—-] ?/u, 'Picture of the day: ');
/** Letters and digits only, to see whether two lines are the same. */
const bones = text => fold(text).replace(/[^\p{L}\p{N}]+/gu, '');

const DATELINE = /^[A-Z][A-Z.’ -]{2,28}(?:, [A-Z][\w.’ ]{1,18})?(?: \([A-Z]{2,12}\))? ?(?:—|–|--) ?(?=\S)/, // "TAMPA, Fla. — "
  WRITTEN = /^Written by (\p{Lu}[\p{L}.’-]+(?: \p{Lu}[\p{L}.’-]+){1,3}),.*?(?:planning date: \p{L}+, \p{L}+ \d+, \d{4}|$) ?/u, // on the blogs of the rovers
  ENDS = /[.!?][”’")\]]*(?= ["“‘(]?[\p{Lu}\d])/gu,
  // What ends in a dot but no sentence does.
  SHORT = /(?:^|[\s(“‘])(?:\p{Lu}|U\.S|U\.K|E\.U|a\.m|p\.m|Dr|Mr|Ms|Mrs|Prof|St|Mt|Ft|No|Nos|Inc|Corp|Co|Ltd|vs|Jr|Sr|Gen|Lt|Col|Sgt|Capt|Maj|Adm|Sen|Rep|Gov|Fla|Calif|Ala|Va|Md|Jan|Feb|Aug|Sept|Oct|Nov|Dec|approx|ca|cf|e\.g|i\.e|etc|al)\.$/u;
/** The first sentences of a story as it has them itself, as many as there is room for. Empty if there is nothing in it but the headline. */
export function teaserOf(text, title, most = 280) {
  const line = lineOf(text)
    .replace(/ ?The post .{3,300} (?:appeared first|first appeared) on .{2,80}$/, '')
    .replace(/ ?(?:Continue reading|Read more|Read full (?:article|story))\b.{0,200}$/, '')
    .replace(/ ?(?:Image )?[Cc]redits?: .{2,80}$/, '')
    .replace(/ ?(?:\[ ?(?:…|\.{3}) ?\]|\.{3})$/, '…')
    .replace(DATELINE, '')
    .replace(WRITTEN, '')
    .trim();
  if (/^APOD\b/.test(line)) return ''; // what is around the picture of the day, and not about it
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
  const s = { id: String(id ?? ''), title: upTo(headline(title), 220), url: plainUrl(url), from: lineOf(from), at: Date.parse(at) };
  if (!/^[\w-]{1,80}$/.test(s.id) || s.title.length < 8 || !s.url || !s.from || !(s.at > 0)) return null;
  const more = { by: writers(by, s.from) || (lineOf(text).match(WRITTEN)?.[1] ?? ''), text: teaserOf(text, s.title), launches, events, top: !!top };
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
/** Pages of NASA for those who work there, study there or want to be paid for something, and pages behind a password. */
const INSIDE = /\/niac\/(?!.*announces)|\/svs\/eic-|\/prizes-challenges|\/small-spacecraft-technology-program\/|\/armd\/.*-data\/?$|contractor-to-civil-servant|\binterns\b|^Protected: |\bPhase II?: /i,
  /** Some companies write about themselves in magazines. Then there is no person's name under it. */
  COMPANY = /\b(?:Inc|Corp|Ltd|LLC|GmbH|Group|Systems|Technolog\w+|Electronics|Industries|Aerospace|Space|Satellites?|Communications|Solutions|Networks?|Defen[cs]e|University|Institute|Labs?|Partners|Agency)\b/,
  isAd = ({ from, by, title }) => from === 'SpaceNews' && !!by && (!/ /.test(by) || COMPANY.test(by) || bones(title).startsWith(bones(by.split(' ')[0])));
export const isNews = s => !OFF.test(s.title) && !INSIDE.test(s.title) && !INSIDE.test(s.url) && !isAd(s);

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

/* ---------- What it is about ---------- */

const LETTER = '[\\p{L}\\p{N}]',
  whole = words => new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${words})(?!${LETTER})`, 'u'),
  blank = text => ' '.repeat(text.length),
  /** "A Mars-sized world" is not Mars. */
  LIKE = /\p{Lu}\p{L}+-(?:[Ss]ized?|[Ll]ike|[Mm]ass(?:ive)?|[Aa]nalogs?)(?!\p{L})/gu,
  /** What is only told further down counts less than what is in the headline, unless that only names a telescope, a spaceport or a topic. */
  further = rank => (rank < 3 ? 2.6 + rank / 10 : rank < 4 ? 4.2 : rank + 1.5);
/** Entries of catalogs, such as "NGC 1365" or "M87". A letter M and a number can be many things, so those need a word next to them that says so. */
const ENTRY = /(?:^|[^\p{L}\p{N}])(NGC|IC|LBN|LDN|PGC|UGC|Messier|M)[ -]?(\d{1,6})(?![\p{L}\p{N}])/gu,
  AMONG_STARS = /galax|nebula|cluster|messier|black hole/i,
  /** Another one than that of the same name: the Northern Coalsack is not the Coalsack. */
  OTHERS = 'Northern|Southern|Little|Baby|Blue|Mini|Giant|New|Second|Another';
/** What is far out there, by its names and numbers: rows of data/objects.json, [name, id, type, ra, dec, …]. */
function objectsBy(rows) {
  const byId = new Map(),
    byName = new Map();
  for (const [name, id, , ra, dec] of rows) {
    const plain = name.replace(/ \(.*\)$/, ''),
      common = / (?:Nebula|Galaxy|Cluster|Cloud|Group|Quintet|Quartet)$|^(?:Pleiades|Hyades)$/.test(plain) && !/^The /.test(plain),
      thing = { rank: 2, to: `sky/${ra}/${dec}/${encodeURIComponent(name)}`, name: common ? `the ${plain}` : plain.replace(/^The /, 'the ') };
    if (id) byId.set(id, thing);
    if (/ /.test(plain) && !/^(?:M|NGC|IC) ?\d/.test(plain)) byName.set(plain, thing);
    else if (['Pleiades', 'Hyades'].includes(plain)) byName.set(plain, thing);
    else if (['Whirlpool', 'Pinwheel', 'Sombrero', 'Triangulum', 'Antennae'].includes(plain)) byName.set(`${plain} Galaxy`, { ...thing, name: `the ${plain} Galaxy` });
  }
  const names = [...byName.keys()].sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return { byId, byName, names: names.length ? new RegExp(`(?:^|[^\\p{L}\\p{N}])((?:${OTHERS}) )?(${names.join('|')})(?!${LETTER})`, 'gu') : null };
}
/** The objects in a text, each with where in the text it is. */
function* objectsIn(text, { byId, byName, names }) {
  for (const { index, 1: list, 2: n } of text.matchAll(ENTRY)) {
    const thing = byId.get(/^M/.test(list) ? `M${+n}` : `${list} ${+n}`);
    if (thing && (list !== 'M' || AMONG_STARS.test(text))) yield [thing, index];
  }
  if (names) for (const { index, 1: other, 2: name } of text.matchAll(names)) if (!other) yield [byName.get(name), index];
}

/**
 * Something that tells what a story is about, as { to, name }: an address in Afar, and what is there. `about` are the texts in about/news.js, and
 * the rest are the lists that the site has anyway: objects, photos and launches, which can come later.
 */
export function guide({ SUBJECTS, MISSIONS }, { objects = [], photos = [], launches = [] } = {}) {
  const all = SUBJECTS.map(([rank, to, name, words, others, onlyInTitle]) => ({ rank, to, name, is: whole(words), others: others && new RegExp(whole(others).source, 'gu'), onlyInTitle })),
    byAddress = new Map([...all].reverse().map(s => [s.to, s])),
    things = objectsBy(objects),
    flights = new Map(launches.map(l => [l.id, l])),
    pictures = photos.filter(p => p.ra !== undefined),
    titled = pictures.map(p => [bones(p.title.replace(/\(.*\)$/, '')), p]).filter(([t]) => t.length > 17);
  const found = (words, inTitle) => {
    const text = words.replace(LIKE, blank),
      rankOf = inTitle ? rank => rank : further,
      list = [];
    for (const s of all) {
      if (s.onlyInTitle && !inTitle) continue;
      const at = (s.others ? text.replace(s.others, blank) : text).search(s.is);
      if (at >= 0) list.push([rankOf(s.rank), at, s]);
    }
    for (const [thing, at] of objectsIn(text, things)) list.push([rankOf(thing.rank), at, thing]);
    return list;
  };
  return story => {
    // Those who made a picture write about that picture.
    const own = /^ESA\/(Webb|Hubble)$/.exec(story.from)?.[1],
      tel = own && own[0].toLowerCase(),
      bare = bones(story.title),
      picture = (own && pictures.find(p => p.tel === tel && p.id.startsWith(story.id))) || titled.find(([t]) => bare.includes(t))?.[1];
    if (picture) return { to: `photo/${picture.tel}/${picture.id}`, name: `“${picture.title}”, a photo from ESA/${picture.tel === 'w' ? 'Webb' : 'Hubble'}` };
    const list = [...found(story.title, true), ...found(story.text ?? '', false)],
      flight = story.launches?.length === 1 && flights.get(story.launches[0]),
      mission = byAddress.get(MISSIONS[/\/missions\/([\w-]+)\//.exec(story.url)?.[1]]);
    if (flight) list.push([1.5, 0, { to: `launch/${flight.slug}`, name: 'the launch', flight }]);
    if (mission) list.push([Math.max(2.2, mission.rank), 999, mission]);
    if (!list.length) return null;
    const [[, , { to, name, flight: linked }]] = list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return { to, name, ...(linked && { flight: linked }) };
  };
}

/** A craft has a page of its own, and one up close. An asteroid has up to three. */
const KIN = { satellite: 'craft', close: 'craft', small: 'asteroid', asteroids: 'asteroid', passing: 'asteroid' };
/** What a page is about, however it is opened: one word for its address and for all others that lead to the same thing. */
export function kinOf(address) {
  const [kind, ...rest] = address.split('/').map(part => decodeURIComponent(part));
  if (!rest.length) return kind;
  if (kind === 'sky') return `sky/${rest.at(-1)}`.toLowerCase();
  return [KIN[kind] ?? kind, ...rest.slice(0, ['ground', 'photo'].includes(kind) ? 2 : 1)].join('/').toLowerCase();
}
/**
 * The stories about what a page shows, by the address of that page. A launch also has those that name it, and a rocket those about its `flights`.
 * What is about nothing that we have leads to the satellites, so there it says nothing.
 */
export function storiesOn(address, stories, { launch, flights = [] } = {}) {
  if (!address) return [];
  const all = new Set([address, ...flights.map(l => `launch/${l.slug}`)].map(kinOf));
  return stories.filter(s => (s.to && all.has(kinOf(s.to))) || (launch && s.launches?.includes(launch.id)));
}

/* ---------- What matters most ---------- */

const HOUR = 36e5,
  /** Rockets, stars or satellites in general: stories about them have not much to do with each other. */
  general = ({ SUBJECTS }) => new Set(SUBJECTS.filter(([rank, to]) => rank >= 4.5 && !to.startsWith('close/')).map(([, to]) => to));
/** Stories about the same thing, by the address of that thing. How much they weigh depends on how many sources there are, and how new they are. */
function heaps(stories, now, about, most = 4 * DAY) {
  const vague = general(about),
    all = new Map();
  for (const s of stories) if (s.to !== undefined && !vague.has(s.to) && s.at > now - most) all.set(s.to, [...(all.get(s.to) ?? []), s]);
  return [...all.values()]
    .map(list => {
      const newest = new Map();
      for (const s of list) newest.set(s.from, Math.max(newest.get(s.from) ?? 0, s.at));
      return { list, from: [...newest.keys()], weight: [...newest.values()].reduce((sum, at) => sum + 0.5 ** ((now - at) / (30 * HOUR)), 0) };
    })
    .sort((a, b) => b.weight - a.weight);
}
/** What several of them write about these days: [{ story, from }], the newest story about it and the names of all who have one. What most do comes first. */
export const talked = (stories, now, about, most = 3) =>
  heaps(stories, now, about)
    .filter(h => h.from.length > 1)
    .slice(0, most)
    .map(({ list, from }) => ({ story: list[0], from }));
/** The first of those. If everyone writes about something else, it is just the newest story. Null if there is none. */
export const topOf = (stories, now, about) => talked(stories, now, about, 1)[0] ?? (stories.length ? { story: stories[0], from: [stories[0].from] } : null);
/** What else there is about the same thing, the newest first. Nothing, if that is only a topic. */
export const othersOn = (story, stories, about) => (story.to === undefined || general(about).has(story.to) ? [] : stories.filter(s => s.to === story.to && s.id !== story.id));
/** One story after another, for whoever wants to lean back: no place comes twice, and what many write about comes first. */
export function playlist(stories, now, about, most = 12) {
  const first = heaps(stories, now, about).map(h => h.list[0]),
    vague = general(about),
    seen = new Set(),
    others = stories.filter(({ at, to = '' }) => at > now - 3 * DAY && vague.has(to) && !seen.has(to) && seen.add(to));
  return [...first, ...others].slice(0, most);
}
