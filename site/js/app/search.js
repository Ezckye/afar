// Find anything: a planet, a craft, one of 17,000 satellites, a star, a galaxy, a photograph.
import { state, scene, openPage, $ } from './state.js';
import { clock } from './time.js';
import { choose, go } from './navigate.js';
import { BODIES, PLANETS } from '../astro.js';
import { SITES } from '../dsn.js';
import { clamp, fromSky } from '../math.js';
import { fold } from '../place.js';
import { live } from '../feeds.js';
import { count, esc, upper } from '../words.js';
import { known } from './know.js';
import { spotFor, starFacts, starName, byLetter, lettered } from './spots.js';
import { constellationAt } from './webb.js';
import { everyLandmark, folded, nameGround } from './landmarks.js';
import { nextEclipses, famousEclipses } from './eclipse.js';
import { nameOfEclipse, nicknameOf, dayOfEclipse, whereEclipse } from './cards/eclipse.js';
import { nameOf } from './cards/beside.js';
import { nameOfStorm } from './cards/showers.js';
import { nextPeak } from './showers.js';
import { SHOWERS, STORMS } from '../meteors.js';
import { greatOnes } from './restless.js';
import { inWords, kindOf, peakOf, whereAt } from '../cyclones.js';
import { openOwn } from './born.js';
import { wantWorlds, waysToSay } from './exo.js';
import { byName, calledBy, findRock, learnNames, whoIs } from './rockfiles.js';
import { readCode } from '../rocks.js';
import { files as passing } from './flybys.js';
import { VISITORS, cometsHere, files as cometFiles, visitOf } from './comets.js';
import { files as smallFiles, pageOf, smallHere } from './small.js';
import { files as launches, utc } from './liftoffs.js';
import { files as galaxies, namesHere } from './galaxies.js';
import { onMap, slugOf } from '../galaxies.js';
import { rocketOf, titleOf } from './cards/liftoffs.js';
import { titleOf as titleOfSwap } from './cards/swap.js';
import { KEYS as STANDINS } from './swap.js';
import { titleOf as titleOfStar } from './cards/suns.js';
import { KEYS as STARS_HERE } from '../suns.js';
import { titleOf as titleOfCall } from './cards/echo.js';
import { CALLED } from '../echo.js';
import { WORLDS } from '../jump.js';
import { files as waves, wavesHere } from './ripples.js';
import { whenOf } from '../liftoffs.js';
import { setAside, startTour, surprise } from './tour.js';
import { THINGS } from '../explore.js';
import { openExplore } from './explore.js';
import { canFill, sit, toggleFull } from './seat.js';
import { ON_SETTINGS } from './settings.js';
import { openAbout } from './visits.js';
import { openBoard } from './board.js';
import { openClip } from './clip.js';
import { files as news, openNews } from './news.js';
import { nameOf as writtenBy } from './cards/news.js';
import { openAddress } from './share.js';

const dialog = $('#find'),
  box = $('#find input'),
  list = $('#find ul');
let found = [],
  chosen = 0,
  asking;

/** What the page itself can do: what each is called, a line about it, what it runs, and what else people may type for it. */
const HERE = [
  ['The guided tour', 'From the satellites above us out to the farthest galaxies', startTour, 'Guided tour', 'Take the tour', 'Trip through space', 'Where to start', 'Help'],
  ['Explore', 'Everything there is here, with a picture of each', openExplore, 'What’s new', 'New features', 'All features', 'Menu', 'Overview', 'Everything', 'Index'],
  ['Space news', 'What newsrooms, agencies and observatories are writing', () => openNews(), 'News', 'Headlines', 'Latest news', 'Articles', 'Current events', 'Press releases'],
  ['Window seat', 'Everything but the view goes away, and the view drifts by', sit, 'Immersive mode', 'Screensaver', 'Hide the interface', 'Zen mode', 'Cinema mode', 'Ambient mode', 'Relax'],
  ['Make a clip', 'A video of what is on the picture, also upright for Reels', openClip, 'Video', 'Record a video', 'Movie', 'Reel', 'Shorts', 'TikTok', 'Story', 'Export', 'Zoom out from my city'],
  ['Surprise me', 'Somewhere you didn’t ask for', surprise, 'Random place', 'Anything', 'Feeling lucky'],
  ['Graphics settings', 'How sharp, smooth and bright the picture is, and what is on it', ON_SETTINGS.open, 'Settings', 'Options', 'Preferences', 'Quality', 'Resolution', 'Performance', 'FPS', 'Frame rate', 'Brightness', 'Slow', 'Lag', 'Battery', 'Save power', 'Save data', 'Hide names', 'Hide labels', 'Reduce motion', 'Animations'],
  ['Feedback', 'Say what is missing or wrong, and read what others have said', openBoard, 'Suggestions', 'Improvements', 'Comments', 'Ideas', 'Report a bug', 'Something is wrong', 'Contact', 'Board'],
  ['About Afar', 'What is real here, the keys, and who made it', openAbout, 'What’s real', 'Keyboard shortcuts', 'Privacy', 'Sources', 'Credits', 'Who made this'],
];
if (canFill) HERE.push(['Full screen', 'Without the browser around it', toggleFull, 'Fullscreen']);

/** The pages about the restless Earth: what each is called, what it is about, and what else people may type for it. */
const PAGES = {
  all: ['Happening on Earth', 'Storms, earthquakes, volcanoes, icebergs and fires', 'Natural disasters'],
  storms: ['Storms', 'Hurricanes, typhoons and cyclones, right now', 'Hurricanes', 'Typhoons', 'Cyclones', 'Tropical storms', 'Great storms'],
  earthquakes: ['Earthquakes', 'Where the Earth has shaken this week, and why there', 'Seismic waves', 'Tectonic plates'],
  volcanoes: ['Volcanoes', 'Which are erupting, and all the others', 'Eruptions'],
  icebergs: ['Icebergs', 'The giants that drift around Antarctica'],
  fires: ['Fires', 'What burned in the last day, seen from space', 'Wildfires', 'Forest fires', 'Bushfires'],
};

/** The asteroids and their kinds: what each page is called, what it is about, and what else people may type for it. */
const ROCKS = {
  all: ['Every known asteroid', 'Each on its own path, and how they were found', 'Asteroids', 'Minor planets', 'Space rocks'],
  belt: ['The asteroid belt', 'Between Mars and Jupiter', 'Asteroid belt', 'Main belt', 'Kirkwood gaps'],
  near: ['Near-Earth asteroids', 'Their paths come close to ours', 'Dangerous asteroids', 'Potentially hazardous asteroids', 'Asteroids near the Earth'],
  hilda: ['Hildas', 'Asteroids that go around three times for two rounds of Jupiter'],
  ahead: ['Trojans', 'Asteroids on Jupiter’s own path', 'Trojan asteroids', 'Jupiter trojans'],
  between: ['Among the giant planets', 'Centaurs, half asteroid and half comet', 'Centaurs'],
  beyond: ['Beyond Neptune', 'Dark worlds of ice. Pluto is one of them', 'Kuiper belt', 'Dwarf planets', 'Trans-Neptunian objects'],
};

/** What the page about asteroids that pass the Earth is called, and what else people may type for it. */
const PASSING = ['Asteroids that pass us', 'Asteroids passing the Earth', 'Close approaches', 'Asteroid flybys', 'Asteroid impacts', 'Second moon', 'Mini-moon', 'Near miss', 'Passing the Earth'];

/** The same for the comets. */
const COMETS = {
  all: ['Comets', 'Every known one, where it is now', 'Every known comet', 'Great comets', 'Tails of comets', 'Sungrazers'],
  visitors: ['Visitors from other stars', 'The three that came from outside the solar system', 'Interstellar objects', 'Interstellar visitors', 'From other stars', 'Alien spacecraft'],
};

/** What the row of small worlds is called, and what else people may type for it. */
const SMALL = ['Small worlds', 'Side by side', 'Asteroids up close', 'Shapes of asteroids', 'Comets up close', 'Small moons', 'Size comparison', 'Potato moons'];

/** The pages about black holes. Each of them also goes by what about/holes.js calls it. */
const HOLES = {
  all: ['Black holes up close', 'Go around them, and watch the sky bend.', 'Black hole', 'Event horizon', 'Gravitational lens', 'Bent light', 'Relativity', 'Einstein', 'Spacetime', 'Singularity', 'Gargantua', 'Quasars'],
  'sagittarius-a/fall': ['Fall into a black hole', 'Past the horizon, and all the way to the middle.', 'Black hole from the inside', 'Falling into a black hole', 'Inside a black hole', 'Spaghettification'],
};

/** Another world in place of the Moon. Each of them is also found by its own name. */
const SWAPS = {
  jupiter: ['Swap the Moon', 'Put a planet in its place, over your own city', 'What if', 'Replace the Moon', 'Instead of the Moon', 'In place of the Moon', 'Another moon', 'Planets as the Moon', 'A planet in the sky', 'Without the Moon'],
  all: ['One world after the other', 'From Pluto to Jupiter, each in place of the Moon', 'Planets side by side', 'Size of the planets', 'How big are the planets', 'Planet sizes'],
};

/** Another star in place of the Sun. So is each of these. */
const DAYLIGHTS = {
  arcturus: ['Swap the Sun', 'Put another star in its place, over your own city', 'What if', 'Replace the Sun', 'Instead of the Sun', 'In place of the Sun', 'Another sun', 'Another star', 'A different sun', 'A star in the sky', 'A giant star in the sky'],
  all: ['One star after the other', 'From a black hole to the Sun of the far future', 'Stars side by side', 'Size of the stars', 'How big are the stars', 'Star sizes', 'Colors of the sky', 'Why is the sky blue'],
  hole: ['Noon without the Sun', 'A black hole as heavy as the Sun in its place', 'Stars at noon', 'Stars by day', 'Without the Sun', 'No Sun', 'If the Sun went out', 'The Sun as a black hole'],
  'alpha/night': ['A night with a second sun', 'Under Alpha Centauri, with Toliman in the sky', 'Two suns', 'Second sun', 'Double star', 'Toliman'],
  'rigel/night': ['A night as light as day', 'What a bright Moon would do under Rigel', 'Moonlight as bright as day'],
  'trappist/warm': ['Daylight under TRAPPIST-1', 'From as close as it takes to be warm', 'Sky of TRAPPIST-1', 'Color of the sky on another planet', 'Alien sky', 'Skies of other planets'],
};

/** Jumping on other worlds: [name, what one sees, more ways to look for it]. */
const LEAPS = {
  all: ['Jump on other worlds', 'One jump, on six worlds at once', 'How high can I jump', 'How high could you jump', 'Low gravity', 'Weightless jump', 'Jump with your phone', 'Gravity on other planets', 'High jump'],
  moon: ['Jump on the Moon', 'Six times lighter, under a black sky', 'Moon jump', 'Hop on the Moon', 'John Young'],
};
/** The visitor's own photo of the night sky. */
const PHOTOS = {
  yours: ['Your own photo of the stars', 'Which stars are in it, and what it doesn’t show', 'My photo', 'Own photo', 'Upload a photo', 'Open a photo', 'Which stars are these', 'Which star is this', 'Which constellation is this', 'What star is that', 'Identify stars', 'Recognize stars', 'Star recognition', 'Plate solve', 'Plate solver', 'Star finder', 'Picture of the night sky', 'Photo of the night sky', 'Astrophotography', 'Night mode'],
  painted: ['A photo of tonight’s sky', 'Painted, for those who have none at hand', 'Paint the night sky'],
};
/** What the visitor writes on the Moon. */
const CARVED = {
  '': ['Write on the Moon', 'Your own words, dug into its real ground', 'Your name on the Moon', 'My name on the Moon', 'Name on the Moon', 'Words on the Moon', 'Letters on the Moon', 'Message on the Moon', 'Text on the Moon', 'Moon message', 'Carve the Moon', 'Dig on the Moon', 'Graffiti on the Moon', 'Write something', 'Sunrise over your words'],
  face: ['A word across the Moon', 'From edge to edge, over your own city', 'Across the full Moon', 'Write on the full Moon', 'Letters for bare eyes', 'Largest letters'],
  moscow: ['Write on the far side of the Moon', 'Where nobody on the Earth can ever read it', 'Secret message', 'A secret on the Moon', 'Words on the far side'],
};
/** The visitor's own city, with the Earth somewhere else. */
const ELSEWHERE = {
  cluster: ['The Earth in a star cluster', 'Your own sky with 37,000 stars at once', 'Star cluster', 'Globular cluster', 'Hercules cluster', 'Great Cluster in Hercules', 'M13', 'Messier 13', 'NGC 6205', 'Nightfall', 'Isaac Asimov', 'Arecibo message', 'The Earth somewhere else', 'Another place for the Earth', 'Move the Earth', 'Stars by day'],
  outside: ['The Earth outside the Milky Way', 'Our whole Galaxy over your own city', 'Above the Milky Way', 'The Milky Way from outside', 'Leave the Galaxy', 'Out of the Galaxy', 'Intergalactic space', 'Runaway star', 'Hypervelocity star', 'S5-HVS1'],
  center: ['The Earth at the center of the Milky Way', 'Where no night gets dark', 'Center of the Galaxy', 'Middle of the Milky Way', 'Galactic center', 'Next to the black hole', 'Nuclear star cluster'],
  void: ['The Earth where there are no galaxies', 'Not one star in the sky', 'Local Void', 'Cosmic void', 'Between the galaxies', 'Empty sky', 'Sky without stars', 'Nothing', 'KK 246'],
  home: ['Your sky without city lights', 'What an eye could see if every lamp were out', 'Light pollution', 'Dark sky', 'How many stars can you see', 'Stars over your city'],
};
/** The constellation of somebody's days. */
const LIFE = {
  mine: ['The constellation of your life', 'A star for each day that matters to you', 'My constellation', 'My stars', 'My own constellation', 'Constellation of my life', 'Personal constellation', 'Make a constellation', 'Days of my life', 'My timeline', 'Memories', 'Anniversary', 'Star map of my life'],
  'space-age': ['The space age, as a constellation', 'From Sputnik to Webb, eight days among the stars', 'Space age', 'History of spaceflight', 'History of space exploration', 'Timeline of spaceflight'],
};
/** An aurora over the visitor's city, and the great ones of the past. */
const LIGHTS = {
  '': ['An aurora over your city', 'How strong a storm that takes, and how it would look', 'Aurora', 'Auroras', 'Aurora borealis', 'Aurora australis', 'Northern lights', 'Southern lights', 'Polar lights', 'Geomagnetic storm', 'Magnetic storm', 'Red sky'],
  night: ['A whole night of auroras', 'From dusk to dawn over your city, in 40 seconds', 'Aurora film', 'Night of auroras'],
  space: ['Both ends of an aurora', 'The line of the Earth’s field over your city, and where it comes down again', 'Magnetic field of the Earth', 'Field line', 'Conjugate point', 'Twin aurora', 'Aurora from space'],
  '2024/there': ['Mexico, May 2024', 'An aurora at the Tropic of Cancer', 'Aurora of May 2024', 'Gannon storm', 'Chirimoyos'],
  '1989/there': ['New Orleans, March 1989', 'The storm that put out the lights in Quebec', 'Aurora of 1989', 'Quebec blackout', 'Blackout of 1989'],
  '1909/there': ['Matsuyama, September 1909', 'A red glow over Japan, for 17 minutes', 'Aurora of 1909'],
  '1872/there': ['Shanghai, February 1872', 'An aurora almost overhead, closer to the magnetic equator than any other', 'Aurora of 1872', 'Aurora over Shanghai', 'Jacobabad'],
  '1859/there': ['Santiago, September 1859', 'The night of the strongest storm that anybody has measured', 'Aurora of 1859', 'Carrington event', 'Carrington storm', 'Solar superstorm'],
  '1770/there': ['Kyoto, September 1770', 'Red light in the Milky Way, over a town without lamps', 'Aurora of 1770'],
};
/** Flights that never stop speeding up, by what boostWhat gives. */
const BOOSTS = {
  '': ['Never stop speeding up', 'How far one life takes you, and what you see ahead', 'Speed of light', 'Light speed', 'Nearly as fast as light', 'Faster than light', 'Relativity', 'Relativistic rocket', 'Time dilation', 'Slow clocks', 'Einstein', 'Starbow', 'Hyperspace', 'Warp drive', 'Interstellar travel', 'Time travel', 'Twin paradox', 'How far can I get', 'My birthdays in space'],
  heart: ['To the heart of the Milky Way', 'Ten and a half years on board, 27,000 at home', 'Fly to the middle of the Milky Way', 'Fly to the galactic center'],
  out: ['Ring around the Big Bang', 'The dust of the Milky Way, from a ship nearly as fast as light', 'Leave the Milky Way', 'Out of the Milky Way', 'Afterglow of the Big Bang', 'Cosmic microwave background', 'Big Bang'],
  andromeda: ['A flight to Andromeda', '15 years on board, 2.5 million at home', 'Fly to Andromeda', 'To another galaxy', 'Intergalactic travel'],
  outside: ['How far a life takes you', 'The Moon after hours, Andromeda after 15 years, seen from outside', 'How long to the next star', 'How long to Andromeda', 'Travel times', 'How far you get in your life', 'Every birthday 2.8 times as far'],
  'outside/26.4': ['As far as anybody can ever get', 'One in 20 of all the galaxies that we can see', 'Reachable universe', 'Affectable universe', 'Cosmic event horizon', 'The farthest place that one can get to'],
};
/** Those who could have found us, by the end of the address: the whole film, a part of it, or a star from which one looks back. */
const SPOTTED = {
  '': ['Who could have found us', 'The stars from which the Earth crosses the Sun', 'Who can see us', 'Who could see us', 'Can anybody see us', 'Can aliens see us', 'Do aliens know about us', 'Aliens', 'Extraterrestrials', 'Extraterrestrial life', 'SETI', 'Earth transit zone', 'Transit of the Earth', 'Earth in front of the Sun', 'Stars that see us', 'Seen from afar', 'Pale blue dot', 'Opposite to the Sun', 'Midnight point', 'Light curve of the Earth'],
  disc: ['A year of light, like a record', 'The groove that the Earth draws into space, one light-year a turn', 'Golden record', 'Groove of a record', 'Vinyl', 'Disc of light', 'Ecliptic', 'Plane of the ecliptic', 'Plane of the solar system'],
  'teegardens-star': ['The Sun from Teegarden’s Star', 'With the Earth in front of it, a dot too small to see', 'Teegarden', 'Look back at the Sun', 'Sun from another star', 'Earth from another star', 'What does the Earth look like from another star'],
};
/** Every full Moon of a life, by the end of the address. */
const MOONS = {
  '': ['Your life in full Moons', 'Each one as it stood over your city, from the first one on', 'Full Moon', 'Full Moons', 'Every full Moon of my life', 'How many full Moons have I seen', 'Full Moon counter', 'First full Moon of my life', 'Moon when I was born', 'Moon on my birthday', 'Full Moon on my birthday', 'Birthday Moon', 'A thousand full Moons', '1,000 full Moons', '1000th full Moon', 'Thousandth full Moon', 'Sahasra Purna Chandrodayam', 'Libration', 'Moon wobble', 'Why the Moon looks different', 'Moon diary'],
  all: ['All of your Moons at once', 'One a month, like the rings of a tree', 'Moon calendar', 'Lunar calendar', 'Blood Moon', 'Blood Moons', 'Red Moon', 'Red Moons', 'Blue Moon', 'Blue Moons', 'Supermoon', 'Supermoons', 'Micromoon', 'Largest full Moon', 'Moon collection', 'Every full Moon since the Moon landing'],
  next: ['Your next full Moon', 'When it stands highest over your city, and how large it is', 'Next full Moon', 'The next full Moon', 'When is the next full Moon', 'When is the full Moon', 'Next supermoon'],
};
/** The way out from a photo in the grass. */
const OUTGOING = {
  '': ['Out from a photo of you', 'From the grass of your city to the edge of everything', 'Zoom out from me', 'Zoom out from my photo', 'Zoom out of my city', 'Earth zoom', 'Earth zoom out', 'Cosmic zoom', 'Cosmic Eye', 'Photo of me', 'Photo in the grass', 'Picnic', 'How small am I', 'How small are we', 'Straight up', 'Video of me', 'Charles and Ray Eames'],
};
/** A photo that Voyager 1 sends home, by what postcardWhat gives. */
const POSTED = {
  '': ['A postcard from Voyager 1', 'A photo of yours, sent home at 160 bits a second', 'Voyager postcard', 'Photo from Voyager 1', 'Picture from Voyager 1', 'Send a photo', 'Send a postcard', 'Postcard from space', 'Message from space', 'Signal of Voyager 1', 'Voyager 1 signal', '160 bits a second', 'Bits a second', 'Bit rate', 'Slowest download', 'One light-day', 'Light-day', 'Radio waves'],
  live: ['Your photo in real time', 'Press send, and wait for a day and nine hours', 'Send my photo', 'Mail from Voyager 1', 'How long does a signal from Voyager 1 take', 'Wait for a photo'],
  long: ['How long is a photo?', 'By laser 5,750 km, and from Voyager 1 9.6 billion km', 'Length of a signal', 'How long is a ray', 'Laser from space', 'Psyche', 'Data rate', 'Bandwidth', 'Download speed', 'How fast does Webb send', 'Mariner 4', 'Mars Reconnaissance Orbiter'],
};
/** Standing on Apophis, by what aboardWhat gives. */
const ABOARD = {
  '': ['Stand on Apophis', 'While the Earth passes, on April 13, 2029', 'Stand on an asteroid', 'Ride an asteroid', 'Ride on Apophis', 'On an asteroid', 'Apophis 2029', 'Asteroid 2029', 'April 13, 2029', 'April 2029', 'Friday the 13th', 'Friday, April 13, 2029', 'Earthrise', 'Earthrise on an asteroid', 'The Earth from an asteroid', 'Asteroid that passes the Earth', 'Don Quijote'],
  closest: ['Apophis at its closest', 'The Earth on its horizon, 37 times as wide as the full Moon', 'Closest asteroid', 'Closer than TV satellites', 'Near miss'],
};
/** Somebody whom gravity lets go of, by what looseWhat gives. */
const LOOSE = {
  '': ['Gravity lets go of you', 'Only of you. You rise slowly, and never stop', 'No gravity', 'Without gravity', 'Zero gravity', 'Gravity off', 'Turn off gravity', 'Switch off gravity', 'What if gravity stopped', 'What if gravity disappeared', 'Fall into the sky', 'Fall up', 'Float away', 'Fly away', 'Weightless', 'Drift into space', 'Let go', 'Centrifugal force', 'Wind of this hour', 'Clouds of today'],
  outside: ['Straight on, not up', 'Why you would rise at all, seen from outside', 'Inertia', 'Rotation of the Earth', 'Let go, from outside'],
  year: ['When the Earth comes back', 'Let go at the right minute, and it comes back after a year', 'A small planet of your own', 'Become a planet', 'A year without gravity', 'Your own way around the Sun'],
};
/** A Sun that goes out, by what sunlessWhat gives. */
const SUNLESS = {
  '': ['Switch off the Sun', 'At noon over your own city. For 8 minutes, nothing happens', 'Turn off the Sun', 'Turn the Sun off', 'Sun off', 'What if the Sun went out', 'What if the Sun disappeared', 'If the Sun died', 'Dark Sun', 'No Sun', 'Without the Sun', 'Night at noon', 'Darkness', 'Eight minutes', '8 minutes', 'Stars by day', 'Behind the Sun'],
  outside: ['The last light of the Sun', 'Past the planets in hours, and past the stars in years', 'Speed of light', 'How long does sunlight take', 'Light minutes', 'Light hours', 'Light-year'],
  gone: ['Without the Sun’s pull', 'All planets go straight on, and the Moon comes with us', 'What if the Sun vanished', 'Gravity of the Sun', 'Pull of the Sun', 'Speed of gravity', 'Rogue planet', 'Earth without a Sun', 'Delete the Sun', 'Out of the solar system'],
};
/** Famous photos, and what eyes would see right in front of these things, by what eyesWhat gives. */
const SEEN = {
  '': ['With your own eyes', 'The Pillars of Creation, and what you would really see', 'Your eyes against Hubble', 'Naked eye', 'Human eye', 'What space really looks like', 'What nebulas really look like', 'What you would really see', 'Real colors of space', 'True colors', 'False colors', 'Fake colors', 'Are the colors real', 'Are Hubble photos real', 'Exposure time', 'Long exposure', 'Photons', 'Pillars of Creation with your own eyes'],
  'orion/from-the-light': ['Eyes in the dark', 'Come straight from the light, and wait for a nebula', 'Get used to the dark', 'Dark adaptation', 'Night vision', 'Rods and cones'],
  'cats-eye': ['Cat’s Eye Nebula with your own eyes', 'The only one here that is bright enough to be green', 'Green to your own eyes', 'Green nebula'],
  orion: ['Orion Nebula with your own eyes', 'A gray cloud full of stars'],
  ring: ['Ring Nebula with your own eyes', 'A gray ring with a hint of green'],
  butterfly: ['Butterfly Nebula with your own eyes', 'A pale ghost with two wings'],
  crab: ['Crab Nebula with your own eyes', 'A gray cloud, and none of its colors'],
  veil: ['Veil Nebula with your own eyes', 'Thin gray threads, almost nothing'],
  whirlpool: ['Whirlpool Galaxy with your own eyes', 'A gray spiral, as faint as the Milky Way'],
  sombrero: ['Sombrero Galaxy with your own eyes', 'A dim glow with a dark rim across it'],
};
/** Real streets under other skies, by their address. */
const STREETS = {
  'my-street': ['Your street, another sky', 'Through your camera, or over any photo that you have', 'My street', 'My own street', 'Over my street', 'Over my house', 'Camera', 'Through my camera', 'Augmented reality', 'Replace the sky', 'Another sky', 'Real street'],
  'my-street/swap/saturn/rise': ['Saturn over the Bund', 'In place of the Moon, behind the towers of Shanghai', 'The Bund', 'Waitan', 'Oriental Pearl Tower', 'Lujiazui', 'Shanghai skyline', 'Shanghai Tower'],
  'my-street/rings': ['Rings behind the towers', 'As the Earth’s own would stand over a real street', 'Rings over my street', 'Rings over the Bund'],
  'my-street/aurora': ['An aurora over your street', 'The light of a great storm, above real roofs and trees', 'Aurora over my street', 'Aurora over my house', 'Aurora over the Bund'],
  'my-street/tonight': ['Tonight’s sky over your street', 'What is really up there, with names, through your camera', 'Stars through my camera', 'Which star is that', 'Point at a star', 'Star finder'],
};
/** The shadow of the Earth over the visitor's city, and the way up through it. */
const UMBRAS = {
  '': ['How high your night is', 'The Earth’s shadow over your city, seen from the side', 'Shadow of the Earth', 'Earth’s shadow', 'Umbra', 'Night from the side', 'How high is the night', 'Day and night'],
  ride: ['Ride up to the sunrise', 'Straight up from your city, through the whole night', 'Straight up', 'Go straight up', 'Space elevator', 'Sunrise from space', 'Fly up from my city'],
  lowest: ['The lowest night of the year', 'How close the light passes over your head in summer', 'Shortest night', 'Midsummer night', 'Summer solstice'],
  highest: ['The highest night of the year', 'When it is the farthest from your city to the light', 'Highest night'],
};
/** Stars that explode: over the visitor's city one day, and the ones that people saw. */
const BURSTS = {
  '': ['A supernova over your city', 'Betelgeuse explodes: how bright, by night and by day', 'Supernova', 'Supernovae', 'Betelgeuse explodes', 'Betelgeuse supernova', 'Exploding star', 'A star explodes', 'Stellar explosion'],
  all: ['All stars that will explode', 'Ringed, over your city tonight', 'Supernova candidates', 'Next supernova', 'Future supernovae', 'Stars that will explode'],
  film: ['Six years after a supernova', 'Over your city, until Orion has lost its shoulder', 'Supernova film', 'Orion without Betelgeuse'],
  antares: ['Antares explodes', 'How bright the heart of the Scorpion would get', 'Antares supernova'],
  spica: ['Spica explodes', 'As bright as the full Moon, and all from one point', 'Spica supernova'],
  rigel: ['Rigel explodes', 'How bright a blue giant would get', 'Rigel supernova'],
  regor: ['Regor explodes', 'A star that has already blown away its outer layers', 'Regor supernova', 'Gamma Velorum supernova'],
  'ik-pegasi': ['IK Pegasi explodes', 'The closest star that is known to end like this', 'IK Pegasi', 'Closest supernova', 'White dwarf explodes'],
  't-crb': ['The Blaze Star flares up', 'T Coronae Borealis, about every 80 years', 'T Coronae Borealis', 'T CrB', 'Blaze Star', 'Nova', 'Next nova'],
  1006: ['The new star of 1006', 'The brightest in all the books, over Cairo', 'Supernova of 1006', 'SN 1006', 'Ali ibn Ridwan', 'Brightest supernova'],
  1054: ['The new star of 1054', 'China’s guest star, for 23 days also by day', 'Supernova of 1054', 'SN 1054', 'Guest star', 'Guest stars'],
  1181: ['The new star of 1181', 'What is left of it was found by an amateur in 2013', 'Supernova of 1181', 'SN 1181', 'Pa 30'],
  1572: ['The new star of 1572', 'Tycho Brahe sees it on his way to dinner', 'Supernova of 1572', 'SN 1572', 'Tycho Brahe', 'Tycho’s star', 'Tycho’s supernova'],
  1604: ['The new star of 1604', 'Kepler follows it for a year, over Prague', 'Supernova of 1604', 'SN 1604', 'Johannes Kepler', 'Kepler’s star', 'Kepler’s supernova'],
  1987: ['The new star of 1987', 'The first since 1604 that eyes could see', 'Supernova of 1987', 'SN 1987A', '1987A', 'Ian Shelton'],
};
/** Rings around the Earth. */
const RINGS = {
  ice: ['Rings over your city', 'Saturn’s rings around the Earth, and how light they would make your nights', 'Rings', 'Earth with rings', 'Rings around the Earth', 'If the Earth had rings', 'What if the Earth had rings', 'Ringed Earth', 'Ringshine'],
  'ice/noon/year': ['A year under the rings', 'When the Sun would go behind them over your city', 'Shadow of the rings', 'Shade of the rings', 'Rings hide the Sun', 'Behind the rings'],
  'ice/space': ['The Earth with rings, from space', 'Their shadow, and that of the Earth on them', 'Earth like Saturn'],
  'rock/space': ['The Earth’s own ring', 'It may have had one, 466 million years ago', 'Ordovician', 'Ordovician ring', 'Ancient ring', 'Ring of the Earth', 'Did the Earth have a ring', 'Ring of rock'],
};
/** What goes through the visitor right now. */
const THROUGH = {
  all: ['What goes through you right now', 'Seven kinds of things, each from where it really comes from', 'Through you', 'Through your body', 'What is in the air', 'Particles', 'Radiation', 'Invisible', 'Glass Earth', 'Earth made of glass', 'Transparent Earth'],
  sun: ['The Sun shines through you', 'By day from above, and at night through the whole Earth', 'Neutrino', 'Neutrinos', 'Solar neutrinos', 'Super-Kamiokande', 'Borexino', 'Through the Earth', 'Core of the Earth', 'Inner core', 'Inside the Earth'],
  'sun/midnight': ['Follow the Sun to midnight', 'Down through the Earth, until it shines up through your feet', 'Midnight', 'Sun at night', 'The Sun at midnight', 'Where is the Sun at night', 'Below your feet'],
  rays: ['Rain from exploded stars', 'Muons, one by one, as often as they really come', 'Cosmic rays', 'Cosmic radiation', 'Muon', 'Muons', 'Air shower', 'Geiger counter', 'Hear cosmic rays'],
  satellites: ['Satellites that call you', 'Every one that could tell your phone where it is', 'GPS', 'GNSS', 'Navigation satellites', 'Satellite navigation', 'BeiDou', 'GLONASS', 'QZSS', 'NavIC', 'How does my phone know where I am'],
  earth: ['The Earth shines, too', 'Neutrinos from the radioactive rock below you', 'Geoneutrinos', 'Uranium', 'Thorium', 'Radioactive rock', 'KamLAND', 'Heat of the Earth'],
  bang: ['Left over from the Big Bang', 'Neutrinos that have been on their way for 13.8 billion years', 'Big Bang', 'Cosmic neutrino background', 'Beginning of the universe', 'Oldest thing in the universe'],
  dark: ['A wind of dark matter', 'If it is made of particles, they come from the Swan', 'Dark matter', 'WIMP', 'WIMPs', 'LUX-ZEPLIN'],
  you: ['You shine, too', 'Neutrinos out of your own body', 'Radioactive body', 'Am I radioactive', 'Potassium', 'Banana', 'Bananas', 'Carbon-14'],
};
/** Throwing a snowball from one's own city. */
const THROWS = {
  free: ['Throw a snowball', 'From your own city, as hard as you like', 'Snowball', 'Snow ball', 'Sling', 'Slingshot', 'Catapult', 'Throw something into space', 'Newton’s cannon', 'Newton’s cannonball', 'Cannonball', 'Isaac Newton', 'Why doesn’t the Moon fall down', 'Suborbital flight'],
  around: ['Throw a snowball around the Earth', 'Back after 93 minutes', 'Around the Earth', 'Throw into orbit', 'Orbital speed', 'What is an orbit'],
  home: ['Throw a snowball onto your own roof', 'Up, and down again after 40 minutes', 'Throw straight up', 'What goes up must come down', 'Coriolis'],
  moon: ['Throw a snowball at the Moon', 'Aim at where it will be in some days', 'Hit the Moon', 'Shoot the Moon', 'Luna 2'],
  sun: ['Throw a snowball into the Sun', 'It is much harder than leaving the Solar System', 'Hit the Sun', 'Fall into the Sun', 'Fly into the Sun'],
  out: ['Throw a snowball out of the Solar System', 'As hard as it takes to never come back', 'Escape velocity', 'Escape speed', 'Leave the Solar System', 'Never come back'],
};
/** Gravitational waves that have gone through the visitor. Each is also found by its name. */
const RIPPLES = {
  all: ['Waves that went through you', 'Two black holes meet, and space itself shakes', 'Gravitational waves', 'Gravity waves', 'Ripples in space', 'Ripples in spacetime', 'Spacetime', 'LIGO', 'Virgo detector', 'KAGRA', 'Chirp', 'GW150914', 'Black holes collide', 'Black hole collision', 'Black hole merger', 'Einstein'],
  birthday: ['The wave of your birthday', 'Which one went through you on that day', 'Birthday wave', 'Gravitational wave on my birthday'],
  latest: ['The latest gravitational wave', 'The last one that has been caught', 'Latest wave', 'Newest gravitational wave'],
  GW170817: ['Neutron stars collide', 'The wave with a flash of light', 'GW170817', 'Neutron star collision', 'Neutron star merger', 'Kilonova', 'Gold from neutron stars'],
};
/** Galaxies that collide. The real pairs are also found by their own names. */
const CRASHES = {
  all: ['Galaxies that collide', 'Ten real pairs, and how they came together', 'Colliding galaxies', 'Galaxy collision', 'Galaxy crash', 'Interacting galaxies', 'Merging galaxies', 'Galaxy merger', 'Cosmic collision', 'When galaxies collide'],
  andromeda: ['Will Andromeda hit us?', 'Three ways it may go, and nobody knows which', 'Andromeda collision', 'Milky Way and Andromeda', 'Milkomeda', 'Andromeda crash', 'Collision with Andromeda', 'Future of the Milky Way'],
  'andromeda/sky': ['Andromeda in our sky', 'How the night could look in four billion years', 'Night sky of the future', 'Future of the night sky', 'The sky in four billion years'],
  yours: ['Your own collision', 'You say how two galaxies meet', 'Make a galaxy collision', 'Make your own collision', 'Galaxy simulator', 'Collision simulator', 'Crash two galaxies', 'Smash galaxies'],
};

/** Calling the Moon and others with one's own voice. The rest of them are found as "Call Mars" and so on. */
const CALLS = {
  moon: ['Call the Moon', 'Say something, and hear it come back', 'Echo from the Moon', 'Talk to the Moon', 'Speak to the Moon', 'Voice to the Moon', 'Moonbounce', 'Earth–Moon–Earth', 'Microphone', 'Speed of light', 'Light delay', 'Shout into space', 'Hello Moon'],
  voyager1: ['An echo from Voyager 1', 'Say something now, and hear it again in two days', 'Call Voyager 1', 'Talk to Voyager', 'Two light-days'],
};

/** The pages about the galaxies around us. Each place there and each galaxy with a name is also found by that. */
const GALAXIES = {
  all: ['Galaxies around us', 'Every dot is a galaxy, at its real distance', 'Map of galaxies', 'Galaxy map', 'Map of the universe', 'Cosmic web', 'Superclusters', 'Clusters of galaxies', 'Large-scale structure', 'Universe', 'Galaxies in 3D'],
  zoom: ['From the Earth to the edge', 'One long way out, to all that can be seen', 'Zoom out', 'Powers of ten', 'Observable universe', 'Size of the universe', 'Edge of the universe', 'Scale of the universe', 'How big is the universe'],
  photos: ['Galaxies up close', 'Hubble’s photos, laid out in space to fly around', 'Fly around a galaxy', 'Hubble galaxies', 'Photos of galaxies', 'Pictures of galaxies', 'Galaxy photos', 'Spiral galaxies', 'Galaxies from the side'],
  'photos/play': ['From galaxy to galaxy', 'Twenty stops, each one seen from all around', 'Flight through the galaxies', 'Galaxy flight', 'Galaxy tour'],
  slice: ['A slice through the galaxies', 'The walls, and the empty bubbles between them', 'Galaxy slice', 'Cosmic voids', 'Filaments'],
};
/** The names of the galaxies on that map, ready to be compared, without those that are in our list of the sky's sights anyway. */
let mapped = null;
function onlyMapped() {
  if (mapped?.from === galaxies.names) return mapped;
  const listed = new Set((state.data.objects ?? []).map(o => onMap(o)?.slice(1)));
  mapped = galaxies.names.flatMap((all, i) => (all.some(name => listed.has(slugOf(name))) ? [] : [{ i, all, ways: all.flatMap(name => [fold(name), fold(name).replace(/ /g, '')]) }]));
  mapped.from = galaxies.names;
  return mapped;
}

/** The pages about rockets. */
const RIDES = { ride: 'next', watch: 'next/near/dusk' },
  LAUNCHES = {
  all: ['Rocket launches', 'The next ones, with a countdown, and the last ones', 'Launches', 'Next launch', 'Launch schedule', 'Upcoming launches', 'Countdown', 'Rockets', 'Live launch', 'Livestream', 'Live stream', 'Webcast'],
  rockets: ['Rockets', 'All that fly now, or soon will', 'Launch vehicles', 'Types of rockets'],
  ride: ['Ride along with a rocket', 'Beside it, from the pad up into orbit', 'Rocket ride', 'Liftoff', 'Blast off'],
  watch: ['Watch a rocket from the ground', 'Where to look, when its sound arrives, and how it glows', 'Watch a launch', 'Night launch', 'Sunset launch', 'Space jellyfish', 'Jellyfish in the sky', 'Rocket sound'],
  ports: ['Spaceports', 'Where rockets leave from', 'Launch sites', 'Launch pads', 'Cosmodromes'],
};

/** How well a name fits what was typed: the whole of it, its start, the start of a word, or anywhere. */
const fit = (name, typed) => fits(fold(name), typed);
function fits(n, typed) {
  if (n === typed) return 4;
  if (n.startsWith(typed)) return 3;
  if (n.split(/[\s(-]/).some(word => word.startsWith(typed))) return 2;
  return typed.length > 2 && n.includes(typed) ? 1 : 0;
}

export function search(text) {
  const typed = fold(text.trim()),
    out = [];
  if (!typed) return out;
  const add = (score, bonus, name, what, pick) => score > 0 && out.push({ name, what, pick, score: score + bonus });
  // Among the stars, whatever is found there opens there, and not in the sky.
  const among = state.view === 'stars' && known.moves,
    starIn = i => `Star in ${constellationAt(scene.sky.stars[i]).latin}`;

  for (const [key, { name, of }] of Object.entries(BODIES)) {
    const what = key === 'sun' ? 'Our star' : key === 'moon' ? 'Our moon' : of ? `Moon of ${PLANETS[of].name}` : key === 'pluto' ? 'Dwarf planet' : 'Planet';
    add(Math.max(fit(name.replace('The ', ''), typed), fits(fold(what), typed) - 1.5), 5 + clamp(Math.log10(BODIES[key].r) / 10), name, what, { world: key });
  }
  for (const c of scene.signals.fleet.list) add(fit(c.name, typed), 4, c.name, 'Spacecraft', { craft: c.key });
  for (const [id, { whole, parts }] of Object.entries(known.about?.beside.UP_CLOSE ?? {})) {
    const name = nameOf(id);
    if (!name) continue;
    add(fit(name, typed), 4.4, `${name}, up close`, 'Fly up to it', { beside: { id } });
    for (const [part, p] of Object.entries(parts)) add(fit(p.name, typed), 3, p.name, `${p.what}. Part of ${whole}`, { beside: { id, part } });
  }
  for (const { key, name, where } of Object.values(SITES))
    add(fit(name, typed), 4, name, `Antennas in ${where}`, { site: key });
  for (const [i, row] of (state.data.objects ?? []).entries()) {
    const [name, code, kind, , , , mag] = row,
      score = Math.max(fit(name, typed), fit(code, typed), fit(code.replace(/\s/g, ''), typed)),
      bright = clamp((10 - (mag ?? 10)) / 20, 0, 0.4), // the famous ones first
      there = state.galaxies && score > 0 && onMap(row); // whoever is on the map of the galaxies stays there
    add(score, 2 + bright, name, code === name ? kind : `${kind}, ${code}`, there ? { galaxy: there } : spotFor({ thing: i }));
  }
  for (const [i, c] of (scene.sky.constellations ?? []).entries())
    add(
      Math.max(fit(c.name, typed), fit(c.en, typed)),
      2,
      c.name,
      c.en === c.name ? 'Constellation' : `Constellation, the ${c.en}`,
      among ? { shape: i } : spotFor({ con: i }),
    );
  const stars = new Set(),
    star = (i, score, code) => {
      if (score < 2 || stars.has(i)) return;
      stars.add(i);
      const called = code && byLetter(i);
      add(score, 1 - i / 1e6, starName(i), called && called !== starName(i) ? `${called}. ${starIn(i)}` : starIn(i), among ? { star: i } : spotFor({ star: i })); // the brighter ones first
    };
  for (const [i, name] of scene.sky.names ?? []) star(i, fit(name, typed));
  if (typed.length > 2) {
    for (const { i, ways } of lettered()) star(i, ways.includes(typed) ? 4 : ways.some(way => way.startsWith(typed)) ? 2.5 : 0, true);
    const hip = typed.match(/^hip ?(\d+)$/)?.[1];
    if (hip && known.about) star(scene.sky.stars.findIndex((_, i) => known.star(i).hip === +hip), 4);
  }
  // The faint ones around us, which are not in our sky. Those that we have a story about are the ones people look for.
  if (known.moves && known.about) {
    const { measure, kindOfStar, STORY } = known.about.stars,
      all = scene.sky.stars,
      faint = all.length - known.neighbors.length;
    for (const [i, name] of scene.among.names) {
      const score = i < faint ? 0 : fit(name, typed);
      if (score < 2) continue;
      add(score, (STORY[name] ? 1.9 : 0.9) - all[i].ly / 1e3, name, `${kindOfStar(measure(starFacts(i)))}, ${all[i].ly.toFixed(1)} light-years away`, { star: i });
    }
  }
  if (typed.length > 2)
    add(
      Math.max(...['Stars', 'Among the stars', 'Nearest stars', 'Neighbors of the Sun', 'Star map', 'Constellations from the side'].map(way => fit(way, typed))),
      2.4,
      'Among the stars',
      'Out of the solar system, to the stars around us',
      { view: 'stars' },
    );
  // Stars that have planets, and the planets themselves. Those that we have something to tell about come first.
  if (typed.length > 1 && known.worlds) {
    const { called, knownFor, sunCalled } = known.about.exo;
    for (const { thing, text } of waysToSay()) {
      const score = text.includes(`|${typed}|`) ? 4 : text.includes(`|${typed}`) ? 3 : typed.length > 2 && (text.includes(` ${typed}`) || text.includes(`-${typed}`)) ? 2 : 0;
      if (!score) continue;
      const { planets, given, name } = thing,
        { ly } = thing.system ?? thing,
        what = planets ? `${count(planets.length, 'planet')} around ${sunCalled(thing.star)}` : called(thing);
      add(
        score,
        (planets ? 0.95 : 0.9) + (knownFor(thing) ? 1.1 : 0) - (ly ?? 9e3) / 1e6, // the nearer ones first, but after a star that has a name of its own
        given && fold(given).startsWith(typed) ? `${given}, ${name}` : name,
        `${what}${ly ? `, ${known.about.light.lightYears(ly).replace('About', 'about')} away` : ''}`,
        { exo: thing },
      );
    }
  }
  if (typed.length > 2)
    add(
      Math.max(...['Planets of other stars', 'Exoplanets', 'Extrasolar planets', 'Alien worlds', 'Alien planets', 'Habitable planets', 'Second Earth', 'Life on other planets'].map(way => fit(way, typed))),
      2.4,
      'Planets of other stars',
      'All that are known, and trips to see them',
      { exo: 'all' },
    );
  if (typed.length > 2)
    add(
      Math.max(...['Birthday star', 'Your birthday', 'Birth star', 'The day you were born', 'My birthday', 'How old am I on Mars', 'Age on other planets', 'Light of your birthday', 'Horoscope'].map(way => fit(way, typed))),
      2.4,
      'Your birthday star',
      'Whose light set out when you were born, and how far yours has come',
      { born: 'light' },
    );
  if (typed.length > 2)
    add(
      Math.max(...['Where you were born, in space', 'Birthplace in space', 'Place in space', 'How fast are we moving', 'How fast am I moving', 'Speed of the Earth', 'How far have I traveled', 'Afterglow of the Big Bang', 'Cosmic microwave background', 'Fly back in time', 'Path of the Earth'].map(way => fit(way, typed))),
      2.4,
      'Where you were born, in space',
      'The Earth has moved on since. Fly back to where it was',
      { born: 'way' },
    );
  // Asteroids. There is one for nearly every name, so those without a story come after nearly everything else.
  if (typed.length > 2) for (const [kind, [name, what, ...ways]] of Object.entries(ROCKS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), kind === 'all' ? 2.6 : 2.3, name, what, { rock: kind });
  for (const { n, score, number, name } of byName(typed)) {
    const line = known.about?.rocks.NOTABLE[number]?.[0];
    if (number !== 134340) add(score, line ? 1.9 : 0.2, name, `Asteroid ${number}${line ? `. ${line}` : ''}`, { rock: n }); // Pluto is there already
  }
  if (typed.length > 2) {
    add(Math.max(...PASSING.map(way => fit(way, typed))), 2.5, PASSING[0], 'These weeks, the great passes, those that hit, and second moons', { flyby: 'all' });
    const texts = known.about?.flybys;
    for (const { pass, kind } of texts ? passing.byDes.values() : []) {
      const name = pass.name || pass.first,
        score = Math.max(fit(name, typed), fit(pass.first, typed));
      add(score, kind === 'now' ? 0.4 : 2, `${name}, ${kind === 'hit' ? 'which hit the Earth' : kind === 'moon' ? 'a second moon' : 'passing the Earth'}`, `${kind === 'hit' ? 'Burned up' : 'Closest'} on ${clock.long(pass.at)}`, { flyby: pass.des });
    }
  }
  // Comets, by their names, their codes and what else they are called. There are thousands with the names of the same few telescopes.
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(COMETS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.6, name, more, { comet: what });
  if (typed.length > 1 && known.about) {
    const { called, ALSO, STORY } = known.about.comets;
    for (const c of cometFiles.all) {
      const name = called(c),
        score = Math.max(fit(name, typed), fit(c.name, typed), fit(c.code, typed), fit(c.code.replace(' ', ''), typed), ...(ALSO[c.key] ?? []).map(way => fit(way, typed)));
      if (score < 2) continue;
      const year = new Date(visitOf(c)).getUTCFullYear();
      add(score, c.great ? 2.2 : (c.known ? 0.3 : -0.8) + c.at / 1e5, name, c.great ? STORY[c.key][0] : `Comet, ${VISITORS.includes(c.key) ? '' : visitOf(c) > Date.now() ? 'next ' : ''}closest to the Sun in ${year}`, { comet: c.key });
    }
  }
  if (typed.length > 2) add(Math.max(...SMALL.map(way => fit(way, typed))), 2.6, SMALL[0], 'Asteroids, comets and moons in their real shapes', { small: 'all' });
  if (typed.length > 1 && known.about)
    for (const w of smallFiles.all?.values() ?? []) {
      add(fit(w.name, typed), 2.7, `${w.name}, up close`, known.about.small.STORY[w.key][0], { small: w.key });
      if (typed.length > 2) for (const [i, [name, , , size]] of (w.names ?? []).entries()) add(fit(name, typed) - 0.5, 0.4 + Math.min(0.4, size / 1000), name, `${upper(known.about.small.sortOf(w.names[i][4]))} on ${w.name}`, { small: pageOf(w, i) });
    }
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(HOLES)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), what === 'all' ? 2.8 : 2.75, name, more, { hole: what });
  if (typed.length > 2) {
    for (const [what, [name, more, ...ways]] of Object.entries(SWAPS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.7, name, more, { swap: what });
    for (const key of STANDINS) {
      const title = titleOfSwap(key); // only by its start, or "moon" would find all of them
      if (key !== 'moon' && [title, title.replace(/^A /, ''), title.replace('in place', 'instead')].some(way => fold(way).startsWith(typed))) add(3, 1.9, title, known.about?.swap?.WORLDS[key].line ?? 'Over your own city', { swap: key });
    }
  }
  if (typed.length > 2) {
    for (const [what, [name, more, ...ways]] of Object.entries(DAYLIGHTS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.7, name, more, { suns: what });
    for (const key of STARS_HERE) {
      const title = titleOfStar(key); // only by its start, or "sun" would find all of them
      if (key !== 'sun' && [title, title.replace(/^(A|The) /, '')].some(way => fold(way).startsWith(typed))) add(3, 1.9, title, known.about?.suns?.STARS[key].line ?? 'Over your own city', { suns: key });
    }
  }
  if (typed.length > 2) {
    for (const [what, [name, more, ...ways]] of Object.entries(LEAPS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), what === 'all' ? 2.8 : 2.7, name, more, { jump: what });
    for (const { key, name } of WORLDS) if (!LEAPS[key] && [`Jump on ${name}`, `Jump ${name}`].some(way => fold(way).startsWith(typed))) add(3, 1.9, `Jump on ${name === 'Earth' ? 'the Earth' : name}`, known.about?.jump.WORLDS[key].line ?? 'In its own gravity', { jump: key });
  }
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(CARVED)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), what ? 2.5 : 2.7, name, more, { words: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(RIPPLES)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), what === 'all' ? 2.8 : 2.6, name, more, { ripples: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(THROWS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), what === 'free' ? 2.7 : 2.6, name, more, { toss: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(ELSEWHERE)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.6, name, more, { elsewhere: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(LIFE)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.7, name, more, { life: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(BURSTS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.7, name, more, { burst: what });
  if (typed.length > 2) for (const [to, [name, more, ...ways]] of Object.entries(STREETS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.7, name, more, { to });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(UMBRAS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.7, name, more, { umbra: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(BOOSTS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.7, name, more, { boost: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(SEEN)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.6, name, more, { eyes: what });
  if (typed.length > 2) add(Math.max(...['A mirror on the Moon', 'Mirror', 'Moon mirror', 'See myself late', 'Selfie', 'Speed of light', 'Light delay', 'Retroreflector'].map(way => fit(way, typed))), 2.6, 'A mirror on the Moon', 'See yourself as you were more than two seconds ago', { mirror: '' });
  if (typed.length > 2) add(Math.max(...['Ride a comet from another star', '3I/ATLAS', '3I', 'Atlas', 'Interstellar comet', 'Interstellar visitor', 'Interstellar object', 'Comet ride'].map(way => fit(way, typed))), 2.7, 'Ride a comet from another star', 'On board 3I/ATLAS, past Mars, the Sun and Jupiter', { visitor: '' });
  if (typed.length > 2) add(Math.max(...['Light, grain by grain', 'Photon', 'Photons', 'Grains of light', 'Geiger counter', 'Single photon', 'Quasar', '3C 273', 'How many photons'].map(way => fit(way, typed))), 2.6, 'Light, grain by grain', 'How many grains of light get into your eye from Pluto or a quasar', { grains: '' });
  if (typed.length > 2) add(Math.max(...['The star that beats like you', 'Heart', 'Heartbeat', 'My heart', 'My pulse', 'Heart rate', 'Pulsar', 'Pulsars', 'Neutron star', 'Neutron stars', 'Dead star', 'Dead stars'].map(way => fit(way, typed))), 2.65, 'The star that beats like you', 'Tap along with your heart, and find the pulsar that keeps time', { heart: '' });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(MOONS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.65, name, more, { fulls: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(SPOTTED)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.65, name, more, { spotted: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(OUTGOING)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.7, name, more, { outward: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(POSTED)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.7, name, more, { postcard: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(ABOARD)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.7, name, more, { aboard: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(LOOSE)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.7, name, more, { loose: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(SUNLESS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.7, name, more, { sunless: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(LIGHTS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.7, name, more, { lights: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(RINGS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.7, name, more, { rings: what });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(THROUGH)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), what === 'all' ? 2.7 : 2.6, name, more, { through: what });
  if (/^gw ?\d{4,6}/.test(typed)) for (const e of (waves.list ?? []).filter(({ name }) => fold(name).startsWith(typed.replace(' ', ''))).slice(0, 6)) add(3, 2.5, e.name.replace('_', '\u200b_'), 'A gravitational wave that went through you', { ripples: e.name });
  if (typed.length > 2) for (const [what, [name, more, ...ways]] of Object.entries(PHOTOS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), what === 'yours' ? 2.7 : 2.4, name, more, { mine: what });
  if (typed.length > 2) {
    for (const [what, [name, more, ...ways]] of Object.entries(CRASHES)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), what === 'all' ? 2.8 : 2.7, name, more, { crash: what });
    for (const { key, name, short, who, line } of known.about?.collide.PAIRS ?? []) add(Math.max(...[name, name.replace(/^The /, ''), short, ...who.split(/ and | or |, /)].map(way => fit(way, typed))), 2.4, name, line, { crash: key });
  }
  if (typed.length > 2) {
    for (const [who, [name, more, ...ways]] of Object.entries(CALLS)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.7, name, more, { echo: who });
    for (const who of CALLED) if (!CALLS[who] && fold(titleOfCall(who)).startsWith(typed)) add(3, 1.9, titleOfCall(who), 'With your own voice', { echo: who });
  }
  if (typed.length > 1) for (const h of known.about?.holes.HOLES ?? []) add(Math.max(...[h.name, ...h.also].map(way => fit(way, typed))), 2.7, h.kind === 'if' ? h.name.replace('one', 'a black hole') : h.name, h.kind === 'if' ? h.line : `Black hole. ${h.line}`, { hole: h.key });
  if (typed.length > 2) {
    for (const [what, [name, more, ...ways]] of Object.entries(GALAXIES)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), what === 'all' ? 2.8 : 2.75, name, more, { galaxy: what });
    for (const { key, to, name, also = [], line } of known.about?.galaxies.PLACES ?? []) add(Math.max(...[name.replace('The ', ''), name, ...also].map(way => fit(way, typed))), state.galaxies ? 2.7 : 2.3, name, line, { galaxy: to ?? key });
    let n = 0;
    for (const { i, all, ways } of onlyMapped()) {
      const score = Math.max(...ways.map(way => fits(way, typed)));
      if (score < 2 || ++n > 30) continue;
      add(score, 0.7 - i / 1e5, all[0], all[1] ? `${all[1]}, on the map of galaxies` : 'On the map of galaxies', { galaxy: `g${i}` }); // the star clusters around us are on it as well
    }
  }
  if (typed.length > 2) for (const [name, what, run, ...ways] of HERE) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.6, name, what, { run });
  const satellites = state.data.satellites;
  if (satellites && typed.length > 1) {
    let n = 0;
    for (let i = 0; i < satellites.count && n < 40; i++) {
      const name = scene.satellites.nameOf(i),
        score = String(satellites.id[i]) === typed ? 4 : fit(name, typed);
      if (score < 2) continue;
      add(score, satellites.sorted[i].kind === 0 ? 5 : 0, name, 'Satellite', { sat: i });
      n++;
    }
  }
  if (typed.length > 1)
    for (const m of everyLandmark()) {
      const score = Math.max(...folded(m).map(n => fits(n, typed)));
      if (score < 2) continue;
      const { what } = known.about.landmarks.describe(m),
        fame = m.people ? 1 + Math.log10(m.people) / 10 : m.kind === 'city' ? 1.3 : m.noted ? 2 : 0.5 + Math.min(0.4, (m.km ?? 0) / 5000);
      add(score, fame, m.name, m.world === 'earth' ? what : `${what} on ${BODIES[m.world].name.replace('The ', 'the ')}`, { landmark: m });
    }
  if (typed.length > 2) for (const [page, [name, what, ...ways]] of Object.entries(LAUNCHES)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), page === 'all' ? 2.8 : 2.7, name, what, RIDES[page] ? { ride: RIDES[page] } : { liftoff: page });
  if (typed.length > 1 && launches.list && known.about) {
    for (const r of launches.rockets) add(fit(r.name, typed), r.line ? 2.4 : 1.4, r.name, r.line ? `Rocket. ${r.line}` : 'Rocket', { liftoff: `rocket/${r.key}` });
    for (const p of launches.ports) add(Math.max(fit(p.name, typed), p.country ? fit(`${p.country} spaceport`, typed) - 1 : 0), 2.4, p.name, `Spaceport${p.country ? `, ${p.country}` : ''}`, { liftoff: `port/${p.key}` });
    for (const l of launches.list) {
      const name = titleOf(l);
      if (name !== rocketOf(l)) add(fit(name, typed), l.over ? 0.8 : 1.6, name, `${l.over ? 'Launched' : 'Leaves'} ${l.over ? clock.day(l.at) : whenOf(l, clock, utc)}, ${rocketOf(l)}`, { liftoff: l.slug });
    }
  }
  add(Math.max(...['The sky filling up', 'Launches', 'History of satellites', 'Satellites by year'].map(way => fit(way, typed))), 2.5, 'The sky fills up', 'Every satellite, on the day it was launched', { years: true });
  if (typed.length > 2) {
    for (const [topic, [name, what, ...ways]] of Object.entries(PAGES)) add(Math.max(...[name, ...ways].map(way => fit(way, typed))), 2.6, name, what, { now: topic });
    for (const c of state.nature?.storms ?? []) add(Math.max(fit(c.name, typed), fit(`Storm ${c.name}`, typed) - 0.5), c.over ? 2 : 3, c.name, c.over ? 'A tropical storm that ended lately' : upper(inWords(whereAt(c.path, Date.now()))), { cyclone: c });
    for (const c of known.storms) add(Math.max(...[c.name, `${kindOf(whereAt(c.path, peakOf(c.path)[0]))} ${c.name}`, `${c.name} ${c.season}`].map(way => fit(way, typed))), 2.3, `${c.name}, ${c.season}`, `A great storm, day by day. ${c.line}`, { cyclone: c });
    for (const b of state.nature?.ice ?? []) add(Math.max(fit(b.name, typed), fit(b.name.replace(/^./, '$&-'), typed), fit(`Iceberg ${b.name}`, typed) - 0.5), 1.5 + (b.area ?? 0) / 1e4, b.name, 'Iceberg', { berg: b });
    for (const q of [...greatOnes(), ...(state.quakes ?? [])]) {
      const year = new Date(q.ms).getUTCFullYear();
      add(Math.max(fit(q.name, typed) - (q.text ? 0 : 0.5), fit(`earthquake ${q.name} ${year}`, typed) - 0.5), q.text ? 2 : q.mag / 10, `${q.name}, magnitude ${q.mag.toFixed(1)}`, `Earthquake, ${q.text ? year : clock.soon(q.ms)}`, { quake: q });
    }
    for (const { code, name } of known.plates?.byCode.values() ?? []) add(Math.max(fit(name, typed), fit(`${name} Plate`, typed)), known.about.plates.PLATES[code] ? 1.4 : 0.9, `${name} Plate`, 'A plate of the Earth’s crust', { plate: code });
  }
  if (typed.length > 2) {
    const any = Math.max(...['Meteor shower', 'Shooting stars', 'Falling stars'].map(way => fit(way, typed)));
    for (const { key, name, best } of Object.values(SHOWERS)) {
      const score = Math.max(fit(name, typed), any);
      if (score) add(score, 1.6 + best / 300, name, `Meteor shower, at its peak ${clock.day(nextPeak(key))}`, { shower: key });
    }
    for (const { key, of, year, best, place } of Object.values(STORMS))
      add(Math.max(...[`${SHOWERS[of].name} ${year}`, `Meteor storm of ${year}`, nameOfStorm({ year })].map(way => fit(way, typed)), any), 1.5 + best / 1e6, `${SHOWERS[of].name}, ${year}`, `A great storm of shooting stars over ${place.name}`, { shower: key });
  }
  if (typed.length > 2)
    for (const [i, e] of [...nextEclipses(), ...famousEclipses()].entries()) {
      const name = nameOfEclipse(e),
        year = e.key.slice(0, 4),
        sort = e.kind === 'sun' ? 'solar' : 'lunar',
        ways = [name, nicknameOf(e) ?? '', `${sort} eclipse ${year}`, `eclipse ${year}`, `${e.type} ${sort} eclipse`, e.kind === 'moon' && e.type === 'total' ? 'red moon, blood moon' : 'eclipse of the sun'];
      add(Math.max(...ways.map(way => fit(way, typed))), 3 - i * 0.1, nicknameOf(e) ?? name, [dayOfEclipse(e), whereEclipse(e)].filter(Boolean).join('. '), { eclipse: e });
    }
  if (typed.length > 3)
    for (const p of (state.data.photos?.photos ?? []).filter(p => p.dir && fit(p.title, typed)).slice(0, 12))
      add(fit(p.title, typed), -0.5, p.title, p.tel === 'w' ? 'Webb photo' : 'Hubble photo', { photo: p });
  // Whatever is in Explore can be found by the name that it has there.
  if (typed.length > 2) for (const { name, line, to } of THINGS) if (!out.some(o => o.name === name || o.pick.to === to || `swap/${o.pick.swap}` === to || `daylight/${o.pick.suns}` === to || (o.pick.crash === 'all' ? 'collisions' : `collision/${o.pick.crash}`) === to || (o.pick.jump === 'all' && to === 'jump') || (o.pick.mine === 'yours' && to === 'my-photo') || (o.pick.words === '' ? 'words' : `words/${o.pick.words}`) === to || (o.pick.ripples === 'all' && to === 'waves') || (o.pick.toss === 'free' && to === 'throw') || (o.pick.elsewhere && to.startsWith(`elsewhere/${o.pick.elsewhere}`)) || (o.pick.life && to === (o.pick.life === 'mine' ? 'my-stars' : `my-stars/${o.pick.life}`)) || (o.pick.lights !== undefined && to === `aurora/${o.pick.lights}`.replace(/\/$/, '')) || (o.pick.burst !== undefined && to === `supernova/${o.pick.burst}`.replace(/\/$/, '')) || (o.pick.boost !== undefined && to === `never-stop/${o.pick.boost}`.replace(/\/$/, '')) || (o.pick.eyes !== undefined && to === `your-eyes/${o.pick.eyes}`.replace(/\/$/, '')) || (o.pick.umbra !== undefined && to === `straight-up/${o.pick.umbra}`.replace(/\/$/, '')) || (o.pick.sunless !== undefined && to === `sun-off/${o.pick.sunless}`.replace(/\/$/, '')) || (o.pick.loose !== undefined && to === `let-go/${o.pick.loose}`.replace(/\/$/, '')) || (o.pick.aboard !== undefined && to === `apophis/${o.pick.aboard}`.replace(/\/$/, '')) || (o.pick.postcard !== undefined && to === `postcard/${o.pick.postcard}`.replace(/\/$/, '')) || (o.pick.outward !== undefined && to === `out-from-you/${o.pick.outward}`.replace(/\/$/, '')) || (o.pick.spotted !== undefined && to === `seen-from-afar/${o.pick.spotted}`.replace(/\/$/, '')) || (o.pick.heart !== undefined && to === 'my-heart') || (o.pick.mirror !== undefined && to === 'moon-mirror') || (o.pick.grains !== undefined && to === 'one-grain') || (o.pick.visitor !== undefined && to === 'visitor') || (o.pick.fulls !== undefined && to === `my-moons/${o.pick.fulls}`.replace(/\/$/, '')) || (o.pick.rings && to === `rings/${o.pick.rings}`.replace(/\/ice(?=\/|$)/, '')) || (o.pick.through && to === (o.pick.through === 'all' ? 'through' : `through/${o.pick.through}`)))) add(fit(name, typed), 2.6, name, line, { to });
  // Headlines that have all of these words in them, the newest first, after everything that goes by that name.
  if (typed.length > 3) {
    const words = typed.split(' ').filter(Boolean),
      stories = (news.list ?? []).filter(({ title }) => words.every(word => fits(fold(title), word) > 1)).slice(0, 4);
    for (const [i, s] of stories.entries()) add(1, 0.9 - i / 10, s.title, `${writtenBy(s.from)}, ${clock.ago(s.at)}`, { run: () => openNews(s.id) });
  }
  // Some objects go by two names. Keep the better match for each spot in the sky.
  const spots = new Set(),
    once = ({ pick: { spot: s }, what }) => {
      const at = s && s.star === undefined && `${s.ra.toFixed(1)} ${s.dec.toFixed(1)} ${what.split(',')[0]}`;
      return !at || (!spots.has(at) && !!spots.add(at));
    };
  return out
    .sort((a, b) => b.score - a.score || a.name.length - b.name.length)
    .filter(once)
    .slice(0, 9);
}

function show(note = '') {
  list.innerHTML =
    found
      .map(
        (r, i) =>
          `<li><button data-found="${i}" aria-selected="${i === chosen}"><b>${esc(r.name)}</b><span>${esc(r.what)}</span></button></li>`,
      )
      .join('') + (note ? `<li><p>${note}</p></li>` : '');
}
function open(i) {
  if (!found[i]) return;
  dialog.close();
  const { pick } = found[i];
  if (pick.run) return void pick.run();
  setAside();
  if (pick.to !== undefined) openAddress(pick.to) || go('overhead');
  else if (pick.view) go(pick.view);
  else if (pick.born) openOwn(pick.born);
  else choose(pick);
}
export function openSearch() {
  nameGround();
  wantWorlds();
  const again = () => dialog.open && box.value && box.dispatchEvent(new Event('input')); // whoever types fast gets to see them too
  learnNames().then(again, () => {});
  cometsHere().then(again, () => {});
  smallHere().then(again, () => {});
  namesHere().then(again, () => {});
  wavesHere().then(again);
  openPage(dialog);
  box.value = '';
  found = [];
  show('Any planet, moon, craft or satellite. Any asteroid, by its name or number. Any comet. Any star, nebula or galaxy, and planets of other stars. Any city, or crater on the Moon.');
  box.focus();
}

/** An asteroid by its number, or by its first name, such as 2024 YR4, has to be looked up. Returns whether there is one, and it was still wanted. */
async function addRock(typed) {
  const n = await findRock(typed).catch(() => null),
    who = n === null ? null : await whoIs(n).catch(() => null);
  if (!who || box.value.trim() !== typed || found.some(({ pick }) => pick.rock === n)) return false;
  const line = known.about?.rocks.storyOf(who)?.[0];
  found.push({ name: calledBy(who), what: `${who.number ? `Asteroid ${who.number}` : 'Asteroid'}${line ? `. ${line}` : ''}`, pick: { rock: n } });
  return true;
}
box.addEventListener('input', () => {
  const typed = box.value.trim();
  found = search(typed);
  chosen = 0;
  clearTimeout(asking);
  const numbered = /^\(?\d+\)?$/.test(typed) || !!readCode(typed);
  if (found.length || typed.length < 3) {
    show();
    if (numbered) asking = setTimeout(async () => (await addRock(typed)) && show(), 300);
    return;
  }
  // Not one of ours. Astronomers keep a directory of millions more.
  show('Looking it up…');
  asking = setTimeout(async () => {
    if (numbered && (await addRock(typed))) return show();
    const r = await live.find(typed).catch(() => undefined);
    if (box.value.trim() !== typed) return;
    if (r)
      found = [
        {
          name: r.name,
          what: 'From the astronomers’ directory',
          pick: { spot: { ...r, dir: fromSky(r.ra, r.dec), fov: 0.5 } },
        },
      ];
    show(
      r
        ? ''
        : r === null
          ? 'Nothing by that name. Try a catalog number, like NGC 1300.'
          : 'Not one of ours, and the astronomers’ directory isn’t answering right now.',
    );
  }, 500);
});
dialog.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    chosen = clamp(chosen + (e.key === 'ArrowDown' ? 1 : -1), 0, Math.max(0, found.length - 1));
    show();
  } else if (e.key === 'Enter' && e.target === box) {
    e.preventDefault();
    open(chosen);
  }
});
list.addEventListener('click', e => {
  const b = e.target.closest('[data-found]');
  if (b) open(+b.dataset.found);
});
/** The mouse chooses by moving. A list that changes under a mouse at rest keeps its first row, or two of them would look chosen. */
list.addEventListener('pointermove', e => {
  const b = e.target.closest('[data-found]');
  if (!b || !(e.movementX || e.movementY) || +b.dataset.found === chosen) return;
  chosen = +b.dataset.found;
  for (const row of list.querySelectorAll('[data-found]')) row.setAttribute('aria-selected', row === b);
});
