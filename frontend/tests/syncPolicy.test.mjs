import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { SYNC_INTERVALS_MS, getModulesToFetch } from "../utils/syncPolicy.js";

test("SYNC_INTERVALS_MS matches configured module refresh intervals", () => {
  assert.equal(SYNC_INTERVALS_MS.attendance, 900_000);
  assert.equal(SYNC_INTERVALS_MS.timetable, 900_000);
  assert.equal(SYNC_INTERVALS_MS.seatingPlan, 6 * 60 * 60 * 1000);
  assert.equal(SYNC_INTERVALS_MS.cgpa, 24 * 60 * 60 * 1000);
});

test("AUTO_15MIN always fetches attendance and timetable and skips fresh seatingPlan/cgpa", () => {
  const now = 1_700_000_000_000;
  const freshIso = new Date(now - 10 * 60 * 1000).toISOString(); // 10 min ago

  const modules = getModulesToFetch({
    isManual: false,
    moduleRefreshedAt: {
      attendance: freshIso,
      timetable: freshIso,
      seatingPlan: freshIso,
      cgpa: freshIso
    },
    existingSeat: [{ courseCode: "23CS101", room: "C201" }],
    existingCgpa: { value: 9.2 },
    nowMs: now
  });

  assert.deepEqual(modules, ["attendance", "timetable"]);
});

test("Empty seating plan with fresh timestamp is treated as valid cached data", () => {
  const now = 1_700_000_000_000;
  const twoHoursAgo = new Date(now - 2 * 60 * 60 * 1000).toISOString();

  const modules = getModulesToFetch({
    isManual: false,
    moduleRefreshedAt: {
      seatingPlan: twoHoursAgo,
      cgpa: twoHoursAgo
    },
    existingSeat: [],
    existingCgpa: { value: 9.1 },
    nowMs: now
  });

  assert.deepEqual(modules, ["attendance", "timetable"]);
});

test("Simulated timers verify 15m, 6h, and 24h refresh progression", () => {
  mock.timers.enable({ apis: ["Date", "setInterval"], now: 1_700_000_000_000 });
  try {
    const startIso = new Date(Date.now()).toISOString();
    const state = {
      moduleRefreshedAt: {
        attendance: startIso,
        timetable: startIso,
        seatingPlan: startIso,
        cgpa: startIso
      },
      existingSeat: [],
      existingCgpa: { value: 9.0 }
    };

    const runs = [];
    const timer = setInterval(() => {
      const mods = getModulesToFetch({
        isManual: false,
        moduleRefreshedAt: state.moduleRefreshedAt,
        existingSeat: state.existingSeat,
        existingCgpa: state.existingCgpa,
        nowMs: Date.now()
      });
      runs.push(mods);
      const iso = new Date(Date.now()).toISOString();
      for (const m of mods) {
        state.moduleRefreshedAt[m] = iso;
      }
    }, SYNC_INTERVALS_MS.attendance);

    // Advance 15 minutes -> only attendance & timetable
    mock.timers.tick(15 * 60 * 1000);
    assert.deepEqual(runs[0], ["attendance", "timetable"]);

    // Advance to 6 hours (24th tick = 6 * 4) -> seatingPlan expires
    for (let i = 1; i < 24; i += 1) {
      mock.timers.tick(15 * 60 * 1000);
    }
    assert.deepEqual(runs[23], ["attendance", "timetable", "seatingPlan"]);

    // Advance to 24 hours (96th tick = 24 * 4) -> cgpa & seatingPlan expire
    for (let i = 24; i < 96; i += 1) {
      mock.timers.tick(15 * 60 * 1000);
    }
    assert.deepEqual(runs[95], ["attendance", "timetable", "seatingPlan", "cgpa"]);

    clearInterval(timer);
  } finally {
    mock.timers.reset();
  }
});

test("MANUAL sync always fetches all 4 modules regardless of cache age", () => {
  const now = 1_700_000_000_000;
  const justNow = new Date(now - 1000).toISOString();

  const modules = getModulesToFetch({
    isManual: true,
    moduleRefreshedAt: {
      attendance: justNow,
      timetable: justNow,
      seatingPlan: justNow,
      cgpa: justNow
    },
    existingSeat: [{ courseCode: "23CS101" }],
    existingCgpa: { value: 9.5 },
    nowMs: now
  });

  assert.deepEqual(modules, ["attendance", "timetable", "seatingPlan", "cgpa"]);
});
