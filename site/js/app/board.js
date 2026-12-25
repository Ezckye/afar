// The board: what people say about this page, and a place to say something. Everyone can read it here. To write, they go on to GitHub, which
// keeps the posts, with everything they have typed filled in there. See ../board.js.
import { openPage, $ } from './state.js';
import { clock } from './time.js';
import { addressNow } from './share.js';
import { morph } from './cards/morph.js';
import { link, soft, story } from './cards/parts.js';
import { within } from '../arrivals.js';
import { local } from '../feeds.js';
import { thingAt } from '../explore.js';
import { BECAME, KINDS, MOST, allUrl, inOrder, pageOf, postsFrom, postsUrl, repliesFrom, repliesUrl, titleOf, writeUrl } from '../board.js';
import { esc, plural } from '../words.js';

const dialog = $('#board'),
  list = $('.posts', dialog),
  form = $('.write', dialog),
  WHILE = 60e3; // for so long, what we have is new enough

let posts = null, // as they came last, from GitHub or with this page
  at = 0, // when that was
  asked = 0, // when GitHub was last asked
  answered = false, // whether it has answered at all
  silent = false, // whether it didn't, the last time
  open = 0, // the number of the post that is open
  by = 'newest',
  only = '';
const replies = new Map(); // to each post that was opened: a list, or null if they can't be had

// --- Reading ----------------------------------------------------------------------------------------------------------------

/** GitHub answers anyone, but only 60 times an hour. `again` goes past the copy that the browser keeps for a minute. */
async function ask(url, again) {
  const r = await fetch(url, { cache: again ? 'no-store' : 'default', credentials: 'omit', referrerPolicy: 'no-referrer', signal: within(12e3) });
  if (!r.ok) throw new Error(`${r.status} from GitHub`);
  return r.json();
}
/** Until GitHub answers, and if it doesn't, there is the copy that came with this page. It is a few hours old at most. */
async function read(again = false) {
  if (!again && Date.now() - asked < WHILE) return;
  asked = Date.now();
  if (!posts)
    local.board().then(
      copy => {
        if (posts) return;
        ({ posts } = copy);
        at = Date.parse(copy.at);
        show();
      },
      () => {},
    );
  try {
    posts = postsFrom(await ask(postsUrl, again));
    at = Date.now();
    answered = true;
    silent = false;
  } catch (e) {
    console.warn('afar: the board:', e.message);
    silent = true;
  }
  show();
}
async function readReplies(n) {
  const p = posts?.find(p => p.n === n);
  if (!p?.replies || replies.get(n)?.length >= p.replies) return;
  replies.set(n, await ask(repliesUrl(n)).then(repliesFrom, () => null));
  show();
}

const pictureOf = p => `<img src="art/explore/${(p.at && thingAt(p.at)?.key) || 'satellites'}.webp" alt="" width="640" height="400" loading="lazy" decoding="async">`,
  whenOf = ms => clock.day(ms).replace(/^on /, ''),
  whoOf = ({ by, maker }) => (by ? `<bdi>${esc(by)}</bdi>${maker ? ', who makes Afar' : ''}` : 'someone'),
  tagOf = p => (p.became ? ` <em class="new ${p.became}">${BECAME[p.became]}</em>` : ''),
  countOf = p => [p.votes && plural(p.votes, 'vote'), p.replies && plural(p.replies, 'reply', 'replies')].filter(Boolean).join(', '),
  lineOf = p => `${KINDS[p.kind].name} by ${whoOf(p)}, ${whenOf(p.ms)}`;

const row = p =>
  `<li><button data-do="board:post:${p.n}">${pictureOf(p)}<b><bdi>${esc(p.title)}</bdi>${tagOf(p)}</b><span>${lineOf(p)}${countOf(p) ? `<br>${countOf(p)}` : ''}</span></button></li>`;
const choice = (what, text, on) => `<button data-do="board:${what}" aria-pressed="${on}">${text}</button>`;
/** With only a few posts there is nothing to look through. */
function sorting() {
  if (posts.length < 5) return '';
  const kinds = Object.keys(KINDS).filter(k => posts.some(p => p.kind === k));
  return `<div class="sorting">${kinds.length > 1 ? `<div role="group" aria-label="Show">${[['', 'All'], ...kinds.map(k => [k, KINDS[k].many])].map(([k, text]) => choice(`only:${k}`, text, only === k)).join('')}</div>` : ''}<div role="group" aria-label="Order">${choice('by:newest', 'Newest', by === 'newest')}${choice('by:votes', 'Most votes', by === 'votes')}</div></div>`;
}
const big = text => `<p class="big">${text}</p>`,
  again = link('Ask again', 'board:again'),
  noAnswer = () => big('The posts are kept on GitHub, which isn’t answering right now.') + `<p>${again}</p>`;
function everyPost() {
  if (!posts?.length) return silent ? noAnswer() : big(posts ? 'Nobody has written anything yet. Yours would be the first.' : 'Fetching what people have written…');
  return [
    sorting(),
    silent ? soft(`GitHub, where the posts are kept, isn’t answering right now. This is how the board looked ${clock.soon(at)}. ${again}`) : '',
    `<ul class="rows pictured">${inOrder(posts.filter(p => !only || p.kind === only), by).map(row).join('')}</ul>`,
    posts.length >= MOST ? soft(`These are the latest. <a href="${allUrl}" target="_blank" rel="noopener">All of them are on GitHub.</a>`) : '',
  ].join('');
}
const reply = r => `<li><p class="soft">${whoOf(r)}, ${whenOf(r.ms)}</p><div dir="auto">${story(...r.words.split('\n\n'))}</div></li>`;
function onePost() {
  const p = posts?.find(p => p.n === open),
    top = '<button class="back" data-do="board:all">All posts</button>';
  if (!p) return top + (silent ? noAnswer() : big(answered ? 'That post isn’t here. It may have been taken away.' : 'Fetching it…'));
  const answers = replies.get(p.n);
  return `${top}<h3 tabindex="-1"><bdi>${esc(p.title)}</bdi>${tagOf(p)}</h3>
    <p class="soft">${lineOf(p)}${p.votes ? `, ${plural(p.votes, 'vote')}` : ''}</p>
    <div class="said" dir="auto">${story(...p.words.split('\n\n'))}</div>
    ${p.at ? `<button class="seen" data-do="open:${esc(p.at)}">${pictureOf(p)}<span>See what they saw</span></button>` : ''}
    ${p.replies ? `<h4>${plural(p.replies, 'reply', 'replies')}</h4>${answers ? `<ol>${answers.map(reply).join('')}</ol>` : soft(answers === null ? 'They can’t be shown right now.' : 'Fetching them…')}` : ''}
    <p><a class="act second" href="${pageOf(p.n)}" target="_blank" rel="noopener">Reply or vote on GitHub</a></p>`;
}
let shown = '';
function show(fresh = false) {
  const html = open ? onePost() : everyPost();
  dialog.classList.toggle('reading', !!open);
  if (html === shown && !fresh) return;
  shown = html;
  if (fresh) list.innerHTML = html;
  else morph(list, html);
}

/** From the list to one post, and back to where we were. */
let was = 0;
function turnTo(n) {
  const before = open,
    scroller = getComputedStyle(list).overflowY === 'auto' ? list : dialog;
  if (!before) was = scroller.scrollTop;
  open = n;
  dialog.dataset.address = n ? `feedback/${n}` : 'feedback';
  show(true);
  scroller.scrollTop = n ? 0 : was;
  if (n) readReplies(n);
  $(n ? 'h3' : `[data-do="board:post:${before}"]`, list)?.focus({ preventScroll: true });
}
/** What the buttons do, by the second part of their name. */
export const ON_BOARD = {
  open: () => openBoard(),
  post: n => turnTo(+n),
  all: () => turnTo(0),
  again: () => read(true),
  by(what) {
    by = what;
    show();
  },
  only(kind = '') {
    only = kind;
    show();
  },
};
export function openBoard(n = 0) {
  begin();
  openPage(dialog);
  turnTo(n);
  read().then(() => open && readReplies(open));
}

// --- Writing ----------------------------------------------------------------------------------------------------------------

const title = $('input:not([type])', form),
  words = $('textarea', form),
  here = $('.here', form),
  on = $('.act', form),
  note = $('[role=status]', form);
$('.kinds', form).innerHTML = Object.entries(KINDS)
  .map(([kind, { name, line }], i) => `<label><input type="radio" name="kind" value="${kind}"${i ? '' : ' checked'}><span><b>${name}</b><small>${line}</small></span></label>`)
  .join('');

let where = '', // the address of what is on the picture behind the board
  copied = '', // the text that was too long for the link, once it can be pasted
  sent = null; // what was taken to GitHub: { title, before }, with the numbers of the posts that there were
const say = text => (note.textContent = text);
/** The link always leads to what has been typed so far, however it is opened. */
function fill() {
  const { url, cut } = writeUrl({
    kind: $('[name=kind]:checked', form).value,
    title: title.value,
    words: words.value,
    where: $('input', here).checked ? where : '',
  });
  on.href = url;
  return cut;
}
function begin() {
  const now = addressNow();
  where = now.startsWith('hello/') ? '' : now; // what someone writes to a spacecraft is theirs
  here.hidden = !where;
  $('b', here).textContent = $('#card .grip').textContent;
  fill();
}
form.addEventListener('input', () => {
  fill();
  if (!sent) say('');
});
title.addEventListener('keydown', e => e.key === 'Enter' && words.focus());

on.addEventListener('click', e => {
  const cut = fill();
  if (!title.value.trim()) {
    e.preventDefault();
    say('Say it in one line first. The rest can wait.');
    return title.focus();
  }
  if (cut && copied !== words.value) {
    e.preventDefault(); // so that there is time to read this, and to copy
    copied = words.value;
    (navigator.clipboard?.writeText(copied) ?? Promise.reject()).then(
      () => say('Your text is too long to go along by itself, so it has been copied. Press again to go on, and paste it there.'),
      () => {
        words.select();
        say('Your text is too long to go along by itself. Copy it, press again to go on, and paste it there.');
      },
    );
    return;
  }
  sent = { title: titleOf(title.value), before: new Set(posts?.map(p => p.n)) };
  say('GitHub is open in a new tab. Once you have sent it there, it is on this board.');
});

/** Back from GitHub: see whether it is there. The list there can be a few seconds behind. */
let looking = false;
async function look() {
  if (!sent || looking || !dialog.open) return;
  looking = true;
  for (const wait of [1500, 6000]) {
    await new Promise(done => setTimeout(done, wait));
    await read(true);
    const fresh = posts?.filter(p => !sent.before.has(p.n)) ?? [];
    if (fresh.some(p => p.title === sent.title)) {
      sent = null;
      title.value = words.value = '';
      fill();
      say('It is on the board. Thank you.');
      break;
    }
    say(fresh.length ? 'There is a new post on the board. If it is yours, thank you.' : 'It isn’t here yet. If you have sent it, it will be in a few minutes.');
  }
  looking = false;
}
addEventListener('focus', look);
