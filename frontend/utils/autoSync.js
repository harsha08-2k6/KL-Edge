export const AUTO_SYNC_INTERVAL_MS = 15 * 60 * 1000; // 900,000 ms (15 minutes)
export const AUTO_SYNC_ATTEMPT_COOLDOWN_MS = 60 * 1000; // 60s minimum gap between failed/catch-up attempts
export const CROSS_TAB_LOCK_TTL_MS = 2 * 60 * 1000; // 2m stale lock expiry
export const SYNC_LOCK_KEY = "kl-edge.syncLock";
export const LAST_LIVE_SYNC_KEY = "kl-edge.lastLiveSync";
export const LAST_SYNC_ATTEMPT_KEY = "kl-edge.lastSyncAttempt";

let memoryTabId = "";

export function getTabId() {
  if (memoryTabId) return memoryTabId;
  try {
    const existing = typeof sessionStorage !== "undefined" ? sessionStorage.getItem("kl-edge.tabId") : "";
    if (existing) {
      memoryTabId = existing;
      return memoryTabId;
    }
    memoryTabId = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem("kl-edge.tabId", memoryTabId);
    }
  } catch {
    memoryTabId = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }
  return memoryTabId;
}

export function acquireCrossTabSyncLock(tabId = getTabId(), nowMs = Date.now()) {
  if (typeof localStorage === "undefined") return true;
  try {
    const raw = localStorage.getItem(SYNC_LOCK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        parsed.tabId &&
        parsed.tabId !== tabId &&
        Number.isFinite(parsed.startedAt) &&
        nowMs - parsed.startedAt < CROSS_TAB_LOCK_TTL_MS
      ) {
        return false;
      }
    }
    localStorage.setItem(SYNC_LOCK_KEY, JSON.stringify({ tabId, startedAt: nowMs }));
    return true;
  } catch {
    return true;
  }
}

export function releaseCrossTabSyncLock(tabId = getTabId()) {
  if (typeof localStorage === "undefined") return;
  try {
    const raw = localStorage.getItem(SYNC_LOCK_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.tabId === tabId) {
      localStorage.removeItem(SYNC_LOCK_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function isAutoSyncOverdue(
  lastLiveSyncIso,
  lastAttemptMs,
  nowMs = Date.now(),
  intervalMs = AUTO_SYNC_INTERVAL_MS,
  attemptCooldownMs = AUTO_SYNC_ATTEMPT_COOLDOWN_MS
) {
  let elapsedSinceLive = Infinity;
  if (lastLiveSyncIso) {
    const parsed = new Date(lastLiveSyncIso).getTime();
    if (!Number.isNaN(parsed) && parsed <= nowMs) {
      elapsedSinceLive = nowMs - parsed;
    }
  }
  if (elapsedSinceLive < intervalMs) {
    return false;
  }

  if (Number.isFinite(lastAttemptMs) && lastAttemptMs > 0 && lastAttemptMs <= nowMs) {
    if (nowMs - lastAttemptMs < attemptCooldownMs) {
      return false;
    }
  }
  return true;
}

export function getNextSyncCountdownMs(
  lastLiveSyncIso,
  nowMs = Date.now(),
  intervalMs = AUTO_SYNC_INTERVAL_MS
) {
  if (!lastLiveSyncIso) return 0;
  const parsed = new Date(lastLiveSyncIso).getTime();
  if (Number.isNaN(parsed) || parsed > nowMs) return 0;
  const nextAt = parsed + intervalMs;
  return Math.max(0, nextAt - nowMs);
}

export function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatIstTime(isoString) {
  if (!isoString) return "Never";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "Never";
  return `${d.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  })} IST`;
}
