// What there is to say while a rocket climbs: what happens at each moment, what its parts are for, and what it burns. Sources are in docs/sources.md.
import { isHot } from '../ascent.js';
import { HYDROGEN, KEROSENE, METHANE, PROPANE, SOLID, STORED, WAX, comesBack } from '../rockets.js';
import { count, distance, lasting, num } from '../words.js';

/** "nine engines", in the middle of a sentence. */
const many = (...of) => count(...of).replace(/^\p{Lu}/u, c => c.toLowerCase()),
  /** For these rockets one engine feeds several nozzles, and those are what we see and count. */
  NOZZLES = new Set(['soyuz-2', 'soyuz-5', 'atlas-v']),
  mouths = (key, n) => many(n, NOZZLES.has(key) ? 'nozzle' : 'engine'),
  /** Those that are held down until the computers are sure of their engines. */
  CHECKS = new Set(['falcon-9', 'falcon-heavy']),
  /** What brings its load only part of the way. After a rest, the engine lights again. */
  FARTHER = new Set(['GTO', 'GEO', 'Direct-GEO', 'MEO', 'HEO', 'Elliptical', 'Molniya', 'TLI', 'Lunar', 'LO', 'Helio', 'Helio.', 'Helio-N/A', 'Mars', 'L1', 'L2']),
  /** It never gets into orbit, and nobody wants it to. */
  FALLS = new Set(['Sub', 'Sub-orbital', 'Suborbital']);

/* ---------- What happens on the way up ---------- */

/** What becomes of a first stage that has done its work. `landing` is where it is to come down, as in "It lands on a ship", if anyone has said. */
const fate = (s, landing, now) =>
    landing
      ? `${now ? 'Now' : 'Then'} it turns around and comes back, to land ${landing}.`
      : comesBack(s)
        ? `It is made to turn around ${now ? 'now' : 'then'}, to come back, and to fly again.`
        : `${now ? 'So' : 'Then'} it falls back to the Earth, and is not used again.`,
  /** The number of its boosters decides how to speak of them. */
  some = (n, one, more) => (n === 1 ? one : more);

/**
 * For each moment: its name on the strip of time, its name in the list, the sentence on the picture, and what it is about. Each is told `c`: the
 * `key` of the rocket, its `shape`, the `flight`, the launch `l`, where its first stage is to land, and `t`, the moment itself.
 */
const MOMENTS = {
  light({ key, shape: { stages: [first], sides }, t }) {
    const core = first.late || first.fuel === SOLID ? 0 : first.engines,
      liquid = core + (sides && sides.fuel !== SOLID ? sides.n * sides.engines : 0),
      name = liquid > 1 ? 'The engines light' : 'The engine lights',
      early = `${lasting(Math.max(1, Math.round(-t)))} before it leaves`;
    let text;
    if (key === 'soyuz-2') text = `All ${liquid} nozzles are lit with something like giant matches: wooden sticks with a charge at the end, which have been put into them from below.`;
    else if (!core) text = `The boosters light their ${mouths(key, liquid)} ${early}. The solid fuel between them comes last, because nobody can turn that off once it burns.`;
    else if (sides?.fuel === SOLID) text = `The first stage lights its ${mouths(key, liquid)} ${early}. The solid fuel at its ${some(sides.n, 'side', 'sides')} comes last, because nobody can turn that off once it burns.${key === 'h3' ? ' At its first try, in 2023, the computers stopped it just in between, and it stayed on the ground.' : ''}`;
    else if (CHECKS.has(key)) text = `It lights its ${mouths(key, liquid)} ${early}, but clamps still hold it down. Computers use that time to check that all is well. If it isn’t, they turn everything off, and nothing leaves.`;
    else text = `It lights its ${mouths(key, liquid)} ${early}, because ${some(liquid, 'it needs a moment to reach its', 'they need a moment to reach their')} full strength.`;
    return ['', name, `${name}.`, text];
  },
  leave({ shape: { stages: [first], sides }, flight, l }) {
    let slow = 1;
    while (flight.climb.height(slow) * 1000 < flight.tall) slow += 0.25;
    const { mass } = l?.rocket ?? {},
      heavy = mass ? `It weighs ${num(mass)} tons, and most of that is fuel.` : 'Most of its weight is fuel.',
      long = many(Math.round(slow), 'second'),
      solid = first.fuel === SOLID && !(sides && sides.fuel !== SOLID),
      quick = (2 * flight.tall) / slow ** 2 > 4.5, // in meters a second, every second
      start = first.late
        ? 'Only the boosters at its sides burn. What stands between them has to wait until those are nearly empty.'
        : solid
          ? 'Its fuel is solid, as in a firework. Once it burns, nobody can turn it off any more, and so it leaves at the same moment.'
          : heavy;
    const from = l?.port.afloat ? (l.port.key === 'sea-launch' ? 'the platform' : 'the ship') : 'the ground';
    return [
      'Liftoff',
      `It leaves ${from}`,
      `It leaves ${from}.`,
      `${start} ${solid || first.late ? `In ${long} it has climbed as far as it is tall.` : quick ? `But solid fuel pushes hard from the first moment, and in ${long} it has climbed as far as it is tall.` : `So it starts slowly: it takes ${long} to climb as far as it is tall.`}`,
    ];
  },
  quick: () => ['Sound', 'Faster than sound', 'Now it is faster than sound.', 'Sound needs three seconds for a kilometer. From here on, the rocket outruns its own thunder. In damp air, a white collar of cloud can form around it for a moment.'],
  press({ flight, shape: { stages: [first], sides }, t }) {
    const turns = first.fuel !== SOLID || (sides && sides.fuel !== SOLID);
    return ['Max-Q', 'The air pushes hardest', 'The air pushes harder than at any other moment.', `The faster it flies, the harder the air pushes against it. But the higher it gets, the less air there is. Here, ${distance(flight.climb.height(t))} up, the two add up to the most. Engineers call it max-Q.${turns ? ' Many rockets turn their engines down until it is over.' : ''}`];
  },
  late: ({ shape: { stages: [first] } }) => ['', first.engines > 1 ? 'The engines in the middle light' : 'The engine in the middle lights', `Now the ${first.engines > 1 ? 'engines in the middle light' : 'engine in the middle lights'}.`, 'The boosters at the sides are nearly empty, so what stands between them takes over. It has been carried this far without using any of its own fuel.'],
  sides({ key, shape: { sides }, flight }) {
    const them = key === 'soyuz-2' || key === 'falcon-heavy' ? 'side boosters' : some(sides.n, 'booster', 'boosters'),
      go = `The ${them} ${some(sides.n, 'falls', 'fall')} away`,
      own = {
        'soyuz-2': 'They turn as they fall, and from the ground the four of them look like a cross. It is named after Sergei Korolev, whose people built the first rocket of this family in the 1950s.',
        'falcon-heavy': 'They turn around and fly back, while the one in the middle goes on. On many flights they land next to each other, almost at the same moment.',
        sls: 'For two minutes they gave three quarters of the push. Now they are empty, and fall into the Atlantic.',
      };
    return ['Boosters', go, `${go}.`, own[key] ?? `${some(sides.n, 'It has', 'They have')} burned for ${lasting(Math.round(flight.times.sides.cut - Math.max(0, flight.times.sides.light)))}. Empty, ${some(sides.n, 'it', 'they')} would only be a weight to carry along, so ${some(sides.n, 'it falls', 'they fall')} back to the Earth.`];
  },
  tower: ({ key, shape: { nose } }) => [
    '',
    'The escape tower leaves',
    'The escape tower pulls itself away.',
    `If something had gone wrong, this small rocket on the tip would have pulled the ${key === 'lvm3' ? 'ship' : 'crew'} away. So high up nobody needs it any more, so it lights its engines once for itself.${nose.kind === 'orion' ? ' The white cover over the capsule leaves with it.' : ''}`,
  ],
  first({ key, landing, shape: { stages, sides } }) {
    if (sides?.stays) return ['Stages part', 'The first stage and its boosters let go', 'The first stage and its boosters let go.', `The solid fuel in the middle has been used up for a while, but the ${some(sides.n, 'booster at its side', 'boosters at its sides')} went on. Now they are empty as well, and all of it falls back to the Earth together.`];
    if (stages[1].inside) return ['Stages part', 'The nose opens, and lets the second stage out', 'The nose opens, and lets the second stage out.', 'The second stage hangs inside the first, and never has to stand up to the wind. So it can be very light. Now the nose opens like a mouth to let it out, and closes again. Then the first stage comes back with it.'];
    const [s] = stages,
      done = `${s.late ? 'It' : 'It has carried all the rest through the thickest air, and now it'} is nearly empty.`;
    return ['Stages part', 'The first stage lets go', 'The first stage lets go.', `${done} ${key === 'starship' && landing ? 'It is called Super Heavy, and flies back to its launch tower, which catches it with two long arms.' : fate(s, landing, true)}`];
  },
  second({ shape: { stages }, key }) {
    const hot = isHot(stages[0]),
      one = stages[1].engines === 1;
    return [
      '',
      'The second stage lights',
      'The second stage lights.',
      key === 'starship'
        ? 'The ship lights its engines while it still sits on the booster. The fire gets out through openings in the ring between them.'
        : hot
          ? `It lights while the first stage still holds on. ${stages[0].truss ? 'The fire gets out through the open struts between the two.' : 'The push never stops that way, and so its fuel stays at the bottom of the tanks, where the engine needs it.'}`
          : `Its ${one ? 'engine has' : 'engines have'} a wider bell than ${some(stages[0].engines, 'the one', 'those')} below. Up here hardly any air holds the hot gas together. It spreads out, and a wide bell gets more of a push out of it.`,
    ];
  },
  third: () => ['', 'The third stage takes over', 'The third stage takes over.', 'Every stage that falls away leaves less to carry. That is why rockets have stages. Nobody has ever got into orbit from the Earth with one that stays in one piece.'],
  fourth: () => ['', 'The fourth stage takes over', 'The fourth stage takes over.', 'By now, hardly anything is left of what stood on the pad: the last small stage, and what it carries.'],
  space: () => ['Space', 'It is in space', 'It is in space.', 'By the most common rule, space begins 100 km up. There is no edge there. The air only gets thinner and thinner, and the sky has been black for a while.'],
  nose: ({ key, shape: { nose } }) =>
    nose.kind === 'fairing'
      ? ['Nose opens', 'The nose cone opens', 'The nose cone opens.', `It kept the wind away from what is inside. Up here there is hardly any air left, so its two halves swing open and fall back.${/^falcon/.test(key) ? ' They come down into the sea on parachutes, and most of them fly again.' : ''}`]
      : ['Shell opens', 'The shell around the ship falls away', 'The shell around the ship falls away.', 'It kept the wind away from the ship. Up here there is hardly any air left, and so it would only be a weight to carry.'],
  end({ key, l, flight, shape: { stages } }) {
    const last = stages.filter(s => !s.later).at(-1),
      stops = last.engines === 1 ? 'The engine stops' : 'The engines stop',
      { orbit } = l ?? {},
      short = l?.plan?.some(([name]) => name.startsWith('Orbital Insertion'));
    if (key === 'haste' || FALLS.has(orbit) || flight.climb.speed(flight.end) < 6) return ['Engine stops', stops, `${stops}.`, 'This one was never meant to stay up. It lets go of what it carries, and that comes down again far away.'];
    if (stages.some(s => s.later)) return ['Engines stop', stops, 'The engines stop, at the edge of an orbit.', 'The first stage has brought it to the edge of an orbit. Now it falls away, and a smaller one does the rest.'];
    if (short) return ['Engines stop', stops, 'The engines stop, just short of an orbit.', 'It is just short of an orbit, and would come down again on the other side of the world. Later the engines light once more, and then it stays up.'];
    if (key === 'starship') return ['Engines stop', stops, `${stops}.`, 'On its first flights the ship stopped just short of an orbit, so that it would come down by itself if anything went wrong.'];
    if (last.fuel === SOLID) return [last.engines === 1 ? 'Engine stops' : 'Engines stop', stops, 'The engine stops, just short of an orbit.', 'The last of its solid fuel is gone. It coasts on upward, and one more small push is usually all that it takes to stay there.'];
    const speed = num(Math.round((flight.climb.speed(flight.end) * 3600) / 500) * 500);
    return ['In orbit', 'It is in orbit', 'It is in orbit.', `${stops}, and everything on board floats. At ${speed} km an hour it falls like any stone, but so fast to the side that it keeps missing the Earth.${FARTHER.has(orbit) ? ' Later the engine lights once more, to take it farther out.' : ''}`];
  },
};
/**
 * What there is to say about each moment of a flight: { key, t, short, name, says, text }. `list` is that of momentsOf in ../ascent.js, `key` the name of the
 * rocket in rockets.js, `l` its launch, if it is a real one, and `landing` where its first stage is to come down.
 */
export const tellMoments = (list, { key, flight, l, landing }) =>
  list.map(([kind, t]) => {
    const [short, name, says, text] = MOMENTS[kind]({ key, shape: flight.shape, flight, l, landing, t });
    return { key: kind, t, short, name, says, text };
  });

/** And before the first of them, while it still stands on its pad. */
export function tellReady({ tall, shape: { stages: [first] } }) {
  const wait = {
    [SOLID]: 'Its fuel was cast into it long before, and all it needs now is a spark.',
    [STORED]: 'Its fuel does not have to be kept cold, so it could wait like this for weeks.',
  }[first.fuel] ?? 'Its tanks are kept full until the last minutes, because the cold oxygen in them boils away all the time.';
  return { name: 'It stands ready', text: `It is ${num(Math.round(tall))} m tall, as high as a building with ${num(Math.round(tall / 3.2))} floors. ${wait}` };
}

/* ---------- What it is made of ---------- */

const FUELS = {
    [KEROSENE]: 'kerosene with liquid oxygen',
    [HYDROGEN]: 'liquid hydrogen with liquid oxygen',
    [METHANE]: 'liquid methane with liquid oxygen',
    [PROPANE]: 'propane with liquid oxygen',
    [STORED]: 'two liquids that catch fire as soon as they meet',
    [WAX]: 'solid fuel with a liquid that gives it oxygen',
  },
  /** What ship for people it is that stands on top. */
  SHIPS = { 'long-march-2f': 'Shenzhou', 'soyuz-2': 'Soyuz', 'long-march-10': 'Mengzhou', lvm3: 'Gaganyaan' },
  burns = (key, { engines, fuel }) => (fuel === SOLID ? 'It is one large tube full of solid fuel, with a nozzle at the end.' : `Its ${mouths(key, engines)} ${some(engines, 'burns', 'burn')} ${FUELS[fuel]}.`),
  /** How long a stage is, in words. For some that is only a guess. */
  long = (s, { guess }) => `${guess ? 'about ' : ''}${num(s.long < 10 ? Math.round(s.long * 10) / 10 : Math.round(s.long))} m`,
  LAST = 'It gives the last push that it takes to stay up.';

const PARTS = {
  first({ key, shape, flight, landing }) {
    const { stages, sides } = shape,
      [s] = stages,
      lift = sides ? (s.late ? 'It waits until the boosters at its sides are nearly empty.' : 'With the boosters at its sides, it lifts all the rest off the ground.') : 'It lifts all the rest off the ground, and through the thickest air.',
      back = {
        'falcon-9': 'Four legs are folded against its lower end. The four small grids near its top are of titanium, and steer it on its way back.',
        'falcon-heavy': 'It is a first stage of Falcon 9, made stronger, because it has to carry the two at its sides as well.',
      }[key];
    if (key === 'starship') return ['Super Heavy', `The first stage of Starship, ${long(s, shape)} long. ${burns(key, s)} No other rocket has that many on one stage. Three grids near its top steer it on its way back. It has no legs, because the launch tower catches it with two long arms.`];
    return ['First stage', `${lift} It is ${long(s, shape)} long. ${burns(key, s)} ${back ?? (stages.length > 1 && Number.isFinite(flight.times.stages[0].off) ? fate(s, landing) : '')}`.trim()];
  },
  second({ key, shape }) {
    if (key === 'starship') return null; // it is the ship itself
    const { stages } = shape,
      [, s] = stages;
    return ['Second stage', `${s.inside ? 'It hangs inside the first, out of the wind.' : s.later ? 'It rests until the first stage has done its work.' : 'It takes over where the air is thin.'} It is ${long(s, shape)} long. ${burns(key, s)} ${stages.length > 2 ? 'Another one stands on top of it.' : key === 'sls' ? 'It sends the ship on, away from the Earth.' : 'It takes what it carries the rest of the way.'}`];
  },
  third: ({ key, shape }) => ['Third stage', `It is ${long(shape.stages[2], shape)} long. ${burns(key, shape.stages[2])} ${shape.stages.length > 3 ? 'One more stands on top of it.' : LAST}`],
  fourth: ({ key, shape }) => ['Fourth stage', `It is ${long(shape.stages[3], shape)} long. ${burns(key, shape.stages[3])} ${LAST}`],
  sides({ key, shape }) {
    const { sides: s } = shape,
      each = some(s.n, 'It', 'Each');
    if (key === 'falcon-heavy') return ['Side boosters', 'Two first stages of Falcon 9, with a cone on top. They have legs as well, and come back to land.'];
    if (key === 'sls') return ['Boosters', `They are ${long(s, shape)} long and full of solid fuel. They have five parts where those of the Space Shuttle had four, and some of their steel shells have flown with it.`];
    return [
      key === 'soyuz-2' ? 'Side boosters' : some(s.n, 'Booster', 'Boosters'),
      `${some(s.n, 'It helps', `The ${['', '', 'two', 'three', 'four', 'five', 'six'][s.n] ?? s.n} of them help`)} at the start, when the rocket is heaviest. ${
        s.fuel === SOLID ? `${each} is a tube full of solid fuel, ${long(s, shape)} long. That is simple and strong, but once it burns, nobody can turn it off.` : `${each} is ${long(s, shape)} long, and its ${mouths(key, s.engines)} ${some(s.engines, 'burns', 'burn')} ${FUELS[s.fuel]}.`
      }${s.stays ? ' They hold on until the first stage lets go, and fall away with it.' : ''}`,
    ];
  },
  ship({ key, shape: { nose } }) {
    return {
      dragon: ['Dragon', 'The capsule in which people and cargo fly to the Space Station. It needs no shell around it. The part below it has solar cells on its outside, and does not come back. The capsule does, on parachutes, into the sea.'],
      starliner: ['Starliner', 'The capsule from Boeing for people and cargo. It comes back on parachutes, and lands on solid ground, on airbags.'],
      orion: ['Orion', 'The capsule in which four people at a time fly to the Moon. On the way up, a white cover protects it from the wind.'],
      ship: ['Starship', 'The upper part is a stage and a ship at the same time. About 18,000 black tiles on its belly keep off the heat when it comes back.'],
      capsule: ['Capsule', 'Up to six people can sit in it, each at a large window. It comes down on parachutes.'],
    }[nose.kind] ?? [SHIPS[key] ?? 'Ship', 'What it carries into orbit.'];
  },
  tower: () => ['Escape tower', 'A small rocket on the tip. If something goes wrong, it pulls the crew away within moments. High up, it is let go.'],
  shell: ({ key }) => [`${SHIPS[key] ?? 'The ship'}, in its shell`, `${key === 'lvm3' ? 'The first ship for people that India has built is inside.' : 'The ship with its crew is inside.'} The shell keeps the wind away until there is hardly any air left.`],
  nose: () => ['Nose cone', 'Two halves of a shell, which keep the wind and the noise away from what is inside. They swing open once there is hardly any air left.'],
  jaws: () => ['Nose', 'It stays on the first stage. It opens like a mouth to let the second stage out, closes again, and comes back to fly another day.'],
  cargo: () => ['What it carries', 'This is only a stand-in, because we have no picture of the real one.'],
};
/** The parts of a rocket that can be seen, by their kind: { name, text }. */
export function partsOf(flight, { key, landing }) {
  const there = new Set(flight.pieces.map(p => p.part)),
    { shape } = flight;
  return Object.fromEntries(
    Object.entries(PARTS).flatMap(([part, tell]) => {
      const told = there.has(part) && tell({ key, shape, flight, landing });
      return told ? [[part, { name: told[0], text: told[1] }]] : [];
    }),
  );
}

/* ---------- What it burns ---------- */

/** What each fuel is like, and what one sees of it. */
export const FIRE = {
  [KEROSENE]: ['Kerosene', 'Almost the same as in airliners, with oxygen so cold that it is liquid. The flame is bright yellow, because soot glows in it.'],
  [HYDROGEN]: ['Hydrogen', 'The lightest fuel, and the one that gives the most push for its weight. It has to be kept at −253 °C. What comes out is mostly steam, so the flame is nearly invisible.'],
  [METHANE]: ['Methane', 'Natural gas, so cold that it is liquid. It makes hardly any soot, so the flame is clear, with a tinge of blue. The bright knots in it are where the gas bunches up.'],
  [PROPANE]: ['Propane', 'The gas that camping stoves use. It makes less soot than kerosene, so the flame is clearer.'],
  [SOLID]: ['Solid fuel', 'Once it has set, it is as firm as an eraser. Powdered aluminum burns in it, which makes the flame so bright. The thick white smoke is dust from that, with fog around it.'],
  [STORED]: ['Two liquids that must not meet', 'They catch fire as soon as they touch, so nobody has to light them, and they can wait in the tank for years. One of them turns into the red-brown gas that blows off the pad at the start. Both are very poisonous.'],
  [WAX]: ['Solid fuel with a liquid', 'The fuel is solid, something like wax or rubber, and what makes it burn is a liquid. So, unlike other solid fuel, it can be turned off again.'],
};
/** What it burns on its way, each fuel once, in the order in which it burns: [name, text]. */
export const firesOf = ({ stages, sides }) => [...new Set([...(sides && stages[0].late ? [sides.fuel] : []), stages[0].fuel, ...(sides ? [sides.fuel] : []), ...stages.slice(1).map(s => s.fuel)])].map(fuel => FIRE[fuel]);

/* ---------- How high and how fast that is ---------- */

/** From so many km up on, and from so many km an hour. Records are those of the end of 2026. */
export const HIGHER = [
    [1.1, 'Higher than any building'],
    [8.9, 'Higher than Mount Everest'],
    [13, 'Higher than airliners fly'],
    [38, 'Higher than any jet has flown'],
    [41.5, 'Higher than anyone has jumped from'],
    [54, 'Higher than any balloon has flown'],
    [100, 'In space'],
  ],
  FASTER = [
    [380, 'Faster than a Formula 1 car'],
    [960, 'Faster than an airliner'],
    [3600, 'Faster than any jet has flown'],
    [7300, 'Faster than anyone has flown an airplane'],
    [2.1e4, 'From London to Paris in a minute'],
    [27e3, 'Around the Earth in an hour and a half'],
  ];

/** What is not as in real life, in a paragraph each. */
export const HONESTLY = {
  always: 'The rocket has its true size, and comes apart where the real one does. Its paint, the tower and the pad are simplified.',
  afloat: 'The rocket has its true size, and comes apart where the real one does. Its paint and the ship below it are simplified.',
  told: 'When things happen is taken from the plan of this launch. How high and how fast it is at each moment follows from that and from what is usual.',
  usual: 'Nobody has published the plan of this launch. So the times are those that are usual for this rocket, and so are its height and its speed.',
  guess: 'How its length is shared out among the stages is a guess from photographs.',
  way: 'Nobody has said which way it flies. Here it goes the way that others from there have gone.',
  east: 'Nobody has said which way it flies. Here it goes east, where the turning Earth helps it most.',
  south: 'Nobody has said which way it flies, only that its orbit passes near the poles. So here it goes south.',
  north: 'Nobody has said which way it flies, only that its orbit passes near the poles. So here it goes north.',
  failed: 'This launch failed. You see it here as it was planned.',
};
