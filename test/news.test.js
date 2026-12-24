// Space news: what the sources send becomes headlines that can be read, every one of them with its source, and leads to the thing it is about.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newsUrl, storyUrl, FEEDS, KEPT, fromApi, fromFeed, guide, isNews, merge, recent, carriedOn, lineOf, teaserOf, plainUrl, topOf, talked, othersOn, playlist, kinOf, storiesOn } from '../site/js/news.js';
import * as about from '../site/js/about/news.js';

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

test('headlines stay as they are, except where they shout or stand for a date', () => {
  const title = text => fromApi({ results: [sent({ title: text })] })[0].title;
  assert.equal(title('SENATE CLEARS NASA AUTHORIZATION, NOW TO THE PRESIDENT'), 'Senate Clears NASA Authorization, Now to the President');
  assert.equal(title('UK Government Confirms It Has No Plans to Join EU’s IRIS2 Programme'), 'UK Government Confirms It Has No Plans to Join EU’s IRIS2 Programme');
  assert.equal(title('APOD: 2026 December 24 &#8211; A Christmas Tree Star Cluster in X-Rays'), 'Picture of the day: A Christmas Tree Star Cluster in X-Rays');
  // What the pages of NASA have around their texts is not a text.
  const text = summary => fromApi({ results: [sent({ title: 'Something new', summary, authors: [] })] })[0];
  assert.equal(text('APOD Science APOD APOD: 2026 December 24 – A Christmas Tree Star Cluster in X-Rays').text, undefined);
  assert.equal(text('NASA astronaut Anil Menon posted this image from the station on Dec. 14, 2026. Image credit: NASA').text, 'NASA astronaut Anil Menon posted this image from the station on Dec. 14, 2026.');
  const blog = text('Written by Lucy Thompson, Senior Research Scientist at the University of New Brunswick Earth planning date: Friday, December 18, 2026 The rover woke up to a cold morning and drove on.');
  assert.deepEqual([blog.by, blog.text], ['Lucy Thompson', 'The rover woke up to a cold morning and drove on.']);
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
  // Forms, notes for those who work there, and what companies have written about themselves.
  for (const s of [
    { title: 'Protected: The Space Industry’s Next Giant Leap', from: 'SpaceNews', url: 'https://spacenews.com/protected/' },
    { title: 'Moog to Provide Cruise Stage Thrusters for NASA’s SkyFall Mars Mission', from: 'SpaceNews', by: 'Moog Inc.' },
    { title: 'MVPCU: The Game-Changing Centralized Power Conditioning Unit', from: 'SpaceNews', by: 'Airbus' },
    { title: 'Seagate Space and LEAP Partner to Expand Offshore Launch Capabilities', from: 'SpaceNews', by: 'Seagate Space' },
    { title: 'LEAP: Legged Exploration Across the Plume', from: 'NASA', url: 'https://www.nasa.gov/directorates/stmd/niac/leap-legged-exploration-across-the-plume-2/' },
    { title: 'NASA Data to Discovery Challenge', from: 'NASA', url: 'https://www.nasa.gov/directorates/stmd/prizes-challenges-crowdsourcing-program/nasa-data-to-discovery-challenge/' },
  ])
    assert.ok(!isNews(s), s.title);
  assert.ok(isNews({ title: 'Italian startup Space Industries maps growth plans for new factory', from: 'SpaceNews', by: 'Caleb Henry' }));
  assert.ok(isNews({ title: 'NASA Announces New Awards for 11 Innovative Aerospace Concepts', from: 'NASA', url: 'https://www.nasa.gov/directorates/stmd/niac/nasa-announces-new-awards-for-11-innovative-aerospace-concepts/' }));
  assert.ok(isNews({ title: 'NASA Moves Forward on Phase II Design for a Kilometer-Wide “Super Telescope” on the Moon', from: 'Universe Today', by: 'Andy Tomaswick' }));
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

const json = name => JSON.parse(readFileSync(new URL(`../site/data/${name}.json`, import.meta.url))),
  FLIGHT = { id: '7bf22b01-938a-4b64-ad1e-d3f372f78a34', slug: 'falcon-9-block-5-ussf-494' },
  leads = guide(about, { objects: json('objects'), photos: json('photos').photos, launches: [FLIGHT] }),
  to = (title, more) => leads({ title, from: 'NASA', url: '', ...more })?.to ?? null;

test('a story leads to the thing it is about', () => {
  // Real headlines of December 2026.
  for (const [there, ...titles] of [
    ['close/25544', 'NASA orders emergency spacewalks to replace space station cooling system pump', 'Sudden ISS Cooling Loop Failure Prompts At Least Two EVAs This Week', 'NASA Sets Coverage for Crew-13 Dragon Space Station Relocation'],
    ['rocket/starship', 'Starship Flight 16 Lifts Off, Booster Returns for a Catch', 'SpaceX Super Heavy Booster Heads to Launch Pad', 'Starship’s triumph in Texas this week is a victory for NASA, too'],
    ['rocket/sls', 'NASA Sets Artemis III Short Stack Rollout, Tanking Test Coverage', 'Congress is no longer reaffirming the Space Launch System'],
    ['rocket/miura-5', 'PLD Space Completes Key MIURA 5 Engine and Integrated Stage Tests'],
    ['rocket/ariane-6', 'Ariane 6 to launch MetOp-SGB1 weather satellite'],
    ['launches', 'Launch Preview: Falcon 9, Soyuz, and Electron to launch during penultimate week of 2026 highlighted by Starship', 'Rocket Report: Europe reuse plans keep flailing, Can we fix the launch crisis?'],
    ['world/moon', 'NASA Awards Contracts to Expand Moon Base Development', 'Private companies will land astronauts on the Moon. But who’s calling the shots?', 'Italy and NASA Formalise Agreement to Build and Launch Lunar Habitat'],
    ['ground/mars/Curiosity', 'Curiosity Blog, Sols 5104-5110: Imaging Sedimentological Features at ‘Valle Grande’', 'NASA’s Curiosity Mars Rover Becomes Longest-Operating Surface Mission'],
    ['ground/mars/Perseverance', 'Perseverance Update: The Martian Graffiti Artist'],
    ['craft/odyssey', 'NASA Odyssey’s Final Images of Mars Show Cratered Landscape'],
    ['world/mars', 'Could Hungry Martian Microbes Be Breathing in the Red Planet’s Thin Air?'],
    ['world/venus', 'Could Life Have Ever Existed on Venus?'],
    ['world/saturn', 'Hubble tracks new decagon encircling Saturn’s south pole'],
    ['world/enceladus', 'Carbon-Rich Molecules Write the Rules of Enceladus’s Ocean Floor'],
    ['world/titan', 'NASA’s Dragonfly Gears Up to Probe Titan, Element by Element'],
    ['craft/clipper', 'Hello Earth, Goodbye Earth. The Europa Clipper’s Parting Shots of Our Planet'],
    ['craft/bepi', 'How did a secret dust help blindly test BepiColombo’s instruments?'],
    ['small/ryugu', 'Asteroid Ryugu Once Harbored an Underground, Almost-Freshwater Ocean Perfect for Prebiotic Chemistry'],
    ['small/bennu', 'Asteroid Bennu Delivered the Missing Pieces of Life’s Energy Molecule'],
    ['comets/3i-atlas', 'New Study Shows that 3I/ATLAS is Similar to Objects in the Solar System'],
    ['shower/geminids', 'Picture of the day: Geminids Between Winter Walnut Trees'],
    ['star/betelgeuse', 'Astronomers find strongest evidence yet that Betelgeuse has a companion'],
    ['planets/trappist-1', 'Trappist-1 System Could Be Plagued By False Positive Biosignatures, Says Paper'],
    ['craft/roman', 'NASA Reflects on Roman’s First Light', 'The Roman’s Detailed View of a Changing Galaxy'],
    ['close/webb', 'The JWST Spots Exomoons and Other Oddities in Orion'],
    ['close/20580', 'NASA’s Hubble Catches an Exploding Star'],
    ['photo/h/potm2612a', 'Hubble Reveals the Darker Side of Star Formation'],
    ['satellite/27424', 'Aqua Satellite Eyes Punjab Fires'],
    ['spaceport/saxavord', 'UK Government’s Ownership Stake in SaxaVord Revealed to Be Around 35%'],
    ['now/storms', 'Cyclones Spinning in Opposite Directions'],
    ['tonight', 'Top Skywatching Events for 2027'],
    ['sky/100.245/9.9/Christmas%20Tree%20Cluster', 'A Christmas Tree Star Cluster in X-Rays'],
    ['stars', 'Stars Dance and Sing with Gaia'],
    ['', 'So many satellites, so few rockets: 6 ideas to fix the launch crisis', 'ESO statement on approval of launch of one million space data centres'],
    [null, 'French Space Minister Surprised by Abrupt Removal of MaiaSpace CEO', 'Senate Clears NASA Authorization, Now to the President', 'ESA to Launch European Crew Capsule Call as Early as February 2027'],
  ])
    for (const title of titles) assert.equal(to(title), there, title);
  assert.match(to('NGC 1365: The Great Barred Spiral Galaxy'), /^sky\/53\.4019\/-36\.1407\/Great%20Barred/);
  assert.match(to('Hubble revisits Crab Nebula to track 25 years of expansion'), /^sky\/83\.625\/22\.0167\/Crab%20Nebula$/);
});

test('names that mean something else lead nowhere wrong', () => {
  for (const [title, not] of [
    ['NASA Selects Voyager Technologies To Deliver Technology Demonstrator For Their Moon Base', 'close/voyager1'],
    ['Inaugural Flight of Callisto Reusable Rocket Demonstrator Slips to 2028', 'world/callisto'],
    ['Northern Coalsack Nebula', 'sky/192.5/-62.5/Coalsack%20Nebula'],
    ['Astronomers weigh a neutron star', 'rocket/neutron'],
    ['Saturn V: how it was built', 'world/saturn'],
    ['A hot Jupiter with a tail', 'world/jupiter'],
    ['Project Mercury, 65 years on', 'world/mercury'],
    ['The Hubble tension is still there', 'close/20580'],
    ['Chinese space station gets a new crew', 'close/25544'],
    ['Ceres-1 rocket fails on its way up', 'small/ceres'],
    ['M10 motorway closed for a rocket stage', 'sky/254.2877/-4.1003/M10'],
    ['Companies compete for the radio spectrum', 'rocket/spectrum'],
  ])
    assert.notEqual(to(title), not, title);
  assert.equal(to('Chinese space station gets a new crew'), 'satellite/48274');
});

test('what a story says further down helps if its headline names nothing, and so do a launch and the address of the page', () => {
  assert.equal(to('Humanity now has its first Fully Recoverable Rocket', { text: 'Both stages of Starship came back in one piece.' }), 'rocket/starship');
  assert.equal(to('Christmas in Low Earth Orbit', { text: 'Seen from here, the lights look like the Moon.' }), 'close/25544');
  assert.equal(to('Venus, seen anew', { text: 'It is brighter than Mars.' }), 'world/venus');
  // A headline with a name in it counts more than any name below it. One that only names the telescope doesn't.
  assert.equal(to('NASA’s MoonFall Lunar Drones Taking Shape at JPL', { text: 'Inspired by the flights of NASA’s Ingenuity helicopter on Mars.' }), 'world/moon');
  assert.match(to('Hubble Catches an Exploding Star', { text: 'It went off in the galaxy NGC 1365.' }), /^sky\/53\.4019/);
  assert.equal(to('Webb provides crash course on planet-shattering collisions', { text: 'A Mars-sized object called Theia smashed into the young Earth.' }), 'close/webb');
  assert.deepEqual(leads({ title: 'Live coverage: SpaceX to launch satellites', from: 'Spaceflight Now', url: '', launches: [FLIGHT.id] }), { to: `launch/${FLIGHT.slug}`, name: 'the launch', flight: FLIGHT });
  assert.equal(to('Live coverage: SpaceX to launch satellites', { launches: ['of last year'] }), '');
  assert.equal(to('NASA Learned How to Fly Spacecraft for Decades on Single Tank of Fuel', { url: 'https://science.nasa.gov/missions/lro/how-to-fly/' }), 'craft/lro');
  // The observatories write about their own pictures.
  assert.match(to('Webb looks at Cassiopeia A', { from: 'ESA/Webb', id: 'weic2624' }), /^photo\/w\/weic2624/);
});

test('the top story is the one that most of them write about now, and a round through the news shows each place once', () => {
  const s = (id, from, hours, where) => ({ id, title: `Story ${id}`, from, at: now - hours * 36e5, to: where, name: where }),
    stories = [s('a', 'NASA', 1, 'world/venus'), s('b', 'SpaceNews', 5, 'close/25544'), s('c', 'NASA', 6, 'close/25544'), s('d', 'ESA', 9, 'close/25544'), s('e', 'NASA', 10, 'launches'), s('f', 'ESA', 10, 'launches'), s('g', 'SpaceNews', 10, 'launches'), s('h', 'Arstechnica', 11, 'launches'), s('i', 'ESO', 12, undefined)],
    top = topOf(stories, now, about);
  assert.deepEqual([top.story.id, top.from.length], ['b', 3], 'launches in general are not one story');
  const round = playlist(stories, now, about);
  assert.equal(round[0].id, 'b');
  assert.equal(new Set(round.map(r => r.to ?? r.id)).size, round.length);
  assert.ok(round.length >= 4);
  assert.equal(topOf([], now, about), null);
  assert.deepEqual(playlist([], now, about), []);
});

test('most talked about is what several sources have, the most of them first, and not what only one of them writes a lot about', () => {
  const s = (id, from, hours, to) => ({ id, title: `Story ${id}`, from, at: now - hours * 36e5, to }),
    stories = [
      s('a', 'NASA', 1, 'world/venus'), s('b', 'NASA', 2, 'world/venus'), s('c', 'NASA', 3, 'world/venus'),
      s('d', 'SpaceNews', 5, 'rocket/starship'), s('e', 'Arstechnica', 6, 'rocket/starship'), s('f', 'SpaceNews', 8, 'rocket/starship'),
      s('g', 'ESA', 9, 'close/25544'), s('h', 'NASA', 10, 'close/25544'), s('i', 'Universe Today', 11, 'close/25544'),
      s('j', 'NASA', 3, 'launches'), s('k', 'ESA', 3, 'launches'), s('l', 'ESA', 3, ''), s('m', 'NASA', 3, ''), s('n', 'NASA', 3), s('o', 'ESA', 3),
    ];
  assert.deepEqual(talked(stories, now, about), [{ story: stories[6], from: ['ESA', 'NASA', 'Universe Today'] }, { story: stories[3], from: ['SpaceNews', 'Arstechnica'] }]);
  assert.equal(talked(stories, now, about, 1).length, 1);
  // Under a story come the others about the same thing, but not everything about rockets in general.
  assert.deepEqual(othersOn(stories[3], stories, about).map(o => o.id), ['e', 'f']);
  assert.deepEqual(othersOn(stories[9], stories, about), []);
  assert.deepEqual(othersOn(stories[11], stories, about), []);
  assert.deepEqual(othersOn(stories[13], stories, about), []);
});

test('the page of a thing has the stories about it, by whichever address it is opened', () => {
  for (const [a, b] of [['close/25544/cupola', 'satellite/25544'], ['craft/webb', 'close/webb'], ['asteroids/bennu', 'small/bennu'], ['planets/trappist-1/e/crossing', 'planets/trappist-1'], ['sky/83.6250/22.0167/Crab%20Nebula', 'sky/83.625/22.0167/Crab%20Nebula'], ['ground/moon/Chang%E2%80%99e%206', 'ground/moon/Chang’e 6'], ['launch/x-1/watch/home/dusk', 'launch/x-1']])
    assert.equal(kinOf(a), kinOf(b), a);
  for (const [a, b] of [['world/mars', 'world/moon'], ['asteroids', 'asteroids/bennu'], ['comets', 'comets/halley'], ['ground/mars/Curiosity', 'ground/mars/Perseverance'], ['photo/w/a', 'photo/w/b'], ['now/storms', 'now/fires'], ['stars/orion', 'star/orion'], ['launch/mars', 'world/mars']]) assert.notEqual(kinOf(a), kinOf(b), a);
  const stories = [{ id: 1, to: 'close/25544' }, { id: 2, to: 'launch/crew-15' }, { id: 3, to: 'rocket/falcon-9' }, { id: 4, to: '' }, { id: 5 }, { id: 6, to: 'world/moon', launches: ['uuid-of-crew-15'] }],
    on = (...page) => storiesOn(page[0], stories, page[1]).map(s => s.id);
  assert.deepEqual(on('close/25544/cupola'), [1]);
  assert.deepEqual(on('launch/crew-15/ride', { launch: { id: 'uuid-of-crew-15' } }), [2, 6]);
  assert.deepEqual(on('rocket/falcon-9', { flights: [{ slug: 'crew-15' }] }), [2, 3]);
  assert.deepEqual(on(''), [], 'the satellites, where stories lead that are about nothing we have');
  // Nothing in the rules can trip over it.
  for (const [, to] of about.SUBJECTS) assert.equal(typeof kinOf(to), 'string', to);
});

test('a single story can be asked for by its number', () => {
  assert.equal(storyUrl('35994'), 'https://api.spaceflightnewsapi.net/v4/articles/35994/');
  assert.doesNotMatch(storyUrl('../x?y#z'), /\.\.\/|\?|#/);
});

test('who writes is told in one or two sentences', () => {
  for (const [key, [name, line]] of Object.entries(about.SOURCES)) {
    assert.ok(name.length > 2 && name.length < 24, key);
    assert.match(line, /^\p{Lu}.{20,150}\.$/u, key);
    assert.doesNotMatch(line, /[—'"]| {2}/, key);
  }
  for (const f of FEEDS) assert.ok(about.SOURCES[f.from], f.from);
  for (const [rank, , name, words] of about.SUBJECTS) assert.ok(rank >= 1 && name && !/[.—'"]$/.test(name) && words, name);
});
