// The board: the links that open GitHub's form, and what the page makes of what people write there.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { ASKED, BECAME, KINDS, REPO, addressIn, inOrder, plainText, postsFrom, postsUrl, repliesFrom, repliesUrl, titleOf, writeUrl } from '../site/js/board.js';
import { thingAt } from '../site/js/explore.js';

const FORMS = new URL('../.github/ISSUE_TEMPLATE/', import.meta.url),
  form = (words, where = '_No response_') => `### ${ASKED.words}\n\n${words}\n\n### ${ASKED.where}\n\n${where}`,
  issue = (more = {}) => ({
    number: 7,
    title: 'Show the far side of the Moon',
    body: form('All of it, please.'),
    state: 'open',
    state_reason: null,
    labels: [{ name: 'suggestion' }],
    user: { login: 'anna', type: 'User' },
    author_association: 'NONE',
    created_at: '2026-12-24T07:00:00Z',
    comments: 2,
    reactions: { '+1': 3, '-1': 1 },
    ...more,
  }),
  one = more => postsFrom([issue(more)])[0];

test('the board: every kind of post has a form on GitHub that asks for what the page fills in', () => {
  for (const [kind, { name, line }] of Object.entries(KINDS)) {
    const text = readFileSync(new URL(`${kind}.yml`, FORMS), 'utf8');
    assert.match(text, new RegExp(`^name: ${name}$`, 'm'));
    assert.match(text, new RegExp(`^labels: \\[${kind}\\]$`, 'm'));
    for (const [id, label] of Object.entries(ASKED)) assert.match(text, new RegExp(`id: ${id}\\n +attributes:\\n +label: ${label}\\n`), `${kind}: ${id}`);
    assert.match(line, /^[A-Z].{20,60}\.$/);
  }
  assert.deepEqual(readdirSync(FORMS).sort(), [...Object.keys(KINDS).map(k => `${k}.yml`), 'config.yml'].sort());
});

test('the board: a link carries everything that was typed', () => {
  const { url, cut } = writeUrl({ kind: 'improvement', title: ' Rings & moons: 100% wrong? #1 ', words: 'First line\n\nПривет, 你好', where: 'ground/mars/Valles%20Marineris' }),
    { origin, pathname, searchParams } = new URL(url);
  assert.equal(origin + pathname, `https://github.com/${REPO}/issues/new`);
  assert.equal(cut, false);
  assert.deepEqual(Object.fromEntries(searchParams), {
    template: 'improvement.yml',
    title: 'Rings & moons: 100% wrong? #1',
    words: 'First line\n\nПривет, 你好',
    where: 'https://afar.ezcky.dev/#ground/mars/Valles%20Marineris',
  });
  assert.deepEqual(Object.fromEntries(new URL(writeUrl({ kind: 'comment', title: '  ' }).url).searchParams), { template: 'comment.yml' }, 'nothing empty');
});

test('the board: a text that is too long for a link stays behind, and the page is told', () => {
  for (const words of ['Long. '.repeat(900), '你好'.repeat(400)]) {
    const { url, cut } = writeUrl({ kind: 'comment', title: 'Hello', words, where: 'out' });
    assert.equal(cut, true);
    assert.ok(url.length < 300);
    assert.deepEqual([...new URL(url).searchParams.keys()], ['template', 'title', 'where']);
  }
  const { url, cut } = writeUrl({ kind: 'comment', title: 'x'.repeat(120), words: 'Three words more. '.repeat(170) });
  assert.equal(cut, false, 'about 3,000 letters fit');
  assert.ok(encodeURIComponent(url).length < 8000, 'also when GitHub packs it once more for signing in');
});

test('the board: what was filled in comes back', () => {
  assert.deepEqual(one(), {
    n: 7,
    kind: 'suggestion',
    title: 'Show the far side of the Moon',
    words: 'All of it, please.',
    at: null,
    by: 'anna',
    maker: false,
    ms: Date.UTC(2026, 11, 24, 7),
    votes: 3,
    replies: 2,
    became: '',
  });
  const { words, at } = one({ body: form('Look at this.\r\n\r\n### My own heading\r\n\r\nAnd more.', 'https://afar.ezcky.dev/#ground/mars/Valles%20Marineris') });
  assert.equal(words, 'Look at this.\n\nMy own heading\n\nAnd more.', 'headings of their own are part of the text');
  assert.equal(at, 'ground/mars/Valles Marineris');
  assert.equal(thingAt(at).key, 'ground');
  assert.equal(one({ body: form('_No response_') }).words, '');
  assert.equal(one({ body: 'Written without the form.' }).words, 'Written without the form.');
  for (const body of [null, undefined, '']) assert.equal(one({ body }).words, '');
});

test('the board: what is not a post, or was taken off, is not shown', () => {
  const gone = [
    { pull_request: { url: '' } },
    { labels: [{ name: 'suggestion' }, { name: 'hidden' }] },
    { labels: ['Invalid'] },
    { labels: [{ name: 'duplicate' }] },
    { state: 'closed', state_reason: 'duplicate' },
    { locked: true, active_lock_reason: 'spam' },
  ];
  assert.deepEqual(postsFrom(gone.map(issue)), []);
  assert.equal(postsFrom([issue({ locked: true, active_lock_reason: 'resolved' })]).length, 1);
});

test('the board: kinds and what has become of a post', () => {
  const kind = (...labels) => one({ labels: labels.map(name => ({ name })) }).kind;
  assert.deepEqual([kind('comment'), kind('Improvement'), kind('bug'), kind('accessibility'), kind('enhancement'), kind(), kind('question'), kind('planned', 'suggestion')], ['comment', 'improvement', 'improvement', 'improvement', 'suggestion', 'comment', 'comment', 'suggestion']);
  assert.equal(kind('constructor'), 'comment');
  assert.equal(one({ labels: ['suggestion', 'planned'] }).became, 'planned');
  assert.equal(one({ state: 'closed', state_reason: 'completed' }).became, 'done');
  assert.equal(one({ state: 'closed', state_reason: null }).became, 'done');
  assert.equal(one({ state: 'closed', state_reason: 'not_planned' }).became, 'no');
  assert.deepEqual(Object.keys(BECAME), ['planned', 'done', 'no']);
});

test('the board: an answer from GitHub may leave things out', () => {
  const p = postsFrom([{ number: 1, title: null, state: 'open', created_at: '2026-12-24T07:00:00Z', user: null }])[0];
  assert.deepEqual({ ...p, ms: 0 }, { n: 1, kind: 'comment', title: 'Without a title', words: '', at: null, by: '', maker: false, ms: 0, votes: 0, replies: 0, became: '' });
});

test('the board: nothing that a stranger writes is more than words', () => {
  const says = (from, to) => assert.equal(plainText(from), to);
  says('Hi <img src=x onerror=alert(1)> there', 'Hi there');
  says('<script>alert(1)</script>', 'alert(1)');
  says('<<b>script>alert(1)<</b>/script>', '<script>alert(1)</script>'); // what is left is written out by the page, never run
  says('Look ![a cat](https://evil.example/cat.png) and ![](https://evil.example/x.png)', 'Look (picture: a cat) and (picture)');
  says('Press [here](https://evil.example)', 'Press here');
  says('<!-- not meant to be seen --> Seen', 'Seen');
  says('# Big\n**bold** and `code`\n```js\nx = 1\n```', 'Big\nbold and code\n\nx = 1');
  says('2 * 3 * 4 and a_b_c and < 5', '2 * 3 * 4 and a_b_c and < 5');
  says('abc\u202edef\u200b\u2066', 'abcdef');
  says('می\u200cخواهم 👩\u200d🚀', 'می\u200cخواهم 👩\u200d🚀');
  says(`Z${'\u0301'.repeat(60)}algo`, `Z${'\u0301'.repeat(4)}algo`);
  says('a\n\n\n\n\nb   c\t d', 'a\n\nb c d');
  says('Größe, 天気, ¿qué?', 'Größe, 天気, ¿qué?');
  assert.equal(titleOf(' Two\nlines  <b>and</b>\u202e more '), 'Two lines and more');
  assert.equal(titleOf('\u200b \u3164'), 'Without a title');
});

test('the board: a very long text ends at a word', () => {
  const text = plainText('Seven letters. '.repeat(2000));
  assert.ok(text.length <= 4000 && text.length > 3900);
  assert.match(text, /(letters\.|Seven)…$/);
  assert.equal(plainText('x'.repeat(9000)).length, 4000);
  const began = performance.now();
  for (const bad of ['[', '![', '[a', '[a](', '<a', '<a ', '**', '**a', '__a ', '<!--', '`', '`a', '\n ', ' ', '\u0301', '\n ###']) plainText(bad.repeat(6e4) + 'x');
  assert.ok(performance.now() - began < 1500, 'nobody can hold the page up with one');
});

test('the board: a link in a post only leads to a part of this page', () => {
  assert.equal(addressIn('See https://afar.ezcky.dev/#world/saturn here'), 'world/saturn');
  assert.equal(addressIn('https://afar.ezcky.dev/#stars/orion/ages'), 'stars/orion/ages');
  for (const no of ['https://evil.example/#world/saturn', 'https://afar.ezcky.dev.evil.example/#world/mars', 'http://afar.ezcky.dev/#world/mars', 'https://afar.ezcky.dev/', 'https://afar.ezcky.dev/#hello/voyager1/abc/Rude', 'https://afar.ezcky.dev/#feedback/3', 'https://afar.ezcky.dev/#%E0%A4%A', 'javascript:alert(1)', '', null])
    assert.equal(addressIn(no), null, String(no));
});

test('the board: the order of the posts', () => {
  const day = (n, votes, became = '') => ({ n, votes, became, ms: n * 864e5 }),
    posts = [day(1, 9), day(2, 0, 'done'), day(3, 4, 'planned'), day(4, 50, 'no'), day(5, 9), day(6, 30, 'done')],
    order = by => inOrder(posts, by).map(p => p.n);
  assert.deepEqual(order('newest'), [6, 5, 3, 2, 1, 4]);
  assert.deepEqual(order('votes'), [5, 1, 3, 6, 2, 4]);
  assert.equal(posts[0].n, 1, 'the list itself stays as it is');
});

test('the board: replies, and which are the maker’s', () => {
  const reply = (login, more) => ({ user: { login, type: 'User' }, author_association: 'NONE', created_at: '2026-12-24T08:00:00Z', body: 'Good idea.', ...more });
  const list = repliesFrom([reply('ben'), reply('Ezckye', { author_association: 'OWNER', body: '**Done**, thank you.' }), reply('some-bot', { user: { login: 'some-bot', type: 'Bot' } }), reply('mia', { body: '<!-- -->' }), { ...reply('x'), user: null }]);
  assert.deepEqual(list.map(r => [r.by, r.maker, r.words]), [['ben', false, 'Good idea.'], ['Ezckye', true, 'Done, thank you.'], ['', false, 'Good idea.']]);
});

test('the board: asks GitHub for the posts of this repository', () => {
  for (const url of [postsUrl, repliesUrl(7)]) assert.ok(url.startsWith(`https://api.github.com/repos/${REPO}/issues`));
  assert.equal(new URL(postsUrl).searchParams.get('state'), 'all');
});
