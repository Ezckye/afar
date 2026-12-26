// What there is to say while someone watches a rocket from the ground: what one sees and hears at each moment, and what of it is made up. Sources are in docs/sources.md.
import { isHot } from '../ascent.js';
import { SOLID } from '../rockets.js';
import { compassWord, count, distance, lasting, num } from '../words.js';

const small = text => text.replace(/^\p{Lu}/u, c => c.toLowerCase()),
  many = (...of) => small(count(...of)),
  /** The Moon is about half a degree wide. */
  MOON = 0.52;

/**
 * For each moment: its name on the strip of time, its name in the list, the sentence on the picture, and what it is about. Each is told `c`: the `key`
 * of the rocket, its `shape`, the `flight`, the launch `l`, what is seen from there (`see`, from ../lookout.js), and `t`, the moment itself.
 */
const MOMENTS = {
  light({ see, shape: { stages: [first], sides } }) {
    const one = (first.late || first.fuel === SOLID ? 0 : first.engines) + (sides && sides.fuel !== SOLID ? sides.n * sides.engines : 0) === 1;
    return ['', one ? 'The engine lights' : 'The engines light', one ? 'Its engine lights.' : 'Its engines light.', `White clouds billow out at its foot. It all happens without a sound, because the noise is still on its way. It takes ${many(Math.round(see.sound), 'second')} to get here.`];
  },
  leave: ({ see }) => ['Liftoff', 'It rises in silence', 'It rises, and all is quiet.', `Light gets here at once, but sound needs three seconds for every kilometer. The pad is ${num(Math.round(see.pad.km))} km away. So for ${many(Math.round(see.sound), 'second')}, the rocket climbs without a sound.`],
  sound: ({ see }) => ['Sound', 'Its sound arrives', 'Now its sound arrives.', `It set out ${many(Math.round(see.sound), 'second')} ago, when the rocket left the ground. First there is a deep rumble that you feel as much as you hear it, and then a loud crackle. When the Moon rocket SLS left for the first time, it was as loud as a chainsaw 5 km away.`],
  sides({ key, shape: { sides } }) {
    const them = sides.n === 1 ? 'booster falls' : 'boosters fall';
    return ['Boosters', `The ${them} away`, `The ${them} away.`, key === 'soyuz-2' ? 'Without a telescope they are four tiny specks around the light. They turn as they fall, and look like a cross.' : `Without a telescope ${sides.n === 1 ? 'it is a tiny speck' : 'they are tiny specks'} next to the light, if one can see ${sides.n === 1 ? 'it' : 'them'} at all. From now on the light is fainter, because fewer engines burn.`];
  },
  first({ shape: { stages } }) {
    if (isHot(stages[0])) return ['Stages part', 'One stage takes over from another', 'One stage takes over from another.', 'The light flickers for a moment, but it never goes out: the engine of the next stage is lit before the first one lets go.'];
    return ['Stages part', 'Its light goes out for a moment', 'Its light goes out for a moment.', 'The first stage has used up its fuel and lets go. It takes a few seconds until the next engine is lit, and that long there is only the smoke it has left behind.'];
  },
  second({ shape: { stages } }) {
    const less = stages[1].engines < stages[0].engines;
    return ['', 'The second stage lights', 'The second stage lights.', `The light comes back, but fainter. ${less ? 'Fewer engines burn' : 'The engine is smaller'}, and it is already far away. Where there is no air, the hot gas spreads out to all sides, wider and wider.`];
  },
  lit: () => ['Sunlight', 'It climbs into the sunlight', 'It climbs into the sunlight.', 'Down here it is dark, but so high up the Sun still shines, or already does. It lights up the gas behind the rocket, which grows into a glowing bell, far wider than the full Moon. It has been taken for a jellyfish, and for visitors from another world.'],
  shade: () => ['Shadow', 'It flies into the shadow', 'It flies into the shadow of the Earth.', 'It flies away from the Sun, and where it is now the Sun has set even so high up. Only its own fire still shows. The gas that it has left behind goes on shining for a while.'],
  top: ({ see }) => ['Highest', 'It stands highest in the sky', 'Now it stands highest in the sky.', `${Math.round(see.most)}° above the horizon. From here on it seems to come down again, but it doesn’t. It climbs on, and flies away from us so fast that the horizon gets in the way.`],
  rise: ({ see, l, t }) => ['It rises', 'It comes up over the horizon', 'It comes up over the horizon.', `Look ${compassWord(see.at(t).az)}, low over the horizon. It left ${l.port.name} ${lasting(Math.round(t))} ago, and is ${distance(see.at(t).km)} away. ${see.dark ? 'It is a bright light that climbs steadily, without a sound and without blinking.' : 'But by day, from so far off, its flame is hard to see. In the dark it would be a bright light that climbs steadily, without blinking.'}`],
  gone({ see, flight, t }) {
    const more = flight.end - t;
    return ['Out of sight', 'It is lost in the haze', 'It is lost in the haze over the horizon.', `It is ${distance(see.at(t).km)} away by now, and ${distance(flight.climb.height(t))} up. ${more > 45 ? `Its engine will go on for another ${small(lasting(Math.round(more)))}.` : 'Its engine is about to stop.'}`];
  },
  end: ({ see, t }) => ['Engine stops', 'Its light goes out', 'Its light goes out.', `The engine has done its work, ${distance(see.at(t).km)} from here. What is left is a dark speck that nobody can see any more.`],
};
/** What there is to say about each moment, like tellMoments in ascent.js. `list` is that of sightsOf in ../lookout.js. */
export const tellSights = (list, c) =>
  list.map(([kind, t]) => {
    const [short, name, says, text] = MOMENTS[kind]({ ...c, shape: c.flight.shape, t });
    return { key: kind, t, short, name, says, text };
  });

/** And before the first of them. */
export function tellWait({ flight, see, l }) {
  if (!see.near) return { name: 'Nothing to see yet', text: `It leaves from ${l.port.name}, ${distance(see.pad.km)} away. It takes ${small(lasting(Math.round(see.first)))} until it is high enough to come up over your horizon.` };
  const size = ((flight.tall / 1000 / see.pad.km) * 180) / Math.PI / MOON,
    looks = size > 1.25 ? 'a little taller than the full Moon is wide' : size > 0.8 ? 'about as tall as the full Moon is wide' : size > 0.6 ? 'not quite as tall as the full Moon is wide' : 'about half as tall as the full Moon is wide';
  return { name: 'It stands on the horizon', text: `The rocket is ${num(Math.round(flight.tall))} m tall, and ${num(Math.round(see.pad.km))} km away. From here it looks ${looks}.` };
}

/** What is not as in real life, in a paragraph each. */
export const MADE_UP = {
  near: 'Where the rocket stands in the sky, how large it looks and when its sound gets here all follow from the way it flies. The land around you is made up, and so is the wind that bends its trail.',
  home: 'Where it stands in your sky follows from the way it flies. The hills around you are made up, and here there is never a cloud.',
  dark: 'In the dark, its light on the ground and on the water is as a camera would show it.',
  quiet: 'There is no sound to hear on this page. You only see when it would arrive.',
};
