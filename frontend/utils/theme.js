const THEME_KEY = "kl-edge.theme";
let isTransitioning = false;

export function getTheme() {
  if (typeof window === "undefined") return "dark";
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    return saved === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function applyTheme(theme) {
  if (typeof document === "undefined") return;
  const resolved = theme === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
  try {
    window.localStorage.setItem(THEME_KEY, resolved);
  } catch {}
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("kl-edge:theme-change", { detail: { theme: resolved } }));
  }
}

export function initTheme() {
  const theme = getTheme();
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }
  return theme;
}

export function toggleTheme(event) {
  if (isTransitioning) return getTheme();

  const next = getTheme() === "light" ? "dark" : "light";
  const prefersReducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (
    typeof document === "undefined" ||
    typeof document.startViewTransition !== "function" ||
    prefersReducedMotion
  ) {
    applyTheme(next);
    return next;
  }

  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;
  if (event?.currentTarget && typeof event.currentTarget.getBoundingClientRect === "function") {
    const rect = event.currentTarget.getBoundingClientRect();
    x = rect.left + rect.width / 2;
    y = rect.top + rect.height / 2;
  } else if (typeof event?.clientX === "number" && typeof event?.clientY === "number") {
    x = event.clientX;
    y = event.clientY;
  }

  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  isTransitioning = true;
  document.documentElement.classList.add("theme-vt-active");

  let transition;
  try {
    transition = document.startViewTransition(() => {
      applyTheme(next);
    });
  } catch {
    document.documentElement.classList.remove("theme-vt-active");
    isTransitioning = false;
    applyTheme(next);
    return next;
  }

  transition.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`
          ]
        },
        {
          duration: 800,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "forwards",
          pseudoElement: "::view-transition-new(root)"
        }
      );
    })
    .catch(() => {});

  transition.finished
    .catch(() => {})
    .finally(() => {
      document.documentElement.classList.remove("theme-vt-active");
      isTransitioning = false;
    });

  return next;
}
