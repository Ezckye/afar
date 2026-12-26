// Telescope photos, as ESA describes them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { photoFrom, mergePhotos, mended, photoUrl, photoPage, sizesFrom, squareUrl, squarePart } from '../site/js/photos.js';
import { photoPoint, inPhoto, photoRoll, photoCentre, squaresIn } from '../site/js/gl/tiles.js';
import { makeCamera } from '../site/js/camera.js';
import { DEG, RAD, angle, dot, sub, toSky, unit } from '../site/js/math.js';

const file = (ResourceType, w, h) => ({ ResourceType, Dimensions: [w, h] });
const record = {
  ID: 'weic0000a',
  Title: 'A <em>test</em> nebula',
  Credit: '<p>ESA/Webb, NASA &amp; CSA</p>',
  PublicationDate: '2026-12-01T10:00:00Z',
  Description:
    '<p>The first sentence is about a nebula. The second goes on for long enough to be worth having. The third is not needed, because by now the reader has understood what the picture shows, has seen that it is a nebula, and would much rather look at it than read another long sentence about it.</p>',
  Assets: [
    {
      Resources: [file('Small', 300, 200), file('Large', 6000, 4000)],
      ObservationData: {
        Spatial: {
          ReferenceValue: [83.82, -5.39],
          ReferenceDimension: [3000, 2000],
          ReferencePixel: [1500, 500],
          Scale: [-0.00002, 0.00002],
          Rotation: 12.3456,
        },
      },
    },
  ],
};

test('a record becomes a photo with a place in the sky', () => {
  const p = photoFrom(record, 'w');
  assert.equal(p.title, 'A test nebula');
  assert.equal(p.credit, 'ESA/Webb, NASA & CSA');
  assert.equal(p.date, '2026-12-01');
  assert.deepEqual([p.ra, p.dec, p.sw, p.sh, p.rot, p.rx, p.ry], [83.82, -5.39, 0.06, 0.04, 12.346, 0.5, 0.25]);
  assert.ok(p.text.startsWith('The first sentence') && !p.text.includes('third'));
});

test('a number doesn’t break its text apart, and signs are signs', () => {
  const read = (Description, more) => photoFrom({ ...record, Description, ...more }, 'h');
  assert.equal(
    read('<p>Galaxy UGC 2885 may be the largest one nearby. It is 2.5 times wider than our own &mdash; and has 10 times as many stars.</p>').text,
    'Galaxy UGC 2885 may be the largest one nearby. It is 2.5 times wider than our own — and has 10 times as many stars.',
  );
  assert.equal(read('It lies 3.5 million light-years away. Is it far? Not really!').text, 'It lies 3.5 million light-years away. Is it far? Not really!');
  assert.equal(read('No point at the end').text, 'No point at the end');
  assert.equal(read('One.</p><p>Two.').text, 'One. Two.');
  for (const Credit of ['<p>NASA &amp; ESA</p><p>Acknowledgement: A. B.</p>', 'NASA &amp; ESAAcknowledgement: A. B.', 'NASA &amp; ESA. Acknowledgement: A. B.', 'NASA &#38; ESA.Acknowledgement: A. B.'])
    assert.equal(read('', { Credit }).credit, 'NASA & ESA. Acknowledgement: A. B.');
  // What older texts have left.
  const old = text => mended({ title: 'A &ldquo;V&rdquo;', credit: 'ESA', text }).text;
  assert.equal(old('It may be the largest one in the local universe.5 times wider than our Milky Way. It is far.'), 'It may be the largest one in the local universe.');
  assert.equal(old('4 billion years after the Big Bang. It was young.'), 'It was young.');
  assert.equal(old('5+3745.'), '');
  assert.equal(old('30 Doradus is the brightest region.'), '30 Doradus is the brightest region.');
  assert.equal(mended({ title: 'A &ldquo;V&rdquo;', credit: 'ESA', text: '' }).title, 'A “V”');
});

test('videos are skipped, and nonsense coordinates are not trusted', () => {
  assert.equal(photoFrom({ ...record, Assets: [{ Resources: [file('Video', 1, 1)] }] }, 'w'), null);
  const wild = structuredClone(record);
  wild.Assets[0].ObservationData.Spatial.ReferenceValue = [83, 300];
  assert.equal(photoFrom(wild, 'w').ra, undefined);
});

test('new photos join the list once, newest first', () => {
  const p = photoFrom(record, 'w'),
    older = { ...p, id: 'old', date: '2026-01-01' },
    lost = { ...p, id: 'lost', date: '2020-01-01', ra: undefined },
    list = mergePhotos([older, lost, { ...p, title: 'Before' }], [p, null], Date.parse('2026-12-23'));
  assert.deepEqual(
    list.map(x => x.id),
    ['weic0000a', 'old'],
  );
  assert.equal(list[0].title, 'A test nebula');
});

test('odd names cannot escape from an address', () => {
  const p = { tel: 'h', id: '"><b>' };
  assert.ok(!/["<>]/.test(photoUrl(p, 'screen') + photoPage(p)));
});

const cliffs = { tel: 'w', id: 'weic2205a', w: 14575, h: 8441, ra: 159.212619, dec: -58.620018, sw: 0.1214632, sh: 0.0703445, rot: -102.985, rx: 0.5008, ry: 0.4966 },
  plan = (w, h, n) => `<IMAGE_PROPERTIES WIDTH="${w}" HEIGHT="${h}" NUMTILES="${n}" NUMIMAGES="1" VERSION="1.8" TILESIZE="256" />`;

test('a big photo is cut into squares, and each has its own address', () => {
  const sizes = sizesFrom(plan(14575, 8441, 2566), cliffs),
    full = sizes.at(-1);
  assert.deepEqual([sizes.length, sizes[0].w, sizes[0].h, full.w, full.h, full.across, full.down], [7, 227, 131, 14575, 8441, 57, 33]);
  assert.equal(squareUrl(cliffs, sizes, 0, 0, 0), 'https://cdn.esawebb.org/archives/images/zoomable/weic2205a/TileGroup0/0-0-0.jpg');
  assert.match(squareUrl(cliffs, sizes, 6, 56, 32), /TileGroup10\/6-56-32\.jpg$/); // the last of 2,566, in groups of 256
  const [left, top, wide, high] = squarePart(full, 56, 32);
  assert.ok(Math.abs(left + wide - 1) < 1e-12 && Math.abs(top + high - 1) < 1e-12, 'the last square ends where the picture does');
});

test('odd sizes are halved the way the count says', () => {
  const p = { ...cliffs, w: 2049, h: 1025 };
  assert.deepEqual(sizesFrom(plan(2049, 1025, 45 + 8 + 2 + 1), p).map(s => s.across), [1, 2, 4, 9]); // rounded down: 1024, 512 and 256 wide
  assert.deepEqual(sizesFrom(plan(2049, 1025, 45 + 15 + 6 + 2 + 1), p).map(s => s.across), [1, 2, 3, 5, 9]); // rounded up
  assert.equal(sizesFrom(plan(2049, 1025, 60), p), null, 'a count that fits neither');
});

test('a plan for another picture, or no plan at all, is not used', () => {
  assert.equal(sizesFrom(plan(8441, 14575, 2566), cliffs), null);
  assert.equal(sizesFrom('<html>Not found</html>', cliffs), null);
});

test('a direction finds its spot in the photo', () => {
  for (const [u, v] of [[0, 0], [1, 0.2], [0.37, 0.91]]) {
    const back = inPhoto(cliffs, photoPoint(cliffs, u, v));
    assert.ok(Math.hypot(back[0] - u, back[1] - v) < 1e-7);
  }
});

test('only the squares on the screen are fetched, and beside a line only those left of it', () => {
  const sizes = sizesFrom(plan(14575, 8441, 2566), cliffs),
    camera = makeCamera(() => [0, 0, 0], () => null),
    zoom = 1 / Math.tan((0.024 * RAD) / 2), // a third of the photo is in view
    view = { uLens: [zoom / 1.6, zoom], uShift: [-0.3, 0.1] };
  camera.go({ mode: 'sky', ...toSky(photoPoint(cliffs, 0.4, 0.45)), fov: 0.024, roll: photoRoll(cliffs) + 20 }, { seconds: 0, ms: 0 });
  const eye = camera.pose(0),
    onScreen = (u, v) => {
      const d = photoPoint(cliffs, u, v),
        ahead = dot(d, eye.fwd);
      return [(dot(d, eye.right) / ahead) * view.uLens[0] + view.uShift[0], (dot(d, eye.up) / ahead) * view.uLens[1] + view.uShift[1]];
    };
  for (const until of [1, 0, -0.7]) {
    const got = squaresIn(cliffs, sizes, 5, view, eye, until).map(s => s.key),
      size = sizes[5],
      need = [];
    for (let y = 0; y < size.down; y++)
      for (let x = 0; x < size.across; x++) {
        const [left, top, wide, high] = squarePart(size, x, y),
          seen = Array.from({ length: 121 }, (_, i) => onScreen(left + ((i % 11) / 10) * wide, top + (Math.floor(i / 11) / 10) * high)).some(([a, b]) => a > -1 && a < until && Math.abs(b) < 1);
        if (seen) need.push(`photo/wweic2205a/5/${x}/${y}`);
      }
    assert.ok(need.length > 5, `${need.length} squares are too few for a test`);
    assert.deepEqual(need.filter(key => !got.includes(key)), [], `squares are missing up to ${until}`);
    assert.ok(got.length < need.length * 1.1, `${got.length} squares for ${need.length}`);
  }
});

test('an open photo is upright, and the sky follows the finger', () => {
  const camera = makeCamera(() => [0, 0, 0], () => null);
  camera.go({ mode: 'sky', ...toSky(photoCentre(cliffs)), fov: 0.1, roll: photoRoll(cliffs) }, { seconds: 0, ms: 0 });
  const p = camera.pose(0),
    up = unit(sub(photoPoint(cliffs, 0.5, 0), photoPoint(cliffs, 0.5, 1))),
    right = unit(sub(photoPoint(cliffs, 1, 0.5), photoPoint(cliffs, 0, 0.5)));
  assert.ok(dot(up, p.up) > 0.99999 && dot(right, p.right) > 0.99999);
  // Drag 90 pixels to the right and 45 down in a picture 900 high: what was in the middle moves with the finger.
  camera.drag(90, 45, 900);
  const after = camera.pose(0),
    middle = photoCentre(cliffs);
  assert.ok(Math.abs(dot(middle, after.right) * DEG - 0.01) < 1e-4 && Math.abs(dot(middle, after.up) * DEG + 0.005) < 1e-4);
  // Step back far enough and north is up again.
  camera.zoom(600, { fov: [0.004, 85] });
  const wide = camera.pose(0);
  assert.ok(angle(wide.up, [0, 0, 1]) * DEG < 90 && Math.abs(dot(wide.right, [0, 0, 1])) < 1e-9);
});
