// What there is to say about launches: what is on board, what happens on the way up, and where it all goes. Sources are in docs/sources.md.

const RADAR = 'Radar sees the ground through clouds and at night.';
/**
 * What launches carry, by their names in the launch library, or by a word of its description. The first that fits wins. The library describes the
 * rest, in words for people who know their way around.
 */
const CARGO = [
  [/^Starlink/i, 'More satellites for Starlink, the internet network of SpaceX. For the first days they fly close behind each other. On a clear evening you may see them pass as a string of lights.'],
  [/^(SatNet|Guo ?wang|Hulian)/i, 'More satellites for Guowang, also called SatNet, the internet network that China is building. About 13,000 are planned.'],
  [/^Qianfan/i, 'More satellites for Qianfan, an internet network from Shanghai. The name means “a thousand sails,” and more than 10,000 are planned.'],
  [/^(Amazon Leo|Project Kuiper|Kuiper)/i, 'More satellites for Amazon’s internet network. It was called Kuiper and is now called Leo. More than 3,000 are planned.'],
  [/^OneWeb/i, 'Internet satellites for OneWeb. They fly over the poles, so that they also reach ships, planes and villages in the far north.'],
  [/^(USCV-|Crew-)\d/i, 'People on their way to the Space Station in a Dragon capsule, to take over from those who are up there.'],
  [/^Soyuz MS/i, 'Three people on their way to the Space Station in a Soyuz capsule. They can be there in about three hours.'],
  [/^Shenzhou/i, 'Three astronauts on their way to China’s space station, to take over from those who are up there.'],
  [/^(Dragon )?(CRS-|SpX-)|^Cargo Dragon/i, 'Food, spare parts and experiments for the Space Station, in a Dragon capsule without people. It can also bring things back down.'],
  [/Cygnus|^NG-\d/i, 'Food, spare parts and experiments for the Space Station, in a Cygnus cargo ship. In the end it is filled with trash and burns up in the air.'],
  [/^Progress/i, 'Food, fuel and spare parts for the Space Station, in a Progress cargo ship. Ships of this kind have been flying since 1978.'],
  [/^Tianzhou/i, 'Food, fuel and experiments for China’s space station, in a Tianzhou cargo ship.'],
  [/^Yaogan/i, 'Satellites for China’s military. Officially they are for science, crops and disasters.'],
  [/^(Transporter|Bandwagon)/i, 'Small satellites from many companies and universities, which share one rocket like the passengers of a bus.'],
  [/batch of satellites for a reconnaissance satellite constellation/i, 'Spy satellites for the American military, a batch of many small ones that work together.'],
  [/^NROL-/i, 'It belongs to the American agency for spy satellites. What it is does not get told.'],
  [/^(Kosmos|Cosmos)/i, 'It belongs to Russia’s military. What it does is not said.'],
  // People, and those who bring them things
  [/^Starliner-1\b/, 'The Starliner capsule from Boeing, on its way to the Space Station with cargo. After trouble with its thrusters in 2024, it flies without people this time.'],
  [/^(Axiom|Ax-)/, 'Four people on a private trip to the Space Station. The one in command is a trained astronaut.'],
  [/^Vast-PAM/, 'Four people on a private trip to the Space Station, for up to two weeks.'],
  [/^Haven-1 Crew/, 'The first four people for Haven-1, a space station that a company has built. They are to stay for ten days.'],
  [/^Haven-1/, 'A small space station that a company has built. People are to visit it later.'],
  [/^HTV-X/, 'Food, spare parts and experiments for the Space Station, in a cargo ship from Japan.'],
  [/^Dream Chaser/, 'Dream Chaser, a small shuttle with wings that lands on a runway. It flies without people.'],
  [/^Gaganyaan-1\b/, 'The capsule that is to carry India’s astronauts one day, on a test flight around the Earth. Nobody is on board yet.'],
  [/^Artemis III\b/, 'Four people in an Orion capsule. Close to the Earth, they are to meet the landers that will later take people down to the Moon.'],
  [/^Blue Origin HLS/, 'A lander from Blue Origin for people. The crew of Artemis III is to try it out close to the Earth.'],
  [/^SpaceX HLS/, 'A Starship made for landing on the Moon. The crew of Artemis III is to try it out close to the Earth.'],
  // To the Moon, and to the asteroids
  [/^Blue Moon Pathfinder/, 'The first flight of Blue Moon, a lander for the Moon from Blue Origin.'],
  [/^Blue Moon/, 'Blue Moon, a lander for the Moon from Blue Origin.'],
  [/^Griffin/, 'A lander for the Moon from the company Astrobotic. A small rover called FLIP rides along.'],
  [/\bIM-3\b/, 'A lander for the Moon from the company Intuitive Machines, the third that it sends.'],
  [/^Nova-C/, 'A lander for the Moon from the company Intuitive Machines.'],
  [/^Turkish Lunar/, 'The first spacecraft from Türkiye to the Moon. It is to circle there for at least three months, and to crash down in the end.'],
  [/^AstroForge/, 'A spacecraft from a company that wants to mine asteroids. It is to find out how well it gets along without orders from the ground.'],
  // Science
  [/^PLATO/, 'A European space telescope with 26 cameras. It will watch stars like the Sun for years, and look for planets like the Earth by the tiny dips in their light.'],
  [/^COSI/, 'A NASA telescope for gamma rays. It will look at antimatter in the Milky Way, and at what is left of stars that have exploded.'],
  [/^Aspera/, 'A small NASA telescope for ultraviolet light. It will look for the thin, hot gas between the galaxies, which new stars are made from.'],
  [/^TSIS/, 'It measures how much light the Sun sends us, and in which colors.'],
  [/^PolSIR/, 'A small NASA satellite that watches how the ice in high tropical clouds comes and goes in the course of a day. There are two of them.'],
  [/LOXSAT/, 'It tries out how to keep liquid oxygen cold in orbit for months, and how to move it from tank to tank. One day, spacecraft are to fill up out there.'],
  // Weather, maps and pictures of the Earth
  [/^Metop/, 'A European weather satellite that passes over the poles. What it measures goes into every weather forecast.'],
  [/^QuickSounder/, 'A small American weather satellite. It is a test of how quickly one can be made: within three years.'],
  [/^WSF-M/, 'A weather satellite for the American military. It looks at microwaves, which pass through clouds.'],
  [/^EWS/, 'A weather satellite for the American military, for trying out new cameras.'],
  [/^EOS-10|Oceansat/, 'An Indian satellite that watches the sea: its color, its warmth, and the wind over it.'],
  [/BlackSky/, 'A satellite that takes sharp pictures of the Earth, for a company called BlackSky.'],
  [/StriX/, `A satellite from the Japanese company Synspective, which looks at the Earth with radar. ${RADAR}`],
  [/^CHORUS/, `Two Canadian satellites that look at the Earth with radar. They follow each other an hour apart. ${RADAR}`],
  [/^IRIDE 1\b/, `Six satellites with radar for IRIDE, a network that watches the Earth for Italy. ${RADAR}`],
  [/^CSG-/, `An Italian satellite that looks at the Earth with radar. ${RADAR}`],
  [/^KOMPSAT-6 & PLATiNO/, `A South Korean satellite and a small Italian one. Both look at the Earth with radar. ${RADAR}`],
  [/^KOMPSAT-6/, `A South Korean satellite that looks at the Earth with radar. ${RADAR}`],
  [/^KOMPSAT/, 'A South Korean satellite that takes sharp pictures of the Earth.'],
  [/^Gaofen 7/, 'A Chinese satellite for making maps. It sees how high the ground is, because it looks at each place from two angles.'],
  [/^IGS/, 'A Japanese spy satellite. After earthquakes and floods, its pictures help people too.'],
  // Navigation, telephone and internet
  [/^Galileo/, 'Two satellites for Galileo, which is to Europe what GPS is to America.'],
  [/^(CentiSpace|Tiangang)/, 'Satellites from a Chinese company that are to make satellite navigation more exact.'],
  [/^Geely/, 'Satellites for Geely, a Chinese car maker. Through them, cars are to know exactly where they are, and to talk to each other.'],
  [/BlueBird/, 'Satellites that ordinary phones can talk to directly. Each unfolds an antenna nearly as large as a tennis court.'],
  [/^Globalstar/, 'Satellites for calls and messages from places without a network.'],
  [/^5x Astranis/, 'Five small satellites for internet and telephone in Mexico, Thailand, Taiwan and Oman.'],
  [/^Telesat Lightspeed/, 'Satellites for Lightspeed, an internet network from Canada.'],
  [/Rassvet/, 'Satellites for the internet network that a company in Russia is building.'],
  [/^ETS-9/, 'A Japanese satellite for trying out strong electric engines, which take it to its place, and faster links to the ground.'],
  [/^SICRAL/, 'A satellite that Italy’s military talks through.'],
  [/^WGS-/, 'A satellite that the American military talks through.'],
  // Other
  [/Starshield/, 'Most likely satellites of a kind called Starshield, which SpaceX builds for the American military. What they do is mostly secret.'],
  [/^SDA Tranche \d Tracking/, 'Satellites for the American military, which are to spot missiles from above and to follow them.'],
  [/^SDA Tranche \d Transport/, 'Satellites for the American military. They pass messages on to each other by laser beam, and down to the ground.'],
  [/^USSF-95\b/, 'A satellite for the American military, which is to spot missiles from thousands of km up.'],
  [/^VICTUS/, 'A test for the American military of how quickly it can send something up when it has to.'],
  [/^USSF-/, 'It belongs to the American military. What it is has not been said.'],
  [/^JSDF SDA/, 'A satellite for Japan’s military, which watches other satellites.'],
  [/^ISSA-J1/, 'A satellite from the company Astroscale. It is to fly up to two old satellites that nobody controls any more, and to look at them from close by.'],
  [/^AayulSAT/, 'Several small satellites. One of them is to show how a satellite can be filled up with fuel in orbit.'],
  [/^Tom & Jerry/, 'Two satellites that play cat and mouse. One is to find the other in orbit, and to catch hold of it.'],
  [/^Raven-1\b/, 'A new kind of spacecraft from Blue Origin, which is to carry others from one orbit to the next. This is its first flight.'],
  [/^Trinity/, 'Three satellites from the company K2 Space, each for another orbit, to show what they can do.'],
  [/^TDS-01/, 'An Indian satellite for trying out new things, such as electric engines and atomic clocks.'],
  [/^DEAR-6\b/, 'Chinese spacecraft that carry experiments. One of them can bring things back to the ground.'],
  [/^InnoSat-0/, 'A small satellite from the company that has built the rocket, to learn how it is done.'],
  [/\(HASTE\)/, 'Something that is to be tested at many times the speed of sound.'],
];
/** What a launch carries, in our own words. Null if we have none. */
export const cargoOf = (name, about = '') => CARGO.find(([is]) => is.test(name) || is.test(about))?.[1] ?? null;
/** Nobody has said it. */
export const isSecret = name => /^(Unknown|TBD|TBA)\b/i.test(name);
/** What to call a launch, by the library's name for it: what it carries, or its rocket if nobody has said. */
export function titleOf(name, rocket) {
  const plain = name
    .replace(/\s*\((Unknown Payload|TBD)\)/i, '')
    .replace(/(\s*Group)?\s*\bTBD\b\??/i, '')
    .replace(/\?$/, '')
    .trim();
  if (!plain || isSecret(name)) return rocket;
  return /^((maiden|demo|test) )?flight( \w+)?$/i.test(plain) ? `${rocket}, ${plain.toLowerCase()}` : plain;
}
/** The library's own words, with proper apostrophes and quotes, and its lists as sentences. */
export const tidy = text =>
  text
    .replace(/: [*-] /g, ': ')
    .replace(/ [*-] /g, ', ')
    .replace(/(\S)'/g, '$1’')
    .replace(/'/g, '‘')
    .replace(/"([^"]*)"/g, '“$1”');

/** Where it goes, by what the library calls that orbit: in a word or two, and in a sentence. */
export const ORBITS = {
  LEO: ['Low orbit', 'It stays low, a few hundred km up, and goes around the Earth in about an hour and a half.'],
  SSO: ['Over the poles', 'It passes over the poles, and comes over every place at the same time of day. So the shadows in its pictures always fall the same way.'],
  PO: ['Over the poles', 'It passes over both poles, while the whole Earth turns below it.'],
  GTO: ['Toward high orbit', 'The rocket leaves it on a long oval. From there it climbs on by itself to 36,000 km, where it goes around as fast as the Earth turns and hangs over one spot.'],
  GEO: ['High orbit', '36,000 km up, it goes around as fast as the Earth turns. Seen from the ground, it hangs over one spot.'],
  MEO: ['Middle orbit', 'It flies thousands of km up, between the low satellites and those that hang over one spot. Most satellites for navigation are there.'],
  HEO: ['A long oval', 'Its orbit is a long oval. It comes close to the Earth on one side and goes far out on the other.'],
  Sub: ['Into space and back', 'It does not go around the Earth. A few minutes later it comes down again.'],
  TLI: ['To the Moon', 'It leaves the Earth for the Moon.'],
  LO: ['Around the Moon', 'It leaves the Earth, and goes into orbit around the Moon.'],
  Helio: ['Around the Sun', 'It leaves the Earth for good, and goes around the Sun like a planet.'],
  Mars: ['To Mars', 'It leaves the Earth for Mars.'],
  L2: ['L2', 'It goes to a place 1.5 million km away, on the side away from the Sun, where it can keep up with the Earth.'],
  L1: ['L1', 'It goes to a place 1.5 million km away, on the side toward the Sun, where it can keep up with the Earth.'],
};
/** The library has more than one name for some of them. */
const SAME = { 'Direct-GEO': 'GEO', Elliptical: 'HEO', Molniya: 'HEO', Lunar: 'TLI', 'Helio-N/A': 'Helio', 'Helio.': 'Helio', 'Sub-orbital': 'Sub', Suborbital: 'Sub', Polar: 'PO' };
export const orbitOf = code => ORBITS[code] ?? ORBITS[SAME[code]] ?? null;

/**
 * What happens before and after a rocket leaves, by what the library calls it. The first word that fits wins. A step that nobody watching would
 * notice has no words and is left out.
 */
const STEPS = [
  [/^GO for Prop Load/, 'They say yes to filling the tanks'],
  [/^Prop Load/, 'Fuel begins to flow into the tanks'],
  [/^Stage 2 LOX Load/, 'Liquid oxygen flows into the second stage'],
  [/^Engine Chill/, 'The engines are cooled down, ready for the cold fuel'],
  [/^Startup/, 'The rocket’s own computers take over'],
  [/^GO for Launch/, 'The last yes'],
  [/^Ignition/, 'The engines light'],
  [/^Flame Deflector/, 'Water rushes out under the engines, to protect the pad'],
  [/^Liftoff/, 'It leaves the ground'],
  [/^Supersonic/, 'It is faster than sound'],
  [/^Max-?Q/, 'The air pushes against it harder than at any other moment'],
  [/^(Booster|SRB|Side Booster).*(Sep|Jett)/, 'The boosters fall away'],
  [/^(MECO|BECO)/, 'The engines of the first stage stop'],
  [/^(Stage 2|Stage 1|1st Stage|Core Stage)? ?Separation|^Stage Sep/, 'The first stage falls away'],
  [/^(SES-1|MES-1|SEIG)/, 'The engine of the second stage lights'],
  [/^Fairing/, 'The nose cone opens and falls away'],
  [/^(Stage 1 |Booster )?Boostback Burn Start/, 'The first stage turns around and flies back'],
  [/^Battery Hotswap/, 'It throws off its empty batteries'],
  [/^Entry Burn Start/, 'The first stage slows down, before the air gets thick'],
  [/^Stage 1 Landing Burn|^Landing Burn/, 'One more burn, to land'],
  [/^Stage 1 Landing|^Booster Landing/, 'The first stage lands'],
  [/^SECO-1$|^SECO$|^MECO-1$/, 'The engine stops. It is in orbit'],
  [/^Orbital Insertion Burn Start/, 'The engines light once more, and now it is in orbit'],
  [/^Kick Stage Sep/, 'The last, small stage goes on alone'],
  [/^(SES|MES)-[2-9]|^Kick Stage Ignition/, 'The engine lights once more'],
  [/Deploy|^Spacecraft Sep|^Payload Sep/, 'It lets go of what it carries'],
  [/^Deorbit Burn Start/, 'The ship slows down, to come back'],
  [/^Atmospheric Entry/, 'The ship meets the air again, and glows'],
  [/^Starship (Catch|Landing$)/, 'The ship is back'],
];
/** The steps of a launch: [seconds after it leaves, words]. The same words are not said twice in a row. */
export const stepsOf = plan => {
  const out = [],
    later = plan?.some(([name]) => name.startsWith('Orbital Insertion')); // its first burn ends just short of an orbit
  for (const [name, t] of [...(plan ?? [])].sort((a, b) => a[1] - b[1])) {
    let words = STEPS.find(([is]) => is.test(name))?.[1];
    if (later && /in orbit$/.test(words) && name.startsWith('SECO')) words = 'The engines stop, just short of an orbit';
    if (words && !out.some(([, w]) => w === words)) out.push([t, words]);
  }
  return out;
};

/** Where a first stage comes down, by the library's name for it, after "The first stage lands". SpaceX took the names of its ships from novels by Iain M. Banks. */
const DECKS = [
  [/Of Course I Still Love You/i, 'on the ship Of Course I Still Love You'],
  [/Just Read the Instructions/i, 'on the ship Just Read the Instructions'],
  [/A Shortfall of Gravitas/i, 'on the ship A Shortfall of Gravitas'],
  [/Jacklyn/i, 'on the ship Jacklyn'],
  [/Orbital Launch (Mount|Pad)|Tower|Mechazilla/i, 'in the arms of its launch tower'],
  [/Landing (Zone|Pad)|^LZ/i, 'on solid ground, close to where it left'],
  [/Ocean|Gulf|Sea\b/i, 'in the open sea, where it is lost'],
  [/^Unknown/i, null],
];
export function deckOf(name) {
  const known = DECKS.find(([is]) => is.test(name ?? ''));
  return known ? known[1] : name ? `on ${name}` : null;
}
