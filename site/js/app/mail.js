// A photo that is really on its way, for as long as Voyager 1 would need to send it, also while the page is closed. What that takes stays in this browser: the photo, and when it was sent. In the end there is a postcard to
// keep, and meanwhile there are two dates for the calendar.
import { changed, state, toast } from './state.js';
import { clock } from './time.js';
import { handOver } from './handover.js';
import { store } from '../store.js';
import { calendarOf } from '../calendar.js';
import { sheetOf } from '../gl/core.js';
import { C } from '../astro.js';
import { DOTS, RATE, SIDE, heardAt, sane, withMarks } from '../postcard.js';
import { TAU } from '../math.js';
import { distance } from '../words.js';

const KEY = 'postcard';
let kept = sane(store.get(KEY));
const save = () => store.set(KEY, kept);
/** The one that is under way, or has come in: { at, first, home, own, pic, told, seen }, with the moments in ms, or null. */
export const sent = () => kept;

// --- Sending it ----------------------------------------------------------------------------------------------------------------------------------
/** A gray photo as a picture that can be drawn. */
function drawn(gray) {
  const rgba = new Uint8ClampedArray(DOTS * 4).fill(255),
    sheet = sheetOf(SIDE, SIDE);
  for (let i = 0; i < DOTS; i++) rgba.fill(gray[i], i * 4, i * 4 + 3);
  sheet.getContext('2d').putImageData(new ImageData(rgba, SIDE, SIDE), 0, 0);
  return sheet;
}
/** If this browser doesn't let us keep it, it is `lost` as soon as somebody closes the page. */
export function send({ ms, trip, last }, { gray, own }) {
  kept = { at: ms, first: ms + trip * 1000, home: ms + last * 1000, own, pic: drawn(gray).toDataURL('image/jpeg', 0.9), told: 0, seen: false };
  kept.lost = !save();
}
export function forget() {
  kept = null;
  save();
}
/** Its dots, as they were sent. */
export async function unpacked() {
  const img = new Image(),
    ctx = sheetOf(SIDE, SIDE).getContext('2d', { willReadFrequently: true });
  img.src = kept.pic;
  await img.decode();
  ctx.drawImage(img, 0, 0, SIDE, SIDE);
  const { data } = ctx.getImageData(0, 0, SIDE, SIDE);
  return Uint8Array.from({ length: DOTS }, (_, i) => data[i * 4]);
}

// --- While it is on its way ----------------------------------------------------------------------------------------------------------------------
let checked = 0;
/** Look now and then whether it has got here, on whatever page we are. */
export function watchMail() {
  const now = Date.now();
  if (!kept || now - checked < 1000 || document.body.classList.contains('opening')) return;
  checked = now;
  const step = now >= kept.home ? 2 : now >= kept.first ? 1 : 0,
    there = state.postcard?.way === 'live';
  if (step === 2 && there && !kept.seen) {
    kept.seen = true;
    save();
  }
  if (step <= kept.told) return;
  kept.told = step;
  save();
  if (!there) toast(step === 2 ? 'Your photo from Voyager 1 is here, all of it.' : 'The first dot of your photo is here, from Voyager 1.');
  changed();
}
/** For the page with what is coming up. */
export function mailAhead() {
  if (!kept || kept.seen) return null;
  const now = Date.now(),
    next = now < kept.first ? kept.first : kept.home;
  return { at: next, row: ['postcard:live', 'Your photo from Voyager 1', now < next ? clock.soon(next) : 'It is here', now < kept.first ? 'Its first dot gets here then.' : now < next ? 'All of it is here then.' : 'All 800 lines of it.'] };
}
/** Both moments as a file for the calendar. */
export async function remind() {
  const url = new URL('#postcard/live', location.href).href,
    text = `You pressed send on ${clock.long(kept.at)}, ${clock.time(kept.at)}. From Voyager 1, at ${RATE} bits a second, a photo takes this long.`,
    file = calendarOf([
      { id: `postcard-${kept.at}-first`, at: kept.first, title: 'The first dot of my photo is here, from Voyager 1', text, url },
      { id: `postcard-${kept.at}-home`, at: kept.home, title: 'All of my photo is here, from Voyager 1', text, url },
    ]);
  if (await handOver(new File([file], 'A photo from Voyager 1.ics', { type: 'text/calendar' }))) toast('Open the file, and your calendar takes both dates.');
}

// --- The postcard --------------------------------------------------------------------------------------------------------------------------------
const WIDE = 1800,
  HIGH = 2250,
  RIM = 100,
  FACE = '"Martian Grotesk", "Helvetica Neue", Arial, sans-serif';
/** Letters around a circle: along the top of it, or with `under` along the bottom. */
function around(ctx, text, x, y, r, under) {
  const way = under ? -1 : 1,
    wide = c => ctx.measureText(c).width / r;
  let turn = (-way * [...text].reduce((sum, c) => sum + wide(c), 0)) / 2;
  for (const c of text) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn + (way * wide(c)) / 2);
    ctx.fillText(c, (-r * wide(c)) / 2, -way * r);
    ctx.restore();
    turn += way * wide(c);
  }
}
/** The photo with a white border, and what belongs to it, like the prints that NASA made of Voyager's photos. `real` says whether somebody has waited for it. */
export function postcardOf({ gray, marks, flight, real }) {
  const { ms, trip, last } = flight,
    sheet = sheetOf(WIDE, HIGH),
    ctx = sheet.getContext('2d'),
    face = (weight, size, color = '#000') => Object.assign(ctx, { font: `${weight} ${size}px ${FACE}`, fillStyle: color }),
    side = WIDE - 2 * RIM,
    foot = RIM + side,
    when = s => `${clock.long(ms + s * 1000)}, ${clock.exact(ms + s * 1000)}`;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, WIDE, HIGH);
  ctx.imageSmoothingEnabled = false; // two pixels for each dot
  ctx.drawImage(drawn(withMarks(gray, marks)), RIM, RIM, side, side);
  face(720, 76);
  ctx.letterSpacing = '-2.5px';
  ctx.fillText('A postcard from Voyager 1', RIM - 3, foot + 118);
  ctx.letterSpacing = '0px';
  [
    [real ? 'First dot sent' : 'If it left', when(0)],
    ['First dot here', when(trip)],
    ['Last dot here', when(last)],
  ].forEach(([name, text], i) => {
    face(480, 35, '#6b6b6b');
    ctx.fillText(name, RIM, foot + 204 + i * 54);
    face(600, 35);
    ctx.fillText(text, RIM + 316, foot + 204 + i * 54);
  });
  face(480, 31, '#6b6b6b');
  ctx.fillText(`As Voyager 1 would send it, at ${RATE} bits a second`, RIM, foot + 404);
  ctx.fillText(`over ${distance(trip * C)}. ${location.host}`, RIM, foot + 450);
  // A postmark, with waves that run off the card
  const [x, y, r] = [WIDE - 300, foot + 270, 122],
    day = ms + last * 1000;
  Object.assign(ctx, { strokeStyle: '#000', lineWidth: 5, textAlign: 'left' });
  for (const [size, wide] of [[r, 5], [r - 44, 3]]) {
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.stroke();
  }
  face(700, 28);
  around(ctx, 'VOYAGER 1', x, y, r - 32, false);
  around(ctx, heardAt(flight, last).name.toUpperCase(), x, y, r - 13, true); // who has heard the last of it
  ctx.textAlign = 'center';
  face(700, 34);
  ctx.fillText(clock.short(day), x, y - 2);
  face(560, 28);
  ctx.fillText(clock.long(day).match(/\d{4}/)?.[0] ?? '', x, y + 34);
  ctx.textAlign = 'left';
  ctx.lineWidth = 4.5;
  for (let line = 0; line < 5; line++) {
    ctx.beginPath();
    for (let a = x + r + 6; a <= WIDE + 5; a += 3) ctx.lineTo(a, y - 68 + line * 34 + 9 * Math.sin((a - x) / 15));
    ctx.stroke();
  }
  return sheet;
}
/** Save it, or share it. */
export async function keepPostcard(what) {
  const data = await new Promise(done => postcardOf(what).toBlob(done, 'image/jpeg', 0.93));
  if (await handOver(new File([data], 'A postcard from Voyager 1.jpg', { type: 'image/jpeg' }))) toast('Saved with your downloads.');
}
