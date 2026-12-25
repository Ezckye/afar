// Saves what is on the screen as a picture, larger than the screen shows it, with a line below that says what it is.
import { state, scene, toast, $ } from './state.js';
import { time, clock } from './time.js';
import { titleOf } from './galaxies.js';
import { crashClock } from './collide.js';
import { shortly } from './jump.js';
import { highOf } from './cards/jump.js';
import { own, roomy } from '../settings.js';

/** What it shows, and when. A telescope's photo belongs to the people who made it, so it names them instead, and so does a galaxy made from one. Two that collide have a time of their own, and so has whoever jumps. */
function caption() {
  const { photo } = state.pick ?? {},
    { galaxies: c, crash, jump } = state,
    title = $('#card .grip').textContent;
  if (crash && !crash.waiting) return [title, scene.pairs.pictured && scene.pairs.show ? `Photo: ${crash.photo.credit}` : crash.p.own ? 'Put together and worked out with Afar' : `${crashClock().text}, worked out by Afar`];
  if (jump) return [title, `${jump.t ? `${shortly(jump.t)} after a jump` : 'Before a jump'} that gets ${highOf(jump.home)} high at home`];
  if (c && scene.galaxies.pictured(c.i)) return [titleOf(c), `Made from a photo by ${scene.galaxies.photos.get(c.i).p.credit}`];
  return [title, photo ? `Credit: ${photo.credit}` : `${clock.long(time.ms)}, ${clock.time(time.ms)}`];
}
/** Cut a text short where it no longer fits. */
function fit(ctx, text, wide) {
  if (ctx.measureText(text).width <= wide) return text;
  while (text && ctx.measureText(text + '…').width > wide) text = text.slice(0, -1);
  return text.trimEnd() + '…';
}
/** As bright as on the screen, if somebody has changed that: laid over itself to add light, or under a gray to take some away. */
function brighten(shot, by) {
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
  ctx.letterSpacing = '0px';
  face(500, 15);
  const address = 'afar.ezcky.dev';
  ctx.fillText(address, w - edge, h - edge);
  const room = w - edge * 3 - ctx.measureText(address).width;
  ctx.textAlign = 'left';
  ctx.fillText(fit(ctx, below, room), edge, h - edge);
  face(660, 27);
  face(660, Math.min(27, Math.max(17, (27 * room) / ctx.measureText(title).width))); // a long title is set smaller
  ctx.fillText(fit(ctx, title, room), edge, h - edge - 25 * u);
}

let busy = false;
export async function keepPicture() {
  if (busy) return;
  busy = true;
  try {
    const words = caption(),
      shot = scene.photograph(time.ms, performance.now() / 1000, roomy() ? 3840 : 2560);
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
