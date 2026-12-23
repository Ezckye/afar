// NASA's antenna feed, as it was on December 22, 2026 at 19:00 UTC.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseDsn, offTarget, isConnected } from '../site/js/dsn.js';
import { makeFleet, stranger, aimOf } from '../site/js/craft.js';
import { planet, earth } from '../site/js/astro.js';
import { DEG, angle, sub } from '../site/js/math.js';

const { time, links } = parseDsn(readFileSync(new URL('antennas.xml', import.meta.url), 'utf8'));
const mars = { where: ms => planet('mars', ms) };

test('the feed is read, and test signals are left out', () => {
  assert.ok(time > Date.parse('2026-12-22T19:00Z') && time < Date.parse('2026-12-22T19:01Z'));
  const soho = links.find(l => l.code === 'SOHO');
  assert.equal(soho.site, 'gdscc');
  assert.equal(soho.dish, 'DSS23');
  assert.equal(soho.down.rate, 245800);
  assert.ok(!links.some(l => l.code === 'DSN' || l.code === 'DSS'));
  assert.ok(links.every(l => ['gdscc', 'mdscc', 'cdscc'].includes(l.site)));
});

test('an antenna site nobody told us about is skipped', () => {
  const xml =
    '<station name="moon" timeUTC="1"/><dish name="DSS99" azimuthAngle="1" elevationAngle="1"><downSignal active="true" dataRate="9" spacecraft="MRO"/></dish>';
  assert.equal(parseDsn(xml).links.length, 0);
});

test('a dish talking to a Mars orbiter points at Mars', () => {
  const talking = links.filter(l => ['MRO', 'MVN', 'M01O'].includes(l.code) && l.down?.rate > 0);
  assert.ok(talking.length > 0);
  for (const l of talking) {
    assert.ok(offTarget(l, mars) < 1, `${l.dish} is ${offTarget(l, mars)}° off`);
    assert.ok(isConnected(l, mars));
    const toMars = sub(planet('mars', l.time), earth(l.time));
    assert.ok(angle(aimOf(l), toMars) * DEG < 1, 'and the direction we draw for it agrees');
  }
});

test('a dish that is still turning is not talking yet', () => {
  const l = links.find(l => ['MRO', 'MVN', 'M01O'].includes(l.code) && l.down?.rate > 0);
  assert.equal(isConnected({ ...l, az: (l.az + 40) % 360 }, mars), false);
  assert.equal(isConnected({ ...l, up: null, down: null }, mars), false);
});

test('a craft we have never heard of still gets a name and a direction', () => {
  const fleet = makeFleet({ craft: [] }, new ArrayBuffer(0)),
    link = { ...links[0], code: 'NEW1', down: { rate: 100 } },
    c = stranger(fleet, link);
  assert.equal(c.name, 'NEW1');
  assert.equal(fleet.byDsn.get('NEW1'), c);
  assert.equal(stranger(fleet, { code: 'IDLE', up: null, down: null }), null);
});
