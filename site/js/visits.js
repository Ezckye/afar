// How many people come here. The page has no server of its own, so GoatCounter keeps count: a free, open-source service that sets no cookies and
// keeps no internet addresses (https://www.goatcounter.com/help/privacy). A person counts once in eight hours. The addresses below are the ones in
// its documentation: https://www.goatcounter.com/help/pixel and /visitor-counter.

/** The name of our account there. Without one, nobody is asked anything. */
export const ACCOUNT = 'afar';
/** The day of the first visit that was counted. */
export const SINCE = 'December 24, 2026';

const at = account => `https://${account}.goatcounter.com`;
/** To count a visit: `from` is the website that led here, and `robot` says whether a program is steering the browser. */
export function countUrl({ from = '', robot = false, account = ACCOUNT, salt = Math.random().toString(36).slice(2, 7) } = {}) {
  const what = new URLSearchParams({ p: '/', t: 'Afar' });
  if (from) what.set('r', from);
  if (robot) what.set('b', '153'); // its own number for this
  what.set('rnd', salt); // or the browser may think that it knows the answer
  return `${at(account)}/count?${what}`;
}
/** Where the numbers are: all visits, those of the last 30 days, and of the last 7. They can be four hours old. */
export const totalUrls = (account = ACCOUNT) => ['', '?start=month', '?start=week'].map(since => `${at(account)}/counter/TOTAL.json${since}`);
/** The number in an answer. It comes as text, with thin spaces in it. Null if there is none. */
export function countIn(answer) {
  const digits = `${answer?.count ?? ''}`.replace(/[\s.,'’\u00a0\u2009\u202f]/g, '');
  return /^\d{1,12}$/.test(digits) ? +digits : null;
}
/** What to say about them. */
export function sayVisits([all, month, week], num) {
  if (!all) return '';
  const lately = [
    [month, 30],
    [week, 7],
  ].filter(([n], i) => n !== null && n < (i ? (month ?? all) : all));
  return `${num(all)} ${all === 1 ? 'visit' : 'visits'} since ${SINCE}${lately.length ? `, ${lately.map(([n, days], i) => `${num(n)} in the last ${days}${i ? '' : ' days'}`).join(' and ')}` : ''}.`;
}
