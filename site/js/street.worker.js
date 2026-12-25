// Tells the sky from the houses in a small copy of a photo, or of what a camera sees, while the page goes on. The sums are in skyline.js.
import { behindOf, fineOf, lightOf, skyIn, skyOf, skyTold } from './skyline.js';
import { lensFrom } from './street.js';

let was = null; // what the camera's last look found
/**
 * `axes` and `wide` come with what a camera sees, see oddsOf, `first` with its first look, and `turned` with a picture that it took before it was turned, see lensFrom.
 * `spot` is what somebody has pointed at in a picture, and `before` what was found in it until then: { sky, gain }.
 */
onmessage = ({ data: { id, rgba, w, h, spot, before, axes, wide, first, turned } }) => {
  if (first) was = null;
  const found = spot ? skyTold(rgba, w, h, before, spot) : axes ? skyIn(rgba, w, h, { axes, wide, was }) : skyOf(rgba, w, h),
    { sky, gain, low } = found,
    cut = fineOf(rgba, w, h, found),
    behind = behindOf(rgba, w, h, sky),
    lens = turned && lensFrom({ ...turned, is: rgba, w, h });
  if (axes) was = { sky: sky.slice(), w, h, axes, wide };
  postMessage({ id, w, h, sky, gain, low, ...lightOf(rgba, sky), cut, behind, lens }, [sky.buffer, cut.buffer, behind.buffer]);
};
