// What is new in space, in the words of those who write about it. Most of it comes from the Spaceflight News API, which collects the stories of
// about forty newsrooms, agencies and companies, and the rest from the feeds of a few more. Only headlines, first sentences and addresses are kept.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { get, save, published, DATA } from '../lib.mjs';
import { newsUrl, FEEDS, KEPT, carriedOn, fromApi, fromFeed, isNews, merge, recent } from '../../site/js/news.js';

/** The API gives up to 500 at once. */
const MOST = 500;

export async function news() {
  await published(['news.json']).catch(() => false); // carry on from the newest list there is
  const old = await readFile(join(DATA, 'news.json'), 'utf8').then(JSON.parse).then(d => d.stories ?? [], () => []),
    now = Date.now(),
    others = FEEDS.map(f => f.from),
    how = { tries: 3, timeout: 30_000 },
    sources = [
      { name: 'Spaceflight News API', mine: s => !others.includes(s.from), ask: () => get(newsUrl(MOST, now - KEPT * 864e5), { as: 'json', ...how }).then(fromApi) },
      ...FEEDS.map(({ from, url }) => ({ name: from, mine: s => s.from === from, ask: () => get(url, how).then(xml => fromFeed(xml, from)) })),
    ],
    trouble = [],
    answers = await Promise.all(
      sources.map(async ({ name, mine, ask }) => {
        try {
          const fresh = await ask();
          if (!fresh.length) throw new Error('there is no story in the answer');
          console.log(`  ${name}: ${fresh.length}`);
          return [fresh, carriedOn(old.filter(mine), fresh)];
        } catch (e) {
          trouble.push(name);
          console.warn(`  ${name}: ${e.message}`);
          return [[], old.filter(mine)];
        }
      }),
    );
  if (trouble.length === sources.length) throw new Error('none of the sources answered');
  const stories = recent(merge(...answers.map(a => a[0]), ...answers.map(a => a[1])), now).filter(isNews);
  await save('news.json', { from: `The Spaceflight News API by The Space Devs, and the feeds of ${others.slice(0, -1).join(', ')} and ${others.at(-1)}`, at: new Date(now).toISOString(), stories });
  for (const s of stories) console.log(`  | ${s.from} | ${s.title}${s.by ? ` | by ${s.by}` : ''}${s.launches ? ` | ${s.launches.length} launches` : ''}${s.events ? ' | events' : ''}${s.top ? ' | top' : ''}`);
  return { stories: stories.length, from: new Set(stories.map(s => s.from)).size, ...(trouble.length && { trouble }) };
}
