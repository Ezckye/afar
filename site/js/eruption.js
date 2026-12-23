// Trims one of NASA's eruption records down to what the page uses. Shared with the data scripts.

/**
 * Returns null if nobody has measured its speed and direction yet. `shocks` maps the names of shocks felt at Earth to when they
 * came. NASA also links shocks felt by craft elsewhere, so a name that isn't in there is not ours.
 */
export function trim(record, shocks = new Map()) {
  const a = (record.cmeAnalyses ?? []).filter(x => x.isMostAccurate).at(-1);
  if (!a || a.speed == null || a.longitude == null || a.latitude == null || !a.time21_5) return null;
  const out = {
    id: record.activityID,
    start: Date.parse(record.startTime),
    from: record.sourceLocation || undefined,
    v: a.speed,
    lat: a.latitude,
    lon: a.longitude,
    half: a.halfAngle,
    t0: Date.parse(a.time21_5),
  };
  const run = runsOf(a).at(-1);
  if (run) {
    if (run.estimatedShockArrivalTime) out.earth = Date.parse(run.estimatedShockArrivalTime);
    if (run.isEarthGB) out.glancing = 1;
    const kp = [run.kp_90, run.kp_135, run.kp_180].filter(x => x != null);
    if (kp.length) out.kp = [Math.min(...kp), Math.max(...kp)];
    const hits = (run.impactList ?? []).map(i => [
      i.location,
      Date.parse(i.arrivalTime),
      i.isGlancingBlow ? 1 : 0,
    ]);
    if (hits.length) out.hits = hits;
  }
  const felt = (record.linkedEvents ?? []).map(l => shocks.get(l.activityID)).filter(Boolean);
  if (felt.length) out.shock = Math.min(...felt);
  return out;
}
/** NASA's model runs for one measurement of an eruption, oldest first. */
export const runsOf = analysis =>
  (analysis.enlilList ?? [])
    .filter(r => r.modelCompletionTime)
    .sort((x, y) => x.modelCompletionTime.localeCompare(y.modelCompletionTime));
