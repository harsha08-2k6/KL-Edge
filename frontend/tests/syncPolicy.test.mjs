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

test("checkFreshnessAndSync triggers AUTO_15MIN after 15 minutes online and prevents overlap", async () => {
  const store = new Map();
  const dispatched = [];
  globalThis.window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k)
    },
    dispatchEvent: (ev) => dispatched.push(ev.type),
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  Object.defineProperty(globalThis, "navigator", {
    value: { onLine: true },
    configurable: true
  });

  const calls = [];
  let resolveFetch;
  globalThis.fetch = (url, opts) => {
    calls.push({ url, body: JSON.parse(opts.body) });
    return new Promise((res) => {
      resolveFetch = () =>
        res({
          ok: true,
          status: 200,
          json: async () => ({
            syncedAt: new Date(Date.now()).toISOString(),
            dataSource: "ERP",
            syncStatus: "LIVE_SYNCED",
            featureStatus: {
              attendance: { source: "live", status: "success" },
              timetable: { source: "live", status: "success" }
            },
            attendance: [{ courseCode: "23CS101", L: 90 }],
            timetable: { grid: [{ day: "Mon", slots: [] }], mappings: [] }
          })
        });
    });
  };

  const { checkFreshnessAndSync } = await import("../utils/autoSync.js");

  mock.timers.enable({ apis: ["Date"], now: 1_700_000_000_000 });
  try {
    store.set("kl-edge.credentials", JSON.stringify({ erpId: "2400030001", password: "pw" }));
    store.set("kl-edge.syncOptions", JSON.stringify({ academicYear: "2026-2027", semesterId: "Even Sem" }));
    store.set("kl-edge.seatingPlan", JSON.stringify([]));
    store.set("kl-edge.cgpa", JSON.stringify({ value: 9.2 }));
    store.set(
      "kl-edge.syncMeta",
      JSON.stringify({
        moduleRefreshedAt: {
          seatingPlan: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
          cgpa: new Date(Date.now() - 10 * 60 * 1000).toISOString()
        }
      })
    );
    store.set("kl-edge.lastUpdated", new Date(Date.now() - 15 * 60 * 1000).toISOString());

    // Start first AUTO_15MIN sync and try overlapping call while in-flight
    const p1 = checkFreshnessAndSync({ isUserAction: false, trigger: "AUTO_15MIN" });
    const p2 = checkFreshnessAndSync({ isUserAction: false, trigger: "AUTO_15MIN" });
    await Promise.resolve();
    resolveFetch();
    const [r1, r2] = await Promise.all([p1, p2]);

    assert.equal(calls.length, 1);
    assert.equal(calls[0].body.syncTrigger, "AUTO_15MIN");
    assert.deepEqual(calls[0].body.modules, ["attendance", "timetable"]);
    assert.equal(r1.status, "LIVE_SYNCED");
    assert.equal(r2.skipped, true);
    assert.ok(dispatched.includes("kl-edge:sync-updated"));
  } finally {
    mock.timers.reset();
    delete globalThis.window;
    delete globalThis.fetch;
  }
});
