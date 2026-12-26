// What there is to say about somebody whom gravity has let go of. See ../loose.js for the sums.
export const LOOSE = {
  /** What each of the three films is about: from beside you, from outside, and over a year. */
  text: {
    here: [
      'Suppose gravity stopped holding you, and nobody but you. It would still hold your house, the air and everybody else. You wouldn’t shoot up into the sky, though. After one second your feet would be {first} above the ground.',
      'It only gets fast later, and it never stops. You rise from {city}, at this hour, with the wind and the clouds that the forecast gives for it.',
    ],
    outside: [
      'Seen from outside, you don’t fly up at all. You go straight on. All that changes is that you no longer follow the ground around in its circle.',
      'As long as there is air around you, it takes you along. From some 40 km up there is too little of it, and from then on nothing bends your path anymore but the faint pulls of the Moon and the Sun.',
    ],
    year: [
      'The Earth has let go of you, but the Sun hasn’t. Without noticing it, you go around it just as fast as the Earth does, once a year. So you have become a small planet of your own.',
      'How long your year is depends on the time of day at which you let go. Twice a day it is as long as ours, and then the Earth comes back to you.',
    ],
  },
  /** Why you rise. {turns}, {floats} and {holds} are weights in grams. */
  why: [
    'Two things lift you. The ground of {city} goes around in a circle once a day, and without gravity you don’t follow it: you go straight on while the ground bends away below you. And the air carries you a little, as water carries a swimmer.',
    'Both are weak. Together they lift you as much as a weight of {holds} would pull you down. So a full can of drink in your hand is enough to keep you on the ground, or your shoes, if gravity still held them. In these films your clothes go with you.',
  ],
  pole: 'At the poles the ground only turns on the spot. So there is nothing but the air to lift you, and you rise far more slowly than anywhere else.',
  wind: 'This is how the wind blows above {city} at this hour. You would hardly feel any of it. Once your feet are off the ground, you go with the air, as a balloon does.',
  noWind: 'The forecast can’t be reached right now. So in this film there is no wind, and there are no clouds.',
  lateWind: 'The forecast came when you were already on your way up. So in this film there is no wind, and there are no clouds. Go back to the ground, and they will be there.',
  /** {moments} is a list of times. */
  moments: 'The turning of the Earth carries you along at {speed}. At noon that is against our way around the Sun, and at midnight along with it. So whoever lets go by day sets out a little slower than the Earth, comes closer to the Sun and has a shorter year. By night it is the other way around. In between, there are two moments at which your year is as long as ours.',
  none: 'From {city}, there is no such moment in the next 24 hours. So close to a pole, the turning of the Earth changes nothing about your year.',
  station: 'By the way, astronauts float for another reason. Gravity still holds the Space Station, nearly as strongly as it holds you now. It falls around the Earth, and they fall with it.',
  how: {
    here: [
      'How fast you rise follows from the turning of the Earth, from how dense the air is at each height, and from how hard it holds you back. For that, we took how fast people fall who lie flat on the air: 55 meters a second near the ground. And we took you to be as dense as water.',
      'Wind and clouds come from the forecast for this hour: how it blows at every height, how high the clouds are, and how much of the sky they cover. It goes up to 24 km, and above that the film stays with the last wind. Where each cloud stands is made up, and so are the meadow and the fields.',
      'The spacesuit is only there for the picture. You would need warm clothes and oxygen long before.',
    ],
    outside: ['The pulls of the Moon and the Sun are in the sums. That is why your path isn’t perfectly straight in the end.', 'The path is drawn a little above the ground, so that you can see it, and the Earth is as large as it really is next to it.'],
    year: [
      'Nobody could aim like that. If you let go one second too late, the Earth passes some {second} farther away.',
      'The wind of that day would change your path as well. There is none in these sums.',
      'The pulls of the other planets and the push of sunlight are left out. They would change it by up to 2,000 km or so.',
      'And gravity stays off. So even if the Earth comes right up to you, it can’t pull you back. Only its air can slow you down for a while.',
    ],
  },
  before: 'Others have worked out what would happen, and their essays are worth reading.',
  /** The last word says which of the films needs it. Without one, all of them do. */
  from: [
    ['https://bencraven.org.uk/2015/11/15/taking-flight/', 'Taking flight', 'Ben Craven'],
    ['https://andrewyork.net/Math/NoGrav.html', 'If gravity let go of one person', 'Andrew York'],
    ['https://open-meteo.com/en/docs', 'Wind and clouds of this hour', 'Open-Meteo', 'here outside'],
    ['https://en.wikipedia.org/wiki/U.S._Standard_Atmosphere', 'The air at every height', 'Standard atmosphere, 1976', 'here outside'],
    ['https://en.wikipedia.org/wiki/Terminal_velocity', 'How fast people fall', 'Wikipedia', 'here outside'],
    ['https://gwern.net/doc/biology/1977-donoghue.pdf', 'How dense people are', 'Study, 1977', 'here'],
    ['https://en.wikipedia.org/wiki/Armstrong_limit', 'Where water boils at body warmth', 'Wikipedia', 'here'],
  ],
};

/** What the picture shows, as a sentence and why. A second one stands under another name, see cards/loose.js. */
export const SAY = {
  here: {
    ready: { line: 'What if gravity let go of you?', why: 'Only of you, in {city}, right now. Everything else stays where it is.' },
    go: { line: 'You lift off, but very slowly.', why: 'After one second it is only {first}. The turning Earth lifts you, and the air helps a little.' },
    room: { line: 'Indoors, the ceiling would have stopped you.', why: 'Out here, nothing does. With every second you get a little faster.' },
    trees: { line: 'The treetops are below you.', why: 'A full can of drink in your hand would have kept you on the ground.' },
    steady: { line: 'The wind takes you along.', why: 'It blows at {wind} here. You hardly feel it, because you go with it.' },
    still: { line: 'You rise like a balloon.', why: 'The air holds you back. So for a while it doesn’t get much faster.' },
    tower: { line: 'As high as the Eiffel Tower, after {after}.', why: 'You rise at {fast}. The air holds you back, so it doesn’t get much faster for now.' },
    cloud: { line: 'You rise past the clouds of today.', why: 'They begin {low} above {city}.' },
    inside: { line: 'You are in the clouds of today.', why: 'They begin {low} above {city}.' },
    above: { line: 'The clouds are below you.', why: 'Up here, the Sun shines on most days.' },
    clear: { line: 'The clouds are below you.', why: 'Up here, most nights are clear.' },
    half: { line: 'Half of all air is below you.', why: 'It is {cold}, and no town in the world lies as high as this.' },
    everest: { line: 'As high as Mount Everest, after {after}.', why: 'The wind has carried you {away} by now.' },
    climb: { line: 'As high as Mount Everest, after {after}.', why: 'Climbers take weeks to get up here.' },
    planes: { line: 'As high as planes fly, after {after}.', why: 'The wind blows at {gale} up here. It has carried you {away} so far.' },
    cruise: { line: 'As high as planes fly, after {after}.', why: 'It is {cold}, and there is hardly any weather above you.' },
    suit: { line: 'From here on, you need a spacesuit.', why: 'The air is so thin that water boils at the warmth of your body.' },
    thin: { line: 'Now nothing holds you back anymore.', why: 'More than 99 % of all air is below you. So from here on, you go straight on.' },
    space: { line: 'You are in space, after {after}.', why: 'No rocket. It only takes patience.' },
    straight: { line: 'You don’t fly up. You fly straight on.', why: 'At {speed}, about as fast as the ground went around with you. It bends away below you.' },
    /** At the poles, where the ground doesn't go around. */
    push: { line: 'You go straight up, at {speed}.', why: 'Here at the pole, only the air has pushed you. The ground didn’t swing you around.' },
    day: { line: 'After one day, the Earth has turned once without you.', why: 'You are {high} up.{higher}' },
    moon: { line: 'After {after}, you are as far away as the Moon.', why: 'Apollo 11 took three days for that. But it had a rocket.' },
  },
  outside: {
    start: { line: 'At first, you go around with the Earth.', why: 'The air takes you along, and it turns with the ground. For an hour you hardly get away from {city}.' },
    free: { line: 'Now nothing takes you along anymore.', why: 'You go straight on, at {speed}. The dashed line shows where to.' },
    quarter: { line: 'The ground turns away, and you don’t.', why: 'There is a thin line for every hour, from the ground straight up to you.' },
    day: { line: 'After one day, the Earth has turned once without you.', why: 'You still go in the same direction, and by now you are {high} up.' },
    moon: { line: 'After {after}, you are as far away as the Moon.', why: 'The Moon itself is somewhere else, {moon} from you.' },
  },
  year: {
    looking: { line: 'When would you have to let go?', why: 'Looking for a moment that brings the Earth back to you.' },
    start: { line: 'You let go at {time}.', why: 'At this moment, the turning Earth neither helps you along around the Sun nor holds you back.' },
    /** If it is right now instead. */
    now: { line: 'You let go right now.', why: 'The Earth doesn’t hold you anymore. But the Sun still does.' },
    moon: { line: 'After {after}, you are farther away than the Moon.', why: 'The small circle around the Earth is its path.' },
    planet: { line: 'You are a small planet now.', why: 'You go around the Sun all by yourself, once in {year} days.' },
    far: { line: 'It never gets farther than {far}.', why: 'Your year is about as long as ours. So your path leads back to us.' },
    back: { line: 'The Earth comes closer again.', why: 'You both take about a year to go around the Sun. So your ways meet again.' },
    near: { line: 'There it is.', why: 'It comes at {fast}. You left it at {left}.' },
    meets: { line: 'After {after}, the Earth has passed you.', why: 'At {close}, according to these sums. Let go a minute earlier or later, and it is {slip}.' },
    /** If it stays so far away that a minute doesn't matter. */
    wide: { line: 'After {after}, the Earth has passed you.', why: 'At {close}, according to these sums. The Moon is 384,400 km away from it.' },
    /** If it comes so close that you end up in its air. */
    caught: { line: 'After {after}, you are back in the air of the Earth.', why: 'It takes you along for {stay} or so, and then you are off again.' },
    half: { line: 'After half a year, you are {away} away.', why: 'Your path is a little {inside} than that of the Earth.' },
    whole: { line: 'After a year, the Earth is {away} {behind} you.', why: 'Your year has {year} days instead of 365. So it takes about {lap} years until you meet again.' },
  },
};

/** What there is to see, for the list on the card: its name, and a word on it. */
export const SEE = {
  here: {
    room: ['A ceiling', 'It would stop you, if you were indoors.'],
    trees: ['The treetops'],
    tower: ['The Eiffel Tower', '330 m high.'],
    cloud: ['The clouds of today', 'As high up as the forecast says.'],
    half: ['Half of the air', 'As much of it is above you as below.'],
    everest: ['Mount Everest', '8,849 m above the sea.'],
    planes: ['Planes', 'They fly 10 to 12 km up.'],
    suit: ['A spacesuit', 'Water boils at the warmth of your body.'],
    space: ['Space', 'It begins 100 km up.'],
    day: ['One day later', 'The Earth has turned once.'],
    moon: ['As far as the Moon', '384,400 km away.'],
  },
  outside: {
    free: ['Straight on', 'The air doesn’t take you along anymore.'],
    quarter: ['A quarter of a turn', 'Your city is already on another side.'],
    day: ['One whole turn', 'The Earth has turned once, and you haven’t.'],
    moon: ['As far as the Moon', 'Without a rocket.'],
  },
  year: {
    moon: ['Farther than the Moon'],
    planet: ['A small planet', 'You go around the Sun by yourself.'],
    far: ['The farthest', 'From here on, the Earth comes closer again.'],
    meets: ['The Earth comes back', 'It passes you, and goes on.'],
    caught: ['The Earth comes back', 'You end up in its air again.'],
    half: ['Half a year later'],
    whole: ['A year later', 'The Earth has gone around the Sun once.'],
  },
};
