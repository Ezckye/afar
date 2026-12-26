// What the card, the big sentence and the bar over the foot of the picture say on the guided tour.
import { state, onChange, reading, $ } from '../state.js';
import { known } from '../know.js';
import { fillIn, runs, shareGone } from '../tour.js';
import { soft, story, button, rows } from './parts.js';
import { morph } from './morph.js';
import { liftoffSoonBar } from './liftoffs.js';
import { swapBar } from './swap.js';
import { sunsBar } from './suns.js';
import { crashBar } from './collide.js';
import { echoBar, echoSoonBar } from './echo.js';
import { jumpBar } from './jump.js';
import { mineBar } from './mine.js';
import { wordsBar } from './words.js';
import { ripplesBar } from './ripples.js';
import { tossBar } from './toss.js';
import { elsewhereBar } from './elsewhere.js';
import { throughBar } from './through.js';
import { lifeBar } from './life.js';
import { ringsBar } from './rings.js';
import { lightsBar } from './lights.js';
import { burstBar } from './burst.js';
import { streetBar } from './street.js';
import { umbraBar } from './umbra.js';
import { boostBar } from './boost.js';
import { eyesBar } from './eyes.js';
import { sunlessBar } from './sunless.js';
import { aboardBar } from './aboard.js';
import { postcardBar } from './postcard.js';
import { outwardBar } from './outward.js';
import { spottedBar } from './spotted.js';
import { fullsBar } from './fulls.js';
import { heartBar } from './heart.js';
import { grainsBar } from './grains.js';
import { visitorBar } from './visitor.js';
import { mirrorBar } from './mirror.js';
import { looseBar } from './loose.js';
import { asideBar, newsBar } from './news.js';
import { playGone } from '../news.js';

/** Whether the tour is what the page is about right now. */
export const touring = () => !!state.tour && !state.tour.aside;

export function tourCard() {
  const { i, stop } = state.tour,
    { STOPS, NEXT } = known.about.tour,
    far = fillIn(stop.far),
    last = i === STOPS.length - 1,
    all = STOPS.slice(0, -1).map(
      (s, n) => `<li><button data-do="tour:stop:${n}"${n === i ? ' aria-current="step"' : ''}><b>${s.title}</b><em>${fillIn(s.far)}</em></button></li>`,
    );
  return [
    stop.title,
    `<h2>${stop.title}</h2>${last ? '' : soft(`Stop ${i + 1} of ${STOPS.length - 1}. ${far}`)}
    ${story(...stop.text.map(fillIn))}
    ${last ? button('Surprise me', 'surprise') : button(i === STOPS.length - 2 ? 'Back home' : 'Next stop', 'tour:next') + button('More about this', 'tour:more', true)}
    ${last ? `<h3>Go on with</h3>${rows(NEXT.map(([what, name, line]) => [what, name, '', line]))}` : ''}
    <h3>${last ? 'Where we have been' : 'The whole tour'}</h3><ul class="rows stops">${all.join('')}</ul>`,
  ];
}

/** The sentence for the picture: that of the stop, or of a place that nobody asked for. `first` says that it goes before what the page would say by itself. */
export function tourLine() {
  const { tour, surprise } = state;
  if (surprise && !surprise.aside) return { line: surprise.line, first: !!surprise.line };
  if (!touring()) return { line: '', first: false };
  const { stop, since } = tour;
  return { line: fillIn(stop.line), first: !stop.own || since <= stop.own };
}

const box = $('#tour');
let picked = null, // the one in the bar that is chosen: the world in the Moon's place, or whom we call
  wide = 0, // and how wide the row is that it stands in
  long = 0; // with all that is in it
/** Which bar there is, if any, and what is in it. */
function bar() {
  const { tour, surprise, view, pick } = state;
  if (touring()) {
    const stops = known.about.tour.STOPS.slice(0, -1),
      { i, paused } = tour,
      last = i === stops.length;
    return [
      'going',
      `<div class="steps" aria-hidden="true">${stops.map((s, n) => `<i data-do="tour:stop:${n}" title="${s.title}" class="${n < i ? 'past' : n === i ? 'current' : ''}"></i>`).join('')}</div>
      <p>${last ? 'That was the tour.' : `${i + 1} of ${stops.length}`}</p>
      ${last ? '<button data-do="tour:start">Take it again</button>' : `${runs() ? `<button data-do="tour:pause">${paused ? 'Go on' : 'Pause'}</button>` : ''}<button data-do="tour:next">Next</button>`}<button data-do="tour:end">End</button>`,
    ];
  }
  if (reading()) return newsBar();
  if (state.news) return asideBar();
  if (tour) return ['aside', `${button('Back to the tour', 'tour:back')}${button('End it', 'tour:end', true)}`];
  if (surprise && !state.echo) return ['surprise', `${button('Surprise me again', 'surprise')}${button('Enough', 'tour:end', true)}`];
  if (state.street) return streetBar();
  if (state.swap && pick?.swap) return swapBar();
  if (state.suns && pick?.suns) return sunsBar();
  if (state.crash && pick?.crash) return crashBar();
  if (state.echo) return echoBar();
  if (state.jump && pick?.jump) return jumpBar();
  if (state.mine) return mineBar();
  if (state.words) return wordsBar();
  if (state.ripples && pick?.ripples) return ripplesBar();
  if (state.toss && pick?.toss) return tossBar();
  if (state.elsewhere && pick?.elsewhere) return elsewhereBar();
  if (state.through && pick?.through) return throughBar();
  if (state.life && pick?.life !== undefined) return lifeBar();
  if (state.rings && pick?.rings) return ringsBar();
  if (state.lights && pick?.lights !== undefined) return lightsBar();
  if (state.burst && pick?.burst !== undefined) return burstBar();
  if (state.umbra && pick?.umbra !== undefined) return umbraBar();
  if (state.boost && pick?.boost !== undefined) return boostBar();
  if (state.eyes && pick?.eyes !== undefined) return eyesBar();
  if (state.sunless && pick?.sunless !== undefined) return sunlessBar();
  if (state.loose && pick?.loose !== undefined) return looseBar();
  if (state.aboard && pick?.aboard !== undefined) return aboardBar();
  if (state.postcard && pick?.postcard !== undefined) return postcardBar();
  if (state.outward && pick?.outward !== undefined) return outwardBar();
  if (state.spotted && pick?.spotted !== undefined) return spottedBar();
  if (state.fulls && pick?.fulls !== undefined) return fullsBar();
  if (state.heart && pick?.heart !== undefined) return heartBar();
  if (state.grains && pick?.grains !== undefined) return grainsBar();
  if (state.visitor && pick?.visitor !== undefined) return visitorBar();
  if (state.mirror && pick?.mirror !== undefined) return mirrorBar();
  if (view === 'overhead' && !pick) return ['invite', liftoffSoonBar() || echoSoonBar() || `${button('Take the tour', 'tour:start')}${button('Surprise me', 'surprise', true)}`];
  return [];
}
onChange(() => {
  const [kind, html = ''] = bar();
  if (kind) document.body.dataset.bar = kind;
  else delete document.body.dataset.bar;
  morph(box, html);
  const field = $('#carved', box);
  if (field && field !== document.activeElement && field.value !== state.words.text) field.value = state.words.text; // it keeps what was typed into it, whatever the page says
  const on = (kind === 'swap' || kind === 'echo') && $('.picks [aria-pressed=true]', box);
  if (on) {
    // The one that is chosen, in the middle of the row. scrollIntoView would push the whole page aside at either end of it.
    const row = on.parentElement,
      [a, b] = [on, row].map(e => e.getBoundingClientRect()),
      { clientWidth, scrollWidth } = row,
      hid = a.left < b.left - 1 || a.right > b.right + 1;
    if (on !== picked || clientWidth !== wide || (hid && scrollWidth !== long)) row.scrollLeft += a.left + a.width / 2 - b.left - b.width / 2;
    wide = clientWidth;
    long = scrollWidth; // it can grow while something in it is still being worked out
  }
  picked = on;
});
/** Once a frame: fill the mark of the stop, or the story, that we are at. */
export function moveBar() {
  if (touring() || (reading() && state.news.play)) box.style.setProperty('--gone', (touring() ? shareGone() : playGone()).toFixed(3));
}
