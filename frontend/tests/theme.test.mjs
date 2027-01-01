import test from "node:test";
import assert from "node:assert/strict";

test("toggleTheme uses View Transition circular reveal from button center and blocks rapid overlap", async () => {
  const store = new Map([["kl-edge.theme", "dark"]]);
  const classes = new Set();
  const animations = [];
  let resolveReady;
  let resolveFinished;

  globalThis.window = {
    innerWidth: 1200,
    innerHeight: 800,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v))
    },
    matchMedia: () => ({ matches: false }),
    dispatchEvent: () => {}
  };

  globalThis.document = {
    documentElement: {
      dataset: { theme: "dark" },
      style: {},
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c)
      },
      animate: (keyframes, options) => {
        animations.push({ keyframes, options });
      }
    },
    startViewTransition: (cb) => {
      cb();
      return {
        ready: new Promise((r) => { resolveReady = r; }),
        finished: new Promise((r) => { resolveFinished = r; })
      };
    }
  };

  const { toggleTheme, getTheme } = await import("../utils/theme.js?vt=1");

  const fakeEvent = {
    currentTarget: {
      getBoundingClientRect: () => ({ left: 1080, top: 20, width: 40, height: 40 })
    }
  };

  const next = toggleTheme(fakeEvent);
  assert.equal(next, "light");
  assert.equal(getTheme(), "light");
  assert.equal(store.get("kl-edge.theme"), "light");
  assert.ok(classes.has("theme-vt-active"));

  // Rapid second click while transition is active must be ignored
  const ignored = toggleTheme(fakeEvent);
  assert.equal(ignored, "light");

  resolveReady();
  await Promise.resolve();
  assert.equal(animations.length, 1);
  assert.equal(animations[0].options.duration, 800);
  assert.equal(animations[0].options.fill, "forwards");
  assert.equal(animations[0].options.pseudoElement, "::view-transition-new(root)");
  assert.equal(animations[0].keyframes.clipPath[0], "circle(0px at 1100px 40px)");
  const expectedR = Math.hypot(1100, 760);
  assert.equal(animations[0].keyframes.clipPath[1], `circle(${expectedR}px at 1100px 40px)`);

  resolveFinished();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(classes.has("theme-vt-active"), false);

  delete globalThis.window;
  delete globalThis.document;
});

test("toggleTheme falls back cleanly when prefers-reduced-motion is enabled", async () => {
  const store = new Map([["kl-edge.theme", "light"]]);
  let vtCalled = false;

  globalThis.window = {
    innerWidth: 1000,
    innerHeight: 700,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v))
    },
    matchMedia: (q) => ({ matches: q.includes("prefers-reduced-motion") }),
    dispatchEvent: () => {}
  };

  globalThis.document = {
    documentElement: {
      dataset: { theme: "light" },
      style: {},
      classList: { add: () => {}, remove: () => {} }
    },
    startViewTransition: () => {
      vtCalled = true;
    }
  };

  const { toggleTheme } = await import("../utils/theme.js?vt=2");
  const next = toggleTheme();
  assert.equal(next, "dark");
  assert.equal(vtCalled, false);
  assert.equal(store.get("kl-edge.theme"), "dark");

  delete globalThis.window;
  delete globalThis.document;
});
