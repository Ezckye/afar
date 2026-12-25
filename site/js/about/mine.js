// What the page with the visitor's own photo of the night sky says by itself. The sums are in ../plate.js and ../mine.js.

/** Before there is a photo. */
export const INTRO = [
  'Open a photo that you took of a starry sky. Afar finds out which stars are in it, and lays it over the real sky, in the very place that it shows.',
  'Then you can see what your photo doesn’t show: planets around its stars, black holes, galaxies and spacecraft. You can watch how long its light was on the way, wait 100,000 years, or fly into it.',
];
export const PRIVATE = 'Your photo stays on this device. Nothing of it is sent anywhere, and nobody else can see it.';
export const TIPS = [
  'Use night mode, lean the phone against something, and start it with the timer, so that it holds still for a few seconds.',
  'Don’t zoom in. In a wide photo, ten bright stars are enough. Trees, roofs and thin clouds don’t matter.',
];

/** While it is being looked at. */
export const ALONE = [
  'Afar knows nothing about where and when a photo was taken. All it has is the pattern of the dots, and that is enough: no two pieces of the sky look the same.',
];
/** Afterward. {years} is how long the oldest light was on its way, {place} where the painted one is taken. */
export const WITHIN = 'Every dot in your photo is light that ended its way on the chip of your camera. Some of it was on its way for {years} years.';
export const PAINTED = 'Afar painted this one: the sky over {place} tonight, as a phone would take it. The stars are real, and the trees are not. It was recognized from its dots alone, just like a photo of your own.';
export const LOST = [
  'Afar only says that it knows a photo if that can hardly be luck. This one was not sure enough.',
  'It often fails when a photo shows only a small piece of the sky, when the stars are lines instead of dots, or when lamps, planes and clouds outnumber them. Meteor photos put together from many pictures don’t work, either.',
];
export const BROKEN = [
  'This browser can’t read that file. iPhones save photos as HEIC, and so far only Safari opens those.',
  'On an iPhone or a Mac, open this page in Safari. Anywhere else, send yourself the photo as a JPEG, or take a screenshot of it.',
];

/** Above the list of what it doesn't show, and below some of the things in it. {name} is a quasar. */
export const HIDES = 'All of this is behind the dots and the dark between them. The list has only what is known by now.';
export const WHAT = {
  kepler: '{many} of them are in one spot. The Kepler telescope looked only there for four years, and waited for planets to pass in front of their stars.',
  craft: 'Left the planets behind, and is still flying in this direction.',
  quasar: '{name} is the glowing gas around a giant black hole. Its light was on its way for {years} billion years.',
};

/** How it is done, and what is true about it. */
export const HOW = [
  'First it looks for small bright dots, and leaves out leaves and wisps of cloud. Then it takes two bright dots at a time and asks which stars in the sky are just as far apart. There are thousands of such pairs. For each, it lays the sky over the photo and looks whether the other dots fall on stars, too.',
  'With the wrong pair, a few of them do, by luck. With the right one, nearly all do. Afar believes a pair only if luck would do as well less than once in a billion tries.',
  'Then each star is cut out of the photo, with nothing but its own light. So it can move while your trees stay where they are. When all of them are back in their places, it is your photo again.',
  'Distances of stars are measured, but those of the farthest may be off by half. In 100,000 years only the stars move here, and none of them explodes. And when you fly in, you see only the stars that are in your photo, although many more are out there.',
];
export const SOURCES = [
  ['https://arxiv.org/abs/0910.2233', 'How computers recognize the sky', 'Lang and others, 2009'],
  ['https://science.nasa.gov/skywatching/learn/astrophotography-with-your-smartphone', 'Photos of stars with a phone', 'NASA'],
];
