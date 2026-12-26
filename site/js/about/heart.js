// What the page about the star that beats like a heart says. A word in {braces} is filled in by app/cards/heart.js.

/** The sentences on the picture. */
export const SAY = {
  wait: { line: 'Dead stars that beat.', why: 'One moment.' },
  failed: { line: 'The list of stars didn’t get here.', why: 'Load the page again.' },
  tap: { line: 'Tap along with your heart.', why: 'Two fingers on your neck or wrist help. {all} dead stars flash here as often as they turn. One of them is yours.' },
  few: { line: 'Tap along with your heart.', why: 'That was too short. It takes at least eight beats without a break.' },
  going: { line: '{left} dead stars keep time with that.', why: 'About {rate} beats a minute. Go on.', one: { line: 'One dead star keeps time with that.' } },
  all: { line: '{name} beats like {whose}.', why: 'It turns once in {turn} seconds, {far} light-years from here. {way} of its beats are on their way to us.' },
  close: { line: 'It is only 24 kilometers wide.', why: 'And heavier than the Sun. It is what was left when a much larger star exploded.' },
  beam: { line: 'One beat after the other, {apart} km apart.', why: 'Its beam of radio waves sweeps around like that of a lighthouse. It winds up because light needs time, too.' },
};
/** Whose heart it is. */
export const WHOSE = { mine: 'your heart', rest: 'a heart at rest', rate: 'a heart at {rate} a minute', hummingbird: 'a hummingbird’s heart', mouse: 'a mouse’s heart', cat: 'a cat’s heart', elephant: 'an elephant’s heart', whale: 'a blue whale’s heart' };
export const MARKS = { us: 'You are here' };

export const HEART = {
  text: [
    'When a star much heavier than the Sun has burned all it had, it explodes, and what is left of its middle is a ball as wide as a city. It turns as evenly as a clock, and with each turn a beam of radio waves sweeps past us, like that of a lighthouse. Radio telescopes hear a knock. Astronomers call it a pulsar.',
    'So many are known by now that for nearly every pulse there is one that turns once in the same time, to within a thousandth.',
  ],
  ask: 'Your pulse stays on this page. It isn’t kept or sent anywhere, and this is a toy, not a medical device.',
  mine: 'You tapped {n} beats. The shortest took {short} seconds, the longest {long}. That is how hearts are: they speed up a little with each breath in. The star does nothing of the kind.',
  steady: 'After a year, one turn of it takes {later} billionths of a second longer. It has done that for something like {age} years, and has turned about {beats} times. A human heart beats about three billion times.',
  young: 'How fast it slows down hasn’t been measured yet.',
  way: 'The beat that arrives now set out {far} years ago. One leaves for each that arrives, so {way} are on their way, {apart} km apart.',
  hearts: [
    ['hummingbird', 'A hummingbird', '1,200 beats a minute when it is busy.'],
    ['mouse', 'A mouse', 'About 600 beats a minute.'],
    ['cat', 'A cat', 'About 130 beats a minute at rest.'],
    ['elephant', 'An elephant', 'About 30 beats a minute.'],
    ['whale', 'A blue whale', 'Up to 37 a minute at the surface, and as few as 2 on a dive.'],
  ],
  how: {
    head: 'What is real here',
    text: [
      'The turns, the places and the distances are those of the catalog. Most distances come from how much the electrons between the stars hold up the radio waves, and can be off by a third.',
      'Nobody sees the beam from the side, and nobody has seen such a star up close. Its beam is painted here so that you can see it, its color is that of something very hot, and how it leans is a guess. That you see more than half of it is real: its gravity bends the light. The knocks are made here, but they come when the star’s do.',
      'A star that beats faster than twice a second is shown more slowly, because fast flashing is bad for some people. What you hear is at full speed.',
    ],
  },
  more: [
    ['supernova', 'When a star explodes', 'How such a star is made, over your own city.'],
    ['holes', 'Black holes', 'What is left when even more falls in.'],
    ['my-stars', 'The constellation of your life', 'Stars whose light set out on days that matter to you.'],
  ],
  from: [
    ['https://www.atnf.csiro.au/people/pulsar/psrcat/', 'ATNF Pulsar Catalogue', 'All of them'],
    ['https://arxiv.org/abs/astro-ph/0412641', 'Manchester and others', 'The paper on it'],
    ['https://pmc.ncbi.nlm.nih.gov/articles/PMC5624990/', 'Shaffer and Ginsberg', 'Hearts at rest'],
    ['https://www.msdvetmanual.com/multimedia/table/resting-heart-rates', 'MSD Veterinary Manual', 'Hearts of animals'],
    ['https://www.audubon.org/news/hummingbird-hearts-beat-10-times-faster-yours', 'Audubon', 'Hummingbirds'],
    ['https://www.eurekalert.org/pub_releases/2019-11/potn-caf112019.php', 'Goldbogen and others', 'Blue whales'],
  ],
};
