// A picture of a real place, where the land is otherwise drawn. What there is of it is chosen in app/street.js, where it stands and how it is lit is worked out in ../street.js,
// and gl/street.js draws it.
import { streets } from '../gl/street.js';
import { clamp, dot, mul } from '../math.js';
import { spotOn, turnOf } from '../street.js';

const FADES = 0.7; // seconds until it has taken the place of the land

export function streetLayer(studio) {
  const { gl } = studio;
  let paint = null;
  const layer = {
    gl,
    /**
     * The picture: { all, picture, cut, behind, pose, wide, map, was, since }, or null for none. `all` is there for one that goes all the way around: { west, down, sky }. Others have
     * a `pose`: { az, alt, roll, wide, known }, or only `wide` if they always look the way the camera does. `known` says whether that `az` is where it really looks. `cut` finds the sky in it, `behind` has the color of that sky everywhere, and `map` says
     * roughly what is sky, for whatever has a name: { w, h, sky }. While a camera moves, those three are a little late, so `then` is the pose that it had when they were made. `fill` is there if it fills the screen. `was` is how
     * high the Sun stood when it was taken, or null if that was at night, and `lit` how light its houses are. `before` is called with it before every frame. See ../street.js.
     */
    show: null,
    /** Whether it stands there by now. */
    get whole() {
      return !!layer.show && layer.show.gone >= 1;
    },
    get busy() {
      return !!layer.show && (!layer.whole || !!layer.show.before);
    },
    prepare(f) {
      f.street = null;
      const { show } = layer;
      if (!show || f.ground <= 0 || f.watch || f.through) return;
      show.before?.(show);
      if (!show.all && !show.pose && !show.wide) return; // the camera has not begun
      show.since ??= f.seconds;
      show.gone = f.calm ? 1 : clamp((f.seconds - show.since) / FADES);
      f.street = { show, far: show.gone, hides: null };
    },
    /** Now that it is known where up is. */
    stand(f, here) {
      const { show } = f.street,
        { east, north, up } = here,
        turn = show.all ? [east, north, up] : show.pose ? turnOf(show.pose, here) : [f.right, f.up, mul(f.fwd, -1)],
        then = show.then ? turnOf(show.then, here) : turn;
      Object.assign(f.street, {
        turn,
        then,
        wide: show.all ? [0, 0, 0] : [...(show.pose?.wide ?? show.wide), show.fill ? 0.003 : 0.05],
        hides(dir) {
          const { map } = show;
          if (!map || f.street.far < 0.5) return false;
          const at = spotOn([0, 1, 2].map(i => dot(then[i], dir)), show);
          return !!at && !map.sky[Math.min(map.h - 1, Math.floor(at[1] * map.h)) * map.w + Math.min(map.w - 1, Math.floor(at[0] * map.w))];
        },
      });
    },
    draw(f, here) {
      const { show, far, turn, then, wide } = f.street,
        { tint = [1, 1, 1], gray = 0, keep = 1 } = f.street.light ?? {},
        { west = 0, down = 180, sky = 0 } = show.all ?? {};
      paint ??= streets(gl);
      paint({
        ...f.view,
        uTurn: turn,
        uThen: then,
        uWide: wide,
        uRound: [west / 360, down / 180, sky / 180, 0],
        uUp: here.up,
        uTint: tint,
        uGray: gray,
        uKeep: keep,
        uKnown: show.cut ? 1 : 0,
        uFade: f.ground * far,
        uPicture: show.picture,
        uCut: show.cut ?? show.picture,
        uBehind: show.behind ?? show.picture,
      });
    },
  };
  return layer;
}
