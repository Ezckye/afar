// The storms on canvas: today's, or those of May 2024, when a run of eruptions gave the world its brightest auroras in twenty years.
import { state, scene, changed, narrow } from './state.js';
import { updateAddress } from './share.js';
import { time, setTime, goLive, HOUR } from './time.js';
import { go, startOf } from './navigate.js';
import { windNow } from './cards/views.js';
import { local } from '../feeds.js';

export function showStorms() {
  if (state.storms.length) scene.weather.setStorms(state.storms, windNow()?.v ?? 400);
}
/** Have the storms of that week ready. */
export const mayHere = async () => (state.data.may ??= await local.may2024());
export async function startReplay() {
  const { pick, view } = state;
  await mayHere();
  if (state.pick !== pick || state.view !== view) return; // someone has gone elsewhere while they were on their way
  go('out');
  state.replay = {
    from: Date.parse('2024-05-07T00:00Z'),
    to: Date.parse('2024-05-13T00:00Z'),
    hit: Date.parse('2024-05-10T16:40Z'),
  };
  scene.weather.setStorms(state.data.may.storms, 420);
  setTime(Date.parse('2024-05-08T03:00Z'), 21600, state.replay.to - HOUR);
  // Stand ahead of Earth and a little above it, so that the storms come toward us.
  const start = startOf('out');
  scene.camera.go(
    { ...start, lon: start.lon - 126, lat: 30, dist: narrow() ? 9e8 : 5.4e8 },
    { seconds: scene.calm ? 0 : 2.4, ms: time.ms },
  );
  changed(true);
  updateAddress();
}
/** Whoever goes to another view leaves May 2024 behind. What time it is there, that view knows best. */
export function leaveReplay() {
  if (!state.replay) return;
  state.replay = null;
  showStorms();
}
/** Back to today's Sun. */
export function endReplay() {
  if (!state.replay) return;
  leaveReplay();
  goLive();
}
