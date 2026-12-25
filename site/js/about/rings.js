// What there is to say about rings around the Earth: Saturn's, and the one that the Earth itself may have had. See ../rings.js for the sums.
export const RINGS = {
  ice: {
    // What the year brings, by where they stand: in the Sun's way at noon, below the noon Sun all year, or right overhead near the equator.
    text: ['In your summer the Sun shines on the side that you see, and they light up the night. In your winter it shines on the other side. Then it goes along behind them, and you live in their shade.'],
    low: ['In your summer the Sun shines on the side that you see, and they light up the night. In your winter it shines on the other side, and they are dim. At noon it stands above them all year, so they take next to nothing from your days.'],
    overhead: ['For half of the year the Sun shines on the side that you see, and they light up the night. Then it shines on the other side, and they are dim. In between, twice a year, it goes along right behind them, and you live in their shade.'],
    more: [
      'The dark gap that moves along them is the shadow of the Earth. It comes up in the east in the evening, stands in the middle at midnight and goes down in the west before morning, so by night they are a clock.',
      'Rings of ice would not last here, this close to the Sun. Real ones around the Earth would have to be rock, and those are darker. It may even have had some.',
    ],
    how: [
      'How bright they are comes from Hubble, which measured the three large rings of Saturn in three colors. All nine come out right here to within one percent. How much light gets through them comes from the stars that Cassini watched behind them.',
      'How light it gets on the ground is added up over all of the rings that can be seen from there, in clear air. Clouds would take away a good part of it.',
      'They are made smaller in the same measure as the planet, so they would end 8,100 km above the equator. The fine grooves come from a map that was drawn by eye.',
      'Left out: the weather, and that the Moon would tug at them. Two researchers once gave the Earth a ring like the B ring in a model of the climate, one that let no light through at all. The whole planet got 9.5 °C colder on average.',
    ],
    from: [
      ['http://cc.oulu.fi/~hsalo/french2007_pasp.pdf', 'How bright Saturn’s rings are', 'Hubble'],
      ['https://ui.adsabs.harvard.edu/abs/1993Icar..105..184D/abstract', 'Which way they throw light', 'Voyager'],
      ['https://arxiv.org/pdf/1907.06980', 'How much gets through', 'Cassini'],
      ['https://pds-rings.seti.org/saturn/saturn_tables.html', 'Where each of them lies', 'NASA'],
      ['https://www.unm.edu/~mbeb/Publications/Fawcett%20and%20Boslough%20-%202002%20-%20Climatic%20effects%20of%20an%20impact%E2%80%90induced%20equatorial.pdf', 'What their shade would do', 'Climate model'],
      ['https://arxiv.org/abs/1104.3863', 'Rings close to a star', 'Study'],
    ],
  },
  rock: {
    text: [
      'About 466 million years ago, far more rocks than usual fell from space. Of the craters from that time, 21 can be placed on the map as it was then, and all of them lay within 30 degrees of the equator. By chance, that happens once in 25 million times. Rocks that rain down from a ring would do just that.',
      'An asteroid about 12 km wide may have come too close, and the pull of the Earth took it apart. What was left went around the equator, and it may have stayed for tens of millions of years.',
    ],
    more: ['Its shade fell on the half of the Earth that had winter. The people who found the pattern in the craters think that this may have helped to cool the whole planet. They call the ring the best explanation, not a proven one.'],
    how: [
      'Where it lies is as far as an asteroid like that would have been pulled apart: up to 15,800 km above the ground.',
      'How bright it was is a guess, because nobody knows how small the pieces were. Here they are about 3 cm wide, and then all of that asteroid makes a ring that hides 2 percent of what is behind it. With larger pieces it would have been fainter, down to nothing that an eye could see.',
      'It is over the city as it stands today. Back then the land lay elsewhere, and at most a few small plants had begun to grow on it.',
    ],
    from: [
      ['https://research.monash.edu/en/publications/evidence-suggesting-that-earth-had-a-ring-in-the-ordovician/', 'The study', '2024'],
      ['https://lens.monash.edu/@science/2024/09/26/1387020/hidden-craters-reveal-earth-may-once-have-had-a-ring-like-saturn', 'Its authors tell the story', 'Monash'],
      ['https://eos.org/articles/a-close-asteroid-encounter-may-have-once-given-earth-a-ring', 'What others say about it', 'Eos'],
    ],
  },
};
