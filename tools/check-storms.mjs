// How far off are NASA's arrival forecasts? For every shock felt at Earth, take the last model run finished before it came
// and compare the two times. Only storms that did arrive can be scored this way.
import { events } from './sources/donki.mjs';
import { runsOf } from '../site/js/eruption.js';

const DAY = 864e5;

/** One result per shock: when it came, and how many hours later than the forecast. */
export async function scoreForecasts(from, to, maxAge = 24) {
  const eruptions = new Map((await events('CME', from - 8 * DAY, to, { maxAge })).map(c => [c.activityID, c])),
    shocks = await events('IPS', from, to, { location: 'Earth', maxAge });
  const out = [];
  for (const s of shocks) {
    const came = Date.parse(s.eventTime),
      runs = (s.linkedEvents ?? [])
        .flatMap(l => eruptions.get(l.activityID)?.cmeAnalyses ?? [])
        .flatMap(runsOf)
        .filter(r => r.estimatedShockArrivalTime && Date.parse(r.modelCompletionTime) < came)
        .sort((a, b) => a.modelCompletionTime.localeCompare(b.modelCompletionTime));
    const last = runs.at(-1);
    if (last) out.push([came, Math.round((came - Date.parse(last.estimatedShockArrivalTime)) / 36e4) / 10]);
  }
  return out;
}

export function summary(scores) {
  const off = scores.map(s => Math.abs(s[1])).sort((a, b) => a - b),
    late = scores.reduce((sum, s) => sum + s[1], 0) / scores.length;
  return {
    count: scores.length,
    since: new Date(Math.min(...scores.map(s => s[0]))).getUTCFullYear(),
    median: off[off.length >> 1],
    within12: Math.round((off.filter(x => x <= 12).length / off.length) * 100),
    late: Math.round(late * 10) / 10,
  };
}

if (process.argv[1] === import.meta.filename) {
  const scores = await scoreForecasts(Date.parse(process.argv[2] ?? '2020-01-01'), Date.now(), 24 * 30);
  console.log(summary(scores));
}
