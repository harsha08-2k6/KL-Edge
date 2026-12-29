export const SYNC_INTERVALS_MS = {
  attendance: 15 * 60 * 1000,   // 900,000 ms (15 minutes)
  timetable: 15 * 60 * 1000,    // 900,000 ms (15 minutes)
  seatingPlan: 6 * 60 * 60 * 1000, // 6 hours
  cgpa: 24 * 60 * 60 * 1000     // 24 hours
};

export const ALL_SYNC_MODULES = ["attendance", "timetable", "seatingPlan", "cgpa"];

export function isTimestampStale(isoStr, ttlMs, nowMs = Date.now()) {
  if (!isoStr) return true;
  const ts = new Date(isoStr).getTime();
  return Number.isNaN(ts) || (nowMs - ts) >= ttlMs;
}

/**
 * Determine which modules should be fetched from ERP for a sync run.
 * - Manual sync ("MANUAL"): always fetches all 4 modules directly from ERP.
 * - Automatic / initial sync: always fetches both attendance and timetable (15-min interval),
 *   and fetches seatingPlan (6h) and cgpa (24h) only when missing or stale.
 *   An empty seatingPlan array with a fresh timestamp is treated as valid cached data.
 */
export function getModulesToFetch({
  isManual = false,
  customIntervals = {},
  moduleRefreshedAt = {},
  existingSeat = null,
  existingCgpa = null,
  nowMs = Date.now()
} = {}) {
  if (isManual) {
    return [...ALL_SYNC_MODULES];
  }

  const SEATING_TTL_MS = customIntervals?.seatingPlanMs ?? SYNC_INTERVALS_MS.seatingPlan;
  const CGPA_TTL_MS = customIntervals?.cgpaMs ?? SYNC_INTERVALS_MS.cgpa;

  const hasValidSeatCache =
    Array.isArray(existingSeat) &&
    (existingSeat.length > 0 || Boolean(moduleRefreshedAt?.seatingPlan));

  return [
    "attendance",
    "timetable",
    ...(!hasValidSeatCache || isTimestampStale(moduleRefreshedAt?.seatingPlan, SEATING_TTL_MS, nowMs)
      ? ["seatingPlan"]
      : []),
    ...(!existingCgpa || isTimestampStale(moduleRefreshedAt?.cgpa, CGPA_TTL_MS, nowMs)
      ? ["cgpa"]
      : [])
  ];
}
