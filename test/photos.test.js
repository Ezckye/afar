// Telescope photos, as ESA describes them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { photoFrom, mergePhotos, photoUrl, photoPage } from '../site/js/photos.js';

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
