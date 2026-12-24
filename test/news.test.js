// Space news: what the sources send becomes headlines that can be read, every one of them with its source, and leads to the thing it is about.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newsUrl, FEEDS, KEPT, fromApi, fromFeed, isNews, merge, recent, carriedOn, lineOf, teaserOf, plainUrl } from '../site/js/news.js';

const DAY = 864e5,
  now = Date.parse('2026-12-24T12:00:00Z'),
  ago = days => new Date(now - days * DAY).toISOString();
/** A story the way the API sends it. Names of fields: https://api.spaceflightnewsapi.net/v4/docs/ */
const sent = more => ({
  id: 34512,
  title: 'NASA orders emergency spacewalks to replace space station cooling system pump',
  authors: [{ name: 'Jeff Foust', socials: null }],
  url: 'https://spacenews.com/nasa-orders-emergency-spacewalks/',
  image_url: 'https://spacenews.com/picture.jpg',
  news_site: 'SpaceNews',
  summary: '<p>Two astronauts will go out on Saturday. A third walk is held in reserve.</p>\n<p>The post <a href="https://spacenews.com/x">NASA orders emergency spacewalks</a> appeared first on <a href="https://spacenews.com">SpaceNews</a>.</p>',
  published_at: ago(0.2),
  updated_at: ago(0.1),
  featured: false,
  launches: [],
  events: [],
  ...more,
});

test('stories are asked for newest first, and never more than the API gives at once', () => {
  const url = new URL(newsUrl(300, now - 10 * DAY));
  assert.equal(url.origin + url.pathname, 'https://api.spaceflightnewsapi.net/v4/articles/');
  assert.equal(url.searchParams.get('ordering'), '-published_at');
  assert.equal(url.searchParams.get('limit'), '300');
  assert.equal(url.searchParams.get('published_at_gte'), '2026-12-14T12:00:00.000Z');
  assert.ok(!newsUrl(40).includes('gte'));
});

test('a story keeps its headline, its source, its writer, its address and its first sentences', () => {
  const [s] = fromApi({ results: [sent()] });
  assert.deepEqual(s, {
    id: '34512',
    title: 'NASA orders emergency spacewalks to replace space station cooling system pump',
    url: 'https://spacenews.com/nasa-orders-emergency-spacewalks/',
    from: 'SpaceNews',
    at: now - 0.2 * DAY,
    by: 'Jeff Foust',
    text: 'Two astronauts will go out on Saturday. A third walk is held in reserve.',
  });
  const [l] = fromApi({ results: [sent({ launches: [{ launch_id: '7bf22b01-938a-4b64-ad1e-d3f372f78a34', provider: 'Launch Library 2' }], events: [{ event_id: 1211, provider: 'Launch Library 2' }], featured: true })] });
  assert.deepEqual([l.launches, l.events, l.top], [['7bf22b01-938a-4b64-ad1e-d3f372f78a34'], [1211], true]);
});

test('without a headline, a source, a time or an address it is no story', () => {
  for (const broken of [{ title: '' }, { title: null }, { news_site: '' }, { published_at: null }, { published_at: 'soon' }, { url: '' }, { url: 'javascript:alert(1)' }, { url: 'data:text/html,hi' }, { url: 'https://somebody:secret@spacenews.com/x' }, { id: null }])
    assert.deepEqual(fromApi({ results: [sent(broken)] }), [], JSON.stringify(broken));
  for (const nothing of [null, undefined, {}, { results: null }]) assert.deepEqual(fromApi(nothing), []);
});

test('text from other people is nothing but words here', () => {
  assert.equal(lineOf('<b>Webb</b> &amp; Hubble<script>alert(1)</script> look\n at <img src=x onerror=alert(1)> it'), 'Webb & Hubble look at it');
  assert.equal(lineOf('&lt;img src=x onerror=alert(1)&gt;Feeds pack their markup once'), 'Feeds pack their markup once');
  assert.equal(lineOf('What is packed twice, such as &amp;lt;b&amp;gt;, is meant to be read'), 'What is packed twice, such as <b>, is meant to be read');
  assert.equal(lineOf('\u202Edesrever\u200B 🚀 Falcon 9™ is up ⭐'), 'desrever Falcon 9™ is up');
  assert.equal(lineOf(`"Super" long night's 'Yule Moon' rounds out '26`), '“Super” long night’s ‘Yule Moon’ rounds out ‘26');
  assert.equal(lineOf('Caf&eacute; &#8211; &#x2019;tis &nbsp; fine &bogus; &#0;'), 'Café – ’tis fine &bogus;');
  assert.equal(lineOf('<![CDATA[A &amp;amp; B]]>'), 'A & B');
  assert.equal(lineOf(null), '');
  assert.equal(lineOf('<p>One.</p><p>Two.</p>'), 'One. Two.');
});

test('the first sentences end where a sentence ends', () => {
  const title = 'Rocket goes up';
  assert.equal(teaserOf('CAPE CANAVERAL, Fla. — The U.S. Space Force has a new satellite. It weighs 4 tons.', title), 'The U.S. Space Force has a new satellite. It weighs 4 tons.');
  assert.equal(teaserOf('WASHINGTON — Congress has agreed on a budget for the agency.', title), 'Congress has agreed on a budget for the agency.');
  const long = 'A capsule with four people inside has come back from the Moon after ten days. Dr. Smith of the U.S. Navy was the first to see its three parachutes open above the sea, and called it a sight that nobody there would forget. ' + 'It will be on show in a museum from next year on, after engineers have looked at every one of its tiles for damage. '.repeat(3);
  assert.equal(teaserOf(long, title), 'A capsule with four people inside has come back from the Moon after ten days. Dr. Smith of the U.S. Navy was the first to see its three parachutes open above the sea, and called it a sight that nobody there would forget.');
  const endless = teaserOf('word '.repeat(200), title);
  assert.ok(endless.length <= 280 && endless.endsWith('word…'), endless);
  assert.equal(teaserOf('It has begun, and nobody knows where it will end […]', title), 'It has begun, and nobody knows where it will end…');
  assert.equal(teaserOf('It has begun, and nobody knows where it will end [&#8230;]', title), 'It has begun, and nobody knows where it will end…');
  // Nothing but the headline again says nothing.
  assert.equal(teaserOf('Rocket goes up', title), '');
  assert.equal(teaserOf('Rocket goes up The post Rocket goes up appeared first on SpaceNews.', title), '');
  assert.equal(teaserOf('', title), '');
});

test('addresses lose what they say about the reader, and only pages on the web count', () => {
  assert.equal(plainUrl('http://www.nasa.gov/a?utm_source=x&utm_medium=y&page=2#top'), 'https://www.nasa.gov/a?page=2#top');
  assert.equal(plainUrl('https://www.space.com/a?b=1&amp;c=2'), 'https://www.space.com/a?b=1&c=2');
  for (const bad of ['', null, 'nasa.gov', 'ftp://nasa.gov', 'javascript:void 0']) assert.equal(plainUrl(bad), null);
});

test('writers are named, but not when it is only the source again', () => {
  const by = (...names) => fromApi({ results: [sent({ news_site: 'NASA', authors: names.map(name => ({ name })) })] })[0].by;
  assert.equal(by('Sandra Erwin', 'Jeff Foust'), 'Sandra Erwin and Jeff Foust');
  assert.equal(by('Sandra Erwin', 'Jeff Foust', 'Debra Werner'), 'Sandra Erwin and others');
  assert.equal(by('NASA'), undefined);
  assert.equal(by('NASA Science Editorial Team'), undefined);
  assert.equal(by('someone@nasa.gov (Tricia Talbert)'), 'Tricia Talbert');
  assert.equal(by(''), undefined);
});

const RSS = `<?xml version="1.0" encoding="utf-8"?><rss version="2.0"><channel><title>News</title><link>https://esawebb.org/news/</link>
<item><title>Photo Release: Webb looks at a &amp;quot;ring&amp;quot; of dust</title><link>https://esawebb.org/news/weic2630/</link><description>&lt;img src="https://cdn.esawebb.org/x.jpg"/&gt;&lt;p&gt;A ring of dust surrounds a young star that is not much older than our own species. Nobody has seen one like it.&lt;/p&gt;</description><pubDate>Thu, 17 Dec 2026 16:00:00 +0100</pubDate><guid>https://esawebb.org/news/weic2630/</guid></item>
<item><title><![CDATA[Science Release: Twice the dust]]></title><link>https://esawebb.org/news/weic2629/?utm_source=rss</link><description><![CDATA[<p>There is more of it than anybody thought there would be.</p>]]></description><pubDate>Tue, 01 Dec 2026 11:00:00 +0100</pubDate></item>
<item><title>No address</title><pubDate>Tue, 01 Dec 2026 11:00:00 +0100</pubDate></item></channel></rss>`;
test('a feed of an observatory is read as well', () => {
  const [a, b, ...rest] = fromFeed(RSS, 'ESA/Webb');
  assert.equal(rest.length, 0);
  assert.deepEqual(a, {
    id: 'weic2630',
    title: 'Webb looks at a “ring” of dust',
    url: 'https://esawebb.org/news/weic2630/',
    from: 'ESA/Webb',
    at: Date.parse('2026-12-17T15:00:00Z'),
    text: 'A ring of dust surrounds a young star that is not much older than our own species. Nobody has seen one like it.',
  });
  assert.deepEqual([b.id, b.title, b.url], ['weic2629', 'Twice the dust', 'https://esawebb.org/news/weic2629/']);
  assert.deepEqual(fromFeed('<html>Sorry, not today</html>', 'ESO'), []);
});

test('shopping, films and games stay out, and nothing else does', () => {
  for (const title of [
    'How to watch “Klara and the Sun”, the sci-fi adaptation starring Jenna Ortega',
    'Best telescopes for beginners in 2026',
    'Save $200 on this star projector',
    'Black Friday drone deals are here',
    'This Lego space shuttle is 30% off',
    'The new Star Wars film has a trailer',
  ])
    assert.ok(!isNews({ title }), title);
  for (const title of [
    'SpaceX launches Amazon Leo satellites from Florida',
    'Space Force awards $4 billion deal for satellites',
    'NASA saves its oldest probe once again',
    'A deal between Europe and Japan sends a rover to the Moon',
    'Best view yet of a black hole',
    'Novel engine passes its test',
    'Webb finds the best evidence yet for an atmosphere',
  ])
    assert.ok(isNews({ title }), title);
});

test('several lists become one: newest first, and no story twice', () => {
  const s = (id, title, days, url = `https://${id}.org/`, more) => ({ id, title, url, at: now - days * DAY, from: 'NASA', ...more }),
    all = merge(
      [s('1', 'Newest one', 0.1), s('2', 'An old one, corrected', 3)],
      [s('2', 'An old one', 3), s('3', 'The same page', 2, 'https://www.1.org/?a=b'), s('4', 'Told by two', 1), s('5', 'Told by “two”!', 1.5)],
    );
  assert.deepEqual(all.map(s => s.id), ['1', '5', '2']);
  assert.equal(all[2].title, 'An old one, corrected');
});

test('news gets old, in some places slower than in others', () => {
  const s = (from, days) => ({ from, at: now - days * DAY }),
    kept = recent([s('SpaceNews', KEPT - 1), s('SpaceNews', KEPT + 1), s('ESO', KEPT + 1), s('ESO', 200), s('SpaceNews', -2)], now);
  assert.deepEqual(kept.map(k => [k.from, Math.round((now - k.at) / DAY)]), [['SpaceNews', KEPT - 1], ['ESO', KEPT + 1]]);
  // What fell off the end of a list stays, what was taken back goes, and if there is no answer nothing is lost.
  const old = [1, 3, 5, 8].map(d => s('ESO', d));
  assert.deepEqual(carriedOn(old, [s('ESO', 0), s('ESO', 4)]).map(k => Math.round((now - k.at) / DAY)), [5, 8]);
  assert.deepEqual(carriedOn(old, []), old);
  for (const f of FEEDS) assert.ok(f.url.startsWith('https://') && f.days >= KEPT, f.from);
});
