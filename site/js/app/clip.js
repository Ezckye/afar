// The page where a clip is made: how the camera moves, what shape the clip has, how long it is and what is written on it, with a preview that plays all the while.
// Then the file, to save or to share. ./film.js draws both. The page behind stands still for as long as this one is open.
import { changed, openPage, scene, state, $ } from './state.js';
import { addressNow, updateAddress } from './share.js';
import { begin, end, filmLength, goOn, goalHere, halt, make, movesHere, nameNow, pending, picture, still, swings, wayName, writer } from './film.js';
import { morph } from './cards/morph.js';
import { FPS, LENGTHS, SHAPES, bitsFor, fileName, frameOf, sizeOf } from '../film.js';
import * as places from '../place.js';
import { keepThis } from './street.js';
import { store } from '../store.js';
import { esc, lasting } from '../words.js';

const dialog = $('#film'),
  stage = $('.stage', dialog),
  frame = $('.frame', dialog),
  sheet = $('canvas', frame),
  screen = $('video', frame),
  line = $('i', frame),
  rest = $('.rest', dialog),
  wishes = $('.wishes', dialog),
  send = $('.send', dialog),
  WORDS = { all: 'Everything', names: 'Names only', none: 'Nothing' },
  touch = matchMedia('(pointer: coarse)').matches;

let choice = null, // { shape, move, long, words, title, place }
  moves = [], // the ways the camera can move here
  aside = false, // it only swings from side to side, because behind what we look at it is dark
  whole = null, // how many seconds the page's own film lasts
  look = null, // how sharply this device could draw the page
  phase = 'look', // at the preview, or 'make' the clip, or 'done'
  round = 0, // counts up whenever the preview has to begin again, or to stop
  at = 0, // seconds into the preview
  resting = false, // it stands still, because somebody has stopped it
  asking = false, // for another city
  setup = null, // how this browser writes a clip, or null if it can't
  trouble = '',
  clip = null, // the finished one: { file, url }
  unseen = false; // this browser can write a clip, but can't play it from memory

/* ---------- What there is to choose ---------- */

/** What each way of the camera is called here, and a line about it. */
const CALLED = {
  home: () => [wayName(choice.place ?? state.place), 'The real way, at true distances, while the kilometers count up.'],
  film: () => ['The film of this page', whole ? `From its beginning to its end, ${lasting(whole)}.` : 'From its beginning.'],
  closer: () => ['Closer and closer', 'From a wide view of the sky down to this.'],
  around: () => [aside ? 'From side to side' : 'Once around', 'It ends where it began, so it can play forever.'],
  runs: () => ['As it is', 'What moves here goes on, and time with it.'],
};
/** How long it can be. A film can be shown to its end. */
const lengths = () => (choice.move === 'film' && whole ? [...LENGTHS.filter(l => l > 6 && l < whole - 2), whole] : LENGTHS);
const usual = () => (choice.move === 'film' ? (whole ?? 30) : 10);
/** What the engine is asked for. A film stays on its last picture for a moment. */
const wanted = () => ({ ...choice, long: choice.move === 'film' && choice.long === whole ? whole + 2 : choice.long });

const radio = (what, value) => `<input type="radio" name="clip-${what}" value="${value}" data-clip="${what}"${choice[what] === value ? ' checked' : ''}>`,
  either = (what, all, name, line = '') =>
    `<fieldset><legend>${name}</legend><div class="either">${all.map(([value, words]) => `<label>${radio(what, value)}<span>${words}</span></label>`).join('')}</div>${line && `<p class="soft">${line}</p>`}</fieldset>`,
  soft = text => `<p class="soft">${text}</p>`;
/** A little picture of a shape, in its true proportions. */
const glyph = ({ wide, high }) => {
  const k = 15 / Math.max(wide, high);
  return `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="${8 - (wide * k) / 2}" y="${8 - (high * k) / 2}" width="${wide * k}" height="${high * k}"/></svg>`;
};
const startsIn = () =>
  asking
    ? `<div class="field"><input data-clip="city" placeholder="Type a city" autocomplete="off" aria-label="The city it starts in"></div><div class="choices"></div>`
    : `<p class="soft">It starts in ${esc((choice.place ?? state.place).name)}. <button class="link" data-film="ask">Another city</button></p>`;
const wishesNow = () => `
  <fieldset><legend>The camera</legend>
    <ul class="ways">${moves
      .map(move => {
        const [name, about] = CALLED[move]();
        return `<li><label>${radio('move', move)}<span><b>${esc(name)}</b><small>${about}</small></span></label></li>`;
      })
      .join('')}</ul>
    ${choice.move === 'home' ? startsIn() : ''}
  </fieldset>
  ${either('shape', Object.entries(SHAPES).map(([key, s]) => [key, glyph(s) + s.name]), 'Shape', SHAPES[choice.shape].note)}
  ${either('long', lengths().map(l => [l, l === whole && choice.move === 'film' ? `All ${l} s` : `${l} s`]), 'Length')}
  ${either('words', Object.entries(WORDS), 'Written on it')}
  ${choice.words === 'all' ? `<label class="field"><span>Title</span><input data-clip="title" maxlength="70" autocomplete="off" placeholder="${esc(titleHere())}"></label>` : ''}`;
/** What it says on the clip, unless somebody has thought of something better. */
const titleHere = () => (choice.move === 'home' ? CALLED.home()[0] : nameNow());

/** The foot of the page: what comes next. */
function sendNow() {
  const { wide, high } = SHAPES[choice.shape];
  if (phase === 'make') return `<p><b data-made>Picture 1</b></p>${soft('Keep this page open until it is done.')}<button class="act second" data-film="stop">Stop</button>`;
  if (phase === 'done') {
    const save = `<a class="act${touch && canShare() ? ' second' : ''}" href="${clip.url}" download="${esc(clip.file.name)}">Save</a>`,
      share = canShare() ? `<button class="act${touch ? '' : ' second'}" data-film="share">Share</button>` : '';
    return `<p role="status"><b>Your clip is ready.</b> ${sizeOf(clip.file.size)}, ${wide} by ${high} pixels.</p>
      ${soft(`${setup.codec.startsWith('vp') ? 'This browser can only write VP9, which not every app opens. ' : ''}There is no sound in it, so add music where you post it.`)}
      ${touch ? share + save : save + share}`;
  }
  if (!setup) return `<p>This browser can’t write videos.</p>${soft('Chrome, Edge and Safari can, and Firefox on a computer.')}`;
  const { long } = wanted(),
    size = (bitsFor(SHAPES[choice.shape], long) * long) / 8;
  return `${trouble ? `<p role="alert">${trouble}</p>` : ''}<button class="act" data-film="make">Make the clip</button>
    ${soft(`${wide} by ${high} pixels, ${sizeOf(size)} at most. Sharper than this preview.`)}`;
}
const canShare = () => !!navigator.canShare?.({ files: [clip.file] });

function show() {
  morph(wishes, wishesNow());
  wishes.inert = phase === 'make';
  morph(send, sendNow());
  dialog.dataset.phase = phase;
  screen.hidden = phase !== 'done' || unseen;
  sheet.hidden = !screen.hidden; // the last picture is still on it
  rest.hidden = phase !== 'look';
  const does = resting ? 'Play the preview' : 'Pause the preview';
  rest.setAttribute('aria-label', does);
  rest.classList.toggle('still', resting);
}

/* ---------- The preview ---------- */

/** Make the frame as large as there is room. */
function fit() {
  const { w, h } = frameOf(choice.shape),
    by = Math.min(stage.clientWidth / w, stage.clientHeight / h);
  Object.assign(frame.style, { width: `${Math.floor(w * by)}px`, height: `${Math.floor(h * by)}px` });
  frame.classList.toggle('tight', stage.clientWidth - w * by < 110); // there is no room beside it for the button
}
/** How many pixels to draw for one of the clip's page: no more than are shown, and than this device can draw in time. */
function sharpness() {
  const { w, h } = frameOf(choice.shape);
  return Math.min(SHAPES[choice.shape].ratio, (frame.clientWidth * (devicePixelRatio || 1)) / w, look.ratio * Math.sqrt((innerWidth * innerHeight) / (w * h)));
}
const nextFrame = () => new Promise(requestAnimationFrame);
const along = () => (line.style.scale = `${Math.min(1, at / wanted().long)} 1`);
/** Play it from `from` seconds on, over and over. Films and whatever runs by itself can only be played from their beginning. */
async function play(from = 0) {
  const mine = ++round,
    runs = choice.move === 'runs' || choice.move === 'film';
  end();
  if (phase !== 'look') return;
  const now = wanted();
  at = runs ? 0 : Math.min(from, now.long);
  try {
    if (resting) {
      await still(now, at, sheet, sharpness());
      return along();
    }
    begin(now, sharpness());
    let last = await nextFrame();
    while (mine === round) {
      const stamp = await nextFrame(),
        dt = Math.min(runs ? 0.1 : 0.25, (stamp - last) / 1000);
      if (mine !== round) return;
      last = stamp;
      at += dt;
      if (at > now.long || !(await picture(at, dt, sheet, { patient: false }))) break;
      along();
    }
    if (mine === round) play();
  } catch (e) {
    console.warn('afar: the preview:', e.message);
  }
}
/** Something else is wanted, so the clip that was made is of no use any more. */
function lookAgain(from) {
  if (phase === 'done') forget();
  phase = 'look';
  trouble = '';
  show();
  fit();
  play(from);
}
new ResizeObserver(() => {
  if (!dialog.open || phase === 'make') return;
  const was = frame.clientWidth;
  fit();
  if (phase === 'look' && Math.abs(frame.clientWidth - was) > was * 0.04) play(at);
}).observe(stage);

/* ---------- The clip itself ---------- */

function forget() {
  screen.removeAttribute('src');
  screen.load();
  if (clip) URL.revokeObjectURL(clip.url);
  clip = null;
  unseen = false;
}
// The browsers of Linux that share Safari's engine write a clip and then can't play it. The file is good all the same.
screen.addEventListener('error', () => {
  if (phase !== 'done') return;
  unseen = true;
  show();
});
async function start() {
  const mine = ++round,
    now = wanted(),
    total = now.long * FPS,
    began = performance.now();
  end();
  phase = 'make';
  trouble = '';
  show();
  $('[data-film=stop]', send).focus({ preventScroll: true });
  let said = 0;
  const tell = n => {
    line.style.scale = `${n / total} 1`;
    const t = performance.now(),
      left = ((t - began) / n) * (total - n);
    if (t - said < 250) return;
    said = t;
    $('[data-made]', send).textContent = `Picture ${n} of ${total}${n > 12 ? `, ${left < 1500 ? 'nearly done' : `about ${lasting(Math.ceil(left / 1000))} to go`}` : ''}`;
  };
  let blob = null;
  try {
    blob = await make(now, sheet, tell);
  } catch (e) {
    console.warn('afar: the clip:', e.message);
    if (mine === round) trouble = 'The browser gave up on this clip. A shorter one may work.';
  }
  if (mine !== round) return; // it was stopped, or the page is closed
  if (!blob) {
    phase = 'look';
    show();
    return play();
  }
  const file = new File([blob], fileName(choice.title ?? titleHere()), { type: blob.type });
  clip = { file, url: URL.createObjectURL(file) };
  phase = 'done';
  screen.src = clip.url;
  screen.autoplay = !scene.calm;
  show();
  $('.act', send).focus({ preventScroll: true });
}

/** What the buttons here do. */
const DOES = {
  rest() {
    resting = !resting;
    show();
    play(at);
  },
  make: start,
  stop() {
    round++;
    lookAgain(0);
    $('.act', send)?.focus({ preventScroll: true });
  },
  share: () => navigator.share({ files: [clip.file] }).catch(e => e.name !== 'AbortError' && console.warn('afar: sharing:', e.message)),
  ask() {
    asking = true;
    show();
    $('[data-clip=city]', wishes).focus();
  },
  from(i) {
    asking = false;
    choice.place = places.fromRow(state.data.places[i]);
    lookAgain(0);
    $('[data-film=ask]', wishes).focus({ preventScroll: true });
  },
};
dialog.addEventListener('click', e => {
  const b = e.target.closest('[data-film]');
  if (!b) return;
  const [what, ...more] = b.dataset.film.split(':');
  DOES[what](...more);
});
let typing = 0;
dialog.addEventListener('input', ({ target: { dataset, value } }) => {
  const { clip: what } = dataset;
  if (what === 'city') {
    $('.choices', wishes).innerHTML = places
      .search(state.data.places, value, 5)
      .map(p => `<button data-film="from:${state.data.places.indexOf(p)}">${esc(p[0])}<span class="soft">, ${esc(p[1] && p[1] !== p[0] ? `${p[1]}, ` : '')}${esc(p[2])}</span></button>`)
      .join('');
  } else if (what === 'title') {
    choice.title = value.trim() || null;
    clearTimeout(typing);
    typing = setTimeout(() => dialog.open && phase !== 'make' && lookAgain(at), 260);
  } else if (what) {
    choice[what] = what === 'long' ? +value : value;
    if (what === 'move') Object.assign(choice, { long: lengths().includes(choice.long) && value !== 'film' ? choice.long : usual() });
    store.set('clip', { shape: choice.shape, words: choice.words });
    lookAgain(what === 'words' || what === 'shape' ? at : 0);
    check();
  }
});
dialog.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.target.dataset.clip !== 'city') return;
  e.stopPropagation(); // on the page behind, it would pick a city, too
  e.preventDefault(); // and it would press the button that has the focus afterwards
  $('.choices button', wishes)?.click();
});
/** Whether this browser can write what is wanted. */
async function check() {
  const asked = choice,
    found = await writer(wanted());
  if (choice !== asked) return;
  const same = !!found === !!setup;
  setup = found;
  if (!same && phase === 'look') show();
}

/** Open it. The clip will show whatever is on the picture now. A film that is about to begin gets a moment, or it would be missing from the list. */
export async function openClip() {
  for (let tries = 30; tries && pending() && !dialog.open; tries--) await new Promise(done => setTimeout(done, 100));
  if (dialog.open || choice || !state.view) return;
  await keepThis(); // a camera shows what is there now, and a clip takes its time
  try {
    await prepare();
  } catch (e) {
    console.warn('afar: the page of the clips:', e.message);
    choice ??= {};
    leaveClip(); // or the page would stand still forever
  }
}
async function prepare() {
  const address = addressNow(),
    kept = store.get('clip') ?? {};
  ({ look } = scene);
  halt();
  moves = movesHere();
  aside = swings(scene.camera.view);
  whole = moves.includes('film') ? Math.ceil(filmLength() ?? 0) || null : null;
  choice = { shape: Object.hasOwn(SHAPES, kept.shape) ? kept.shape : 'upright', words: Object.hasOwn(WORDS, kept.words) ? kept.words : 'all', move: goalHere() && moves.includes('home') ? 'home' : moves[0], title: null, place: null };
  choice.long = usual();
  phase = 'look';
  resting = scene.calm;
  asking = false;
  trouble = '';
  const asked = choice;
  setup = await writer(wanted());
  if (choice !== asked) return; // somebody has gone on already
  wishes.innerHTML = send.innerHTML = '';
  dialog.dataset.address = address ? `clip/${address}` : 'clip';
  openPage(dialog);
  changed(); // it counts as something that has been opened
  show();
  wishes.scrollTop = 0;
  fit();
  play(resting && choice.move === 'home' ? choice.long : 0);
}
/** Give the page back as it was. */
export function leaveClip() {
  if (!choice) return;
  choice = null;
  round++;
  clearTimeout(typing);
  end();
  forget();
  goOn();
}
dialog.addEventListener('close', () => {
  leaveClip();
  updateAddress(true);
});
