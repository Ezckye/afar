// The board: what people have to say about this page. Every post is an issue in its repository on GitHub, because the page has no server of its
// own that could keep them. This makes the links that open GitHub's form with everything filled in, and turns what comes back into posts.
// https://docs.github.com/en/rest/issues/issues, https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-an-issue
export const REPO = 'Ezckye/afar';
const HOME = 'https://afar.ezcky.dev/',
  ISSUES = `https://api.github.com/repos/${REPO}/issues`;

/** What a post can be. Each has a label and a form of the same name there: see .github/ISSUE_TEMPLATE. */
export const KINDS = {
  suggestion: { name: 'Suggestion', many: 'Suggestions', line: 'Something new that you would like to see here.' },
  improvement: { name: 'Improvement', many: 'Improvements', line: 'Something that could be better, or that doesn’t work.' },
  comment: { name: 'Comment', many: 'Comments', line: 'Anything else: a question, a thought, or just hello.' },
};
/** What the fields of those forms are called, which is how they come back. */
export const ASKED = { words: 'In your own words', where: 'Where in Afar' };

/** Which labels make a post what it is: those of the forms, and some that the repository had before. */
const KIND_OF = new Map([...Object.keys(KINDS).map(k => [k, k]), ['enhancement', 'suggestion'], ['bug', 'improvement'], ['accessibility', 'improvement']]),
  GONE = ['hidden', 'invalid', 'duplicate']; // whatever has one of these is not shown
/** What has become of a post, in words. */
export const BECAME = { planned: 'Planned', done: 'Done', no: 'Not planned' };

// --- Writing ----------------------------------------------------------------------------------------------------------------

/** GitHub turns down an address that is too long, and packs it a second time for those who have to sign in first. */
const LONGEST = 4500;
/** The address of the form, filled in. `cut` says that the text was too long for it and has to be pasted there. */
export function writeUrl({ kind, title = '', words = '', where = '' }) {
  const make = text => {
    const filled = new URLSearchParams({ template: `${kind}.yml` });
    for (const [name, value] of Object.entries({ title, words: text, where: where && HOME + '#' + where })) if (value.trim()) filled.set(name, value.trim());
    return `https://github.com/${REPO}/issues/new?${filled}`;
  };
  const whole = make(words),
    cut = whole.length > LONGEST;
  return { url: cut ? make('') : whole, cut };
}

// --- Reading ----------------------------------------------------------------------------------------------------------------

/** As many as GitHub gives at once. All of them are there: see allUrl. */
export const MOST = 100;
export const postsUrl = `${ISSUES}?state=all&sort=created&direction=desc&per_page=${MOST}`;
export const repliesUrl = n => `${ISSUES}/${n}/comments?per_page=${MOST}`;
/** Where a post can be answered and voted for, and where all of them are. */
export const pageOf = n => `https://github.com/${REPO}/issues/${n}`;
export const allUrl = `https://github.com/${REPO}/issues?q=is%3Aissue`;

/** Letters that nobody sees, or that turn the rest of a line around. Joiners stay, because some scripts can't do without them. */
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u180e\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\ufff9-\ufffb]/g;
/** What somebody has written, as nothing but words and paragraphs: no pictures, no links to press, nothing for a browser to run. */
export function plainText(text, most = 4000) {
  const plain = String(text ?? '')
    .slice(0, most * 8)
    .replace(/\r\n?/g, '\n')
    .replace(/<!--[\s\S]*?(?:-->|$)/g, '')
    .replace(/<\/?[a-z][^<>]*>/gi, '')
    .replace(/!\[([^[\]\n]*)\]\([^()\n]*\)/g, (_, name) => (name.trim() ? `(picture: ${name.trim()})` : '(picture)'))
    .replace(/\[([^[\]\n]+)\]\([^()\n]*\)/g, '$1')
    .replace(/^ {0,3}(?:```|~~~).*$/gm, '')
    .replace(/^ {0,3}#{1,6} +/gm, '')
    .replace(/(\*\*|__)(?=\S)(.+?)\1/g, '$2')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(HIDDEN, '')
    .replace(/(\p{M}{4})\p{M}+/gu, '$1') // letters with towers of accents
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (plain.length <= most) return plain;
  const end = plain.slice(0, most - 1),
    word = end.search(/\s\S*$/); // don't stop in the middle of one, unless it is endless
  return `${end.slice(0, word > most * 0.8 ? word : undefined)}…`;
}
/** The same for something that is one line. */
const oneLine = (text, most) => plainText(text, most).replace(/\s+/g, ' ');
export const titleOf = text => oneLine(text, 160) || 'Without a title';

/** The part of this page that a post is about, as an address of ours, or null. Never a place outside, and never a message from somebody. */
export function addressIn(text) {
  const [, way] = String(text ?? '').match(/https:\/\/afar\.ezcky\.dev\/#([a-z][^\s"'<>`]{0,200})/) ?? [];
  if (!way || /^(hello|feedback|explore)\b/.test(way)) return null;
  try {
    return decodeURI(way);
  } catch {
    return null;
  }
}
/** The form puts each field under a heading. Whoever wrote without it, or put headings into the text, still gets to say everything. */
function fieldsOf(body) {
  const [before, ...parts] = String(body ?? '')
      .replace(/\r\n?/g, '\n')
      .split(/^### /m),
    said = [before];
  let where = '';
  for (const part of parts) {
    const [head, ...lines] = part.split('\n'),
      text = lines.join('\n').trim(),
      empty = text === '_No response_';
    if (head.trim() === ASKED.where) where = empty ? '' : text;
    else if (head.trim() !== ASKED.words) said.push(head, text);
    else if (!empty) said.push(text);
  }
  return { words: plainText(said.join('\n\n')), at: addressIn(where) };
}

const labelsOf = i => (i.labels ?? []).map(l => (typeof l === 'string' ? l : (l.name ?? '')).toLowerCase());
function becameOf(i, labels) {
  if (i.state === 'closed') return i.state_reason === 'not_planned' || labels.includes('wontfix') ? 'no' : 'done';
  return labels.includes('planned') ? 'planned' : '';
}
/** Which of GitHub's issues are posts, and what the page needs of each. */
export function postsFrom(issues) {
  return issues
    .filter(i => !i.pull_request && i.state_reason !== 'duplicate' && !(i.locked && i.active_lock_reason === 'spam') && !labelsOf(i).some(l => GONE.includes(l)))
    .map(i => {
      const labels = labelsOf(i),
        { words, at } = fieldsOf(i.body);
      return {
        n: i.number,
        kind: labels.map(l => KIND_OF.get(l)).find(Boolean) ?? 'comment',
        title: titleOf(i.title),
        words,
        at,
        by: oneLine(i.user?.login, 40),
        maker: i.author_association === 'OWNER',
        ms: Date.parse(i.created_at),
        votes: i.reactions?.['+1'] ?? 0,
        replies: i.comments ?? 0,
        became: becameOf(i, labels),
      };
    });
}
/** The answers to one of them, the oldest first. */
export const repliesFrom = comments =>
  comments
    .filter(c => c.user?.type !== 'Bot')
    .map(c => ({ by: oneLine(c.user?.login, 40), maker: c.author_association === 'OWNER', ms: Date.parse(c.created_at), words: plainText(c.body) }))
    .filter(c => c.words);

/** What goes to the end of the list. Votes say what people still want, so then whatever is done goes there too. */
const LAST = { newest: ['no'], votes: ['done', 'no'] };
export const inOrder = (posts, by) =>
  [...posts].sort((a, b) => LAST[by].indexOf(a.became) - LAST[by].indexOf(b.became) || (by === 'votes' && b.votes - a.votes) || b.ms - a.ms);
