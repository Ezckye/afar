#!/usr/bin/env python3
"""Makes the pictures the worlds wear: color, relief, where there is water, and Saturn's rings. Run it once; the results are
committed.

    pip install opencv-python numpy
    python3 -I tools/make-worlds.py <folder with the downloads below> [names]

  lroc_color_poles_8k.jpg   NASA SVS 4720, CGI Moon Kit: the Moon's color, from LROC (public domain)
  ldem_16.tif               NASA SVS 4720, CGI Moon Kit: the Moon's heights in km, from LOLA (public domain)
  sss/                      https://www.solarsystemscope.com/textures (CC BY 4.0): 8k_mars, 4k_venus_atmosphere, 2k_uranus,
                            2k_neptune, 8k_saturn_ring_alpha, 8k_earth_normal_map, 8k_earth_specular_map
  celestia/                 https://github.com/CelestiaProject/CelestiaContent, textures/hires: mars, mercury, mars-normal and
                            mercury-normal (GPL-2.0-or-later), jupiter and saturn (CC BY 3.0), and most of the moons in MOONS
                            below. Umbriel, Titania and Oberon are in textures/medres
  moons/                    https://github.com/cosmoscout/cosmoscout-vr, plugins/csp-simple-bodies/textures: pluto (NASA PIA11707, from
                            New Horizons), phobos, deimos, miranda and charon (CC0)

Every map runs from longitude -180 to 180 and from north to south. Colors are meant to be what a person would see. Popular maps
of Mars, Uranus and Neptune are not: they were made to look striking.
"""
import os, sys
import cv2, numpy as np

SRC, ONLY = sys.argv[1], sys.argv[2:]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'art')
WIDE, SMALL = 4096, 2048


def load(name, width=WIDE):
    """A picture as red, green and blue, from 0 to 1."""
    image = cv2.imread(os.path.join(SRC, name))
    if image is None:
        sys.exit(f'{name} is missing from {SRC}')
    return fit(image[..., ::-1].astype(np.float32) / 255, width)


def fit(image, width):
    if image.shape[1] == width:
        return image
    shrink = image.shape[1] > width
    return cv2.resize(image, (width, width * image.shape[0] // image.shape[1]), interpolation=cv2.INTER_AREA if shrink else cv2.INTER_CUBIC)


def save(name, image, quality=82):
    """Writes a picture whose values run from 0 to 1."""
    image = np.clip(image * 255 + 0.5, 0, 255).astype(np.uint8)
    path = os.path.join(OUT, name + '.webp')
    cv2.imwrite(path, image[..., ::-1] if image.ndim == 3 else image, [cv2.IMWRITE_WEBP_QUALITY, quality])
    print(f'{name:16s} {image.shape[1]} x {image.shape[0]}  {os.path.getsize(path) // 1024} KB')


def even(image):
    """Toward the poles the map's dots cover thinner and thinner slivers of ground, and anything that differs from one sliver to
    the next looks combed on a ball. This blurs each row sideways until its dots cover as much ground across as they do down."""
    h, w = image.shape[:2]
    rows = image.reshape(h, w, -1)
    wide = 1 / np.maximum(np.cos((0.5 - (np.arange(h) + 0.5) / h) * np.pi), 8 / w)  # how many dots fit in one square of ground
    size = 0.45 * np.sqrt(wide**2 - 1)
    keep = np.exp(-2 * (np.pi * np.arange(w // 2 + 1)[None] / w * size[:, None]) ** 2)[..., None]
    return np.fft.irfft(np.fft.rfft(rows, axis=1) * keep, w, axis=1).reshape(image.shape).astype(np.float32)


def one(name, image, quality):
    save(name, even(image), quality)


def both(name, image, quality=82):
    """Once for large screens and once for small ones."""
    image = even(image)
    save(name + '-4k', image, quality)
    save(name, fit(image, SMALL), quality + 2)


linear = lambda image: np.clip(image, 0, 1) ** 2.2
screen = lambda light: np.clip(light, 0, 1) ** (1 / 2.2)
gray = lambda image: image @ np.float32([0.2126, 0.7152, 0.0722])
blur = lambda image, size: cv2.GaussianBlur(cv2.copyMakeBorder(image, 0, 0, 200, 200, cv2.BORDER_WRAP), (0, 0), size)[:, 200:-200]
middle = lambda image: image[image.shape[0] // 5 : -image.shape[0] // 5]  # leaves out the stretched poles


def richer(light, by):
    """Moves colors away from gray."""
    level = gray(light)[..., None]
    return np.maximum(level + (light - level) * by, 0)


def contrast(light, by):
    """Pushes light and dark apart, or together, around the middle. Colors stay as they are."""
    level = np.maximum(gray(light), 1e-4)
    mean = np.exp(np.log(middle(level)).mean())
    return light * ((level / mean) ** (by - 1))[..., None]


def shade(name, mean, width=WIDE):
    """Only the light and dark of a picture, as bright as `mean` on average."""
    level = gray(linear(load(name, width)))[..., None]
    return np.repeat(level / middle(level).mean() * mean, 3, axis=-1)


def pale(light, vivid=1, soft=9):
    """
    A map without its average color, which LOOK in site/js/scene/looks.js puts back. WebP rounds colors off roughly, and close up that
    shows as pink and green patches. So the differences in color are blurred here, because eyes don't see fine detail in color, and
    then made `vivid` times as strong, which the page undoes.
    """
    level = gray(light)[..., None]
    average = middle(light).reshape(-1, 3).mean(0) / middle(level).mean()
    own = blur(light, soft) / np.maximum(blur(gray(light), soft), 1e-4)[..., None] / average
    own /= gray(own)[..., None]
    print('average color', np.round(average, 3).tolist())
    return level * np.maximum(1 + (own - 1) * vivid, 0)


# --- Color ----------------------------------------------------------------------------------------------------------------


def moon():
    both('moon', screen(pale(linear(load('lroc_color_poles_8k.jpg')), 4)), 90)


def mars():
    """The detail of one map in the natural colors of another: butterscotch, not tomato."""
    sharp, true = load('sss/8k_mars.jpg'), load('celestia/mars.jpg')
    terms = lambda c: np.stack([np.ones_like(c[..., 0]), *(c[..., i] for i in range(3)), *(c[..., i] * c[..., j] for i in range(3) for j in range(i, 3))], -1)
    a, b = (middle(fit(m, 1024)).reshape(-1, 3) for m in (sharp, true))
    how, *_ = np.linalg.lstsq(terms(a), b, rcond=None)  # the color that belongs to each color
    out = contrast(linear(terms(sharp) @ how.astype(np.float32)), 1.5) * 1.75
    ice = np.clip((sharp[..., 2] - 0.42) / 0.3, 0, 1)[..., None]  # the rule above never saw anything white
    out = out + (np.float32([0.80, 0.77, 0.72]) * linear(sharp[..., 1:2]) ** 0.4 - out) * ice
    both('mars', screen(pale(out) * 0.6), 88)  # leaves room for the ice, which is much bluer than the rest


def mercury():
    both('mercury', screen(contrast(shade('celestia/mercury.jpg', 0.2535), 2)), 86)


def venus():
    """To the eye Venus is almost blank and almost white. Its streaks belong to ultraviolet photographs, so only a trace stays."""
    one('venus', screen(contrast(shade('sss/4k_venus_atmosphere.jpg', 0.7138, SMALL), 0.4)), 90)


def jupiter():
    both('jupiter', screen(richer(contrast(linear(load('celestia/jupiter.jpg')), 2), 1.35) * 0.9), 84)


def saturn():
    one('saturn', screen(richer(contrast(linear(load('celestia/saturn.jpg', SMALL)), 1.5), 1.2) * 0.92), 88)


def uranus():
    one('uranus', screen(contrast(shade('sss/2k_uranus.jpg', 0.6242, 1024), 0.7)), 94)


def neptune():
    """Not much bluer than Uranus. The famous deep blue came from stretching the contrast of Voyager's pictures."""
    one('neptune', screen(contrast(shade('sss/2k_neptune.jpg', 0.5519, SMALL), 0.25)), 94)


def pluto():
    """The map has longitude 180 in the middle, and its colors were strengthened to tell kinds of ground apart."""
    light = np.roll(linear(load('moons/pluto.jpg')), WIDE // 2, axis=1)
    plain = gray(light)[..., None]
    out = plain + (light - plain) * 0.55
    both('pluto', screen(contrast(out, 0.8) * np.float32([1.35, 1.28, 1.19])))


# --- Moons of other planets -------------------------------------------------------------------------------------------------

# The map, how much to push light and dark apart, how strongly to store the differences in color (0 for a gray map) and how far to blur
# them, how bright to show it from 0 to 1, and its average color, if the one of the map is not right.
MOONS = dict(
    phobos=('moons/phobos.jpg', 1, 0, 0, 0.17, (1.05, 0.99, 0.93)),
    deimos=('moons/deimos.jpg', 1, 0, 0, 0.18, (1.07, 0.98, 0.9)),
    io=('celestia/io.png', 1.25, 1.2, 1.5, 0.6),
    europa=('celestia/europa.jpg', 1.6, 1.5, 3, 0.7, (1.07, 1, 0.84)),
    ganymede=('celestia/ganymede.jpg', 1.3, 3, 7, 0.44, (1.07, 0.99, 0.87)),
    callisto=('celestia/callisto.jpg', 1.3, 2.5, 7, 0.31, (1.09, 0.985, 0.83)),
    mimas=('celestia/mimas.jpg', 1.3, 4, 9, 0.6),
    enceladus=('celestia/enceladus.jpg', 1.6, 4, 9, 0.82),
    tethys=('celestia/tethys.jpg', 1.3, 4, 9, 0.72),
    dione=('celestia/dione.jpg', 1.1, 4, 9, 0.6),
    rhea=('celestia/rhea.jpg', 1.4, 4, 9, 0.56),
    titan=('celestia/titan.png', 1.5, 1.5, 3, 0.3),
    iapetus=('celestia/iapetus.jpg', 1.1, 3, 9, 0.3),
    miranda=('moons/miranda.jpg', 0.8, 0, 0, 0.46, (1, 1, 1)),
    ariel=('celestia/ariel.jpg', 1.6, 0, 0, 0.55, (1.01, 1, 0.98)),
    umbriel=('celestia/umbriel.jpg', 1.5, 0, 0, 0.27, (1.01, 1, 0.98)),
    titania=('celestia/titania.jpg', 1.5, 0, 0, 0.4, (1.03, 1, 0.97)),
    oberon=('celestia/oberon.jpg', 1.5, 0, 0, 0.36, (1.03, 1, 0.96)),
    triton=('celestia/triton.jpg', 1.2, 1.5, 4, 0.62, (1.03, 0.99, 0.95)),
    charon=('moons/charon.jpg', 0.8, 4, 9, 0.36, (1.02, 1, 0.97)),
)
HALF_SEEN = {'miranda', 'ariel', 'umbriel', 'titania', 'oberon', 'triton', 'charon'}  # the rest was in the dark when the only craft flew by
UPSIDE_DOWN = {'ariel', 'umbriel', 'titania', 'oberon', 'triton'}  # Celestia puts north where these turn counterclockwise


def seen(level):
    """1 where a map has something on it, fading to 0 where it was left blank."""
    h, w = level.shape
    wide = cv2.copyMakeBorder(np.round(level * 255), 0, 0, w // 4, w // 4, cv2.BORDER_WRAP)
    counts = np.bincount(wide.astype(int).ravel())
    if counts.max() > wide.size / 4:  # blank parts are one even gray
        flat = cv2.blur((np.abs(wide - counts.argmax()) <= 1).astype(np.float32), (13, 13)) > 0.9
    else:  # or grow lighter and darker very evenly
        flat = np.sqrt(np.maximum(cv2.blur((wide - cv2.blur(wide, (9, 9))) ** 2, (15, 15)), 0)) < 0.9
    _, labels, stats, _ = cv2.connectedComponentsWithStats(flat.astype(np.uint8))
    blank = labels == 1 + stats[1:, cv2.CC_STAT_AREA].argmax()
    blank = cv2.dilate(blank.astype(np.uint8), np.ones((17, 17), np.uint8))
    far = np.clip(cv2.distanceTransform(1 - blank, cv2.DIST_L2, 5) / (w / 80), 0, 1)[:, w // 4 : -(w // 4)]
    return (far * far * (3 - 2 * far))[..., None]


def patched(light):
    """Miranda's map has one small diamond in it that nothing was drawn in. This fills it from around its edge."""
    left, top, size = 3560, 1110, 110
    part = (screen(light[top : top + size, left : left + size]) * 255).astype(np.uint8)
    hole = cv2.dilate((part.max(2) < 4).astype(np.uint8), np.ones((5, 5), np.uint8))
    _, labels, stats, _ = cv2.connectedComponentsWithStats(hole)
    at = labels[(1147 + 1183) // 2 - top, (3597 + 3617) // 2 - left]
    assert at and stats[at, cv2.CC_STAT_AREA] < 900, 'the hole has moved'
    light = light.copy()
    light[top : top + size, left : left + size] = linear(cv2.inpaint(part, (labels == at).astype(np.uint8), 7, cv2.INPAINT_TELEA) / np.float32(255))
    return light


def calmer(light):
    """Where every picture was taken from far away, sharpening them has left strong dark and light blotches. This takes those down."""
    level = gray(light)
    broad = blur(level, 2.5)
    fine, rough = (np.sqrt(blur(part**2, 40)) for part in (level - broad, broad - blur(level, 40)))
    sharp = np.clip((fine / np.maximum(rough, 1e-3) - 0.12) / 0.12, 0, 1)[..., None]
    ground = blur(light, 60)
    return ground + (light - ground) * (0.4 + 0.6 * sharp * sharp * (3 - 2 * sharp))


def moons():
    for name, (file, push, vivid, soft, bright, *tint) in MOONS.items():
        if len(ONLY) and name not in ONLY and 'moons' not in ONLY:
            continue
        size = cv2.imread(os.path.join(SRC, file)).shape[1]
        light = linear(load(file, WIDE if size > SMALL else SMALL))
        if name in UPSIDE_DOWN:
            light = light[::-1, ::-1].copy()
        if name == 'charon':  # its north pole is red with tar that was made out of gas from Pluto. The map is gray
            h = len(light)
            north = np.clip((90 - 180 * np.arange(h) / h - 52) / 22, 0, 1)[:, None, None]
            light = light * (1 + north * np.float32([0.2, -0.03, -0.16]))
        there = seen(screen(gray(light))) if name in HALF_SEEN else 1
        if name == 'miranda':
            light = patched(light)
        if name in ('miranda', 'charon'):
            light = calmer(light)
        light = contrast(light, push)
        average = (middle(light * there).reshape(-1, 3).mean(0) / np.mean(middle(np.broadcast_to(there, light.shape[:2] + (1,)))))
        light = average + (light - average) * there
        color = average / gray(average)
        store = pale(light, vivid, soft) if vivid else gray(light)[..., None]
        store = store * (0.92 / np.percentile(gray(np.repeat(store, 3, -1) if store.shape[-1] == 1 else store), 99.8))
        exposure = bright / middle(gray(store) if store.shape[-1] == 3 else store[..., 0]).mean()
        shown = np.float32(tint[0]) if tint else color
        shown = shown / gray(shown)
        image = screen(store if vivid else store[..., 0])
        both(name, image, 84) if size > SMALL else one(name, image, 88)
        gain, plain = ([round(float(v), 3) for v in shown * by] for by in (exposure, bright))
        print(f"  {name}: {{ gain: {gain}{f', vivid: {round(1 / vivid, 3)}' if vivid else ''}, plain: {plain} }},")


# --- Relief: how steeply the ground climbs toward the east (upper half) and toward the north (lower half). Mid-gray is flat ----


def relief(name, east, north, steepest, large='-4k', small=''):
    halves = np.vstack([even(fit(east, WIDE)), even(fit(north, WIDE))])
    save(name + '-relief' + large, 0.5 + 0.5 * halves / steepest, 78)
    save(name + '-relief' + small, 0.5 + 0.5 * fit(halves, SMALL) / steepest, 82)


def from_heights(name, radius):
    """Slopes from a map of heights. Both are in the same unit."""
    heights = cv2.imread(os.path.join(SRC, name), cv2.IMREAD_UNCHANGED).astype(np.float32)
    h, w = heights.shape
    heights = even(heights)
    lat = np.radians(90 - (np.arange(h, dtype=np.float32) + 0.5) * 180 / h)[:, None]
    along, down = 2 * np.pi * radius / w * np.maximum(np.cos(lat), 0.002), np.pi * radius / h
    east = (np.roll(heights, -1, 1) - np.roll(heights, 1, 1)) / (2 * along)
    north = np.zeros_like(heights)
    north[1:-1] = (heights[:-2] - heights[2:]) / (2 * down)
    return east, north


def from_normals(name):
    """Slopes from a normal map, where red leans west as the ground climbs east, and green leans north as it climbs north."""
    image = load(name)
    smooth = cv2.GaussianBlur(image, (0, 0), 0.7)  # they come in steps of half a degree; this hides the steps
    return 128 / 255 - smooth[..., 0], smooth[..., 1] - 128 / 255


def moon_relief():
    relief('moon', *from_heights('ldem_16.tif', 1737.4), 0.5)


def mars_relief():
    relief('mars', *(2 * s for s in from_normals('celestia/mars-normal.png')), 0.25)


def mercury_relief():
    relief('mercury', *(2 * s for s in from_normals('celestia/mercury-normal.png')), 0.25)


def earth_relief():
    relief('earth', *(2 * s for s in from_normals('sss/8k_earth_normal_map.tif')), 0.25, '', '-2k')  # named like Earth's other pictures


# --- Water and rings ------------------------------------------------------------------------------------------------------


def sea():
    """White where there is water."""
    water = load('sss/8k_earth_specular_map.tif')[..., 0]
    save('sea', water, 60)
    save('sea-2k', fit(water, SMALL), 70)


def ring():
    """A cut through Saturn's rings, from 1.24 to 2.27 times the planet's radius."""
    image = cv2.imread(os.path.join(SRC, 'sss/8k_saturn_ring_alpha.png'), cv2.IMREAD_UNCHANGED)
    cut = image.astype(np.float32).mean(axis=0)[None]
    cut = cv2.resize(cut, (WIDE, 1), interpolation=cv2.INTER_AREA)
    path = os.path.join(OUT, 'ring.webp')
    cv2.imwrite(path, np.repeat(np.clip(cut + 0.5, 0, 255).astype(np.uint8), 4, axis=0), [cv2.IMWRITE_WEBP_QUALITY, 101])  # over 100: nothing lost
    print('ring', os.path.getsize(path) // 1024, 'KB')


for make in (moon, mars, mercury, venus, jupiter, saturn, uranus, neptune, pluto, moons, moon_relief, mars_relief, mercury_relief, earth_relief, sea, ring):
    if not ONLY or make.__name__ in ONLY or make is moons and set(MOONS) & set(ONLY):
        make()
