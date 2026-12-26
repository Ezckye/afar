// What the page about the mirror on the Moon says. A word in {braces} is filled in by app/cards/mirror.js.
export const SAY = {
  idle: { line: 'A mirror stands on the Moon.', why: 'Draw on it with your finger, or switch your camera on. You will see it {late} seconds later.' },
  off: { line: 'Your light is on its way.', why: 'It takes {half} seconds to the Moon, and as long to come back.' },
  back: { line: 'That is you, {late} seconds ago.', why: 'Raise a hand. The one in the mirror still has it down.' },
  drawn: { line: 'You drew that {late} seconds ago.', why: 'So long does light take to the Moon and back.' },
};
export const MIRROR = {
  text: [
    'Every mirror shows the past. The one in your bathroom is a few billionths of a second behind, which nobody notices. On the Moon, it would be about two and a half seconds.',
    'The astronauts on the Moon had to live with that. Whoever asked them something from Houston waited at least about that long for the answer.',
  ],
  ask: 'What your camera sees stays in this window. It isn’t recorded, kept or sent anywhere, and it isn’t in photos or clips that you make here.',
  others: [
    ['On a TV satellite', '0.24 s'],
    ['On the Moon', '{late} s'],
    ['Next to the Webb telescope', '10 s'],
    ['On Mars', '6 to 45 min'],
    ['At the nearest star', '8.5 years'],
  ],
  how: {
    head: 'What is real here',
    text: [
      'The delay is. It comes from how far away the Moon is right now, and changes by a quarter of a second within a month. It counts from the place on the Earth that has the Moon overhead. From yours it can be up to four hundredths more.',
      'Seeing yourself is not. To make out a finger, the mirror and your telescope would both have to be about {wide} kilometers wide.',
      'But there are mirrors on the Moon. Six of them, each no larger than a suitcase, have been left there since 1969, and send light back to where it came from. Of some 300,000,000,000,000,000 bits of light in a flash from a laser, about one is caught again. That is how we know that the Moon moves away from us by 3.8 centimeters a year.',
    ],
  },
  more: [
    ['my-moons', 'Your life in full Moons', 'Each as it stood over your city.'],
    ['postcard', 'A photo from Voyager 1', 'Yours, sent home as slowly as it can send.'],
    ['words', 'Words on the Moon', 'Write something up there.'],
  ],
  from: [
    ['https://en.wikipedia.org/wiki/Lunar_Laser_Ranging_experiments', 'Wikipedia', 'Mirrors on the Moon'],
    ['https://en.wikipedia.org/wiki/Angular_resolution', 'Wikipedia', 'How sharp a telescope sees'],
  ],
};
