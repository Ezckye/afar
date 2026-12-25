// Following a phone: where it points, how it is held, and which north it means.
import test from 'node:test';
import assert from 'node:assert/strict';
import { aimOf, aimOfPhone, axesOf, nearer, phoneReader } from '../site/js/app/phone.js';
import { turnedAt } from '../site/js/magnet.js';
import { cross, dot, len, mul, sub } from '../site/js/math.js';

const close = (a, b, by = 1e-9) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`),
  /** Two bearings, or two turns, that may lie on either side of north. */
  same = (a, b, by = 1e-6) => assert.ok(Math.abs(((a - b + 540) % 360) - 180) <= by, `${a} is not ${b}`);

test('a phone knows where its back is pointing', () => {
  close(aimOfPhone(0, 0, 0).alt, -90); // flat on a table: straight down
  const upright = aimOfPhone(0, 90, 0);
  close(upright.alt, 0);
  same(upright.az, 0); // north
  same(aimOfPhone(90, 90, 0).az, 270); // turned a quarter to the left: west
  close(aimOfPhone(0, 135, 0).alt, 45); // leaned back: halfway up the sky
});

test('an iPhone finds north while it is low, and keeps it when it is lifted to the sky', () => {
  // This one started out turned 77 degrees from north. Its compass gives the bearing of its top edge.
  const read = phoneReader(),
    hold = (facing, tilt) => {
      const { top } = aimOfPhone(-facing, tilt, 0);
      return aimOf(read({ alpha: -facing + 77, beta: tilt, gamma: 0, webkitCompassHeading: top.az }));
    };
  same(hold(120, 40).az, 120); // reading the card
  for (let tilt = 40; tilt <= 150; tilt += 5) {
    const aim = hold(120, tilt);
    same(aim.az, 120);
    close(aim.alt, tilt - 90, 1e-6);
    same(aim.roll, 0);
  }
  same(hold(250, 130).az, 250); // turning around with it held up
});

test('an Android phone already knows where north is', () => {
  const aim = aimOf(phoneReader()({ alpha: 315, beta: 120, gamma: 0 }));
  same(aim.az, 45);
  close(aim.alt, 30, 1e-9);
});

test('a phone that is turned like a steering wheel says by how much, and the page on it knows', () => {
  // Upright, looking level to the north. Turned by a quarter to the left, its right edge is up, and gamma can only say so with beta at zero.
  for (const lean of [-40, -10, 0, 25, 60]) {
    // Its axes, as if somebody had turned it by `lean` clockwise while looking north and 20 degrees up.
    const [c, s] = [Math.cos((lean * Math.PI) / 180), Math.sin((lean * Math.PI) / 180)],
      [flat, up, out] = axesOf(0, 110, 0),
      right = sub(mul(flat, c), mul(up, s)),
      aim = aimOf([right, cross(out, right), out]);
    same(aim.az, 0);
    close(aim.alt, 20, 1e-9);
    same(aim.roll, lean);
  }
  // Held sideways, the page is turned as well, and then it is upright again. 90 is with the top of the phone to the left.
  const [right, up] = axesOf(0, 0, 0, 90);
  same(aimOf(axesOf(0, 90, 0)).roll, 0);
  assert.deepEqual([right, up].map(a => a.map(v => Math.round(v))), [[0, -1, 0], [1, 0, 0]]);
  const sideways = aimOf(axesOf(270, 0, -90, 90)); // top to the left, back to the horizon
  close(sideways.alt, 0, 1e-9);
  same(sideways.roll, 0);
});

test('straight up there is no bearing, and the picture still stands right', () => {
  const aim = aimOf(axesOf(30, 180, 0));
  close(aim.alt, 90, 1e-6);
  same(aim.roll, 0, 1e-6);
  // A little before and after it, what is to the right on the screen stays where it is.
  const [a, b] = [axesOf(30, 178, 0), axesOf(30, 182, 0)];
  assert.ok(len(sub(a[0], b[0])) < 1e-9);
  same(aimOf(a).az, 330);
  same(Math.abs(aimOf(b).roll), 180);
});

test('the picture follows the hand without its trembling, and stays square', () => {
  let axes = axesOf(0, 90, 0);
  const to = axesOf(320, 118, 7);
  for (let i = 0; i < 60; i++) {
    axes = nearer(axes, to, 0.18);
    for (let k = 0; k < 3; k++) close(len(axes[k]), 1, 1e-12);
    close(dot(axes[0], axes[1]), 0, 1e-12);
    close(dot(cross(axes[0], axes[1]), axes[2]), 1, 1e-12);
  }
  axes.forEach((a, k) => assert.ok(len(sub(a, to[k])) < 1e-4));
});

test('compasses do not point north, and Afar knows by how much', () => {
  // The same model, IGRF-14, as worked out by the Python program ppigrf for the start of 2026.
  const by = { Shanghai: [31.22, 121.46, -6.52], 'New York': [40.71, -74, -12.5], London: [51.5, -0.12, 1.07], 'Cape Town': [-33.92, 18.42, -26.6], Reykjavik: [64.14, -21.9, -11.29], Sydney: [-33.87, 151.21, 12.8] };
  for (const [city, [lat, lon, off]] of Object.entries(by)) close(turnedAt({ lat, lon }, Date.UTC(2026, 0, 1)), off, 0.011, city);
  // A compass in Cape Town that says north points 26.6 degrees west of it.
  same(aimOf(phoneReader(-26.6)({ alpha: 0, beta: 90, gamma: 0 })).az, 360 - 26.6);
});
