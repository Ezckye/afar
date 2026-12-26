// What the page knows right now. Everything that shows something reads from here.
export const state = {
  /** 'overhead' (Earth from space), 'ground' (your own sky), 'out' (the solar system), 'stars' (those around the Sun) or 'sky' (deep space). */
  view: 'overhead',
  /** What is open in the card: { craft }, { sat }, { world }, { storm }, { photo }, { spot }, { eclipse }, { beside }, { years }, { shower }, { now }, { quake }, { cyclone }, { berg }, { plate }, { star }, { shape }, { exo }, { rock }, { flyby }, { comet }, { small }, { hole }, { galaxy }, { crash }, { swap }, { suns }, { echo }, { jump }, { liftoff }, { ride }, { born }, { hello } or null. */
  pick: null,
  place: null,
  /** Everything loaded from data/. */
  data: {},
  /** The latest from each live feed. */
  live: { wind: null, kp: null, scales: null, aurora: null, flares: null, clouds: null },
  /** Feeds that are not answering. */
  down: new Set(),
  storms: [],
  /** Chances to see a satellite with your own eyes, soonest first. Null while they are being worked out. */
  passes: null,
  /** The pass being shown from the ground. */
  pass: null,
  /** Set while replaying May 2024. */
  replay: null,
  /** The small world that is open, or the row of them. See small.js. */
  small: null,
  /** The black hole that is open: { what, hole, view, … }. See holes.js. */
  hole: null,
  /** The map of the galaxies, or what is open in it: { what, view, place, id, … }. See galaxies.js. */
  galaxies: null,
  /** Two galaxies that meet: { what, p, it, film, s, t, … }. See collide.js. */
  crash: null,
  /** What stands in place of the Moon: { key, how, film, … }. See swap.js. */
  swap: null,
  /** And what stands in place of the Sun: { key, warm, how, film, … }. See suns.js. */
  suns: null,
  /** Whoever jumps on other worlds: { what, all, lanes, s, phase, … }. See jump.js. */
  jump: null,
  /** The visitor's own photo of the night sky: { what, phase, way, s, … }. See mine.js. */
  mine: null,
  /** What the visitor writes on the Moon: { key, text, how, fit, film, … }. See words.js. */
  words: null,
  /** The gravitational wave that goes through the visitor: { what, e, wave, plan, through, round, … }. See ripples.js. */
  ripples: null,
  /** The snowball that is being aimed or on its way: { what, phase, thrown, path, film, … }. See toss.js. */
  toss: null,
  /** Where the Earth is instead, to see the night sky from there: { key, phase, camera, day, counted, … }. See elsewhere.js. */
  elsewhere: null,
  /** What goes through the visitor: { key, pose, film, next, noon, listens, … }. See through.js. */
  through: null,
  /** The constellation of somebody's days: { whose, own, example, name, days, view, lay, far, whole, ago, playing, … }. See life.js. */
  life: null,
  /** Rings around the Earth: { what, kind, view, outside, place, year, film, base, points, … }. See rings.js. */
  rings: null,
  /** A star that explodes over a city, one that people really saw, or all that will do it one day: { what, key, b, place, base, film, … }. See burst.js. */
  burst: null,
  /** The picture of a real street that stands where the land is otherwise drawn: { kind, home, place, … }. See street.js. */
  street: null,
  /** How high the night is over the visitor's city: { what, which, place, night, high, year, film, ride, … }. See umbra.js. */
  umbra: null,
  /** The flight that never stops speeding up: { what, to, place, ms, dir, age, years, runs, over, glide, bare, … }. See boost.js. */
  boost: null,
  /** Right in front of one of the famous photos: { what, key, light, it, field, film, stages, s, at, near, cut, runs, over, stage, ready, … }. See eyes.js. */
  eyes: null,
  /** The Sun switched off: { what, way, place, off, dark, evening, morning, film, stages, u, t, runs, over, stage, followed, stays, … }. See sunless.js. */
  sunless: null,
  /** Gravity has let go of the visitor: { what, way, now, place, off, air, path, cloud, stages, film, u, t, high, runs, over, stage, returns, looking, … }. See loose.js. */
  loose: null,
  /** Standing on the asteroid Apophis while the Earth passes: { what, place, ride, stages, film, u, t, runs, over, stage, glide, … }, or { what, waiting }. See aboard.js. */
  aboard: null,
  /** A photo that Voyager 1 sends home: { what, way, flight, stages, film, u, t, runs, over, stage, glide, pose, … }, or { what, way, waiting }. See postcard.js. */
  postcard: null,
  /** The way out from a photo in the grass: { what, place, ms, film, u, log, own, runs, over, stage, glide, … }, or { what, waiting }. See outward.js. */
  outward: null,
  /** Who could have found us: { what, place, from, film, stars, told, goal, star, u, part, stage, runs, over, glide, followed, … }, or { what, waiting }. See spotted.js. */
  spotted: null,
  /** The mirror on the Moon: { late, from, since, drew, live, says }. See app/mirror.js. */
  mirror: null,
  /** On board 3I/ATLAS: { stop, look }. See app/visitor.js. */
  visitor: null,
  /** Light, one grain at a time: { thing, tube, rate, n, loud }. See app/grains.js. */
  grains: null,
  /** The dead star that beats like a heart: { what, rate, key, taps, star, stand, view, loud, … }. See app/heart.js. */
  heart: null,
  /** Every full Moon of a life: { what, place, from, own, list, now, film, special, hidden, u, stage, one, under, runs, over, followed, … }, or { what, waiting }. See fulls.js. */
  fulls: null,
  /** An aurora over a city, or a night on which there really was one: { what, key, view, camera, there, place, field, light, night, film, base, … }. See lights.js. */
  lights: null,
  /** Whom the visitor calls: { key, call, phase, voice, … }. See echo.js. */
  echo: null,
  /** The eclipse being watched: { e, stand, … }. See eclipse.js. */
  eclipse: null,
  /** The meteor shower being watched. See showers.js. */
  shower: null,
  /** This week's earthquakes, strongest first. Null until they are here. */
  quakes: null,
  /** The earthquake whose waves are being watched: { q, cut, … }. See restless.js. */
  shake: null,
  /** What else is happening on Earth: { storms, ice, erupting, at }. Null until it is here. */
  nature: null,
  /** Yesterday's fires: { day, count, countries, cells }. Fetched when they are first needed. */
  fires: null,
  /** The storm that is being shown day by day, in the photographs of its days. See cyclones.js. */
  days: null,
  /** The birthday that is being looked at, also while something that belongs to it is open. See born.js. */
  born: null,
  /** The map of planets around other stars, or the one of them that is open: { what, … }. See exo.js. */
  exo: null,
  /** The asteroids, or the one of them that is open: { what, … }. See rocks.js. */
  rocks: null,
  /** Asteroids passing the Earth, or the one of them that is open: { what, … }. See flybys.js. */
  flybys: null,
  /** The comets, or the one of them that is open: { what, … }. See comets.js. */
  comets: null,
  /** The page about rocket launches that is open: { what, launch, port, rocket, … }. See liftoffs.js. */
  liftoffs: null,
  /** The rocket that we ride along with: { slug, launch, flight, film, … }. See ride.js. */
  ride: null,
  /** The guided tour: { i, stop, … }. It can be set aside while the visitor looks at something else. See tour.js. */
  tour: null,
  /** Where the button "Surprise me" has taken us: { to, line }, until something else is opened. */
  surprise: null,
  /** The space news that is open: { story, lead, … }. It can be set aside like the tour. See news.js. */
  news: null,
  /** How many years from now it is among the stars. */
  years: 0,
  /** Whether the constellation that is open is seen from Earth, and not from the side. */
  fromEarth: false,
  trueDistances: false,
  photosShown: 6,
  callsShown: 5,
  quakesShown: 6,
};

export let scene = null;
export const setScene = s => {
  scene = s;
};
/** The place whose sky is on the picture. An eclipse, a meteor shower or a birthday can take us to another one than the visitor's own. */
export const whereWeStand = () => (state.view === 'ground' && scene.camera.spot) || state.place;

/** Whether the page is about the space news right now, and whether that is the list of all stories. */
export const reading = () => !!state.news && !state.news.aside;
export const listing = () => reading() && !state.news.story;
/** Whether somebody else decides what we look at: the tour, the news, or the button "Surprise me". */
export const guided = () => !!state.surprise || (!!state.tour && !state.tour.aside) || reading();

let listeners = new Set();
/** Whoever wants to know when something has changed. Some set up what others then change, and have to come `first`. */
export const onChange = (f, first = false) => (listeners = new Set(first ? [f, ...listeners] : [...listeners, f]));
/** Something changed, so the words should too. `fresh` starts the card again from its top. */
export const changed = (fresh = false) => listeners.forEach(f => f(fresh));

export { store } from '../store.js';

export const $ = (selector, root = document) => root.querySelector(selector);
/** Open one of the pages that lie over the picture. There is never more than one. */
export function openPage(dialog) {
  for (const d of document.querySelectorAll('dialog[open]')) if (d !== dialog) d.close();
  if (!dialog.open) dialog.showModal();
}
let frame = null; // how large the picture is while a clip is being made
export const frameIs = size => (frame = size);
export const narrow = () => (frame?.w ?? innerWidth) <= 760; // as in style.css
export const inClip = () => !!frame;
/** How wide the picture is, as a share of its height. */
export const aspect = () => (frame ? frame.w / frame.h : innerWidth / innerHeight);
/** How much of the picture the bars along its foot take, for a photo that stands on them: a share of its height. */
export function barsBelow() {
  const h = $('#view').clientHeight;
  return 1 - ($('#tour').getBoundingClientRect().top || h) / h;
}
/** Are there names on the picture? Not in the window seat, and in a clip only if they are wanted. */
export const named = () => (frame ? frame.names : !document.body.classList.contains('seated'));

let hide;
export function toast(text) {
  const box = $('#toast');
  box.textContent = text;
  box.classList.add('show');
  clearTimeout(hide);
  hide = setTimeout(() => box.classList.remove('show'), 2800);
}
