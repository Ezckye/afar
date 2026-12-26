// The way of a visit through the pages: what the back button leads to.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { asFarAsItGoes, makeTrail } from '../site/js/trail.js';

/** A history that works like the browser's: entries, and a place among them. `arrived` is called as `hashchange` is. */
function browser(start = '', state = null) {
  const entries = [{ state, address: start }];
  let at = 0;
  const go = by => {
    if (!entries[at + by]) return 'out of here';
    const from = entries[at].address;
    at += by;
    if (entries[at].address !== from) h.arrived?.(entries[at].address);
  };
  const bare = address => address.replace(/^#/, ''),
    h = {
      get state() {
        return entries[at].state;
      },
      pushState(state, _, address) {
        entries.length = ++at;
        entries.push({ state, address: bare(address) });
      },
      replaceState(state, _, address) {
        entries[at] = { state, address: address === undefined ? entries[at].address : bare(address) };
      },
      back: () => (h.asked = true), // comes a little later, as in a browser
      later: () => h.asked && ((h.asked = false), go(-1)),
      press: go,
      typed(address) {
        entries.length = ++at;
        entries.push({ state: null, address });
        h.arrived?.(address);
      },
      all: () => entries.map(e => e.address),
      at: () => at,
    };
  return h;
}

test('what the visitor opens gets an entry, and what the page does by itself does not', () => {
  const h = browser(),
    t = makeTrail(h, '');
  t.show('now'); // as when an address is opened in two steps
  assert.deepEqual(h.all(), ['now']);
  t.ask();
  t.show('planets');
  t.show('planets/trappist-1/e'); // the list has come
  assert.deepEqual(h.all(), ['now', 'planets/trappist-1/e']);
  t.ask();
  t.show('planets/trappist-1/e'); // turning the picture opens nothing
  t.show('sky');
  assert.deepEqual(h.all(), ['now', 'planets/trappist-1/e', 'sky']);
});

test('the back button leads to the page before, and forward again', () => {
  const h = browser(),
    t = makeTrail(h, ''),
    opened = [];
  h.arrived = address => assert.equal(t.arrive(address), false, address) ?? opened.push(address);
  for (const page of ['holes', 'hole/m87', 'hole/m87/fall']) {
    t.ask();
    t.show(page);
  }
  h.press(-1);
  t.show('hole/m87'); // the page writes what it shows, as always
  h.press(-1);
  h.press(-1);
  h.press(1);
  assert.deepEqual(opened, ['hole/m87', 'holes', '', 'holes']);
  assert.deepEqual([h.all(), h.state], [['', 'holes', 'hole/m87', 'hole/m87/fall'], { step: 1 }]);
  t.ask();
  t.show('stars'); // from here on it is another way
  assert.deepEqual(h.all(), ['', 'holes', 'stars']);
  assert.equal(h.press(1), 'out of here');
});

test('whoever closes a page returns to the entry below it, and nothing opens again', () => {
  const h = browser('holes'),
    t = makeTrail(h, 'holes'),
    sent = [];
  h.arrived = address => sent.push([address, t.arrive(address)]);
  t.ask();
  t.show('explore');
  t.ask();
  t.show('holes');
  t.show('holes', true); // both the page and the box that closes say so
  h.later();
  assert.deepEqual(sent, [['holes', true]]);
  assert.deepEqual([h.all(), h.at()], [['holes', 'explore'], 0]);
  h.press(1); // forward opens it again
  assert.deepEqual(sent.at(-1), ['explore', false]);
  // A phone may close it without a finger having touched the page.
  t.show('holes', true);
  h.later();
  assert.deepEqual([sent.at(-1), h.at()], [['holes', true], 0]);
});

test('something that opens on the way back is not lost', () => {
  const h = browser('holes'),
    t = makeTrail(h, 'holes');
  h.arrived = address => t.arrive(address) && t.show('hole/m87');
  t.ask();
  t.show('explore');
  t.ask();
  t.show('holes');
  t.show('hole/m87'); // too early: we are still on the way
  h.later();
  assert.deepEqual([h.all(), h.at()], [['hole/m87', 'explore'], 0]);
});

test('typed addresses and pages that were loaded again', () => {
  const h = browser('sky', { step: 4 }),
    t = makeTrail(h, 'sky'); // this is the fifth entry, though we know only this one
  h.arrived = address => assert.equal(t.arrive(address), false);
  t.ask();
  t.show('holes');
  assert.deepEqual([h.state, h.all()], [{ step: 5 }, ['sky', 'holes']]);
  h.typed('stars');
  assert.deepEqual(h.state, { step: 6 });
  t.ask();
  t.show('holes'); // the page before, so we go back there
  h.arrived = address => assert.equal(t.arrive(address), true);
  h.later();
  assert.equal(h.state.step, 5);
});

test('a link with a wrong end opens the page that its beginning asks for', () => {
  const pages = ['sun-off', 'sun-off/outside', 'photo/h/heic0506a'],
    asked = [],
    open = part => (asked.push(part), pages.includes(part));
  assert.equal(asFarAsItGoes('sun-off/outside', open), 'sun-off/outside');
  assert.deepEqual(asked.splice(0), ['sun-off/outside'], 'what is right is opened once, and as it stands');
  assert.equal(asFarAsItGoes('sun-off/outside/3km', open), 'sun-off/outside');
  assert.equal(asFarAsItGoes('sun-off/3km/zzz', open), 'sun-off');
  assert.deepEqual(asked.splice(0), ['sun-off/outside/3km', 'sun-off/outside', 'sun-off/3km/zzz', 'sun-off/3km', 'sun-off']);
  assert.equal(asFarAsItGoes('sun-off/', open), 'sun-off');
  for (const none of ['', 'zzz', 'photo', 'photo/h', '/', '/sun-off']) assert.equal(asFarAsItGoes(none, open), '');
});

test('every page says null to a part of an address that it can’t read, or nothing at all would open', async () => {
  const share = readFileSync(new URL('../site/js/app/share.js', import.meta.url), 'utf8');
  let readers = 0;
  for (const [, names, from] of share.matchAll(/^import \{ ([^}]+) \} from '\.\.\/([a-z]+\.js)';/gm))
    for (const name of names.split(', ').filter(n => /^read[A-Z]/.test(n))) {
      const { [name]: read } = await import(`../site/js/${from}`);
      // One word may also be the name of a star. Only the map knows which there are, so that page looks it up and opens without it if there is none.
      for (const no of name === 'readSpotted' ? ['zzz/3km', 'feb-30', '-'] : ['zzz', 'zzz/3km', '5parsec']) assert.equal(read(no), null, `${name}('${no}')`);
      assert.ok(read(''), name);
      readers++;
    }
  assert.ok(readers >= 12, `only ${readers} found`);
});
