// What the card says about rocket launches: all of them, one launch, one spaceport, one rocket, and the lists of the last two.
import { state } from '../state.js';
import { clock, DAY, HOUR, MIN } from '../time.js';
import { known } from '../know.js';
import { ARC, cameFrom, farOff, files, leftBy, sightOf, utc, wayFor, willGlow } from '../liftoffs.js';
import { canRide } from '../ride.js';
import { DEPLOYED, FAILED, FLYING, HELD, LIKELY, PARTLY, WELL, ahead, apart, behind, countdown, isAlways, isCopy, isOwn, isTechnical, nextOf, onAir, ticking, whenOf } from '../../liftoffs.js';
import { clockIn, compassWord, count, distance, lasting, num, ordinal, placeInSky, plural, stop, upper, whole } from '../../words.js';
import { RAD } from '../../math.js';
import { esc, soft, story, link, button, back, toExplore, rows, doors, facts, key } from './parts.js';

const TITLE = 'Rocket launches',
  CREDIT = '<a href="https://thespacedevs.com/llapi" target="_blank" rel="noopener">Launch Library 2</a> by The Space Devs',
  monthly = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** What people call the rocket of a launch. */
export const rocketOf = l => (l.family.one ? l.family.name : l.rocket.name);
export const titleOf = l => known.about.liftoffs.titleOf(l.name, rocketOf(l));
/** The day for the right side of a row: "Tonight", "Sunday", "Dec 31", "Jan 2027". */
function dayOf(l) {
  if (l.over) return clock.short(l.at);
  if (l.timed) return upper(clock.soon(l.at).split(' at ')[0]).replace(/^\p{L}+, /u, '');
  if (['AM', 'PM', 'DAY', 'WK'].includes(l.sure)) return utc.short(l.at);
  if (['Y', 'FY'].includes(l.sure)) return `${new Date(l.at).getUTCFullYear()}`;
  return `${/^[QH]/.test(l.sure) ? 'by ' : ''}${monthly.format(l.at)}`;
}
/** To go up beside it, and to watch it from the ground: near its pad, or from the visitor's own city. */
const rideWith = (l, text = 'Ride along with it', second = false) => (canRide(l) ? button(text, `ride:${esc(l.slug)}`, second) : ''),
  watchIt = (l, from = 'near', where = 'the ground') => (canRide(l) ? button(`Watch it from ${where}`, `ride:${esc(l.slug)}/${from}`, true) : ''),
  rideOne = l => rideWith(l, `Ride along with the ${l?.over ? 'last' : 'next'} one`);
const RESULT = { [FAILED]: 'It failed', [PARTLY]: 'It went wrong in part', [FLYING]: 'On its way up' },
  /** One line of a list. `on` is the page it stands on, 'rocket' or 'port', and need not be said again. */
  row = (l, { on, more } = {}) => {
    const name = titleOf(l),
      time = !l.over && l.timed ? `${l.exact ? '' : 'about '}${clock.time(l.at)}` : RESULT[l.status],
      who = on !== 'rocket' && name !== rocketOf(l) && rocketOf(l),
      from = on !== 'port' && `${who ? 'from' : 'From'} ${l.port.name}`,
      [live] = l.over ? [] : feedsOf(l),
      told = [[who, from].filter(Boolean).join(' '), time, live && `live on ${siteOf(live.url)}`].filter(Boolean).join(', ');
    return [`liftoff:${esc(l.slug)}`, esc(whole(name)), dayOf(l), more ?? esc(told && upper(told))];
  },
  /** The same as a sentence at the end of another. */
  liveOn = l => (!l.over && feedsOf(l).length ? ` Live on ${siteOf(feedsOf(l)[0].url)}.` : ''),
  moreOf = (list, which) => (list.length > state.liftoffs.more[which] ? `<p>${link('Show more', `liftoffs:more:${which}`)}</p>` : '');

// --- The real thing --------------------------------------------------------------------------------------------------------

/** What people call a place on the web, by its address without "www". All others go by that address. */
const SITES = {
    'youtube.com': 'YouTube',
    'youtu.be': 'YouTube',
    'x.com': 'X',
    'twitter.com': 'X',
    'twitch.tv': 'Twitch',
    'facebook.com': 'Facebook',
    'vimeo.com': 'Vimeo',
    'vk.com': 'VK',
    'vkvideo.ru': 'VK',
    'rutube.ru': 'Rutube',
    'bilibili.com': 'Bilibili',
    'live.bilibili.com': 'Bilibili',
    'weibo.com': 'Weibo',
    'nicovideo.jp': 'Niconico',
    'live.nicovideo.jp': 'Niconico',
    'plus.nasa.gov': 'NASA+',
  },
  /** And whose place it is. */
  OWNERS = { 'nasa.gov': 'NASA', 'esa.int': 'ESA', 'spacex.com': 'SpaceX', 'rocketlabcorp.com': 'Rocket Lab', 'rocketlabusa.com': 'Rocket Lab', 'arianespace.com': 'Arianespace', 'ulalaunch.com': 'United Launch Alliance' },
  hostOf = url => new URL(url).hostname.replace(/^(www|m)\./, ''),
  siteOf = url => SITES[hostOf(url)] ?? hostOf(url);
const isOutside = url => /^https:\/\/[^/]/.test(url ?? ''),
  outside = (url, text, act = '') => `<a href="${esc(url)}" target="_blank" rel="noopener"${act && ` class="${act}"`}>${text}</a>`;
/** The page that SpaceX has for each of its launches shows them too, which is good for those who are not on X. */
const PAGE = 'page';
/** Where the launch can be watched, the best place first. */
function feedsOf(l) {
  const all = l.watch ?? [],
    own = all.filter(isOwn);
  return !l.over && isOutside(l.page) && hostOf(l.page) === 'spacex.com' ? [...own, { url: l.page, kind: PAGE, by: 'SpaceX' }, ...all.slice(own.length)] : all;
}
/** To the best of them. */
export function webcastButton(l) {
  const [v] = feedsOf(l);
  if (!v) return '';
  const where = esc(siteOf(v.url));
  return outside(v.url, l.over ? `Watch the video on ${where}` : onAir(v, l, Date.now()) && !isAlways(v) ? `Live now on ${where}` : `Watch it live on ${where}`, 'act');
}
/** Who shows the launch, from when, and who else. */
function whoShowsIt(l, now) {
  const [v, ...others] = feedsOf(l),
    company = l.by?.name ?? 'the company itself';
  if (!v) return l.over || l.at > now + 14 * DAY ? '' : `<div style="margin-top:12px">${soft('Nobody has announced a webcast yet. If somebody does, the link turns up here.')}</div>`;
  const by = v.by ?? (isOwn(v) ? company : 'Somebody'),
    // The day only if it is not that of the launch.
    from = v.from > now ? ` from ${clock.soon(v.from).replace(`${clock.soon(l.at).split(' at ')[0]} at `, '')}` : '',
    [says] = [
      l.over && (isOwn(v) ? '' : `The video is by ${by}.`),
      onAir(v, l, now) && (isAlways(v) ? `A camera of ${by} that always runs.` : `${by} is showing it right now.`),
      v.kind === PAGE && 'SpaceX shows its launches there, from about 10 minutes before they leave.',
      from && `${by} shows it${from}.`,
      `The webcast is by ${by}${isOwn(v) && v.by ? ' itself' : ''}.`,
    ].filter(x => x !== false && x !== ''),
    more = [says && !(l.over && isOwn(v)) ? upper(says) : '', v.tongue && `It is in ${v.tongue}.`, others.length && (l.over ? 'There is more:' : 'You can also watch it here:')].filter(Boolean).join(' ');
  return `${more && `<p style="margin-top:12px">${esc(more)}</p>`}${others.length ? doors(others.map(o => [o.url, esc(o.kind === PAGE ? 'SpaceX’s own page' : `${o.by ?? (isOwn(o) ? company : 'Somebody else')}${isCopy(o) ? ', a copy' : isTechnical(o) ? ', technical' : isAlways(o) ? ', always on' : ''}`), esc(`${siteOf(o.url)}${o.tongue ? `, in ${o.tongue}` : ''}`)])) : ''}`;
}
/** For whoever watches our film of it: where the real one is. */
export function theRealOne(l, now = Date.now()) {
  const [v] = feedsOf(l);
  if (!v) return '';
  const to = text => outside(v.url, `${text} on ${esc(siteOf(v.url))}`);
  return `<p style="margin-top:12px">${l.over ? `There is ${to('a video of the real one')}.` : onAir(v, l, now) && !isAlways(v) ? `The real one is ${to('live right now')}.` : `The real one will be ${to('live')}, ${clock.soon(l.at)}.`}</p>`;
}

/** How long until a rocket leaves, in large digits that count down. */
const UNITS = { days: 'day', hours: 'hour', minutes: 'minute', seconds: 'second' };
const digits = (unit, n) => `<b>${unit === 'days' ? n : String(n).padStart(2, '0')}</b><span>${UNITS[unit]}${n === 1 ? '' : 's'}</span>`;
const until = at => {
  const left = countdown(at, Date.now());
  return `<div class="countdown" role="timer" data-until="${at}">${Object.keys(UNITS)
    .map(unit => `<p data-unit="${unit}"${unit === 'days' && !left.days ? ' hidden' : ''}>${digits(unit, left[unit])}</p>`)
    .join('')}</div>`;
};
let second = 0;
/** Move the digits on. True once a second, while something counts down. */
export function moveCountdown() {
  const now = Date.now(),
    s = Math.floor(now / 1000);
  if (s === second || !state.liftoffs) return false;
  second = s;
  for (const el of document.querySelectorAll('.countdown')) {
    const left = countdown(+el.dataset.until, now);
    for (const p of el.children) {
      const { unit } = p.dataset,
        html = digits(unit, left[unit]);
      if (p.innerHTML !== html) p.innerHTML = html;
      p.hidden = unit === 'days' && !left.days;
    }
  }
  return true;
}

export function liftoff({ liftoff: what }) {
  const l = state.liftoffs;
  if (!files.list || !known.about || !l || l.waiting) return [TITLE, `<h2>${TITLE}</h2>${files.trouble ? `${soft('The list isn’t answering.')}${button('Try again', 'liftoffs:again')}` : soft('Fetching the list…')}`];
  if (l.launch) return one(l.launch);
  if (l.port) return spaceport(l.port);
  if (l.rocket) return rocketPage(l.rocket);
  return what === 'ports' ? everyPort() : what === 'rockets' ? everyRocket() : everyLaunch();
}

// --- All of them ---------------------------------------------------------------------------------------------------------

/** How many set out this year, as the library counts them. */
function thisYear(gone) {
  const last = gone.find(l => l.year);
  if (!last) return '';
  const year = new Date(last.at).getUTCFullYear(),
    over = year < new Date().getUTCFullYear(),
    hours = Math.round((last.at - Date.UTC(year, 0, 1)) / HOUR / last.year);
  return `<p>${over ? `In ${year}, ${num(last.year)} rockets set out for orbit` : `${upper(count(last.year, 'rocket'))} ${last.year === 1 ? 'has' : 'have'} set out for orbit in ${year} so far`}.${last.year > 30 ? ` That is one every ${hours} hours.` : ''}</p>`;
}
/** The next one: a clock if the minute is known, and otherwise about how long. */
const next = l => (l ? `<h3>Next</h3>${l.exact ? until(l.at) : l.at > Date.now() ? `<p>In about ${lasting((l.at - Date.now()) / 1000)}.</p>` : ''}${rows([row(l)])}${webcastButton(l)}${rideWith(l, undefined, !!webcastButton(l))}${watchIt(l)}` : '');
function everyLaunch() {
  const now = Date.now(),
    { more } = state.liftoffs,
    first = nextOf(files.list, now),
    coming = ahead(files.list, now).filter(l => l !== first),
    gone = behind(files.list, now);
  return [
    TITLE,
    `${toExplore}<h2>${TITLE}</h2>${thisYear(gone)}
    <p style="margin-top:9px">Each sign on the globe is a place that rockets leave from. The bright ones have a launch in the next three days. The lines are the ways they fly, as far as we know.</p>
    ${key([[ARC.next, 'Still to fly'], [ARC.past, 'Flown in the last two weeks'], gone.some(l => l.status === FAILED && l.at > now - 14 * DAY) && [ARC.lost, 'Failed']].filter(Boolean))}
    ${next(first)}
    <h3>After that</h3>${coming.length ? rows(coming.slice(0, more.next).map(l => row(l))) + moreOf(coming, 'next') : soft('None that we know of.')}
    ${fromYourPlace(now)}
    <h3>The last ones</h3>${rows(gone.slice(0, more.last).map(l => row(l)))}${moreOf(gone, 'last')}
    ${button('Rockets', 'liftoff:rockets', true)}${button('Spaceports', 'liftoff:ports', true)}
    <p class="soft" style="margin-top:14px">The list is from ${CREDIT}. Times often change at the last minute.</p>`,
  ];
}
const inView = s => s && (s.dark || s.least < 250);
/** Which of the next ones could be seen from the visitor's place. */
function fromYourPlace(now) {
  const name = esc(state.place.name),
    told = ahead(files.list, now)
      .filter(l => l.timed && l.at < now + 21 * DAY)
      .map(l => [l, sightOf(l)])
      .filter(([, s]) => s !== undefined),
    seen = told.filter(([, s]) => inView(s)),
    [near] = files.ports.filter(p => p.next || p.last).sort((a, b) => apart(state.place, a) - apart(state.place, b)),
    closest = near ? `The nearest spaceport in use is ${esc(near.name)}, ${distance(apart(state.place, near))} away.` : '';
  return `<h3>Can you see one from ${name}?</h3>${
    seen.length
      ? `<p>You could, if the sky is clear.</p>${rows(seen.map(([l, s]) => row(l, { more: `${upper(placeInSky(s.best))}, ${minutes(s.best.t)} after it leaves` })))}`
      : `<p>${told.length ? `Not the next ${told.length === 1 ? 'one' : told.length} whose way we know. ` : ''}${closest}</p>`
  }`;
}
const minutes = t => plural(Math.max(1, Math.round(t / 60)), 'minute');

/** The next one, for the list of what is coming up. */
export function rocketAhead(now = Date.now()) {
  const l = files.list && known.about && nextOf(files.list, now);
  if (!l) return null;
  const [name, rocket] = [titleOf(l), rocketOf(l)],
    told = `${name === rocket ? rocket : `${name}, on ${rocket}`} from ${l.port.name}.${inView(sightOf(l)) ? ` You may see it from ${state.place.name}.` : ''}${liveOn(l)}`;
  return { at: l.at, row: [`liftoff:${esc(l.slug)}`, 'Rocket launch', whenOf(l, clock, utc, now).replace(/^on /, ''), esc(whole(told))] };
}

// --- One of them -----------------------------------------------------------------------------------------------------------

/** When it leaves or left, and how it went. */
function whenItIs(l, now) {
  const when = whenOf(l, clock, utc, now);
  if (l.over) {
    const left = `It left ${clock.soon(l.at)}`;
    if (l.status === FLYING) return `<p>${left}, and is on its way up.</p>`;
    if (l.status === FAILED) return `<p>${left}, and failed.</p>${l.why ? story(known.about.liftoffs.tidy(l.why)) : ''}`;
    if (l.status === PARTLY) return `<p>${left}. Something went wrong on the way.</p>${l.why ? story(known.about.liftoffs.tidy(l.why)) : ''}`;
    return `<p>${stop(left)} ${l.status === DEPLOYED || l.status === WELL ? 'All went well.' : ''}</p>`;
  }
  if (l.status === HELD) return `<p>The countdown is on hold. It was to leave ${stop(when)}</p>`;
  if (l.timed && l.at < now) return `${l.exact ? until(l.at) : ''}<p>It was to leave ${when}. We have not heard yet how it went.</p>`;
  const doubt = l.status === LIKELY ? ' That still has to be confirmed.' : '';
  if (l.exact) return `${until(l.at)}<p>It leaves ${stop(when)}${doubt}</p>`;
  if (l.timed) return `<p>It leaves ${stop(when)} That is in about ${lasting((l.at - now) / 1000)}.${doubt}</p>`;
  return `<p>It should leave ${stop(when)}</p>`;
}
/** What it carries: in our words if it is one of a series, and otherwise in those of the library. */
function cargo(l) {
  const { cargoOf, isSecret, tidy } = known.about.liftoffs,
    own = cargoOf(l.name, l.about),
    text = l.about && !/^Details TBD/i.test(l.about) ? tidy(l.about) : null;
  return `${story(own ?? text ?? (isSecret(l.name) ? 'Nobody has said yet what it carries.' : null))}${/\?/.test(l.name) ? story('What it carries is a guess, though. Nobody has confirmed it.') : ''}`;
}
/** Which way it goes, and how we know. */
function direction(l) {
  const way = wayFor(l),
    title = `<h3>Which way it ${l.over ? 'flew' : 'flies'}</h3>`;
  if (!way) return `${title}<p>${l.over ? 'We can’t tell. Nothing that it left up there is on the lists so far.' : 'Nobody has said, and nothing like it has left from there lately.'}</p>`;
  if (!way.azimuth) return `${title}<p>What it left up there has moved to a higher orbit since, so there is no telling.</p>`;
  const to = compassWord(way.azimuth),
    west = way.tilt > 115,
    how = {
      seen: `To the ${to}. The orbits of its satellites give it away.`,
      series: `Probably to the ${to}, like ${way.like === 1 ? 'the last one' : `the last ${way.like}`} of its kind.`,
      place: `Probably to the ${to}, like others from there that went into this kind of orbit.`,
      east: `Probably to the ${to}, where the turning Earth helps it most.`,
      rocket: `Probably to the ${to}, like the last ${way.like} of these rockets from there.`,
    }[way.how];
  return `${title}<p>${how}${west ? ' That is against the turning of the Earth, which hardly anyone does, because it takes far more fuel.' : ''} The line on the globe shows how high it climbs, at its true scale.</p>`;
}
/** Whether someone at the visitor's place could see it. */
function fromHere(l) {
  const s = sightOf(l),
    far = `${upper(l.port.name)} is ${distance(farOff(l))} from ${state.place.name}.`,
    say = text => `<h3>From ${esc(state.place.name)}</h3><p>${esc(text)}</p>${s ? watchIt(l, 'home', esc(state.place.name)) : ''}`;
  if (s === undefined) return say(`${far}${farOff(l) > 3700 ? ' That is too far to see it climb.' : ''}`);
  if (!s) return say(`${far} ${l.over ? 'It stayed' : 'It stays'} below your horizon.`);
  const where = `${placeInSky(s.best)}, ${minutes(s.best.t)} after it ${l.over ? 'left' : 'leaves'}`,
    look = l.over ? 'It stood highest' : 'Look for it';
  if (!l.timed) return say(`${far} It could come up over your horizon, ${where}.`);
  if (s.lit) return say(`${far} ${look} ${where}. High up, the Sun shines on its exhaust while it is night below. Then it can look like a glowing jellyfish.`);
  if (s.dark) return say(`${far} ${look} ${where}: a warm light that climbs without a sound.`);
  if (s.least < 250) return say(`${far} ${look} ${where}. By day you see a bright flame and a white trail.`);
  return say(`${far} It ${l.over ? 'came' : 'comes'} up over your horizon, ${where}. But by day, so far off, its flame is too faint to see.`);
}
/** Seconds before or after it leaves: "35 min before", "1:08". */
const moment = t => (t < -90 ? `${Math.round(-t / 60)} min before` : t < 0 ? `${-t} s before` : t < 3600 ? `${Math.floor(t / 60)}:${two(t % 60)}` : t < 4 * 3600 ? `${Math.floor(t / 3600)}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}` : lasting(t)),
  two = n => String(n).padStart(2, '0');
function one(l) {
  const now = Date.now(),
    { stepsOf, deckOf, orbitOf } = known.about.liftoffs,
    name = titleOf(l),
    rocket = rocketOf(l),
    there = clockIn(l.zone),
    orbit = orbitOf(l.orbit),
    [stage] = l.stages ?? [],
    deck = stage && deckOf(stage.on),
    steps = stepsOf(l.plan),
    up = leftBy(l).length,
    left = up && l.over && now - l.at > HOUR,
    { lit } = state.liftoffs;
  return [
    name,
    `${back()}<h2>${esc(whole(name))}</h2>${soft(`${name === rocket ? 'From' : `${esc(rocket)} from`} ${esc(l.port.name)}`)}
    ${whenItIs(l, now)}
    ${webcastButton(l)}${whoShowsIt(l, now)}
    ${rideWith(l, undefined, !!webcastButton(l))}${watchIt(l)}${left ? button(lit ? 'Back to the launch' : 'Show what it left up there', 'liftoffs:light', !lit) : ''}
    ${left && lit ? `<p class="soft" style="margin-top:12px">These dots are all that is left of it up there: ${plural(up, 'object')}.</p>` : ''}
    <h3>What it carries</h3>${cargo(l)}${orbit ? story(orbit[1]) : ''}
    ${facts([
      ['Rocket', link(esc(rocket), `liftoff:rocket/${l.family.key}`)],
      ['From', link(esc(l.port.name), `liftoff:port/${l.port.key}`)],
      l.timed && there.time(l.at) !== clock.time(l.at) && ['Time there', there.full(l.at)],
      orbit && ['Where to', orbit[0]],
      l.crew && ['On board', plural(l.crew, 'person', 'people')],
      l.ship && ['Ship', esc(l.ship)],
      stage?.core && ['First stage', `${esc(stage.core)}, ${ordinal(stage.flight)} flight`],
      !l.over && l.chance && ['Weather', `${l.chance}% likely to be good enough`],
      l.over && l.year && [`In ${new Date(l.at).getUTCFullYear()}`, `Launch ${num(l.year)}`], // before, it is only a guess
    ])}
    ${deck ? `<p style="margin-top:12px">${stage.ok === false ? 'The first stage was lost. It was to land' : l.over ? 'The first stage landed' : 'The first stage is to land'} ${esc(deck)}${stage.away > 100 ? `, ${distance(stage.away)} out at sea` : ''}.</p>` : ''}
    ${direction(l)}
    ${fromHere(l)}
    ${willGlow(l) ? `<p style="margin-top:9px">Around ${esc(l.port.name)}, the Sun ${l.over ? 'shone' : 'will shine'} on its exhaust while the sky ${l.over ? 'was' : 'is'} dark. People far away often take that for something from another world.</p>` : ''}
    ${steps.length ? `<h3>${l.over ? 'How it was planned' : 'How it will go'}</h3><dl class="ascent">${steps.map(([t, words]) => `<dt>${moment(t)}</dt><dd>${words}</dd>`).join('')}</dl>` : ''}
    ${isOutside(l.page) ? `<p style="margin-top:15px">${outside(l.page, `More at ${esc(OWNERS[hostOf(l.page)] ?? hostOf(l.page))}`)}</p>` : ''}
    <p class="soft" style="margin-top:9px">From ${CREDIT}.</p>`,
  ];
}

// --- Spaceports --------------------------------------------------------------------------------------------------------------

const some = (list, title, on) => (list.length ? `<h3>${title}</h3>${rows(list.map(l => row(l, { on })))}` : '');
function spaceport(p) {
  const now = Date.now(),
    from = files.list.filter(l => l.port.key === p.key),
    ground = 465.1 * Math.cos(p.lat * RAD),
    up = cameFrom(p),
    { lit } = state.liftoffs;
  return [
    p.name,
    `${back()}<h2>${esc(p.name)}</h2>${soft(esc(p.country ?? ''))}
    ${p.stranger ? soft('Nobody has written about this place here yet.') : story(...p.text)}
    ${rideOne(p.next ?? p.last)}${up?.length ? button(lit ? 'Back to the ground' : 'Show the satellites from here', 'liftoffs:light', !lit) : ''}
    ${facts([
      p.flown && [p.wide ? 'Launches at sea so far' : 'Launches so far', num(p.flown)],
      up?.length && ['Satellites up there from here', num(up.length)],
      ['From you', distance(apart(state.place, p))],
      ['The ground moves east at', `${num(Math.round((ground * 3.6) / 10) * 10)} km an hour`],
    ])}
    <p style="margin-top:12px">${ground > 440 ? 'That is nearly as fast as anywhere on Earth, and a rocket that flies east gets it for free.' : ground > 330 ? 'A rocket that flies east gets that speed for free. At the equator it would be 1,670.' : 'That is little compared with 1,670 at the equator. For orbits over the poles it doesn’t matter.'}</p>
    ${some(ahead(from, now).slice(0, 8), 'Next from here', 'port')}${some(behind(from, now).slice(0, 5), 'The last from here', 'port')}
    ${from.length ? '' : soft('No launch is planned here in the coming months, as far as we know.')}
    ${button('All spaceports', 'liftoff:ports', true)}`,
  ];
}
function everyPort() {
  const busy = files.ports.filter(p => p.next || p.last),
    quiet = files.ports.filter(p => !busy.includes(p)),
    line = p => [`liftoff:port/${esc(p.key)}`, esc(p.name), p.next ? dayOf(p.next) : p.last ? dayOf(p.last) : '', esc(p.line ?? p.country ?? '')];
  return [
    'Spaceports',
    `${back()}<h2>Spaceports</h2>
    <p>Rockets leave from places with nobody downrange: from a coast with the sea to the east or south, or from a desert or steppe. Close to the equator, the turning Earth helps them most.</p>
    <h3>In use these months</h3>${rows(busy.map(line))}
    <h3>The others</h3>${rows(quiet.map(line))}`,
  ];
}

// --- Rockets -------------------------------------------------------------------------------------------------------------------

const tons = t => `${num(t < 20 ? Math.round(t * 10) / 10 : Math.round(t))} ${t === 1 ? 'ton' : 'tons'}`;
function rocketPage(r) {
  const now = Date.now(),
    { UNKNOWN } = known.about.rockets,
    kinds = [...r.kinds.values()],
    k = [...kinds].sort((a, b) => !!b.mass - !!a.mass || (b.flown ?? 0) - (a.flown ?? 0))[0],
    names = kinds.map(k => esc(k.name)),
    told = k && (k.mass || k.flown), // of those that have not flown, the library often says little
    tall = r.tall ?? k?.long;
  return [
    r.name,
    `${back()}<h2>${esc(r.name)}</h2>${soft(esc(r.from ?? ''))}
    ${story(...(r.text ?? [UNKNOWN]))}
    ${rideOne(ahead(r.flights, now)[0] ?? behind(r.flights, now)[0])}
    ${facts([
      tall && ['Height', `${num(tall)} m`],
      k?.mass && ['Weight, with fuel', tons(k.mass)],
      k?.push && ['It pushes with', tons(k.push / 9.81)],
      k?.low && ['Into low orbit', tons(k.low / 1000)],
      k?.high && ['Toward high orbit', tons(k.high / 1000)],
      k?.first && ['First flight', clock.long(Date.parse(`${k.first}T12:00Z`))],
      k?.flown > 0 && ['Flights so far', num(k.flown)],
      k?.flown > 0 && ['Failed', k.failed ? num(k.failed) : 'None'],
      k?.landed > 0 && ['Landings', num(k.landed)],
    ])}
    ${soft([told && k.name !== r.name && `These figures are for ${esc(k.name)}.`, kinds.length > 1 && `These months, it flies as ${names.slice(0, -1).join(', ')} and ${names.at(-1)}.`].filter(Boolean).join(' '))}
    ${some(ahead(r.flights, now).slice(0, 8), 'Next flights', 'rocket')}${some(behind(r.flights, now).slice(0, 5), 'Last flights', 'rocket')}
    ${r.flights.length ? '' : `<p style="margin-top:12px">${soft('No flight is planned in the coming months, as far as we know.')}</p>`}
    ${button('All rockets', 'liftoff:rockets', true)}`,
  ];
}
function everyRocket() {
  const now = Date.now(),
    lands = new Map();
  for (const r of files.rockets) {
    const from = r.from ?? 'Others';
    (lands.get(from) ?? lands.set(from, []).get(from)).push(r);
  }
  const line = r => {
    const l = ahead(r.flights, now)[0] ?? behind(r.flights, now)[0];
    return [`liftoff:rocket/${esc(r.key)}`, esc(r.name), l ? dayOf(l) : '', esc(r.line ?? '')];
  };
  return [
    'Rockets',
    `${back()}<h2>Rockets</h2>
    <p>These are the rockets that fly now, or soon will. The dates are of their next flight, or of the last if none is planned.</p>
    ${[...lands].map(([from, list]) => `<h3>${esc(from)}</h3>${rows(list.map(line))}`).join('')}`,
  ];
}

// --- The big sentence -------------------------------------------------------------------------------------------------------

/** "Falcon 9 leaves Vandenberg in 9:21:14." If only the hour is known, about how long. */
export function sayNext(l, now = Date.now()) {
  const rocket = whole(rocketOf(l)),
    who = `${rocket} leaves ${l.port.name}`;
  if (l.at < now) return `${rocket} should be on its way from ${l.port.name}.`;
  if (l.at - now > DAY || !l.timed) return `${who} ${stop(whenOf(l, clock, utc, now))}`;
  return l.exact ? `${who} in ${ticking(l.at, now)}.` : `${who} in about ${lasting((l.at - now) / 1000)}.`;
}
export function sayLiftoffs() {
  const l = state.liftoffs;
  if (!files.list || !known.about || !l || l.waiting) return '';
  if (l.launch) return l.launch.over ? `${whole(rocketOf(l.launch))} left ${l.launch.port.name} ${stop(clock.soon(l.launch.at))}` : sayNext(l.launch);
  if (l.port) return l.port.line ?? '';
  if (l.rocket) return l.rocket.line ?? '';
  const next = nextOf(files.list, Date.now());
  return next ? sayNext(next) : '';
}
/** One that leaves within the hour, or should have left just now. */
function atTheDoor(now) {
  const l = files.list && known.about && nextOf(files.list, now);
  return l && l.at > now - 15 * MIN && l.at < now + HOUR ? l : null;
}
/** For the card of the visitor's place, when one is about to leave. */
export function sayLiftoffSoon(now = Date.now()) {
  const l = atTheDoor(now);
  if (!l) return '';
  return l.at > now ? `${rocketOf(l)} leaves ${l.port.name} in ${l.exact ? '' : 'about '}${plural(Math.max(1, Math.round((l.at - now) / MIN)), 'minute')}.` : sayNext(l, now);
}
/** What goes with that sentence, if somebody shows it: the way to the real thing, and to its page. */
export function liftoffSoonBar(now = Date.now()) {
  const l = atTheDoor(now),
    live = l && webcastButton(l);
  return live ? `${live}${button('About this launch', `liftoff:${esc(l.slug)}`, true)}` : '';
}
