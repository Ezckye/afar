// Photographs of the whole Earth, one for every day, from satellites that circle over the poles. They take it in strips, and pass over
// every place in the early afternoon. NASA serves them as one picture, or cut into tiles.
const GIBS = 'https://gibs.earthdata.nasa.gov';

/** NASA's names for them, the best first, and since when there is one of every day. */
const SINCE = [
  ['VIIRS_NOAA20_CorrectedReflectance_TrueColor', '2018-01-05'],
  ['VIIRS_SNPP_CorrectedReflectance_TrueColor', '2015-11-24'],
  ['MODIS_Aqua_CorrectedReflectance_TrueColor', '2002-07-04'],
];
/** The photographs of a day such as '2024-10-07', the best first, each by the name that the others here take. */
export const photosOf = date => SINCE.filter(([, since]) => date >= since).map(([layer]) => `${layer}/default/${date}`);
/** The part of it between these degrees west, south, east and north, in one picture, so many pixels wide. */
export function partOf(photo, [west, south, east, north], wide) {
  const [layer, , date] = photo.split('/'),
    high = Math.round((wide * (north - south)) / (east - west));
  return `${GIBS}/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&SRS=EPSG:4326&BBOX=${west},${south},${east},${north}&WIDTH=${wide}&HEIGHT=${high}&FORMAT=image/jpeg&LAYERS=${layer}&TIME=${date}`;
}
/** The whole Earth in one picture, so many pixels wide. */
export const wholeEarth = (photo, wide) => partOf(photo, [-180, -90, 180, 90], wide);
/** One tile of it. */
export const tileOf = (photo, z, x, y) => `${GIBS}/wmts/epsg4326/best/${photo}/250m/${z}/${y}/${x}.jpeg`;
