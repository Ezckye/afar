// What the card, the large sentence and the bar over the foot of the picture say about space news.
import { state } from '../state.js';
import { clock } from '../time.js';
import { known } from '../know.js';
import { aboutThis, files, flightFor, inList } from '../news.js';
import { runs } from '../tour.js';
import { FEEDS, othersOn } from '../../news.js';
import { count, plural, stop, upper } from '../../words.js';
import { esc, soft, story as told, link, button, toExplore, rows } from './parts.js';
import { rocketOf } from './liftoffs.js';

const TITLE = 'Space news',
  API = '<a href="https://spaceflightnewsapi.net/" target="_blank" rel="noopener">Spaceflight News API</a> by The Space Devs';
/** What to call a source, and who they are. */
const sourceOf = key => known.about?.news.SOURCES[key] ?? [key, ''];
export const nameOf = key => sourceOf(key)[0];
/** "NASA, SpaceNews and Spaceflight Now" */
const and = names => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);
const toStory = s => `news:story:${esc(s.id)}`,
  /** One below the other, each with who has it and since when. */
  listed = stories => rows(stories.map(s => [toStory(s), esc(s.title), '', esc(`${nameOf(s.from)}, ${clock.ago(s.at)}`)])),
  outside = (s, text, act = '') => `<a href="${esc(s.url)}" target="_blank" rel="noopener"${act && ` class="${act}"`}>${text}</a>`,
  /** To the story itself. Over the picture on a phone there is no room for the name of the source, but that stands right above it. */
  readIt = s => outside(s, `Read it <span class="on-wide">at ${esc(nameOf(s.from))}</span><span class="on-phone">there</span>`, 'act');

/* ---------- The list ---------- */

/** All of them by day. Where all are from one source, who wrote it says more than that. */
function byDay(list, from) {
  const days = new Map();
  for (const s of list) {
    const day = upper(clock.day(s.at).replace(/^on /, '')),
      note = [from ? s.by : nameOf(s.from), day === 'Today' && clock.ago(s.at)].filter(Boolean).join(', ');
    days.set(day, [...(days.get(day) ?? []), [toStory(s), esc(s.title), '', esc(upper(note))]]);
  }
  return [...days].map(([day, stories]) => `<h3>${day}</h3>${rows(stories)}`).join('');
}
function listCard({ from, shown }) {
  const list = inList(),
    more = list.length > shown ? `<p>${link('Show more', 'news:longer')}</p>` : '',
    days = byDay(list.slice(0, shown), from) + more;
  if (from) return [TITLE, `<button class="back" data-do="news:from">All space news</button><h2>${esc(nameOf(from))}</h2>${told(sourceOf(from)[1])}${days}`];
  const many = new Map();
  for (const s of files.list) many.set(s.from, (many.get(s.from) ?? 0) + 1);
  const sources = [...many].sort((a, b) => b[1] - a[1]),
    talked = files.talked.map(({ story, from }) => [toStory(story), esc(story.title), '', esc(and(from.map(nameOf)))]);
  return [
    TITLE,
    `${toExplore}<h2>${TITLE}</h2>
    ${told(`${count(sources.length, 'newsroom', 'newsrooms, agencies and observatories')} have written this. Press a story, and the picture shows what it is about. From there you can read all of it, where it was written.`)}
    ${button('Play the news', 'news:play')}
    ${talked.length ? `<h3>Most talked about</h3>${rows(talked)}` : ''}
    ${days}
    <h3>Who writes this</h3>${rows(sources.map(([key, n]) => [`news:from:${esc(key)}`, esc(nameOf(key)), plural(n, 'story', 'stories'), esc(sourceOf(key)[1])]))}
    <p class="soft credit" style="margin-top:12px">The headlines and first sentences are theirs. Most of them come through the ${API}, the others from the feeds of ${and(FEEDS.map(f => nameOf(f.from)))}. What companies write about themselves is left out.</p>`,
  ];
}

/* ---------- One story ---------- */

/** What is on the picture while it is open: the thing itself, the last flight of a rocket, or the Earth, if it is about none of what is here. */
function pictureOf(s) {
  const l = flightFor(s);
  if (l) return `${rocketOf(l)} on its way up${l.over || l.timed ? `, as it ${l.over ? 'left' : 'will leave'} ${clock.day(l.at)}` : ''}.`;
  return upper(stop(s.name ?? known.about.news.HOME[1]));
}
function storyCard({ story: s }) {
  const [name, line] = sourceOf(s.from),
    others = othersOn(s, files.list, known.about.news).slice(0, 5);
  return [
    'About this story',
    `<button class="back" data-do="news:list">All space news</button><p class="headline">${esc(s.title)}</p><h2>${esc(name)}</h2>
    ${soft(esc(upper(`${clock.ago(s.at)}${s.by ? `, by ${s.by}` : ''}`)))}
    ${s.text ? `<blockquote>${esc(s.text)}</blockquote>` : ''}
    ${outside(s, `Read it at ${esc(name)}`, 'act')}<span class="on-phone">${button('Next story', 'news:next', true)}</span>
    <h3>On the picture</h3><p>${esc(pictureOf(s))}${s.to ? ` ${link('More about it', 'news:more')}` : ''}</p>
    ${others.length ? `<h3>Others about the same</h3>${listed(others)}` : ''}
    <h3>Who wrote this</h3><p>${esc(line || `${name} is one of the sources of this list.`)} ${link('All its stories here', `news:from:${esc(s.from)}`)}</p>`,
  ];
}

export function newsCard() {
  const n = state.news;
  if (!n.waiting) return n.story ? storyCard(n) : listCard(n);
  return [TITLE, `<h2>${TITLE}</h2>${files.trouble ? `${soft('The news isn’t answering.')}${button('Try again', 'news:again')}` : soft('Fetching the news…')}`];
}

/** For the end of any other page: what they write about the thing that it shows. */
export function inTheNews() {
  const stories = aboutThis();
  return stories.length ? `<h3>In the news</h3>${listed(stories.slice(0, 3))}` : '';
}

/* ---------- Over the picture ---------- */

/** The headline, and under it who has it. */
export function newsLine() {
  const { lead } = state.news;
  return lead ? [lead.title, `${nameOf(lead.from)}, ${clock.ago(lead.at)}`] : ['', ''];
}
export function newsBar() {
  const { lead, story, play } = state.news;
  if (!lead) return [];
  if (!play) return ['news', `${readIt(lead)}${story ? button('Next story', 'news:next', true) : button('Play the news', 'news:play', true)}`];
  const { list, i, paused } = play;
  return [
    'going',
    `<div class="steps" aria-hidden="true">${list.map((s, n) => `<i data-do="news:stop:${n}" title="${esc(s.title)}" class="${n < i ? 'past' : n === i ? 'current' : ''}"></i>`).join('')}</div>
    <p>${i + 1} of ${list.length}</p>${outside(lead, 'Read it')}
    ${runs() ? `<button data-do="news:pause">${paused ? 'Go on' : 'Pause'}</button>` : ''}<button data-do="news:next">Next</button><button data-do="news:list">End</button>`,
  ];
}
export const asideBar = () => ['aside', `${button('Back to the news', 'news:back')}${button('End it', 'news:end', true)}`];
