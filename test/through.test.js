// What goes through us: do the sums come out where others have counted?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CAUGHT, DARK_SPEED, INSIDE, KINDS, OWN, PEOPLE, RELICS, SHELLS, WIND, anyWay, belowAt, citiesBelow, crossing, darkIn, darkOne, deepestNight, earthOn, earthShine,
  fromSun, offStage, onStage, outlineOf, personAt, rain, rainOn, shine, somewhere, toNext, wayThrough, wayTo,
} from '../site/js/through.js';
import { KINDS as SAID } from '../site/js/about/through.js';
import { standsAt } from '../site/js/suns.js';
import { standing } from '../site/js/camera.js';
import { DEG, add, angle, cross, dot, fromSky, len, mul, sub, unit } from '../site/js/math.js';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not ${b} ± ${by}`),
  DAY = 864e5,
  CHRISTMAS = Date.parse('2026-12-25T16:00:00Z'), // midnight in Shanghai, more or less
  SHANGHAI = { name: 'Shanghai', lat: 31.23, lon: 121.47 };
/** Always the same numbers, one after the other. */
function dice(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const mean = list => list.reduce((a, b) => a + b, 0) / list.length;

test('the Sun sends as many neutrinos as detectors have counted', () => {
  const year = Array.from({ length: 365 }, (_, i) => fromSun(CHRISTMAS + i * DAY) / 1e4);
  near(mean(year) / 1e9, 65, 0.5, 'billions on a square centimeter');
  near(Math.max(...year) / Math.min(...year), (1.0167 / 0.9833) ** 2, 0.002, 'between January and July'); // since we are closer to it in January
  near(mean(year) * 2.54 ** 2, 420e9, 5e9, 'on a square inch, as Princeton says');
  near(CAUGHT, 7.4, 0.2, 'days until one is caught');
});

test('the way through the Earth is as long as geometry says, and goes through each part that it should', () => {
  const straight = wayThrough(-90);
  near(straight.long, 12742, 0.1);
  near(straight.takes, 42.5, 0.1, 'thousandths of a second');
  near(straight.inner, 2443, 0.1);
  for (let el = -90; el < 0; el += 0.5) {
    const { long, crust, mantle, outer, inner, near: past } = wayThrough(el);
    near(crust + mantle + outer + inner, long, 1e-6, `all parts together at ${el}`);
    assert.equal(outer > 0, past < SHELLS.outer, `liquid iron at ${el}`);
    assert.equal(inner > 0, past < SHELLS.inner, `solid iron at ${el}`);
    assert.ok(Math.min(crust, mantle, outer, inner) >= 0);
  }
  assert.equal(wayThrough(0), null);
  assert.equal(wayThrough(40), null);
  // The beam from Fermilab to the Soudan mine and the one from CERN to Gran Sasso are known: 735 and 730 km through the ground.
  near(wayThrough(-3.3).long, 733, 4, 'a beam that goes down by 3.3 degrees');
});

test('at midnight the Sun shines up into Shanghai through the solid core, and into London only through the liquid one', () => {
  const at = (place, ms) => wayThrough(standsAt(place, ms).el),
    here = at(SHANGHAI, CHRISTMAS),
    london = at({ lat: 51.51, lon: -0.13 }, Date.parse('2026-12-26T00:00:00Z'));
  near(here.long, 12620, 15);
  near(here.near, 880, 40, 'km past the middle');
  near(here.inner, 1700, 40);
  near(london.long, 11240, 30);
  assert.ok(london.outer > 3000 && london.inner === 0);
  assert.equal(at(SHANGHAI, CHRISTMAS + DAY / 2), null, 'by day it stands above');
});

test('the deepest night is the longest one, and close to the equator there are nights that go right through the middle', () => {
  const day = place => new Date(deepestNight(place, CHRISTMAS).at).toISOString().slice(5, 10);
  assert.match(day(SHANGHAI), /^12-(2[0-3])$/);
  assert.match(day({ lat: -33.9, lon: 151.2 }), /^06-(19|2[0-3])$/);
  near(deepestNight(SHANGHAI, CHRISTMAS).near, 6371 * Math.sin((31.23 - 23.44) / DEG), 3);
  for (const lat of [1.35, 19.4, -12]) assert.ok(deepestNight({ lat, lon: 0 }, CHRISTMAS).near < 60, `${lat}`);
});

test('cities on the other side are where a straight line through the Earth would lead', () => {
  const below = citiesBelow(SHANGHAI),
    { el, far } = below.find(c => c.name === 'Buenos Aires');
  assert.ok(el < -87, 'nearly straight below');
  near(far, 12740, 8);
  assert.ok(below.every(c => c.el < -13 && c.az >= 0 && c.az < 360));
  assert.ok(!below.some(c => ['Shanghai', 'Tokyo'].includes(c.name)), 'what is close by lies along the horizon');
  for (const c of below) near(c.far, wayThrough(c.el).long, 45, c.name); // the real Earth is a little flat
});

test('the stage keeps up what is up, and gives back what it is given', () => {
  const here = standing(SHANGHAI, CHRISTMAS),
    v = unit([0.3, -0.5, 0.7]);
  near(len(sub(offStage(here, onStage(here, v)), v)), 0, 1e-12);
  near(onStage(here, here.up)[1], 1, 1e-12);
  assert.ok(angle(offStage(here, wayTo(123, -40)), here.toward(123, -40)) < 1e-6);
});

/** Lines from one direction, thrown at a disc around somebody: how large the outline is that they hit, in square meters. */
function measured({ bones, middle, wide }, dir, random, many = 5000) {
  const x = unit(cross(Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], dir)),
    y = cross(dir, x);
  let hit = 0;
  for (let i = 0; i < many; i++) {
    const r = wide * Math.sqrt(random()),
      a = 2 * Math.PI * random();
    if (crossing(bones, add(middle, add(mul(x, r * Math.cos(a)), mul(y, r * Math.sin(a)))), dir)) hit++;
  }
  return (hit / many) * Math.PI * wide * wide;
}
test('how much of a body stands in the way fits the figure that is drawn', () => {
  const random = dice(5);
  for (const pose of ['stands', 'lies'])
    for (const el of [0, 40, 70, 90]) {
      const found = mean([0, 45, 90, 135, 180, 225, 270, 315].map(az => measured(PEOPLE[pose], wayTo(az, el), random, 900)));
      near(outlineOf(pose, el), found, 0.045, `${pose}, from ${el} degrees`);
    }
  assert.equal(outlineOf('stands', -90), outlineOf('stands', 90));
});

test('a line goes into the body where it begins and out where it ends', () => {
  const { bones, middle } = PEOPLE.stands,
    cut = crossing(bones, middle, [0, 1, 0]);
  assert.ok(cut[0] < 0 && cut[1] > 0);
  assert.equal(crossing(bones, add(middle, [2, 0, 0]), [0, 1, 0]), null);
  near(cut[0], -crossing(bones, middle, [0, -1, 0])[1], 1e-6, 'and the other way around');
});

test('whoever lies down is as large as before, and comes to lie on the floor', () => {
  const lowest = ({ bones }) => Math.min(...Array.from({ length: bones.length / 4 }, (_, i) => bones[i * 4 + 1] - bones[i * 4 + 3]));
  for (const share of [0, 0.3, 0.7, 1]) {
    const person = personAt(share);
    near(person.rooms.at(-1), PEOPLE.stands.rooms.at(-1), 1e-3);
    assert.ok(lowest(person) > -0.05, `${share}: ${lowest(person)}`);
    near(len(sub(...person.ends)), 1.7, 1e-9, 'from the crown to the soles');
    near(len(sub(person.middle, person.ends[1])), 0.85, 1e-9);
  }
  assert.ok(lowest(PEOPLE.lies) < 0.06);
});

test('as many muons come down as add up to one for each square centimeter and minute', () => {
  // A ball gets them from all sides: PDG's intensity from straight above, some 100 for each square meter, second and square radian, times 2/3 of the sky.
  const random = dice(11),
    ball = { bones: Float32Array.from([0, 1, 0, 0.3, 0, 1, 0, 0.3]), middle: [0, 1, 0], wide: 0.3 },
    seconds = 60,
    came = rain(ball, seconds, random),
    level = came.reduce((all, { dir }) => all - dir[1], 0) / seconds / (Math.PI * 0.09); // on level ground they are spread out by how steep they come
  near(level / 1e4 * 60, 1, 0.04, 'on a square centimeter in a minute');
  near(came.length / seconds / (Math.PI * 0.09) / ((2 * Math.PI) / 3), 106, 5, 'from straight above');
});

test('the muons that are drawn are as many as they should be, from where they should come', () => {
  const random = dice(3);
  for (const pose of ['stands', 'lies']) {
    const came = rain(PEOPLE[pose], 40, random);
    near(came.length / 40, rainOn(pose), 5, pose);
    for (const { dir, cuts } of came) assert.ok(dir[1] < 0 && cuts[1] > cuts[0]);
    near(len(PEOPLE[pose].middle.map((_, k) => mean(came.map(({ dir }) => (k === 1 ? 0 : dir[k]))))), 0, 0.05, 'from all around');
  }
  near(rainOn('stands'), 65, 2);
  near(rainOn('lies'), 98, 2);
});

test('the ground sends as many neutrinos as fit between those that KamLAND and Borexino have counted', () => {
  const changed = 0.55; // so many are still of the kind that those two can see
  const seen = (earthShine([1, 1, 0]) * changed) / 1e6;
  assert.ok(seen > 3.5 - 0.6 && seen < 5.2 + 0.9, `${seen} million on a square centimeter`); // 32 and 47 of their units, at 0.11 million each
  near(seen, 4.5, 0.2);
  near(belowAt(2 / 3), 30, 3, 'degrees below the horizon, from where two of three come'); // Fields and Hochmuth, 2004
  assert.ok(earthOn('stands') > earthOn('lies'), 'they come from the side');
  near(earthOn('stands') / 1e9, 110, 3);
  assert.equal(belowAt(0), 0);
  assert.ok(belowAt(0.999) > 80);
});

test('there are as many neutrinos left of the Big Bang as its light says', () => {
  const zeta3 = 1.2020569,
    warm = 2.7255 * (4 / 11) ** (1 / 3), // in kelvins, a little colder than the light
    each = ((3 * zeta3) / (4 * Math.PI ** 2)) * 2 * (warm * 1.380649e-23 / (1.054571817e-34 * 299792458)) ** 3 / 1e6;
  near(3 * each, RELICS, 1);
  near(INSIDE / 1e6, 23.3, 0.1);
});

test('dark matter would come out of the Swan, as fast as others say, and there is little of it', () => {
  const random = dice(9),
    came = Array.from({ length: 20000 }, () => darkOne(random));
  assert.ok(angle(WIND, fromSky(310.36, 45.28)) * DEG < 5, 'next to Deneb');
  near(mean(came.map(len)), DARK_SPEED, 5);
  const from = came.map(v => dot(unit(v), WIND) < 0).filter(Boolean).length / came.length;
  assert.ok(from > 0.85 && from < 0.97, `${from} of them from that half of the sky`);
  near(darkIn(80), 0.19, 0.01, 'milligrams in 80 years');
});

test('our own neutrinos set out from everywhere in us, to everywhere', () => {
  const random = dice(21),
    came = shine(PEOPLE.stands, 0.5, random);
  near(came.length, (OWN.potassium + OWN.carbon) / 2, 200);
  near(len([0, 1, 2].map(k => mean(came.map(({ dir }) => dir[k])))), 0, 0.03);
  for (const { from } of came.slice(0, 300)) assert.ok(crossing(PEOPLE.stands.bones, from, [0, 1, 0]), 'begins in the body');
  near(toNext(1), 250, 10);
  // Any spot is as likely as any other: as many lie in the legs as there is of them.
  const spots = Array.from({ length: 4000 }, () => somewhere(PEOPLE.stands, random)),
    tried = Array.from({ length: 60000 }, () => [random() * 0.8 - 0.4, random() * 1.8, random() * 0.5 - 0.25]).filter(p => {
      const cut = crossing(PEOPLE.stands.bones, p, [0, 0, 1]); // from behind to the front, there is no gap between two limbs
      return cut && cut[0] < 0 && cut[1] > 0;
    });
  const low = list => list.filter(([, y]) => y < 0.8).length / list.length;
  near(low(spots), low(tried), 0.05);
  near(len(anyWay(random)), 1, 1e-9);
});

test('every kind says what it is, how that is known, and from where', () => {
  assert.deepEqual(Object.keys(SAID), ['all', ...KINDS]);
  for (const [key, { name, title, line, text, how, from }] of Object.entries(SAID)) {
    assert.ok(name.length <= 12 && title.length <= 32, key);
    assert.ok(text.length >= 2 && how.length >= 1, key);
    for (const p of [...text, ...how, line]) assert.match(p, /^[A-Z0-9“].*[.”]$/, p);
    if (key !== 'all') assert.ok(from.length >= 2, key);
    for (const [url, what, who] of from) assert.ok(url.startsWith('https://') && what && who, url);
  }
});

test('what the texts say about numbers is right', () => {
  near(299792.458 * 2.2e-6 * 1000, 700, 45, 'meters that a muon would get without Einstein');
  near(1 / 1.17e-4, 8500, 60, 'atoms of potassium for each radioactive one');
  near(100 * (1 / 5.4) , 18.5, 0.1); // 85 percent dark is 5.4 times as much as the rest
  near(695700 / 299792.458, 2.3, 0.1, 'seconds out of the Sun');
  const above = (1 - 6378 / 26560) / 2; // of the Earth, from a GPS satellite
  assert.ok(above > 1 / 3 && above < 0.4, `${above}`);
  near(darkIn(80) / 0.0585, 3, 0.4, 'grains of salt');
});
