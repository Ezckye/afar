// What to say about the place in space where the Earth was on some day, and where the numbers come from.

/** What can be said to stand still: its name, the small line below the sentence, and what a life looks like then. */
export const FRAMES = {
  glow: {
    name: 'The afterglow',
    line: 'Measured against the afterglow of the Big Bang.',
    text: [
      'All of the sky glows faintly in microwaves. It is the light that the Big Bang left behind, and nothing comes closer to a mark in space. On one side of the sky it is a tiny bit warmer than on the other, and that tells how the Sun flies through it: at 370 km a second.',
      'Against this glow, the years are a wave. The Sun flies straight ahead, and the Earth swings around it on the way.',
    ],
  },
  galaxy: {
    name: 'The Milky Way',
    line: 'Measured against the middle of the Milky Way.',
    text: [
      'The Sun circles the middle of our Galaxy at 248 km a second. One time around takes it some 200 million years, so a lifetime is a tiny piece of that circle, as good as straight.',
      'The planets go around at a steep angle to it. So here, the years are a corkscrew.',
    ],
  },
  sun: {
    name: 'The Sun',
    line: 'Measured against the Sun.',
    text: ['Next to the Sun, the Earth is back at the same place once a year, after 365 days, 6 hours and 9 minutes. That is on the same date, or a day or two beside it, because years on the calendar are 365 days long, or 366.'],
  },
};
/** Why there is more than one answer. */
export const WHY = 'No place in space has a mark on it. Where the Earth was on some day depends on what you say stands still, and there is more than one good answer.';
/** What isn't as it looks. */
export const DRAWN = 'The rings close to the Earth stand where it really was. From far out, the way is drawn eight times shorter than it is, or the years would look like one straight line.';

/** Where the numbers are from: [address, name, note]. */
export const SOURCES = [
  ['https://www.aanda.org/articles/aa/full_html/2020/09/aa33880-18/T3.html', 'How the Sun moves against the afterglow', 'Planck, 2018'],
  ['https://arxiv.org/pdf/2212.00632', 'How fast it goes around the Galaxy', 'Gordon and others, 2022'],
];
