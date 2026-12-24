// What people have written on the board, for whoever opens it while GitHub doesn't answer. The page itself asks GitHub for the latest.
import { get, save } from '../lib.mjs';
import { postsFrom, postsUrl } from '../../site/js/board.js';

export async function board() {
  const { GITHUB_TOKEN: token } = process.env, // without one, GitHub answers only 60 times an hour, and many share that
    posts = postsFrom(await get(postsUrl, { as: 'json', headers: token ? { authorization: `Bearer ${token}` } : {} }));
  await save('board.json', { at: new Date().toISOString(), posts });
  return { posts: posts.length };
}
