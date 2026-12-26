// A file with dates in it that calendars can read: iCalendar, see https://www.rfc-editor.org/rfc/rfc5545.
/** "20261227T094500Z": always in world time, so that every calendar puts it where it belongs. */
const stamp = ms => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
const safe = text => text.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
/** No line may be longer than 75 bytes. A longer one goes on in the next, after a space. */
function folded(line) {
  const bytes = new TextEncoder();
  let out = '',
    long = 0;
  for (const c of line) {
    const more = bytes.encode(c).length;
    if (long + more > 74) {
      out += '\r\n ';
      long = 1;
    }
    out += c;
    long += more;
  }
  return out;
}
/** `events` are { id, at, title, text, url }, with `at` in ms. Each of them lasts a quarter of an hour, and rings when it begins. */
export const calendarOf = (events, now = Date.now()) =>
  [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Afar//afar.ezcky.dev//EN',
    ...events.flatMap(({ id, at, title, text, url }) => [
      'BEGIN:VEVENT',
      `UID:${id}@afar.ezcky.dev`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(at)}`,
      `DTEND:${stamp(at + 9e5)}`,
      `SUMMARY:${safe(title)}`,
      `DESCRIPTION:${safe(`${text}\n${url}`)}`,
      `URL:${url}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${safe(title)}`,
      'TRIGGER:PT0S',
      'END:VALARM',
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
    '',
  ]
    .map(folded)
    .join('\r\n');
