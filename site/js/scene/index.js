// The whole picture. Works out where we are looking from, then lets each layer draw what it knows, from back to front.
import { coming, openGL } from '../gl/core.js';
import { makeCamera, squash, standing } from '../camera.js';
import { BODIES, PLANETS, EARTH_R, planet, earth, moon, offset, bodyTurn, ground } from '../astro.js';
import { RAD, DEG, add, sub, mul, mix, dot, cross, len, unit, angle, clamp, lerp, smooth, apply, fromSky } from '../math.js';
import { SITES } from '../dsn.js';
import { makeStudio } from './studio.js';
import { makeFrame } from './frame.js';
import { skyLayer } from './sky.js';
import { satelliteLayer } from './satellites.js';
import { worldLayer, radiusOf } from './worlds.js';
import { weatherLayer } from './weather.js';
import { signalLayer } from './signals.js';
import { groundLayer } from './ground.js';
import { meteorLayer } from './meteors.js';
import { nameLayer } from './names.js';
import { eclipseLayer } from './eclipse.js';
import { besideLayer } from './beside.js';
import { restlessLayer } from './restless.js';
import { amongLayer } from './among.js';
import { exoLayer } from './exo.js';
import { rockLayer } from './rocks.js';
import { flybyLayer } from './flybys.js';
import { cometLayer } from './comets.js';
import { smallLayer } from './small.js';
import { ascentLayer } from './ascent.js';
import { holeLayer } from './holes.js';
import { galaxyLayer } from './galaxies.js';
import { pairLayer } from './collide.js';
import { echoLayer } from './echo.js';
import { wakeLayer } from './wake.js';
import { starLayer } from './suns.js';
import { LEAP, leapLayer } from './jump.js';
import { mineLayer } from './mine.js';
import { wordLayer } from './words.js';
import { rippleLayer } from './ripples.js';
import { isBall, tossLayer } from './toss.js';
import { elsewhereLayer } from './elsewhere.js';
import { throughLayer } from './through.js';
import { lifeLayer } from './life.js';
import { ringLayer } from './rings.js';
import { lightsLayer } from './lights.js';
import { burstLayer } from './burst.js';
import { isUmbra, umbraLayer } from './umbra.js';
import { streetLayer } from './street.js';
import { boostLayer } from './boost.js';
import { eyesLayer } from './eyes.js';
import { isVoyage, voyageLayer } from './voyage.js';
import { sunlessLayer } from './sunless.js';
import { aboardLayer, isAboard } from './aboard.js';
import { isPost, postcardLayer } from './postcard.js';
import { isLoose, looseLayer } from './loose.js';
import { isOut, outwardLayer } from './outward.js';
import { spottedLayer } from './spotted.js';
import { fullsLayer } from './fulls.js';
import { heartLayer } from './heart.js';
import { adriftLayer, isAdrift } from './adrift.js';
import { litAt } from '../street.js';
import { daylightAt } from '../rings.js';
import { skyLight, sunAndMoon } from '../eclipses.js';
import { dayByNight, luxAt, skyUnder } from '../swap.js';
import { DAYLIGHT, TODAY, dazzles, nightOf, outshines } from '../suns.js';
import { calm, grainOf } from '../settings.js';

const ALL = new Array(8).fill(1),
  /** The air in the light of the Sun. */
  OURS = { uHues: TODAY.flat(), uDisc: [0, 0, 1], uBlaze: [1, 0, 1] };
const siteOf = (place, ms) => standing(place, ms).site,
  isCity = m => m.kind === 'city',
  isLanding = m => m.kind === 'landing';

export async function createScene(canvas) {
  const gl = openGL(canvas);
  if (!gl) throw new Error('This browser has no WebGL 2');
  const studio = await makeStudio(gl),
    sky = skyLayer(studio),
    satellites = satelliteLayer(studio),
    worlds = worldLayer(studio),
    weather = weatherLayer(studio),
    signals = signalLayer(studio),
    land = groundLayer(studio),
    meteors = meteorLayer(studio),
    names = nameLayer(studio),
    eclipse = eclipseLayer(studio),
    beside = besideLayer(studio, { satellites, signals }),
    restless = restlessLayer(studio),
    among = amongLayer(studio, sky),
    exo = exoLayer(studio, sky),
    rocks = rockLayer(studio),
    flybys = flybyLayer(studio),
    comets = cometLayer(studio),
    small = smallLayer(studio),
    ascent = ascentLayer(studio),
    holes = holeLayer(studio, sky),
    galaxies = galaxyLayer(studio),
    pairs = pairLayer(studio, galaxies),
    echo = echoLayer(studio),
    wake = wakeLayer(studio, worlds),
    stars = starLayer(studio),
    leaps = leapLayer(studio, small),
    mine = mineLayer(studio, sky),
    words = wordLayer(studio, worlds),
    ripples = rippleLayer(studio),
    toss = tossLayer(studio),
    elsewhere = elsewhereLayer(studio, sky),
    through = throughLayer(studio),
    life = lifeLayer(studio),
    rings = ringLayer(studio),
    lights = lightsLayer(studio),
    burst = burstLayer(studio),
    umbra = umbraLayer(studio),
    street = streetLayer(studio),
    boost = boostLayer(studio, sky),
    eyes = eyesLayer(studio, sky),
    voyage = voyageLayer(studio),
    sunless = sunlessLayer(studio, (...of) => where(...of)),
    loose = looseLayer(studio),
    adrift = adriftLayer(studio),
    aboard = aboardLayer(studio, small),
    postcard = postcardLayer(studio),
    outward = outwardLayer(studio, galaxies),
    spotted = spottedLayer(studio),
    fulls = fullsLayer(studio),
    heart = heartLayer(studio);
  worlds.ringed = rings.around;
  sky.over = mine.draw;
  sky.cornersOf = i => among.shapeOf(i).rays;
  const px = { w: 1, h: 1, ratio: 1 };
  let last = null,
    waiting = 0, // pictures that are still on their way
    atHome = null; // Earth, as last drawn: { at, radius }

  /** Where anything is, on a map where k squeezes far distances. Things close to home keep their true places. `dist` is how far away we look from. */
  function where(key, ms, k, dist) {
    if (key === 'sun') return [0, 0, 0];
    if (key === 'earth') return earth(ms);
    if (key === 'moon') return moon(ms);
    if (PLANETS[key]) return squash(planet(key, ms), k, ms);
    if (BODIES[key]) return add(where(BODIES[key].of, ms, k), offset(key, ms));
    if (key.startsWith('by/')) return beside.where(key, ms);
    if (/^(star|shape):/.test(key)) return among.where(key);
    if (key.startsWith('exo:')) return exo.where(key, ms);
    if (key.startsWith('life:')) return life.where(key);
    if (key.startsWith('comet:')) return comets.where(key.slice(6), ms);
    if (/^(small|row|guest):/.test(key)) return small.where(key, ms, dist);
    if (key.startsWith('heart:')) return heart.where(key);
    if (key.startsWith('hole:')) return holes.where(key);
    if (key.startsWith('deep:')) return galaxies.where(key, ms, dist);
    if (key.startsWith('rise:')) return ascent.where(key, ms);
    if (key === 'wake:') return wake.where(key, ms, dist);
    if (key === LEAP) return leaps.where(key);
    if (isBall(key)) return toss.where(key, ms);
    if (isUmbra(key)) return umbra.where(key, ms);
    if (isLoose(key)) return loose.where(key, ms);
    if (isAboard(key)) return aboard.where(key, ms);
    if (isPost(key)) return postcard.where(key);
    if (isOut(key)) return outward.where(key, ms, dist);
    if (isAdrift(key)) return adrift.where(key, ms);
    if (isVoyage(key)) return voyage.where(key);
    if (key.startsWith('half:')) return mix(earth(ms), where(key.slice(5), ms, k) ?? moon(ms), 0.5);
    const c = signals.fleet?.byKey.get(key),
      p = c && signals.at(c, ms);
    if (!p) return null;
    const local = c.around === 'earth' || c.at === 'moon' || !c.where(ms);
    return local ? p : squash(p, k, ms);
  }
  /** How large something is that we can go around, in km. 0 if it is not a ball. */
  const sizeOf = (key, out, ms) => radiusOf(key) || among.radiusOf(key) || exo.radiusOf(key) || (out ? small.heightOf(key, out, ms) : 0);
  const camera = makeCamera(
    (key, ms, k, dist) => where(key, ms, k, dist) ?? earth(ms),
    () => scene.place,
    sizeOf,
    bodyTurn,
    (name, ms) => restless.axes(name, ms) ?? beside.axes(name, ms) ?? exo.axes(name) ?? holes.axes(name) ?? small.axes(name, ms) ?? ascent.axes(name, ms) ?? wake.axes(name) ?? toss.axes(name, ms) ?? galaxies.axes(name) ?? life.axes(name) ?? umbra.axes(name, ms) ?? voyage.axes(name) ?? loose.axes(name, ms) ?? aboard.axes(name, ms) ?? adrift.axes(name, ms) ?? postcard.axes(name),
    (...of) => small.horizonOf(...of),
    (...of) => holes.nearOf(...of),
  );

  function render(at, rate, seconds) {
    const ms = rings.onPicture(at);
    studio.fresh();
    names.fresh();
    const f = makeFrame(leaps.tilt(camera.pose(ms)), { ms, seconds, px, calm: scene.calm, quality: scene.look.detail, grain: grainOf(scene.look.detail), cover: scene.cover }),
      { chosen } = scene,
      place = camera.spot ?? scene.place;
    f.sun = unit(mul(earth(ms), -1));
    exo.prepare(f, camera);
    life.prepare(f);
    among.prepare(f, camera.view.focus);
    f.space *= f.home;
    leaps.prepare(f, camera.view);
    holes.prepare(f, camera.view);
    f.among *= 1 - f.hole; // it bends the light of all of them
    galaxies.prepare(f, camera.flying);
    f.film = galaxies.film;
    mine.prepare(f);
    words.prepare(f);
    ripples.prepare(f, camera.view);
    toss.prepare(f, camera.view);
    elsewhere.prepare(f);
    through.prepare(f);
    rings.prepare(f);
    lights.prepare(f);
    burst.prepare(f);
    umbra.prepare(f, camera.view);
    street.prepare(f);
    boost.prepare(f, camera.flying);
    eyes.prepare(f, camera.flying);
    voyage.prepare(f, camera.view);
    sunless.prepare(f);
    loose.prepare(f, camera.view);
    adrift.prepare(f, camera.view);
    aboard.prepare(f, camera.view);
    postcard.prepare(f, camera.view, camera.flying);
    outward.prepare(f, camera.view);
    spotted.prepare(f);
    fulls.prepare(f);
    heart.prepare(f);
    rocks.prepare(f);
    flybys.prepare(f);
    comets.prepare(f);
    echo.prepare(f);
    wake.prepare(f, camera.view);
    restless.step(f);
    f.gap = restless.gap(ms);
    f.focus = camera.view.mode === 'world' && camera.view.focus.startsWith('by/') ? camera.view.focus : postcard.craft(camera.view);
    small.prepare(f, camera.view);
    ascent.prepare(f, camera.view, camera.flying);
    f.by = Math.max(beside.nearness(f, f.focus), f.near, f.row, f.rise, f.aboard);
    f.glare = f.by * (f.rise ? ascent.glare : f.small ? small.glare : beside.glare); // the Sun in the picture drowns out the stars
    if (f.dawn) f.glare = 0.9 * f.dawn;
    if (f.loose) f.glare = f.loose * loose.glare;
    if (f.aboard) f.glare = f.aboard * aboard.glare;
    if (f.guest) f.glare = 0.95 * smooth(300, 30, len(sub(f.eye, earth(ms))) - EARTH_R) * smooth(-0.05, 0.15, dot(f.guest.z, f.sun)); // and so does the air by day
    f.exposure = scene.exposure;
    f.zenith = [0, 0, 1];
    const here = f.ground > 0 && place ? land.look(f, place) : null;
    if (f.street) here ? street.stand(f, here) : (f.street = null);
    f.air = { uLit: [1, 0, 1], uNorthward: [0, 0, 1], uAround: ALL, uMoon: [0, 0, 1, 0], uTowns: 1, uInstead: [0, 0], ...OURS };
    f.moonlight = 0;
    f.star = here ? stars.now(f, here.up) : null;
    if (here) lightUp(f, here, place);
    f.hush = here && meteors.shower ? 0.35 : f.watch ? 0.3 : 1 - (f.spotted?.soft ?? 0); // the lines of the constellations would look too much like shooting stars, or like the trail of a rocket
    f.quiet = !!f.air.uLit[1] || chosen?.eclipse?.kind === 'moon' || !!f.lights || !!f.sunless?.out; // in an eclipse or under an aurora, only the brightest stars keep their names
    const world = worlds.place(f.past ?? f, f.off && f.sunless.gone ? sunless.whereIn(where) : where),
      observer = here ? here.site : earth(ms),
      dark = here && f.sunless ? worlds.darkOnes(f, observer) : []; // the Sun and the Moon, once they are
    if (!f.past) worlds.leanIn(f, world, observer);
    gl.viewport(0, 0, px.w, px.h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    chooseHiders(f, world, here, dark);
    if (place && f.home && !f.wake && f.toss < 1 && (here || f.dist < 1.6e6) && Math.abs(ms - Date.now()) < 9 * 864e5) satellites.follow(ms, rate, place);

    const { view } = camera,
      to = camera.flying && view.mode === 'sky' ? { dir: fromSky(view.ra, view.dec), fov: view.fov } : null;
    const whole = f.boost?.on === 1 ? boost : f.eyes === 1 ? eyes : outward.alone(f) ? outward : fulls.alone(f) ? fulls : heart.alone(f) ? heart : null; // there is nothing else to see through that window, behind that photo, or below us
    if (whole) return void (whole.draw(f), (waiting = studio.pieces.pump()), (last = f));
    if (f.away) elsewhere.draw(f);
    else if (f.hole < 1) sky.draw(f, chosen, to);
    if (f.spotted && f.sky > 0.02) spotted.drawInSky(f);
    if (f.space > 0) drawSpace(f, world, chosen);
    if (f.deep > 0) {
      galaxies.draw(f);
      pairs.draw(f);
    }
    if (f.among > 0 && f.deep < 1) {
      if (f.disc) spotted.drawDisc(f);
      among.draw(f, chosen);
      exo.draw(f);
    }
    if (f.life && !here) life.draw(f);
    if (f.hole > 0) holes.draw(f);
    if (f.sky > 0.02 && !here && chosen?.eclipse?.kind === 'moon') eclipse.drawInSky(f, chosen.eclipse, f.sky);
    if (f.star) stars.draw(f);
    if (f.sky > 0.02 && !(f.mine && (!mine.dated || f.blank > 0.02)))
      worlds.drawInSky(f, observer, chosen?.inSky, (key, ball, seenAt) => {
        names.only = key === 'moon' && worlds.dug ? isLanding : null;
        names.draw(f, key, ball, { fade: f.sky, chosen: chosen?.landmark, ms: seenAt });
      });
    if (dark.length) sunless.drawInSky(f, dark);
    if (f.rings && here) rings.drawInSky(f, here);
    if (f.lights && here) lights.draw(f, here);
    if (f.burst && here) burst.draw(f, here);
    if (f.star) stars.name(f, worlds.inSky);
    if (f.leap > 0) leaps.draw(f);
    if (here) {
      const lately = Math.abs(ms - Date.now()) < 9 * 864e5 && !f.burst?.hurry;
      if (lately)
        satellites.draw(f, {
          centre: here.centre,
          sun: here.sun,
          fade: f.ground * (f.star ? smooth(0.05, 0.5, f.star.light) : f.away ? smooth(3, 5, f.away.limit) : (f.sunless?.left ?? 1)), // they shine with borrowed light, like the Moon
          chosen: chosen?.sat,
          passing: land.pass?.i,
        });
      if (!f.burst?.hurry && !f.sunless?.dazzled) comets.drawInSky(f, here);
      if (f.life) life.draw(f);
      if (!f.burst?.hurry) meteors.draw(f, here, rate);
      land.drawPass(f, here);
      if (f.watch) ascent.drawUp(f, here);
      if (f.watch && ascent.ride.watch.near) land.drawWinds(f, here); // it has drawn a ground of its own
      else {
        through.drawEarth(f, here);
        if (f.street) street.draw(f, here);
        land.draw(f, here);
        through.draw(f, here);
      }
      if (f.burst) burst.drawGlare(f, here);
      atHome = lately ? { at: here.centre } : null;
    }
    if (f.voyage) voyage.draw(f);
    if (f.off) sunless.draw(f);
    if (f.boost) boost.draw(f);
    if (f.eyes) eyes.draw(f);
    if (f.outward) outward.draw(f);
    if (f.disc) spotted.draw(f);
    if (f.fulls) fulls.draw(f);
    if (f.heart) heart.draw(f);
    waiting = studio.pieces.pump();
    last = f;
  }

  /** How bright the sky is for someone on the ground, by day, by night and during an eclipse. */
  function lightUp(f, here, place) {
    const { star } = f;
    if (star) here.sun = f.sun = star.lamp; // the middle of what is up of it
    const high = Math.asin(clamp(dot(here.up, here.sun), -1, 1)) * DEG,
      { instead } = worlds,
      under = instead && skyUnder(instead.key, place, f.ms),
      gone = f.sunless, // the Sun, for some seconds or for good
      eclipsed = instead ? (under.around ? under : null) : star || gone ? null : skyLight(place, f.ms, siteOf),
      sight = under ?? eclipsed ?? sunAndMoon(here.site, f.ms),
      day = smooth(-9, 4, high),
      // Close in on the Sun, and the lens stops down until the Sun itself is no longer too bright. In the dark it opens up again.
      near = smooth(0.8, 0.3, angle(f.fwd, here.sun) / (f.fov * RAD)),
      stop = star ? 0 : smooth(26, 9, f.fov) * near * lerp(0.4, 1, smooth(3, 24, high)) * smooth(-3, 1, high) * smooth(0.0004, 0.012, gone?.left ?? sight.left);
    f.zenith = here.up;
    f.daylight = f.ground * day * (star?.out ?? 1) * (eclipsed ? lerp(0.66, 1, smooth(0.12, 0.5, eclipsed.overhead)) : 1); // even then it is no darker than dusk
    const lens = (1 - 0.94 * stop) * (1 - 0.62 * f.through * day) * (eclipsed ? 1 - 0.72 * smooth(30, 8, f.fov) * (1 - eclipsed.overhead) : 1);
    const toMoon = unit(sub(moon(f.ms), earth(f.ms))),
      phase = 180 - angle(toMoon, here.sun) * DEG, // 0 when it is full
      full = 10 ** (-0.4 * (0.026 * phase + 4e-9 * phase ** 4)); // half a Moon gives far less than half the light
    f.moonlight = Math.sqrt(full) * smooth(-0.01, 0.3, dot(toMoon, here.up));
    f.moonlit = f.moonlight ** 2; // the same as an amount of light: 1 with a full Moon high up
    let shaded = null,
      bright = 0,
      given = 0, // by whatever else is up there, in lux
      lamp = toMoon; // what lights up the night
    if (star) {
      // The Moon and the planets only pass its light on. And with a second sun up there, there is hardly a night.
      const by = (light, dir) => light * Math.max(0, dot(dir, here.up)) ** 0.7,
        moonlit = by(0.25 * full * star.light, toMoon),
        second = star.pair ? by(DAYLIGHT * star.pair.light * star.pair.fade, star.pair.dir) : 0,
        lux = Math.max(moonlit, second),
        night = nightOf(lux);
      given = lux;
      if (second > moonlit) lamp = star.pair.dir;
      f.moonlight = Math.min(1, Math.sqrt(lux / 0.25));
      ({ bright } = night);
      f.daylight = Math.max(f.daylight, f.ground * night.out);
    }
    if (instead) {
      // How much of it is up, how much of its light the air lets through down there, and how flat that falls on the ground.
      const { size } = under,
        up = dot(under.toMoon, here.up),
        power = key => Math.log(Math.max(luxAt(key, f.ms), 1e-3)),
        lux = Math.exp(lerp(power(instead.was ?? instead.key), power(instead.key), worlds.change(f).s)) * smooth(-size, size + 0.02, up) * (0.12 + 0.88 * Math.max(0, up));
      f.moonlight = Math.min(1, Math.sqrt(lux / 0.25));
      given = lux;
      bright = dayByNight(lux);
      f.daylight = Math.max(f.daylight * (1 - under.deep), f.ground * Math.min(0.82, 2.3 * bright));
      here.instead = [...under.toMoon, Math.sin(size)];
      f.large = { dir: under.toMoon, size };
    }
    if (f.away) {
      // The light of all the stars there. It comes from everywhere at once.
      const lux = 0.25 * (f.away.moons + f.moonlit);
      given = lux;
      if (f.away.moons > f.moonlit) lamp = [0, 0, 0];
      f.moonlight = Math.min(1, Math.sqrt(lux / 0.25));
      bright = dayByNight(lux);
      f.daylight = Math.max(f.daylight, f.ground * Math.min(0.82, 2.3 * bright));
    }
    if (f.rings) {
      // By night they give light, more than any Moon. By day they may stand before the Sun, and then all of the air up there is in their shade as well.
      const { lux, seems, out, all } = rings.over(f, place);
      given = lux;
      if (f.rings.hurry) f.moonlight = f.moonlit = 0;
      if (lux > 0.25 * f.moonlit) lamp = [0, 0, 0];
      f.moonlight = Math.max(f.moonlight, Math.min(1, Math.sqrt(lux / 0.25)));
      bright = dayByNight(lux);
      f.daylight = Math.max(f.daylight * out, f.ground * nightOf(lux).out);
      shaded = { uBlaze: [seems, 0, smooth(0.6, 2.8, Math.log10(Math.max(all, 1e-3)))] }; // in dusk as deep as that, towns turn on their lamps
    }
    if (f.lights) {
      // It comes from half of the sky or more, so nothing throws a shadow.
      const { lux } = f.lights;
      given = lux;
      if (lux > 0.25 * f.moonlit) lamp = [0, 0, 0];
      f.moonlight = Math.max(f.moonlight, Math.min(1, Math.sqrt(lux / 0.25)));
    }
    if (f.burst) {
      // One star, as bright as a Moon. In its film years rush by, and then the real Moon stays away.
      const lux = burst.lux(f, here.up),
        night = nightOf(lux);
      given = lux;
      f.burst.day = f.daylight;
      if (f.burst.hurry) f.moonlight = f.moonlit = 0;
      if (lux > 0.25 * f.moonlit) lamp = f.burst.dir;
      f.moonlight = Math.max(f.moonlight, Math.min(1, Math.sqrt(lux / 0.25)));
      if (lux > 0.3) bright = dayByNight(lux);
      f.daylight = Math.max(f.daylight, f.ground * night.out);
    }
    let awake = 1, // how far the eyes are used to it
      lamps = 1;
    if (gone) {
      // Within two seconds the day is over. What there is in a night, eyes find only bit by bit.
      const { left } = gone,
        out = outshines(left);
      f.daylight *= out;
      f.moonlight *= Math.sqrt(gone.shines('moon'));
      f.moonlit *= gone.shines('moon');
      shaded = { uBlaze: [dazzles(left), 0, out] };
      awake = lerp(gone.glow, 1, out);
      lamps = gone.s > 0 ? gone.lamps : 1;
    }
    f.air = { uLit: [eclipsed?.overhead ?? 1, eclipsed ? 1 : 0, lens * awake], uNorthward: here.north, uAround: eclipsed?.around ?? ALL, uMoon: [...lamp, f.moonlight], uTowns: f.watch && ascent.ride.watch.near ? 0.1 : lamps, uInstead: [bright, under?.deep ?? 0], ...OURS, ...shaded };
    if (star) Object.assign(f.air, { uHues: star.hues, uDisc: star.dir, uBlaze: [star.seems, Math.max(star.half, 1e-5), star.out] });
    f.lens = lens;
    if (f.street) {
      // A picture of a real place is lit by the same light as everything else, and brings its own sky with it for as long as that fits.
      const day = daylightAt(high) * (star?.light ?? 1) * (f.rings?.light?.left ?? 1) * (gone?.left ?? 1) * (eclipsed?.overhead ?? 1) * (1 - (under?.deep ?? 0));
      f.street.light = litAt(f.street.show.was, { high, day, night: Math.max(given, 0.25 * f.moonlit), white: star?.white, strange: !!star, lit: f.street.show.lit });
      f.street.far *= f.street.light.fits;
      f.air.uLit[2] *= 1 - f.street.light.own * f.street.far;
      if (f.street.show.was === null) f.air.uTowns *= 1 - f.street.far; // the shine of its own town is in it
    }
    f.daystar = { ...sight, ...(under && { toMoon: unit(cross(under.toSun, here.north)), size: 0 }), ...(gone && { toMoon: sight.toSun, size: gone.dark, left: gone.left, echo: gone.echo }), stop, high }; // what stands in for the Moon is drawn in front of the Sun like any other ball
  }

  /** Stars and lines pass behind the ball we are circling, and behind its planet if it is a moon, or else the Sun. */
  function chooseHiders(f, world, here, dark) {
    if (here && f.ground > 0.5) f.hide.set([...here.centre, EARTH_R * f.scale]);
    if (here?.instead) f.hide.set(here.instead, 4);
    if (here && f.star?.half > 0.002) f.hide.set([...f.star.dir, Math.sin(f.star.half)], 4);
    if (dark.length) {
      // There is room for one of them. By night the Sun is behind the Earth anyway.
      const [, dir, radius] = dark.find(([, dir]) => dot(dir, here.up) > -0.02) ?? dark[0];
      f.hide.set([...dir, radius], 4);
      f.sunless.balls = Float32Array.of(...dark.flatMap(([, dir, radius]) => [...dir, radius]), 0, 0, 0, 0).slice(0, 8);
    }
    f.hideStars = f.air.uLit[1] && !here?.instead ? Float32Array.of(...f.hide.slice(0, 4), ...worlds.darkMoon(f)) : f.hide;
    if (f.space < 0.5) return;
    const at = camera.view.focus === 'deep:home' || isOut(camera.view.focus) ? galaxies.standIn(f.dist) : camera.view.focus,
      focus = camera.view.mode === 'world' && !f.focus && !f.guest ? (small.worlds?.get(f.small)?.of ?? at) : 'earth',
      set = (slot, key) => {
        const w = world.find(w => w.key === key);
        if (w) f.hide.set([...w.at, w.radius], slot * 4);
      };
    if (focus === 'half:moon' && (worlds.instead || echo.call)) return void (set(0, 'earth'), set(1, 'moon'));
    if (f.wake || f.umbra || f.lift || f.loose || f.adrift || f.post) return void (set(0, 'earth'), set(1, 'sun'));
    if (f.aboard > 0.5 && aboard.show) return void (set(0, 'earth'), f.hide.set(aboard.hides(f), 4));
    if (f.toss > 0.5) return void toss.hiders().forEach((key, i) => set(i, key));
    if (radiusOf(focus)) set(0, focus);
    set(1, focus === 'sun' ? 'earth' : focus === 'moon' ? 'sun' : f.flybys ? 'moon' : (BODIES[focus]?.of ?? 'sun'));
    if (f.guest) f.hide.set([...f.guest.at, f.guest.r], 4); // names behind a world that stands on the Earth
  }

  function drawSpace(f, world, chosen) {
    const far = f.space * smooth(4e6, 6e7, f.dist), // far enough out to see the solar system
      around = f.space * smooth(2e5, 6e5, f.dist) * (1 - smooth(9e6, 3e7, f.dist)), // close enough to see the Moon's path
      then = f.past ?? f, // the worlds may be shown as they were on some day long ago, and where they were then. See wake.js
      plain = far * (1 - f.rocks) * (1 - f.flybys) * (1 - f.comets) * (1 - 0.75 * f.calls) * (1 - f.wake) * (1 - f.toss) * (1 - f.voyage) * (1 - f.off) * (1 - f.post) * (1 - f.outward); // among the asteroids and comets there is enough to see without the wind and the storms, and a voice should stand out from them
    if (far > 0) {
      weather.drawWind(f, plain * smooth(2e7, 2e8, f.dist)); // next to a planet it would only be stray lines
      rocks.draw(f);
      worlds.drawOrbits(then, lerp(far, far * 0.55, Math.max(f.rocks, f.comets, f.wake, f.toss)), f.off ? sunless.show.off : f.ms);
    }
    if (!f.past) signals.drawMoonPath(f, Math.max(around, f.space * f.flybys) * (1 - f.ripples) * (1 - Math.max(f.umbra, f.lift, f.off, f.loose, f.adrift, f.aboard)));
    signals.drawJourney(f, signals.journey?.home ? around : far);
    const things = [...(f.rings?.hurry ? world.filter(w => w.key === 'earth' || w.key === 'sun') : world), ...weather.inFlight(f, plain, chosen?.storm)].sort((a, b) => b.d - a.d);
    // When we visit a moon, its planet hangs behind it without any names of its own.
    const visiting = world.find(w => w.key === camera.view.focus),
      named = w => w === visiting || !visiting || visiting.size < 40;
    // The Sun shines through its own storms, so it goes on after them.
    const sun = things.findIndex(t => t.key === 'sun'),
      storm = things.findLastIndex(t => t.storm);
    if (storm > sun) things.splice(storm, 0, ...things.splice(sun, 1));
    for (const t of things) {
      if (t.storm) weather.draw(f, t, chosen?.storm);
      else if (f.past && t.key === 'earth') wake.drawEarth(f, t);
      else if (f.ripples && t.key === 'earth') ripples.draw(f, t, () => worlds.draw(f, t, far));
      else {
        const there = worlds.draw(then, t, far);
        if (f.past) continue;
        if (f.rings && t.key === 'earth') rings.drawOutside(f);
        worlds.drawPaths(f, t);
        names.home = pinned(f);
        names.only = t.key === 'earth' && (restless.on || f.umbra || f.lift || f.loose || f.adrift || f.aboard) ? isCity : t.key === 'moon' && worlds.dug ? isLanding : null;
        if (there && !f.wake && !((f.lights || f.lift || f.loose || f.adrift || f.aboard || f.post || f.outward) && t.key === 'earth') && t.size > 200 && named(t)) names.draw(f, t.key, t, { fade: f.space * (t.key === 'earth' ? (1 - restless.open) * (toss.show?.flying === false ? 1 - f.toss : 1) : 1), chosen: chosen?.landmark });
        if (there && t.key === 'earth' && t.size > 60) drawAroundEarth(f, t, chosen);
      }
    }
    flybys.draw(f);
    comets.draw(f);
    if (f.by < 1 && f.rocks < 0.5 && f.flybys < 0.5 && f.comets < 0.5 && !f.wake && !f.ripples && f.toss < 0.5 && !worlds.instead && !f.rings && !f.lights && !f.umbra && !f.lift && !f.loose && !f.adrift && !f.aboard && !f.off && !f.post && !f.outward) signals.draw(f, { where, chosen: chosen?.craft, only: echo.call?.to });
    else if (f.outward) signals.draw(f, { where, only: 'voyager1', fade: outward.farthest(f) });
    if (f.by < 1 && !worlds.instead) echo.draw(f, { where });
    if (f.wakes > 0) wake.draw(f);
    if (f.focus) beside.draw(f, f.focus, { ...studio.earthMaps(), sky: studio.backdrop.sky }, chosen?.beside?.part, names.shown && !f.post);
    if (f.small) small.draw(f, chosen?.small);
    if (f.rise || f.climb) ascent.draw(f, chosen?.stagepart);
    toss.draw(f);
    umbra.draw(f);
    umbra.drawRide(f);
    loose.draw(f);
    adrift.draw(f);
    aboard.draw(f);
    postcard.draw(f);
  }

  /** The visitor's own place, if it has a mark on the Earth right now. */
  const pinned = f => (scene.place && !f.guest && !f.outward && !(toss.show && !toss.show.flying) ? scene.place : null);
  function drawAroundEarth(f, { at, radius }, chosen) {
    const turn = bodyTurn('earth', f.ms),
      near = f.space * smooth(1.6e6, 2.5e5, f.dist) * (1 - f.by);
    // Tonight's aurora and today's orbits say nothing about other weeks.
    const lately = smooth(9, 6, Math.abs(f.ms - Date.now()) / 864e5);
    if (f.lights) lights.drawOutside(f, { at, radius });
    else if (radius && lately) studio.globe.aurora(f, { at, radius, turn, sun: f.sun, fade: f.space * lately * (1 - restless.open) });
    if (radius && chosen?.eclipse?.kind === 'sun') eclipse.drawOnEarth(f, { at, radius }, chosen.eclipse, f.space);
    atHome = lately ? { at } : null;
    if (near <= 0) return;
    restless.pointed = names.pointed;
    if (radius && !f.rings && !f.lights && !f.umbra && !f.lift && !f.loose && !f.adrift && !f.aboard && !f.post && !f.outward) restless.draw(f, { at, radius }, { chosen, fade: near }); // or its signs would shine through the rings
    const plenty = (1 - restless.fade) * (1 - f.toss) * (f.rings || f.lights ? 0 : 1 - f.voyage) * umbra.crowd(f), // when the Earth itself is what we look at, the satellites make way
      pin = (place, label) => {
        const lift = 1 + Math.min(0.004, (f.dist / EARTH_R - 1) * 0.002), // just clear of the ground
          p = add(at, mul(apply(turn, ground(place.lat, place.lon)), f.scale * lift)),
          onOurSide = dot(sub(p, at), p) < radius * Math.min(radius, len(p)) * -0.02,
          on = onOurSide && f.screen(p);
        if (on) f.label({ ...on, fade: near, ...label });
      };
    if (pinned(f))
      pin(scene.place, { id: 'here', text: scene.place.name, kind: 'here', rank: restless.show ? 22 : 13, act: toss.show ? null : { ground: true } });
    outward.name(f);
    for (const s of f.post || f.outward ? [] : Object.values(SITES)) {
      const on = chosen?.site === s.key;
      if (on || signals.linksAt(f.ms).some(l => l.site === s.key))
        pin(s, { id: 'site' + s.key, text: s.name, kind: 'site', rank: on ? 25 : 6, on, act: { site: s.key }, fade: on ? near : near * plenty });
    }
    if (lately && !f.guest && !f.wake && f.toss < 1) satellites.draw(f, { centre: at, sun: f.sun, fade: near * lately * plenty * (1 - Math.max(f.loose, f.adrift, f.post)), alone: near * lately, chosen: chosen?.sat, dark: 0.42 - 0.2 * f.umbra - 0.37 * Math.max(f.lift, f.loose) });
  }

  const scene = {
    camera,
    where,
    sizeOf,
    sky,
    among,
    exo,
    rocks,
    flybys,
    comets,
    small,
    ascent,
    holes,
    galaxies,
    pairs,
    echo,
    wake,
    stars,
    leaps,
    mine,
    words,
    ripples,
    toss,
    elsewhere,
    through,
    life,
    rings,
    lights,
    burst,
    umbra,
    street,
    boost,
    eyes,
    voyage,
    sunless,
    loose,
    aboard,
    adrift,
    postcard,
    outward,
    spotted,
    fulls,
    heart,
    satellites,
    weather,
    signals,
    worlds,
    land,
    meteors,
    names,
    eclipse,
    beside,
    restless,
    place: null,
    /** What is picked out: { craft }, { sat }, { storm }, { photo }, { spot }, { site }, { landmark }, { beside }, { quake }, { cyclone }, { berg }, { plate }, { shape }, { exo }, { rock }, { flyby }, { comet }, { galaxy }, { stagepart } or { inSky }. */
    chosen: null,
    /** How much of the picture the card hides, as shares of its width and height. */
    cover: { right: 0, bottom: 0 },
    calm: calm(),
    /** How to draw: how many pixels for each of the page's, and how finely gas, dust and the like are worked out. See settings.js. */
    look: { ratio: Math.min(devicePixelRatio || 1, 2), detail: 1 },
    /** How much light has been let in. The opening turns this up from 0 to 1. */
    exposure: 1,
    ready: { earth: studio.earthReady, sun: studio.sunReady },
    /** How many maps and other pictures are still on their way. */
    get waiting() {
      return waiting + coming();
    },
    /** Those that are here don't fade in. */
    ripen: studio.pieces.ripen,
    get last() {
      return last;
    },
    get busy() {
      return studio.stale || camera.moving || waiting > 0 || worlds.busy || meteors.busy || exo.busy || rocks.busy || flybys.busy || comets.busy || small.busy || ascent.busy || holes.busy || galaxies.busy || pairs.busy || rings.busy || echo.busy || wake.busy || stars.busy || leaps.busy || mine.busy || ripples.busy || toss.busy || elsewhere.busy || through.busy || umbra.busy || street.busy || boost.busy || eyes.busy || loose.busy || adrift.busy || aboard.busy || postcard.busy || outward.busy || spotted.busy || fulls.busy || heart.busy;
    },
    render,
    touch: studio.touch,
    setClouds: studio.setClouds,
    dayOf: studio.dayOf,
    dropDay: studio.dropDay,
    showDays: studio.showDays,
    wholeDay: studio.wholeDay,
    clearSky: studio.clearSky,
    today: studio.today,
    sharpen: studio.sharpen,
    setSun: studio.setSun,
    setAurora(grid) {
      studio.globe.setAurora(grid);
      studio.touch();
    },
    resize() {
      const { ratio } = scene.look,
        w = Math.max(1, Math.round(canvas.clientWidth * ratio)),
        h = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (w === px.w && h === px.h) return;
      canvas.width = px.w = w;
      canvas.height = px.h = h;
      px.ratio = ratio;
      studio.touch();
    },
    /** One frame without the page around it, as large as asked for: a canvas of its own. The picture on the page stays as it was. */
    photograph(ms, seconds, longest) {
      const { cover, look } = scene,
        was = { ...px },
        size = (w, h, ratio) => {
          canvas.width = w;
          canvas.height = h;
          Object.assign(px, { w: gl.drawingBufferWidth, h: gl.drawingBufferHeight, ratio });
        },
        { clientWidth: w, clientHeight: h } = canvas,
        ratio = Math.min(longest, ...gl.getParameter(gl.MAX_VIEWPORT_DIMS)) / Math.max(w, h),
        copy = document.createElement('canvas');
      size(Math.round(w * ratio), Math.round(h * ratio), ratio);
      scene.cover = { right: 0, bottom: 0 }; // there is no card in the way
      scene.look = { ...look, detail: Math.max(1, look.detail) }; // this one may take its time
      render(ms, 0, seconds);
      Object.assign(copy, { width: px.w, height: px.h });
      copy.getContext('2d').drawImage(canvas, 0, 0);
      Object.assign(scene, { cover, look });
      size(was.w, was.h, was.ratio);
      render(ms, 0, seconds);
      return copy;
    },
    /** What is under a finger or the mouse, in CSS pixels. */
    pick(x, y, reach) {
      if (!last || camera.flying || last.past || last.leap || last.boost || last.eyes || last.loose || last.adrift || last.aboard || last.post) return null;
      if (last.heart) return null;
      if (last.fulls) return fulls.pick(last, x, y, reach);
      if (last.mine) {
        if (last.blank || mine.ahead || mine.years) return null; // its stars are not where we see them
        const hid = mine.pick(last, x, y, reach);
        if (hid) return hid;
      }
      if (last.by > 0.5) return last.rise ? ascent.pick(x, y, reach) : last.small ? small.pick(x, y, reach) : beside.pick(x, y, reach);
      if (last.deep > 0.5) return galaxies.pick(last, x, y, reach);
      if (last.among > 0.5) return exo.pick(last, x, y, reach, camera.view.focus) ?? among.pick(last, x, y, reach);
      const sign = last.space > 0.9 && !last.rings && restless.pick(last, x, y, reach);
      if (sign) return sign;
      const passing = flybys.pick(last, x, y, reach);
      if (passing !== null) return { flyby: passing };
      if (atHome && (restless.fade < 0.5 || satellites.few) && (last.ground > 0.9 || (last.space > 0.9 && last.dist < 4e5))) {
        const i = satellites.pick(last, atHome.at, x, y, reach);
        if (i !== null) return { sat: i };
      }
      const landmark = names.pick(last, x, y, reach);
      if (landmark) return { landmark };
      const plate = last.space > 0.9 && !last.rings && restless.pickPlate(last, x, y);
      if (plate) return plate;
      if (last.sky > 0.9) {
        const world = worlds.inSky.findLast(w => Math.hypot(w.x - x, w.y - y) < w.size + reach / 2); // the nearest is last
        return world?.key === 'instead' ? null : world ? { inSky: world.key } : last.away ? null : sky.pick(last, x, y, reach);
      }
      if (last.space < 0.9) return null;
      let best = null;
      for (const w of worlds.place(last, where)) {
        const on = last.screen(w.at);
        if (
          on &&
          Math.hypot(on.x - x, on.y - y) < w.size + 3 &&
          (!best || w.d < best.d) &&
          w.key !== camera.view.focus
        )
          best = w;
      }
      if (best) return best.key === 'moon' && worlds.instead ? null : { world: best.key };
      const comet = comets.pick(last, x, y, reach),
        rock = rocks.pick(last, x, y, reach);
      return comet ? { comet } : rock === null ? null : { rock };
    },
    /** Where something that was picked is on the screen now, with its radius if it is a ball. Null if it can't be seen. */
    spotOf(picked) {
      const { sat, world, inSky, landmark, part, quake, cyclone, berg, plate, liftoff } = picked;
      if (!last || camera.flying || last.boost || last.eyes) return null;
      if (picked.fulls !== undefined) return last.fulls ? fulls.spotOf(last, picked.fulls) : null;
      if (picked.hid) return last.mine ? mine.spotOf(last, picked) : null;
      if (picked.exo) return exo.spotOf(last, picked);
      if (picked.rock !== undefined) return last.rocks > 0.5 ? rocks.spotOf(last, picked.rock) : null;
      if (picked.flyby) return flybys.spotOf(last, picked.flyby);
      if (picked.comet) return comets.spotOf(last, picked.comet);
      if (picked.small || picked.place !== undefined) return last.small ? small.spotOf(picked) : null;
      if (picked.stagepart) return last.rise ? ascent.spotOf(picked.stagepart) : null;
      if (picked.galaxy) return last.deep > 0.5 ? galaxies.spotOf(last, picked) : null;
      if (last.among > 0.5) return among.spotOf(last, picked);
      if (part) return beside.spotOf(part);
      if (landmark) return names.spotOf(last, landmark);
      if (quake || cyclone || berg || plate || liftoff) return restless.spotOf(last, picked);
      if (sat !== undefined) return atHome && satellites.spotOf(last, atHome.at, sat);
      if (inSky) return worlds.inSky.find(w => w.key === inSky) ?? null;
      if (world === undefined) return last.sky > 0.9 ? sky.spotOf(last, picked) : null;
      const w = worlds.place(last, where).find(w => w.key === world),
        on = w && last.screen(w.at);
      return on ? { ...on, size: w.size } : null;
    },
    /** How far apart two things are drawn, in km. */
    gap: (a, b, ms, k) => len(sub(where(a, ms, k), where(b, ms, k))),
  };
  return scene;
}
