# How right is it?

Part of [Afar](../README.md).

Everything is checked against someone else's answer, not its own. The first fifty-four are tests that run before every release.

| What | Compared with | Result |
| --- | --- | --- |
| Planets and the Moon, seen from the ground | JPL Horizons | within 0.006° |
| How long an echo from the Moon takes | [Houston hearing itself](https://arxiv.org/abs/0903.3367) in the recordings of Apollo 17, on three days | 0.05 to 0.06 seconds less each time, which is probably the line from Houston to the antenna in California |
| Where the second sun of Alpha Centauri stands | [Akeson and others, 2021](https://arxiv.org/pdf/2104.10086v1), for the start of 2010 | within 0.01 arcseconds |
| The color of something that glows | [The standard light bulb](https://en.wikipedia.org/wiki/Standard_illuminant) of the International Commission on Illumination | within 0.004 in x and y |
| 18 moons of other planets | The full theories, as computed by Stellarium | within 0.1% of the size of their orbits |
| Where 15 asteroids are | JPL Horizons | within 1.3 million km, half a year after the date of their list |
| 144 asteroids on their way past the Earth | [JPL's list](https://ssd-api.jpl.nasa.gov/doc/cad.html) of when and how close | within 3 km and 6 seconds. One that hung around for months, within 3 minutes |
| How Apophis tumbles once the Earth has pulled at it in 2029 | [Ďurech and others, 2026](https://arxiv.org/html/2604.24566v1), who followed many models of it: once around in 24.5 to 27.5 hours, once over in 230 to 290, and its axis moved by about 10° | 24.9 hours, 252 hours, and 9.2° |
| When Voyager 1 was one light-day away | [NASA](https://science.nasa.gov/mission/voyager/voyager-1/voyager-1-what-is-a-light-day/): on November 18, 2026, at 10:16:07 UTC | within a minute, because the page keeps its distance to about 1,000 km in 26 billion |
| How the path of the Earth tilts, back to the year 1501 BC | [ERFA](https://github.com/liberfa/erfa), the library that astronomers use, by the value in its own test | the same to 12 digits |
| When the Moon is full, and how far away it is then, eleven times from 2001 to 2034 | [Fred Espenak's table](https://astropixels.com/ephemeris/moon/fullperigee2001.html) | in the same minute, and within 14 km |
| Which side of the Moon we see, and how far its axis leans, on three days of 2026 | [NASA's table for every hour](https://svs.gsfc.nasa.gov/5588) | within 0.003°, and 0.16° for the axis, which they measure from the north of that day and Afar from that of the year 2000 |
| Which full Moons go through the shadow of the Earth, from 2004 to 2030, and how deep | [NASA's list](https://eclipse.gsfc.nasa.gov/LEdecade/LEdecade2001.html) | the same 39, with the shadow reaching as far across within 0.7 percent of the Moon's width |
| From when until when a star sees the Earth cross the Sun, for five stars in 10,000 years | [Kaltenegger and Faherty, 2021](https://www.nature.com/articles/s41586-021-03596-y) | within 3 years, if the path of the Earth stays as it is today and nobody asks how long light takes, as in their list. The page goes on from there with both |
| When Teegarden's Star is in the strip of sky from which one sees that | [Its discoverers](https://www.mpia.de/5356744/2019-04-carmenes): from 2044 to 2496 | from 2044 to 2498, seen from the Earth. The light that matters leaves 29 years earlier |
| When 19 great comets came closest to us since the year 837, and how close | JPL's tables of [great ones](https://ssd.jpl.nasa.gov/sb/great_comets.html) and of [those that came closest](https://cneos.jpl.nasa.gov/ca/historic_comets.html) | on the same day, and within 750,000 km. That of 1882 within 2 million km |
| How hard Ceres, Vesta, Bennu and Phobos pull, and how fast you would have to go to leave them | What was measured by craft that went there | within 10% |
| How high somebody gets on the Moon who leaves the ground at 1.17 meters a second, and for how long | [John Young's jump](https://lunarnetworks.blogspot.com/2012/04/forty-years-ago-big-ol-navy-salute.html) in 1972, taken from the film: 42 centimeters, 1.45 seconds | the same |
| How hard something hits the Moon that leaves Baikonur when Luna 2 did, and takes as long, 38 hours | [Luna 2](https://en.wikipedia.org/wiki/Luna_2), the first craft that got there, in 1959: 3.3 km a second | the same |
| How high somebody has risen, from one second to six hours after gravity has let go of them, without any air | [Andrew York](https://andrewyork.net/Math/NoGrav.html) for the equator, and [Ben Craven](https://bencraven.org.uk/2015/11/15/taking-flight/) for Edinburgh, who worked it out by hand | the same, but for how they have rounded: 1.7 centimeters after a second and 216 kilometers after an hour, on the equator |
| How many stars look brighter than the first magnitude from the middle of a cluster like M13 | [William Harris and Jeremy Webb](https://www.astronomy.com/science/july-2014-life-inside-a-globular-cluster/), who worked it out in 2014: about 10,000 | 9,800 |
| How many neutrinos the rock below sends up, of the kinds that detectors can see | [KamLAND in Japan and Borexino in Italy](https://arxiv.org/pdf/2209.13746): 3.5 and 5.2 million a second on each square centimeter, both within about 17% | 4.5 million |
| How many cosmic rays come down | [The Particle Data Group](https://ccwww.kek.jp/pdg/2001/cosmicrayrpp.pdf): about one muon a minute on each square centimeter | the ones that are drawn add up to that, within 4% |
| Where the shadow of a ring around the Earth falls | [Fawcett and Boslough, 2002](https://www.unm.edu/~mbeb/Publications/Fawcett%20and%20Boslough%20-%202002%20-%20Climatic%20effects%20of%20an%20impact%E2%80%90induced%20equatorial.pdf), who gave it one in a model of the climate | within 0.2° at the solstice |
| The magnetic field over ten cities, and where its lines come down again on the other half of the Earth | [ppigrf](https://github.com/IAGA-VMOD/ppigrf) for the field, and [AACGM](https://github.com/aburrell/aacgmv2), the coordinates that studies of auroras use, for the other end | the field within 0.5 of about 50,000 nanoteslas, the other end within 0.12° |
| How bright the new star of 1572 was, from month to month | [What Tycho Brahe wrote down](https://arxiv.org/pdf/2309.10120), next to a star of the same kind that telescopes watched in 2011 | within 0.3 magnitudes, and gone from the eye in the same month |
| Which stars are heavy enough to explode | [Published masses](https://en.wikipedia.org/wiki/List_of_nearest_supergiants) of 17 stars, and [a list of candidates](https://en.wikipedia.org/wiki/List_of_supernova_candidates) | none that is too light comes out as one that will, and none on the list as one that won't |
| When the Sun sets and rises over nine cities, down in the street and up on a tower | [Astronomy Engine](https://github.com/cosinekitty/astronomy), up to the height of the Burj Khalifa | within 3 seconds |
| How the air bends sunlight around the Earth | A ray that is followed through [the US Standard Atmosphere](https://en.wikipedia.org/wiki/U.S._Standard_Atmosphere) of 1976 | within 0.04°, from whatever height one looks |
| How long TV satellites are in the shadow of the Earth | [NOAA](https://ospo.noaa.gov/operations/goes/eclipse.html), which runs some up there: up to 72 minutes a day | 71.8 minutes |
| How far a rocket gets that never stops speeding up, and how much fuel a perfect one needs | [A table by Philip Gibbs and Don Koks](https://math.ucr.edu/home/baez/physics/Relativity/SR/Rocket/rocket.html) in the Physics FAQ, for up to twelve years on board | the same, to the last digit |
| The farthest place that it ever gets to, because the universe grows | [Jeremy Heyl, 2005](https://arxiv.org/abs/astro-ph/0509268) | the same, to the last digit |
| As far as anybody can ever get who sets out today, and how many of the galaxies that we see are that close | [Toby Ord, 2021](https://arxiv.org/pdf/2104.01191): 16.5 billion light-years, and less than 5 percent | 16.6 billion light-years, and 4.9 percent |
| How bright something is that glows | [What a candela was](https://en.wikipedia.org/wiki/Candela) until 1979: a square meter of freezing platinum, at [2,042 kelvins](https://nvlpubs.nist.gov/nistpubs/jres/101/2/j2crom.pdf), is as bright as 600,000 of them | within 0.1% |
| The faintest star that eyes can just see, under skies from black to moonlit | [A table of 1947](https://articles.adsabs.harvard.edu/pdf/1947PASP...59..232W), after measurements by others than those that the page goes by | within 0.4 magnitudes |
| How brightly the dust between the stars shines | [What the Planck satellite measured](https://arxiv.org/pdf/1312.1300), at five wavelengths from 0.1 to 0.85 millimeters | within 30% |
| Which stars are in a photo of the night sky | Photos that are painted star by star, so that the answer is known, in any direction, from 14 to 50 mm | every one recognized, within 0.12° and 0.4% of the focal length, and made-up dots are not |
| Eclipses of the Sun, 2024 to 2030 | [NASA's tables](https://eclipse.gsfc.nasa.gov/SEpath/SEpath.html) | the shadow within 5 seconds and 8 km, lasting as long to the second |
| Eclipses of the Moon, 2024 to 2030 | [NASA's table](https://eclipse.gsfc.nasa.gov/LEdecade/LEdecade2021.html) | within 5 seconds, lasting as long to 2 minutes |
| Peaks of six meteor showers | [The calendar](https://imo.net/files/meteor-shower/cal2027.pdf) of the International Meteor Organization | within 10 minutes |
| When earthquake waves arrive | ObsPy's TauP with the same model of the Earth, 104 times from 5° to 180° away | within 0.1 seconds |
| When stars pass the Sun, and how close | [Published figures](https://en.wikipedia.org/wiki/List_of_nearest_stars) for 11 of the nearest | 10 within 0.1 light-years, EZ Aquarii off by 0.9, all within 3% of the time |
| How long the seven planets of TRAPPIST-1 take to cross it | [What others have measured](https://arxiv.org/abs/2010.01074) | within 20 seconds, of 36 to 76 minutes |
| How fast planets make their stars sway | [Published speeds](https://en.wikipedia.org/wiki/Doppler_spectroscopy) for Jupiter, Saturn, Neptune, the Earth and 51 Pegasi b | within 1% |
| Where a black hole shows each star, from outside and from inside | [The equation of light's path](https://en.wikipedia.org/wiki/Schwarzschild_geodesics), added up in another way, which gives the 1.75 arcseconds of the Sun | within 0.01°, and in the last moment of a fall within 0.03° |
| When Andromeda and our Galaxy meet, and when they are one, if it comes nearly straight at us | [Van der Marel and others, 2012](https://arxiv.org/abs/1205.6865v1): in 3.9 billion years, at a distance of 31 kiloparsecs, and in 5.9 | in 4.0 billion years, at 31 kiloparsecs, and in 6.3 |
| Satellite orbits | The official SGP4 test set | same to the centimeter |
| The Sun over the Moon's landing sites | NASA's record of five Apollo landings | within 0.3° |
| How high the ground is where six craft landed or came down on the Moon | [A list](https://lroc.im-ldi.com/data/support/downloads/2016_LROC_Coordinates_of_Human_Features.pdf) made from photos that Lunar Reconnaissance Orbiter took from two sides | within 9 m |
| Which way the photo of the Bund looks, and when it was taken | 45 dots of light in its own sky, and its own Moon | 44 of the dots lie within 0.36° of a star, half of them within 0.2°, and the Moon came by within 0.15° of its spot seven minutes earlier. So that part of the photo was taken first |
| The shape of gravitational waves | [Published shapes](https://github.com/cardiffgravity/gwcat-data) of eight of them, from two equal black holes to one with nine times the mass of the other | 97 to 99.9 percent alike. Four are compared again before every release |
| When the first gravitational wave got to Hanford, after Livingston | [What LIGO measured](https://arxiv.org/pdf/1602.03837) | 7.2 thousandths of a second later. LIGO says 6.9, give or take 0.5 |
| The Space Station, seen from Toronto | Skyfield | within 0.013° and 200 m |
| When you can see it with your own eyes | Skyfield, over ten days | same passes, starting and ending within 10 seconds |
| Which stars are in real photos | Ten wide photos, by an iPhone through clouds and by others, and what the phone wrote into its own | all ten recognized. The phone says 24 mm, and its stars say 24.1 to 24.4. Two that show only a small piece of the sky were not, nor was a picture of meteors that was put together from many |
| What of a street is sky | [233 pictures from Cambridge](https://github.com/alexgkendall/SegNet-Tutorial), in which people have marked the sky by hand | Found in 225. In 219 of those it is right for at least nine dots out of ten, and in the worst for 86 percent. In the other 8, Afar says that it can't tell and asks you to tap on the sky. Its last rule was settled with the same pictures |
| Directions to spacecraft | Where NASA's dishes are pointing | 95% within 0.64°, and the feed rounds to whole degrees |
| NASA's forecasts of when solar storms arrive | 277 that reached Earth since 2020 | half miss by more than 8 hours |

The last row is not about this project. It is there because the page shows those forecasts, and you should know how far to trust them. The last two are measured again every three hours, and the page shows the latest score.
