// Saves what is on the screen as a picture, larger than the screen shows it, with a line below that says what it is.
import { state, scene, toast, $ } from './state.js';
import { time, clock } from './time.js';
import { titleOf } from './galaxies.js';
import { crashClock } from './collide.js';
import { shortly } from './jump.js';
import { paired } from '../ripples.js';
import { flownNow, kept, mineClock, takenOn, yearsLeft, yearsNow } from './mine.js';
import { highOf } from './cards/jump.js';
import { fast } from './cards/toss.js';
import { wayTo } from './elsewhere.js';
import { PLACES } from '../carve.js';
import { own, roomy } from '../settings.js';
import { moment } from '../moment.js';

/** What it shows, and when. A telescope's photo belongs to the people who made it, so it names them instead, and so does a galaxy made from one. Two that collide have a time of their own, and so has whoever jumps. A photo of the visitor's may have no time at all. */
function caption() {
  const { photo } = state.pick ?? {},
    { galaxies: c, crash, jump, mine, words, ripples, toss, elsewhere, through, life } = state,
    title = $('#card .grip').textContent;
  if (state.street) return [$('#card .grip').dataset.page, onStreet(state.street)];
  if (crash && !crash.waiting) return [title, scene.pairs.pictured && scene.pairs.show ? `Photo: ${crash.photo.credit}` : crash.p.own ? 'Put together and worked out with Afar' : `${crashClock().text}, worked out by Afar`];
  if (jump) return [title, `${jump.t ? `${shortly(jump.t)} after a jump` : 'Before a jump'} that gets ${highOf(jump.home)} high at home`];
  if (mine && !photo) return [title, ofMine(mine)];
  if (words) return [words.how === 'far' ? `Written on the Moon, seen from ${state.place.name}` : 'Written on the Moon', `In ${PLACES[words.key].whole ? 'letters across all of it' : PLACES[words.key].name}, ${clock.long(time.ms)}`];
  if (ripples && !ripples.waiting) return [`A wave in space itself goes through ${state.place.name}`, `From ${paired(ripples.e)}, ${clock.long(time.ms)}, ${clock.exact(time.ms)}`];
  if (toss) return [`${toss.phase === 'aim' ? 'Throwing a snowball' : 'A snowball, thrown'} from ${state.place.name}`, `${toss.phase === 'aim' ? '' : `At ${fast(toss.path.speed)}. `}${clock.long(time.ms)}, ${clock.time(time.ms)}`];
  if (life && state.pick?.life !== undefined) return [title, life.view === 'tonight' ? `Over ${state.place.name}, ${clock.long(time.ms)}, ${clock.time(time.ms)}` : daysOf(life)];
  if (through) return [title, `${state.place.name}, ${clock.long(time.ms)}, ${clock.time(time.ms)}`];
  if (elsewhere) return [title, scene.elsewhere.show ? `Over ${state.place.name}, ${wayTo(elsewhere.key, scene.elsewhere.show.far).toLowerCase()}` : `Over ${state.place.name}, ${clock.long(time.ms)}`];
  if (c && scene.galaxies.pictured(c.i)) return [titleOf(c), `Made from a photo by ${scene.galaxies.photos.get(c.i).p.credit}`];
  return [title, photo ? `Credit: ${photo.credit}` : `${clock.long(time.ms)}, ${clock.time(time.ms)}`];
}
/** Under what else than the drawn land it stands, and when. */
const onStreet = ({ kind }) => (kind === 'bund' ? 'Over the Bund in Shanghai, photo by Greg Zaal' : `Over a real street, ${clock.long(time.ms)}, ${clock.time(time.ms)}`);
/** From the first day of a constellation to the last. */
const daysOf = ({ days }) => (days.length > 1 ? `From ${days[0].name}, ${days[0].when.slice(0, 4)}, to ${days.at(-1).name}, ${days.at(-1).when.slice(0, 4)}` : `${days[0].name}, ${days[0].when.slice(0, 4)}`);
/** A photo of somebody's own says when it was taken. If its stars are shown at another time, or from another place, that counts more. */
function ofMine({ way, s }) {
  const said = mineClock()?.text;
  if (way === 'later' && yearsNow() > 50) return `Its stars ${said.toLowerCase()}`;
  if (way === 'light' && yearsLeft(s)) return `${said} it was ${kept.painted ? 'painted' : 'taken'}`;
  if (way === 'fly' && flownNow() > 1) return `${said}to the photo`; // light-years in, to the photo
  return kept?.painted ? `The sky over ${kept.place}, painted by Afar` : kept?.taken ? `${takenOn('long')}, ${takenOn('time')}` : 'Laid over the real sky';
}
/** Cut a text short where it no longer fits. */
function fit(ctx, text, wide) {
  if (ctx.measureText(text).width <= wide) return text;
  while (text && ctx.measureText(text + '…').width > wide) text = text.slice(0, -1);
  return text.trimEnd() + '…';
}
/** As bright as on the screen, if somebody has changed that: laid over itself to add light, or under a gray to take some away. */
export function brighten(shot, by) {
  if (by === 1) return;
  const ctx = shot.getContext('2d');
  ctx.save();
  if (by > 1) Object.assign(ctx, { globalCompositeOperation: 'lighter', globalAlpha: by - 1 }), ctx.drawImage(shot, 0, 0);
  else Object.assign(ctx, { globalCompositeOperation: 'multiply', fillStyle: `rgb(${by * 100}% ${by * 100}% ${by * 100}%)` }), ctx.fillRect(0, 0, shot.width, shot.height);
  ctx.restore();
}
function write(shot, [title, below]) {
  const ctx = shot.getContext('2d'),
    { width: w, height: h } = shot,
    u = h > w ? w / 640 : Math.sqrt(w * h) / 1100,
    edge = 34 * u,
    face = (weight, size) => {
      ctx.font = `${weight} ${size * u}px "Martian Grotesk", "Helvetica Neue", Arial, sans-serif`;
    },
    shade = ctx.createLinearGradient(0, h - 190 * u, 0, h);
  shade.addColorStop(0, 'rgb(0 0 0 / 0)');
  shade.addColorStop(1, 'rgb(0 0 0 / .62)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, h - 190 * u, w, 190 * u);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'right';
  face(800, 27);
  ctx.letterSpacing = `${-1.1 * u}px`;
  ctx.fillText('Afar', w - edge, h - edge - 25 * u);
  const roomAbove = w - edge * 3 - ctx.measureText('Afar').width;
  ctx.letterSpacing = '0px';
  face(500, 15);
  const address = 'afar.ezcky.dev';
  ctx.fillText(address, w - edge, h - edge);
  const room = w - edge * 3 - ctx.measureText(address).width;
  ctx.textAlign = 'left';
  ctx.fillText(fit(ctx, below, room), edge, h - edge);
  face(660, 27);
  face(660, Math.min(27, Math.max(17, (27 * roomAbove) / ctx.measureText(title).width))); // a long title is set smaller
  ctx.fillText(fit(ctx, title, roomAbove), edge, h - edge - 25 * u);
}

let busy = false;
export async function keepPicture() {
  if (busy) return;
  busy = true;
  try {
    const words = caption(),
      shot = scene.photograph(time.ms, moment() / 1000, roomy() ? 3840 : 2560);
    brighten(shot, own.bright);
    write(shot, words);
    const data = await new Promise(done => shot.toBlob(done, 'image/jpeg', 0.93)),
      name = `Afar, ${words[0].replace(/[^\p{L}\p{N} ,.()-]/gu, '')}.jpg`,
      file = new File([data], name, { type: 'image/jpeg' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      // On a phone the way to the photo album leads through the share sheet.
      const shared = await navigator.share({ files: [file] }).then(
        () => true,
        e => e.name === 'AbortError',
      );
      if (shared) return;
    }
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(data), download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 6e4);
    toast(`Saved, ${shot.width.toLocaleString()} pixels wide.`);
  } catch (e) {
    console.warn('afar: picture:', e.message);
    toast('The picture didn’t come out. Try again.');
  } finally {
    busy = false;
  }
}
