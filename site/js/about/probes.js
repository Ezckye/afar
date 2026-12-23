// The craft that went far from home, up close. The numbers come from NASA's pages about each of them. How this is laid out is explained in
// beside.js.

/** Both Voyagers are built the same. Only what their cameras saw is different. */
const voyager = cameras => ({
  record: {
    name: 'Golden Record',
    at: [-0.5, -0.9, 0],
    size: 0.7,
    from: [-84, 5],
    rank: 9,
    what: 'A letter to whoever finds it',
    text: [
      'A copper record, plated with gold: 115 pictures, greetings in 55 languages, thunder, birds and whales, and 90 minutes of music. The drawings on the cover show how to play it, and where it comes from.',
      'On the cover is a speck of pure uranium. It decays very slowly, so that a finder could tell how long the record has been under way.',
    ],
    facts: [
      ['Width', '30 cm'],
      ['One turn', '3.6 seconds'],
    ],
  },
  cameras: {
    name: 'Cameras',
    at: [-0.63, -0.1, -3.6],
    size: 1.5,
    from: [-62, 12],
    rank: 8,
    ...cameras,
  },
  dish: {
    name: 'Dish antenna',
    at: [0.3, 0, 0],
    size: 3.7,
    from: [26, 12],
    rank: 7.6,
    what: 'It never looks away from us',
    text: ['It has to point at Earth almost exactly, or the signal would miss us. By the time that gets here, it is billions of times weaker than what a digital watch runs on.'],
    facts: [['Width', '3.7 m']],
  },
  power: {
    name: 'Power units',
    at: [-0.58, 0, 3.4],
    size: 2.3,
    from: [62, 8],
    rank: 7,
    what: 'A little heat that lasts for decades',
    text: ['Three cans of plutonium, which stays hot as it decays. Out here sunlight would be no use. They gave some 470 watts in 1977, and lose about four every year, so one thing after another has to be switched off.'],
    facts: [['Left in 2023', '225 watts']],
  },
  magnetometer: {
    name: 'Long arm',
    at: [3.9, 0, 6.64],
    size: 7,
    from: [66, 6],
    rank: 6,
    what: 'It holds the compass away from the craft',
    text: ['The arm sprang out of a can only 60 cm long. It carries sensors for magnetic fields, far from the electric parts that would disturb them. They still work.'],
    facts: [['Length', '13 m']],
  },
  whiskers: {
    name: 'Whiskers',
    at: [-1.38, 1.9, 1.84],
    size: 3.4,
    from: [122, 24],
    rank: 5,
    what: 'Ears for the space between the stars',
    text: ['Two thin rods that feel waves in the gas between the stars. When the Sun has a bad day, that gas rings like a bell many months later, and the pitch tells how thick it is.'],
    facts: [],
  },
  body: {
    name: 'Body',
    at: [-0.5, 0, 0],
    size: 2.2,
    from: [152, 14],
    rank: 4.4,
    what: 'Ten boxes in a ring',
    text: ['The computers and the radio sit in ten flat boxes around a tank of fuel. The slats on some of them are blinds: they open by themselves when it gets too warm inside, and close when it gets cold.'],
    facts: [['Parts', 'About 65,000']],
  },
});
const VOYAGER = {
  facts: [
    ['Launched', 'August 20, 1977'],
    ['Mass', 'About 800 kg'],
  ],
  model:
    'NASA’s own model, with its dish turned to Earth as it really is. The long rods are shorter here than in truth. A camera would need a long exposure for this picture, because the Sun is only a very bright star out here.',
};

export const VOYAGER_1 = {
  ...VOYAGER,
  whole: 'Voyager 1',
  text: [
    'Nothing that people have made is farther away. Two of its instruments still work: one feels magnetic fields, and one listens to waves in the thin gas between the stars.',
    'In November 2026 it sent nothing but a bare tone for more than three weeks. Then its engineers got it to talk again, from a full light-day away.',
  ],
  facts: [['Launched', 'September 5, 1977'], VOYAGER.facts[1]],
  parts: voyager({
    what: 'They took the last look back',
    text: [
      'They saw the storms of Jupiter, the volcanoes of its moon Io and the rings of Saturn up close. The sharper one could read a headline in a newspaper one kilometer away.',
      'On February 14, 1990 they took a last set of pictures, of the planets from outside. Earth is a pale blue dot in one of them. Then they were switched off for good.',
    ],
    facts: [['Switched off', 'February 14, 1990']],
  }),
};
export const VOYAGER_2 = {
  ...VOYAGER,
  whole: 'Voyager 2',
  text: [
    'The only craft that has seen all four giant planets up close. It left 16 days before its twin, on a slower path.',
    'Three of its instruments still work. In the summer of 2026 its engineers swapped a whole set of parts at once for others that need less power, which gave it at least another year with all three.',
  ],
  parts: voyager({
    what: 'All we have seen of Uranus and Neptune up close',
    text: ['They showed us Jupiter, Saturn, Uranus and Neptune, and ten new moons around Uranus alone. No other craft has ever been to the last two. The sharper one could read a headline in a newspaper one kilometer away.'],
    facts: [['Switched off', 'Late in 1989']],
  }),
};

/** So are both Pioneers. */
const PIONEER = {
  parts: {
    dish: {
      name: 'Dish antenna',
      at: [-0.25, 0, 0.05],
      size: 2.8,
      from: [28, 12],
      rank: 8,
      what: 'The middle of a slow spinning top',
      text: ['The whole craft turned around this dish, about five times a minute. That kept it pointing home without any fuel, the way a top stays upright.'],
      facts: [['Width', '2.7 m']],
    },
    dust: {
      name: 'Dust detectors',
      at: [-0.3, 0.75, -0.75],
      size: 1.3,
      from: [168, -8],
      rank: 7,
      what: 'Would the asteroid belt tear it to pieces?',
      text: ['Nobody knew that before it went. These tiles on the back of the dish are full of small cells with gas in them. Each grain of dust that went through one let the gas out, and was counted. There were so few that others dared to follow.'],
      facts: [],
    },
    instruments: {
      name: 'Instruments',
      at: [-0.79, 0, -0.55],
      size: 1.5,
      from: [196, -16],
      rank: 6.4,
      what: 'Eleven, for a place nobody had been',
      text: ['They measured magnetic fields, the solar wind, and the radiation around Jupiter, where a person would get a thousand times more than anyone could survive. One built up pictures line by line, as the craft turned.'],
      facts: [['Mass of the craft', '258 kg']],
    },
    power: {
      name: 'Power units',
      at: [-0.6, 1.95, 1.18],
      size: 1.4,
      from: [128, 10],
      rank: 6.8,
      what: 'Four small stoves',
      text: ['Each holds plutonium, which stays hot for decades. They hang on two long arms, so that their radiation does not get in the way of the instruments. Together they gave 155 watts.'],
      facts: [['Length of an arm', '3 m']],
    },
    magnetometer: {
      name: 'Compass',
      at: [-0.52, 0, -6.74],
      size: 1,
      from: [58, 14],
      rank: 5.6,
      what: 'At the end of the longest arm',
      text: ['It measures magnetic fields, and has to stay away from the metal and the currents of the craft itself.'],
      facts: [['Length of the arm', '6.6 m']],
    },
  },
};
export const PIONEER_10 = {
  ...PIONEER,
  whole: 'Pioneer 10',
  text: [
    'The first craft to reach a giant planet. It was built to last 21 months, and was heard for more than thirty years.',
    'Fixed to the struts that hold its dish is a gold plaque the size of a paperback, with a man, a woman and a map to the Sun. The model leaves it out.',
  ],
  facts: [
    ['Launched', 'March 2, 1972'],
    ['At Jupiter', 'December 1973'],
    ['Last heard', 'January 2003'],
  ],
  model: 'NASA’s own model, without the plaque. Nobody has heard from it since 2003, so where its dish points now is a guess. Here it is Earth.',
};
export const PIONEER_11 = {
  ...PIONEER,
  whole: 'Pioneer 11',
  text: [
    'It followed its twin past Jupiter, used the pull of that planet to swing on to Saturn, and became the first craft there. It found a new ring and a small moon that nobody knew.',
    'It carries the same gold plaque as Pioneer 10, with a man, a woman and a map to the Sun. The model leaves it out.',
  ],
  facts: [
    ['Launched', 'April 1973'],
    ['At Saturn', 'September 1, 1979'],
    ['Last heard', 'November 1995'],
  ],
  model: 'NASA’s own model, without the plaque. Nobody has heard from it since 1995, so where its dish points now is a guess. Here it is Earth.',
};

export const PARKER = {
  whole: 'Parker Solar Probe',
  text: [
    'It has flown through the outer air of the Sun again and again since 2018, at up to 690,000 km an hour. In December 2026 it was there for the 30th time.',
    'Close to the Sun, everything has to stay in the shadow of its shield. If it ever tilts too far, light sensors at the edge notice, and it corrects itself. Asking Earth would take too long.',
  ],
  facts: [
    ['Height', '3 m'],
    ['Mass', '635 kg, with fuel'],
    ['Launched', 'August 12, 2018'],
  ],
  model: 'NASA’s own model, with its shield to the Sun, as it always is when it matters. The side in the shade is far darker in truth than it is here.',
  parts: {
    shield: {
      name: 'Heat shield',
      at: [1.41, 0, 0],
      size: 2.4,
      from: [52, 14],
      rank: 9,
      what: 'Foam that is nearly all air',
      text: ['Two thin plates of carbon with carbon foam between them, painted white on the side of the Sun. The foam is 97% air. In front it is made to stand 1,400 °C. Behind it, the craft is about as warm as a summer day.'],
      facts: [
        ['Width', '2.4 m'],
        ['Thickness', '11.5 cm'],
        ['Mass', '73 kg'],
      ],
    },
    panels: {
      name: 'Solar panels',
      at: [0, 1.7, -0.06],
      size: 1.4,
      from: [28, 24],
      rank: 7.4,
      what: 'Cooled with water',
      text: ['Near the Sun they would burn, so they fold back into the shade until only the tips stick out. Water runs through them and carries the heat away. Less than four liters of it do the job.'],
      facts: [['Length', '1.1 m each']],
    },
    radiators: {
      name: 'Radiators',
      at: [0.65, 0, 0.62],
      size: 1.5,
      from: [96, 46],
      rank: 5.8,
      what: 'Where the heat goes',
      text: ['The water from the solar panels flows through these fins, and they shine its heat away into the dark.'],
      facts: [],
    },
    cup: {
      name: 'Solar Probe Cup',
      at: [1.38, 0, -1.24],
      size: 0.7,
      from: [38, -24],
      rank: 7.8,
      what: 'It looks around the edge of the shield',
      text: ['It catches the solar wind in a cup, right out in the full heat. Its grids are made of tungsten, the metal that melts last of all, and its wires run in tubes of sapphire.'],
      facts: [],
    },
    whiskers: {
      name: 'Whiskers',
      at: [1.22, 1.1, 0.8],
      size: 2.2,
      from: [66, 24],
      rank: 5.4,
      what: 'Four antennas out in the sun',
      text: ['They feel the electric fields around the craft, and pick up the radio noise of storms on the Sun. They are made of a metal that can glow and still stay straight.'],
      facts: [['Length', '2 m each']],
    },
    cameras: {
      name: 'Cameras',
      at: [-0.34, -0.28, 0.72],
      size: 0.9,
      from: [-64, 34],
      rank: 7,
      what: 'They look sideways, never at the Sun',
      text: ['Two cameras in a box the size of a shoebox. The shield covers the Sun for them, so that they can see the faint streamers and clouds around it before the craft flies through.'],
      facts: [],
    },
    urchin: {
      name: 'Particle counter',
      at: [-1.43, -0.42, 0.62],
      size: 0.6,
      from: [-128, 52],
      rank: 6.6,
      what: 'Built like a sea urchin',
      text: ['It has eighty small windows, so it can tell from which side a fast particle comes. Storms on the Sun throw them out, and nobody quite knows how they get so fast.'],
      facts: [],
    },
    dish: {
      name: 'Dish antenna',
      at: [-0.46, 0.27, -0.69],
      size: 0.9,
      from: [126, -36],
      rank: 4.8,
      what: 'The line home',
      text: ['Close to the Sun it can hardly be used. The craft keeps what it has measured, and sends it home when it is farther out again.'],
      facts: [],
    },
    boom: {
      name: 'Tail',
      at: [-3.7, 0, 0],
      size: 2.4,
      from: [118, 22],
      rank: 4.4,
      what: 'Sensors for magnetic fields',
      text: ['Three sensors, each about the size of a fist, sit in a row on this arm. They measure the magnetic field of the Sun, up to two million times a second.'],
      facts: [],
    },
  },
};
