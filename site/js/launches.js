// When each satellite went up, and how many of today's were up at any moment since the first of them.
const YEAR = 365.25 * 864e5;

/** A moment as a year with a fraction: 2019.5 is the middle of 2019. And back. */
export const yearOf = ms => {
  const year = new Date(ms).getUTCFullYear(),
    start = Date.UTC(year, 0);
  return year + (ms - start) / (Date.UTC(year + 1, 0) - start);
};
export const momentOf = year => Date.UTC(Math.floor(year), 0) + (year % 1) * YEAR;

/**
 * Everything the list of satellites says about launches: `born` is the year each one went up, `first` the first year of all, `last` this
 * moment, and `perYear` how many there are from each year. `half` is when half of them were up, and `busiest` the year with the most.
 */
export function launchesOf({ launch, intl }, now) {
  const last = yearOf(now),
    born = new Float32Array(launch.length);
  let before = 0;
  launch.forEach((day, i) => {
    // The newest have no date yet, but their official number begins with the year. They are listed in the order they went up.
    const year = +intl[i].slice(0, 4) || Math.floor(last),
      known = day && yearOf(Date.parse(day));
    before = Math.min(last, known || (Math.floor(before) === year ? before : year + 0.5));
    born[i] = before;
  });
  const sorted = Float32Array.from(born).sort(),
    first = Math.floor(sorted[0]),
    perYear = new Array(Math.floor(last) - first + 1).fill(0);
  for (const year of born) perYear[Math.min(Math.floor(year), Math.floor(last)) - first]++;
  const most = Math.max(...perYear);
  return {
    born,
    first,
    last,
    perYear,
    half: sorted[sorted.length >> 1],
    busiest: { year: first + perYear.indexOf(most), count: most },
    /** How many had gone up by then. */
    upBy(year) {
      let low = 0,
        high = sorted.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (sorted[middle] <= year) low = middle + 1;
        else high = middle;
      }
      return low;
    },
  };
}
