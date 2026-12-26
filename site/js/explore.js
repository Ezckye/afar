// Everything there is to do here: the one list that the page "Explore", the cards and the marks for what is new are made from. A new feature
// only has to be added here, with a picture of its own in art/explore, 640 by 400.

/** The parts of the page, from where you stand to the farthest. The first word of each is that of the button that leads there. */
export const GROUPS = [
  { key: 'overhead', name: 'Overhead', far: 'Your own sky, and a little above it' },
  { key: 'you', name: 'You', far: 'Your words, your voice, your photos, and the day you were born' },
  { key: 'if', name: 'What if', far: 'The same sky, with something else in it' },
  { key: 'earth', name: 'The Earth', far: 'From space, and down to the ground' },
  { key: 'out', name: 'Out there', far: 'Around the Sun, minutes to hours away at the speed of light' },
  { key: 'stars', name: 'Stars', far: 'Four light-years away, and more' },
  { key: 'sky', name: 'Deep sky', far: 'Up to billions of light-years away' },
  { key: 'galaxies', name: 'Galaxies', far: 'To the edge of everything that can be seen' },
];
/**
 * Each thing: the address `to` it, its `name`, a `line` about it, and `since` when it has been here. `at` recognizes the addresses that belong to it.
 * Nothing in a line may go out of date.
 */
export const THINGS = [
  { key: 'satellites', group: 'overhead', to: '', at: /^(satellite\/.*)?$/, name: 'Satellites, right now', line: 'All that work up there, each where it really is.', since: '2026-12-23T14:43' },
  { key: 'tonight', group: 'overhead', to: 'tonight', at: /^tonight/, name: 'Your sky tonight', line: 'What you can see from your city, and when to look up.', since: '2026-12-23T14:43' },
  { key: 'showers', group: 'overhead', to: 'shower/next', at: /^shower/, name: 'Shooting stars', line: 'The next good night for your city, and four great storms.', since: '2026-12-23T15:20' },
  { key: 'eclipses', group: 'overhead', to: 'eclipse/next', at: /^eclipse/, name: 'Eclipses', line: 'Race along with the Moon’s shadow, or stand under it.', since: '2026-12-23T13:11' },
  { key: 'station', group: 'overhead', to: 'close/25544', at: /^close\/\d/, name: 'The Space Station', line: 'Go in close, and stay for one of its sixteen sunrises a day.', since: '2026-12-23T14:29' },
  { key: 'umbra', group: 'overhead', to: 'straight-up', at: /^straight-up(?!.*ride)/, name: 'How high your night is', line: 'The Earth’s shadow over your city, seen from the side.', since: '2026-12-25T17:55' },
  { key: 'upward', group: 'overhead', to: 'straight-up/ride', at: /^straight-up.*ride/, name: 'Ride up to the sunrise', line: 'Straight up from your city, through the whole night.', since: '2026-12-25T17:55' },
  { key: 'throw', group: 'overhead', to: 'throw', at: /^throw(\/|$)/, name: 'Throw a snowball', line: 'From your own city, around the Earth or at the Moon.', since: '2026-12-25T05:40' },
  { key: 'years', group: 'overhead', to: 'years', at: /^years/, name: 'The sky fills up', line: 'Every satellite, on the day it was launched.', since: '2026-12-23T14:37' },

  { key: 'fulls', group: 'you', to: 'my-moons', at: /^my-moons(?!\/(all|next))/, name: 'Your life in full Moons', line: 'Each one as it stood over your city, from the first one on.', since: '2026-12-26T15:40' },
  { key: 'fullwall', group: 'you', to: 'my-moons/all', at: /^my-moons\/all/, name: 'All of your Moons at once', line: 'All that you have seen so far, one a month, like tree rings.', since: '2026-12-26T15:39' },
  { key: 'fullnext', group: 'you', to: 'my-moons/next', at: /^my-moons\/next/, name: 'Your next full Moon', line: 'When it stands highest over your city, and how large it is.', since: '2026-12-26T15:38' },
  { key: 'outward', group: 'you', to: 'out-from-you', at: /^out-from-you/, name: 'Out from a photo of you', line: 'From the grass of your city to the edge of everything.', since: '2026-12-26T11:55' },
  { key: 'postcard', group: 'you', to: 'postcard', at: /^postcard(\/(?!live|long).*)?$/, name: 'A postcard from Voyager 1', line: 'A photo of yours, sent home at 160 bits a second.', since: '2026-12-26T09:58' },
  { key: 'postlive', group: 'you', to: 'postcard/live', at: /^postcard\/live/, name: 'Your photo in real time', line: 'Press send, and wait for a day and nine hours.', since: '2026-12-26T09:57' },
  { key: 'postlong', group: 'you', to: 'postcard/long', at: /^postcard\/long/, name: 'How long is a photo?', line: 'By laser 5,750 km. From Voyager 1, 9.6 billion km.', since: '2026-12-26T09:56' },
  { key: 'street', group: 'you', to: 'my-street', at: /^my-street(\/(?!rings|aurora).*)?$/, name: 'Your street, another sky', line: 'Through your camera, or over any photo that you have.', since: '2026-12-25T20:30' },
  { key: 'roofs', group: 'you', to: 'my-street/rings', at: /^my-street\/rings/, name: 'Rings behind the towers', line: 'As the Earth’s own would stand over a real street.', since: '2026-12-25T20:30' },
  { key: 'lane', group: 'you', to: 'my-street/aurora', at: /^my-street\/aurora/, name: 'An aurora over your street', line: 'The light of a great storm, above real roofs and trees.', since: '2026-12-25T20:30' },
  { key: 'clip', group: 'you', to: 'clip/world/saturn', at: /^clip/, name: 'From your city to Saturn', line: 'Film the real way there, in a clip that you can post.', since: '2026-12-25T11:00' },
  { key: 'life', group: 'you', to: 'my-stars', at: /^my-stars(?!\/space-age)/, name: 'Your own constellation', line: 'A star for each day that matters to you.', since: '2026-12-25T09:01' },
  { key: 'through', group: 'you', to: 'through', at: /^through(\/(?!sun).*)?$/, name: 'What goes through you', line: 'Right now, from the Sun, the stars, the Earth and yourself.', since: '2026-12-25T08:00' },
  { key: 'waves', group: 'you', to: 'waves', at: /^waves?(\/|$)/, name: 'Waves through you', line: 'Space itself shook, and so did you. See when, and hear it.', since: '2026-12-25T04:25' },
  { key: 'words', group: 'you', to: 'words', at: /^words(\/|$)/, name: 'Write on the Moon', line: 'Your own words, dug into its real ground.', since: '2026-12-25T02:45' },
  { key: 'mine', group: 'you', to: 'my-photo', at: /^my-photo/, name: 'Your photo of the stars', line: 'See what it doesn’t show: planets, black holes, galaxies.', since: '2026-12-25T01:20' },
  { key: 'echo', group: 'you', to: 'echo', at: /^echo/, name: 'Call the Moon', line: 'Say something, and hear it come back at the speed of light.', since: '2026-12-24T18:58' },
  { key: 'jump', group: 'you', to: 'jump', at: /^jump/, name: 'Jump on other worlds', line: 'Your own jump, on six worlds at the same moment.', since: '2026-12-24T23:55' },
  { key: 'way', group: 'you', to: 'born/way', at: /^born\/(.+\/)?way/, name: 'Where you were born', line: 'That place in space is empty now. Fly back there.', since: '2026-12-24T19:50' },
  { key: 'born', group: 'you', to: 'born', at: /^born(?!\/(.+\/)?(way|night))/, name: 'Your birthday star', line: 'Its light set out when you were born.', since: '2026-12-23T20:05' },
  { key: 'night', group: 'you', to: 'born/night', at: /^born\/(.+\/)?night/, name: 'The night you were born', line: 'The stars and planets over you, as they were then.', since: '2026-12-23T20:04' },

  { key: 'loose', group: 'if', to: 'let-go', at: /^let-go(\/(?!outside|year).*)?$/, name: 'Gravity lets go of you', line: 'Only of you. You rise slowly, and never stop.', since: '2026-12-26T06:15' },
  { key: 'loosepath', group: 'if', to: 'let-go/outside', at: /^let-go\/outside/, name: 'Straight on, not up', line: 'Why you would rise at all, seen from outside.', since: '2026-12-26T06:14' },
  { key: 'looseyear', group: 'if', to: 'let-go/year', at: /^let-go\/year/, name: 'When the Earth comes back', line: 'Let go at the right minute, and it comes back after a year.', since: '2026-12-26T06:13' },
  { key: 'sunoff', group: 'if', to: 'sun-off', at: /^sun-off(\/(?!outside|gone).*)?$/, name: 'Switch off the Sun', line: 'At noon over your own city. For 8 minutes, nothing happens.', since: '2026-12-26T04:25' },
  { key: 'lastlight', group: 'if', to: 'sun-off/outside', at: /^sun-off\/outside/, name: 'The last light of the Sun', line: 'Past the planets in hours, and past the stars in years.', since: '2026-12-26T04:24' },
  { key: 'letgo', group: 'if', to: 'sun-off/gone', at: /^sun-off\/gone/, name: 'Without the Sun’s pull', line: 'All planets go straight on, and the Moon comes with us.', since: '2026-12-26T04:23' },
  { key: 'rings', group: 'if', to: 'rings', at: /^rings(\/(?!rock|(.*\/)?(noon|year)).*)?$/, name: 'Rings over your city', line: 'The rings of Saturn, and how light your nights would be.', since: '2026-12-25T12:12' },
  { key: 'shade', group: 'if', to: 'rings/noon/year', at: /^rings\/(?!rock)(.*\/)?(noon|year)/, name: 'A year under the rings', line: 'When the Sun goes behind them, over your own city.', since: '2026-12-25T12:11' },
  { key: 'ownring', group: 'if', to: 'rings/rock/space', at: /^rings\/rock/, name: 'The Earth’s own ring', line: 'It may have had one, 466 million years ago.', since: '2026-12-25T12:10' },
  { key: 'cluster', group: 'if', to: 'elsewhere/cluster', at: /^elsewhere(\/(?!outside|center).*)?$/, name: 'Inside a star cluster', line: 'Your own city under 37,000 stars, some of them by day.', since: '2026-12-25T07:00' },
  { key: 'outside', group: 'if', to: 'elsewhere/outside', at: /^elsewhere\/outside/, name: 'The whole Milky Way', line: 'Over your own city, and hardly a star beside it.', since: '2026-12-25T06:59' },
  { key: 'center', group: 'if', to: 'elsewhere/center/day', at: /^elsewhere\/center/, name: 'Thousands of stars by day', line: 'So close to the black hole in the middle of our Galaxy.', since: '2026-12-25T06:58' },
  { key: 'daylight', group: 'if', to: 'daylight/arcturus', at: /^daylight(\/(?!old|proxima|trappist).+)?$/, name: 'A giant for a Sun', line: 'Put Arcturus, Rigel or another star over your own city.', since: '2026-12-24T20:52' },
  { key: 'oldsun', group: 'if', to: 'daylight/old/rise', at: /^daylight\/old/, name: 'The last sunrises', line: 'In 7.7 billion years, the Sun will fill half of the sky.', since: '2026-12-24T20:51' },
  { key: 'dwarfsky', group: 'if', to: 'daylight/proxima/warm', at: /^daylight\/(proxima|trappist)/, name: 'The sky of a red dwarf', line: 'It would not be red, but gray with a hint of green.', since: '2026-12-24T20:50' },
  { key: 'swap', group: 'if', to: 'swap/jupiter', at: /^swap(\/(?!.+\/(rise|sun)$).+)?$/, name: 'Jupiter for a Moon', line: 'Or Saturn, or Mars: over your own city, at this moment.', since: '2026-12-24T17:51' },
  { key: 'comesup', group: 'if', to: 'swap/saturn/rise', at: /^swap\/[^/]+\/rise$/, name: 'Saturn comes up', line: 'First the rings, then the rest of it, over the hills.', since: '2026-12-24T17:50' },
  { key: 'dark', group: 'if', to: 'swap/saturn/sun', at: /^swap\/[^/]+\/sun$/, name: 'Night for a day and a half', line: 'Saturn slides in front of the Sun, rings and all.', since: '2026-12-24T17:49' },

  { key: 'aurora', group: 'earth', to: 'aurora', at: /^aurora(?!.*(there|space))/, name: 'An aurora over your city', line: 'How strong a storm that takes, and how it would look.', since: '2026-12-25T14:40' },
  { key: 'redsky', group: 'earth', to: 'aurora/1859/there', at: /^aurora\/\d+\/there/, name: 'When the sky turned red', line: 'Six great auroras from 1770 to 2024, from where people saw them.', since: '2026-12-25T14:40' },
  { key: 'twin', group: 'earth', to: 'aurora/space', at: /^aurora.*space/, name: 'Both ends of an aurora', line: 'Follow a line of the Earth’s field to where its twin shines.', since: '2026-12-25T14:40' },
  { key: 'watch', group: 'earth', to: 'launch/next/watch/dusk', at: /^launch\/[^/]+\/(ride|watch)/, name: 'Watch a rocket leave', line: 'From the ground, from your own city, or from right beside it.', since: '2026-12-24T09:20' },
  { key: 'launches', group: 'earth', to: 'launches', at: /^(launch|rocket|spaceport)/, name: 'Rocket launches', line: 'A countdown to the next one, and the way it flies.', since: '2026-12-24T05:19' },
  { key: 'now', group: 'earth', to: 'now', at: /^(now|iceberg|plate|cyclone\/\d)/, name: 'Happening on Earth', line: 'Storms, earthquakes, volcanoes, icebergs and fires, right now.', since: '2026-12-23T18:06' },
  { key: 'low', group: 'earth', to: 'ground/earth/San Francisco', at: /^ground\/earth/, name: 'Low over a city', line: 'Real photos of the ground, from the height of an airliner.', since: '2026-12-24T05:42' },
  { key: 'storms', group: 'earth', to: 'cyclone/irma-2017', at: /^cyclone\/[a-z]/, name: 'Great storms', line: 'Katrina, Irma and seven more, day by day, in real photos.', since: '2026-12-23T18:30' },
  { key: 'inside', group: 'earth', to: 'quake/japan-2011/inside', at: /^quake/, name: 'Through the whole Earth', line: 'Follow the waves of an earthquake down to the core.', since: '2026-12-23T16:52' },

  { key: 'aboard', group: 'out', to: 'apophis', at: /^apophis(?!.*before)/, name: 'Stand on Apophis', line: 'The Earth passes, 37 times as wide as the Moon, in April 2029.', since: '2026-12-26T08:00' },
  { key: 'nightside', group: 'out', to: 'apophis/3h-before', at: /^apophis.*before/, name: 'Cities from an asteroid', line: 'The night side of the Earth, hours before Apophis is closest.', since: '2026-12-26T07:59' },
  { key: 'passing', group: 'out', to: 'passing', at: /^passing/, name: 'Asteroids that pass us', line: 'Those of these weeks, how close they come, and when.', since: '2026-12-24T00:07' },
  { key: 'system', group: 'out', to: 'out', at: /^out$|^craft/, name: 'The Sun and its planets', line: 'With the storms that leave the Sun, and craft calling home.', since: '2026-12-23T14:43' },
  { key: 'worlds', group: 'out', to: 'world/saturn', at: /^world/, name: 'Planets and moons', line: 'Fly to any of them. Saturn is a good one to begin with.', since: '2026-12-23T12:20' },
  { key: 'ground', group: 'out', to: 'ground/mars/Valles Marineris', at: /^ground\/(?!earth)/, name: 'Canyons and craters', line: 'Of Mars, the Moon and many more, and where craft have landed.', since: '2026-12-23T11:24' },
  { key: 'small', group: 'out', to: 'small', at: /^small/, name: 'Small worlds', line: 'Side by side in their real shapes, down to the size of a bus.', since: '2026-12-24T03:50' },
  { key: 'asteroids', group: 'out', to: 'asteroids', at: /^asteroids/, name: 'Every known asteroid', line: 'More than one and a half million, on their real paths.', since: '2026-12-23T23:18' },
  { key: 'voyager', group: 'out', to: 'close/voyager1', at: /^close\/[a-z]/, name: 'Voyager, Webb and Parker', line: 'Go and stand next to the craft that went farthest.', since: '2026-12-23T16:04' },
  { key: 'comets', group: 'out', to: 'comets', at: /^comets(?!.*sky$)/, name: 'Comets', line: 'Thousands, and the great ones with their real tails.', since: '2026-12-24T01:29' },
  { key: 'cometsky', group: 'out', to: 'comets/hale-bopp/sky', at: /^comets.*sky$/, name: 'A great comet over you', line: 'Hale-Bopp in 1997, night after night, over your own city.', since: '2026-12-24T01:28' },
  { key: 'may', group: 'out', to: 'out/may-2024', at: /^out\/may-2024/, name: 'The great solar storm', line: 'May 2024, as it crossed from the Sun to the Earth.', since: '2026-12-23T14:43' },

  { key: 'stars', group: 'stars', to: 'stars', at: /^stars$|^star\//, name: 'Among the stars', line: 'Fly to any of 26,000, each at its real distance.', since: '2026-12-23T19:31' },
  { key: 'planets', group: 'stars', to: 'planets', at: /^planets/, name: 'Planets of other stars', line: 'All that are known, and trips to the strangest of them.', since: '2026-12-23T21:49' },
  { key: 'shapes', group: 'stars', to: 'stars/orion', at: /^stars\//, name: 'Constellations in depth', line: 'Orion only looks like a hunter from here.', since: '2026-12-23T19:31' },
  { key: 'spotted', group: 'stars', to: 'seen-from-afar', at: /^seen-from-afar/, name: 'Who could have found us', line: 'The stars that see the Earth cross the Sun.', since: '2026-12-26T14:00' },
  { key: 'supernova', group: 'stars', to: 'supernova', at: /^supernova(?!\/(all|\d{4}))/, name: 'A supernova over your city', line: 'Betelgeuse explodes. Watch it for six years.', since: '2026-12-25T16:06' },
  { key: 'ringed', group: 'stars', to: 'supernova/all', at: /^supernova\/all/, name: 'Stars that will explode', line: 'Ringed, among those that are over your city tonight.', since: '2026-12-25T16:06' },
  { key: 'newstar', group: 'stars', to: 'supernova/1604', at: /^supernova\/1604/, name: 'Kepler’s new star', line: 'Prague, 1604: a fourth light next to Mars, Jupiter and Saturn.', since: '2026-12-25T16:06' },
  { key: 'guest', group: 'stars', to: 'supernova/1006', at: /^supernova\/(1006|1054|1181|1572|1987)/, name: 'Brightest star on record', line: 'Cairo, May 1006. And four more that people saw.', since: '2026-12-25T16:06' },
  { key: 'age', group: 'stars', to: 'my-stars/space-age/years', at: /^my-stars\/space-age/, name: 'The space age in stars', line: 'Eight days from Sputnik to Webb, and a star for each.', since: '2026-12-25T09:00' },
  { key: 'heart', group: 'stars', to: 'my-heart', at: /^my-heart(?!\/(hummingbird|whale))/, name: 'A star that beats like you', line: 'Tap along with your pulse, and fly to a dead star.', since: '2026-12-26T16:12' },
  { key: 'heartfast', group: 'stars', to: 'my-heart/hummingbird', at: /^my-heart\/hummingbird/, name: 'As fast as a hummingbird', line: 'A dead star that turns 20 times a second.', since: '2026-12-26T16:11' },
  { key: 'heartslow', group: 'stars', to: 'my-heart/whale', at: /^my-heart\/whale/, name: 'As slow as a whale', line: 'A dead star that beats like a heart in the deep sea.', since: '2026-12-26T16:10' },

  { key: 'boost', group: 'sky', to: 'never-stop', at: /^never-stop(?!\/out)/, name: 'Never stop speeding up', line: 'How far one life takes you, and what you see ahead.', since: '2026-12-25T22:30' },
  { key: 'bigbang', group: 'sky', to: 'never-stop/out', at: /^never-stop\/out/, name: 'Ring around the Big Bang', line: 'The dust of the Milky Way, from a ship nearly as fast as light.', since: '2026-12-25T22:30' },
  { key: 'eyes', group: 'sky', to: 'your-eyes', at: /^your-eyes(?!\/cats-eye|.*from-the-light)/, name: 'With your own eyes', line: 'The Pillars of Creation, and what you would really see.', since: '2026-12-26T01:55' },
  { key: 'dazzled', group: 'sky', to: 'your-eyes/orion/from-the-light', at: /^your-eyes.*from-the-light/, name: 'Eyes in the dark', line: 'Come straight from the light, and wait for a nebula.', since: '2026-12-26T01:55' },
  { key: 'green', group: 'sky', to: 'your-eyes/cats-eye', at: /^your-eyes\/cats-eye(?!.*from-the-light)/, name: 'Green to your own eyes', line: 'The Cat’s Eye Nebula is bright enough to show its color.', since: '2026-12-26T01:55' },
  { key: 'holes', group: 'sky', to: 'holes', at: /^(holes|hole\/[^/]+)$/, name: 'Black holes up close', line: 'Go around them, and watch the sky bend.', since: '2026-12-24T11:30' },
  { key: 'fall', group: 'sky', to: 'hole/sagittarius-a/fall', at: /^hole\/[^/]+\/fall/, name: 'Fall into a black hole', line: 'Past the horizon, and all the way to the middle.', since: '2026-12-24T11:31' },
  { key: 'webb', group: 'sky', to: 'sky', at: /^sky/, name: 'What Webb is looking at', line: 'This minute, and where in the sky that is.', since: '2026-12-23T14:43' },
  { key: 'photos', group: 'sky', to: 'photo/w/weic2216a', at: /^photo/, name: 'Webb and Hubble photos', line: 'Thousands of them, each where it was taken. Zoom right in.', since: '2026-12-23T14:43' },

  { key: 'galaxies', group: 'galaxies', to: 'galaxies', at: /^(galaxies(\/(?!(zoom|slice|milky-way|photos(\/play)?)$).+)?|galaxy\/.+)$/, name: 'Galaxies around us', line: 'Every dot is a galaxy, at its real distance.', since: '2026-12-24T13:49' },
  { key: 'upclose', group: 'galaxies', to: 'galaxies/photos', at: /^galaxies\/photos$/, name: 'Galaxies up close', line: 'Real Hubble photos, laid out in space to fly around.', since: '2026-12-24T15:10' },
  { key: 'flight', group: 'galaxies', to: 'galaxies/photos/play', at: /^galaxies\/photos\/play$/, name: 'From galaxy to galaxy', line: 'Twenty stops, each one seen from all around.', since: '2026-12-24T15:09' },
  { key: 'collide', group: 'galaxies', to: 'collisions', at: /^(collisions|collision\/(?!(andromeda|yours|equal|half|small)).+)$/, name: 'Galaxies that collide', line: 'Ten real pairs, and how each of them came together.', since: '2026-12-24T22:12' },
  { key: 'andromeda', group: 'galaxies', to: 'collision/andromeda/sky', at: /^collision\/andromeda/, name: 'Andromeda in our sky', line: 'It comes closer, and one day it could fill half the night.', since: '2026-12-24T22:11' },
  { key: 'crash', group: 'galaxies', to: 'collision/yours', at: /^collision\/(yours|equal|half|small)/, name: 'Your own collision', line: 'You say how two galaxies meet, and watch what comes of it.', since: '2026-12-24T22:10' },
  { key: 'edge', group: 'galaxies', to: 'galaxies/zoom', at: /^galaxies\/zoom$/, name: 'From the Earth to the edge', line: 'One long way out, to all that anybody can see.', since: '2026-12-24T13:48' },
  { key: 'milkyway', group: 'galaxies', to: 'galaxies/milky-way', at: /^galaxies\/milky-way$/, name: 'Our galaxy from outside', line: 'Drawn from measurements. No camera has ever been there.', since: '2026-12-24T13:47' },
  { key: 'slice', group: 'galaxies', to: 'galaxies/slice', at: /^galaxies\/slice$/, name: 'A slice through them all', line: 'Walls of galaxies, and the empty bubbles between them.', since: '2026-12-24T13:46' },
];
export const inGroup = key => THINGS.filter(t => t.group === key);
/** Which of them an address belongs to, if any. */
export const thingAt = address => THINGS.find(t => t.at.test(address)) ?? null;

/** Good ones to begin with. */
export const BEGIN = ['heart', 'fulls', 'outward', 'sunoff', 'spotted', 'loose', 'aboard', 'postcard', 'rings', 'boost', 'eyes', 'street', 'supernova', 'fall', 'tonight', 'words', 'storms'];
const WHILE = 21 * 864e5, // how long something counts as new
  TOGETHER = 15 * 6e4; // things that came within so many ms of each other are parts of one
/** What is new and has not been opened yet, the newest first, and only one of those that came together. `seen` has the keys of those that have. */
export const fresh = (seen, now, most = 3) =>
  THINGS.filter(t => now - Date.parse(t.since + 'Z') < WHILE && !seen.has(t.key))
    .sort((a, b) => b.since.localeCompare(a.since))
    .filter((t, i, list) => !i || Date.parse(list[i - 1].since) - Date.parse(t.since) > TOGETHER)
    .slice(0, most);
/**
 * What that page and the first card begin with: for somebody who has hardly seen anything here, good ones to begin with, and for everybody else what is
 * new. As many as the first of `sizes` that there are enough for, or null.
 */
export function firstOf(seen, now, sizes = [6, 4, 3]) {
  const few = THINGS.filter(t => seen.has(t.key)).length < 5,
    all = few ? BEGIN.map(key => THINGS.find(t => t.key === key)).filter(t => !seen.has(t.key)) : fresh(seen, now, THINGS.length),
    most = sizes.find(n => all.length >= n);
  return most ? { ...(few ? { name: 'Begin here', far: 'A few of the best' } : { name: 'New', far: 'What you haven’t opened yet, the latest first' }), things: all.slice(0, most) } : null;
}
