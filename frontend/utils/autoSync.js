import { syncAttendance } from "./api.js";
import { STORAGE_KEYS, readLocal, writeLocal, removeLocal, mergeSeatingPlans } from "./storage.js";
import { processSyncUpdates } from "./notifications.js";
import { SYNC_INTERVALS_MS, getModulesToFetch } from "./syncPolicy.js";

const SYNC_LOCK_KEY = "kl-edge.syncLock";
const LAST_ATTEMPT_KEY = "kl-edge.lastSyncAttempt";
const LOCK_TTL_MS = 45000;
const ATTEMPT_COOLDOWN_MS = 5 * 60 * 1000;

let syncInProgress = false;
const tabId = `tab_${Math.random().toString(36).slice(2, 10)}`;

export function isSyncInProgress() {
  return syncInProgress;
}

function emitSyncStatus(detail) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("kl-edge:sync-status", { detail }));
  }
}

function emitSyncUpdated(detail) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("kl-edge:sync-updated", { detail }));
  }
}

export async function performSharedSync({
  isManual = false,
  trigger = null,
  onMessage,
  onSuccessMessage,
  onChanges
} = {}) {
  if (syncInProgress) return { skipped: true, reason: "in_progress" };
  const syncTrigger = trigger || (isManual ? "MANUAL" : "AUTO_15MIN");

  const credentials = readLocal(STORAGE_KEYS.credentials, {});
  const syncOptions = readLocal(STORAGE_KEYS.syncOptions, {});
  if (!credentials.erpId || !credentials.password) {
    if (isManual && onMessage) onMessage("Please set credentials in Settings first.");
    return { skipped: true, reason: "no_credentials" };
  }
  if (!syncOptions.academicYear || !syncOptions.semesterId) {
    if (isManual && onMessage) onMessage("Please choose academic year and semester in Settings first.");
    return { skipped: true, reason: "no_sync_options" };
  }

  const existingLock = readLocal(SYNC_LOCK_KEY, null);
  if (
    existingLock &&
    existingLock.tabId !== tabId &&
    (Date.now() - (existingLock.ts || 0)) < LOCK_TTL_MS
  ) {
    if (isManual && onMessage) onMessage("Synchronization is already running in another tab.");
    return { skipped: true, reason: "cross_tab_lock" };
  }

  writeLocal(SYNC_LOCK_KEY, { tabId, ts: Date.now() });
  syncInProgress = true;
  emitSyncStatus({ busy: true, status: "SYNCING", isManual, trigger: syncTrigger });
  if (isManual && onMessage) onMessage("");

  const attemptIso = new Date().toISOString();
  const prevMeta = readLocal(STORAGE_KEYS.syncMeta, { moduleRefreshedAt: {} });
  const moduleRefreshedAt = { ...(prevMeta.moduleRefreshedAt || {}) };
  writeLocal(STORAGE_KEYS.syncMeta, { ...prevMeta, lastAttemptAt: attemptIso, syncStatus: "SYNCING" });

  try {
    const captchaSessionId = readLocal(STORAGE_KEYS.captchaSessionId, "");
    const customIntervals = readLocal(STORAGE_KEYS.syncIntervals, {});
    const nowMs = Date.now();
    const existingSeat = readLocal(STORAGE_KEYS.seatingPlan, null);
    const existingCgpa = readLocal(STORAGE_KEYS.cgpa, null);

    const modulesToFetch = getModulesToFetch({
      isManual,
      customIntervals,
      moduleRefreshedAt,
      existingSeat,
      existingCgpa,
      nowMs
    });

    const res = await syncAttendance({
      ...credentials,
      ...syncOptions,
      captcha: "",
      captchaSessionId,
      forceRefresh: isManual,
      modules: modulesToFetch,
      syncTrigger
    });

    if (res?.captchaSessionId) {
      writeLocal(STORAGE_KEYS.captchaSessionId, res.captchaSessionId);
    }

    const fs = res?.featureStatus || res?.status || {};
    const syncedIso = res?.syncedAt || new Date().toISOString();

    const isLiveSuccess = (m) =>
      fs?.[m]?.source === "live" && (fs?.[m]?.status === "success" || fs?.[m]?.status === "empty");

    let liveCount = 0;
    let failedCount = 0;
    let cachedCount = 0;

    for (const mod of modulesToFetch) {
      const st = fs?.[mod];
      if (isLiveSuccess(mod)) {
        liveCount += 1;
        moduleRefreshedAt[mod] = st?.refreshedAt || syncedIso;
      } else if (st?.fallbackCached || String(st?.source || "").toUpperCase() === "CACHE") {
        cachedCount += 1;
      } else if (st?.status === "failed") {
        failedCount += 1;
      }
    }

    if (isLiveSuccess("attendance") && Array.isArray(res?.attendance)) {
      writeLocal(STORAGE_KEYS.attendance, res.attendance);
    }

    if (res?.timetable?.grid?.length > 0) {
      const timetableToSave = { ...res.timetable, academicYear: syncOptions.academicYear, semesterId: syncOptions.semesterId };
      writeLocal(STORAGE_KEYS.timetable, timetableToSave);
      writeLocal(STORAGE_KEYS.timetableStatus, {
        status: fs?.timetable?.status || "ok",
        source: fs?.timetable?.source || (res.timetable.cached ? "cache" : "live"),
        refreshedAt: isLiveSuccess("timetable")
          ? (res.timetable.refreshedAt || fs?.timetable?.refreshedAt || syncedIso)
          : (res.timetable.refreshedAt || prevMeta?.moduleRefreshedAt?.timetable || null),
        cachedAt: res.timetable.cachedAt || null,
        mappingsCount: (res.timetable.mappings || []).length,
        message: res.timetable.message || ""
      });
    }

    if (isLiveSuccess("seatingPlan") && Array.isArray(res?.seatingPlan)) {
      if (res.seatingPlan.length > 0) {
        const existingPlans = readLocal(STORAGE_KEYS.seatingPlan, []);
        writeLocal(STORAGE_KEYS.seatingPlan, mergeSeatingPlans(existingPlans, res.seatingPlan));
      } else if (!Array.isArray(existingSeat)) {
        writeLocal(STORAGE_KEYS.seatingPlan, []);
      }
    }

    if (res?.cgpa && (res.cgpa.value != null || res.cgpa.subjects?.length > 0 || res.cgpa.semesters?.length > 0)) {
      writeLocal(STORAGE_KEYS.cgpa, res.cgpa);
    }

    const existingSubjects = readLocal(STORAGE_KEYS.attendance, []);
    let computedStatus = "FAILED";
    if (liveCount === modulesToFetch.length && failedCount === 0) {
      computedStatus = "LIVE_SYNCED";
    } else if (liveCount > 0) {
      computedStatus = "PARTIAL";
    } else if (cachedCount > 0 || fs?.timetable?.fallbackCached || existingSubjects?.length > 0) {
      computedStatus = "CACHED_ONLY";
    }

    if (liveCount > 0) {
      writeLocal(STORAGE_KEYS.lastUpdated, syncedIso);
    }

    writeLocal(STORAGE_KEYS.syncMeta, {
      lastAttemptAt: attemptIso,
      lastFullSuccessAt: computedStatus === "LIVE_SYNCED" ? syncedIso : (prevMeta.lastFullSuccessAt || null),
      moduleRefreshedAt,
      syncStatus: computedStatus,
      dataSource: res?.dataSource || (liveCount > 0 ? "ERP" : "CACHE")
    });

    let changes = [];
    if (liveCount > 0) {
      try {
        changes = processSyncUpdates({
          attendance: Array.isArray(res?.attendance) ? res.attendance : [],
          timetable: res?.timetable || {},
          seatingPlan: Array.isArray(res?.seatingPlan) ? res.seatingPlan : []
        }) || [];
        if (changes.length > 0 && onChanges) {
          onChanges(changes);
        }
      } catch (err) {
        console.warn("[sync:updates] Failed to detect changes:", err);
      }
    }

    emitSyncStatus({ busy: false, status: computedStatus, isManual, trigger: syncTrigger });
    emitSyncUpdated({ status: computedStatus, changes, isManual, trigger: syncTrigger });

    if (isManual) {
      if (computedStatus === "LIVE_SYNCED" && onSuccessMessage) {
        onSuccessMessage("Resync successful!", 3000);
      } else if (computedStatus === "PARTIAL" && onSuccessMessage) {
        onSuccessMessage("Partial sync: some modules updated from ERP.", 4000);
      } else if (computedStatus === "CACHED_ONLY" && onMessage) {
        onMessage("Showing cached data — live ERP refresh failed.");
      } else if (onMessage) {
        onMessage("ERP synchronization failed. Could not retrieve fresh data.");
      }
    }

    return { status: computedStatus, changes };
  } catch (error) {
    console.error("Sync failed:", error);
    const existingSubjects = readLocal(STORAGE_KEYS.attendance, []);
    const hasCached = existingSubjects?.length > 0;
    const failStatus = hasCached ? "CACHED_ONLY" : "FAILED";
    writeLocal(STORAGE_KEYS.syncMeta, {
      ...prevMeta,
      lastAttemptAt: attemptIso,
      moduleRefreshedAt,
      syncStatus: failStatus
    });
    emitSyncStatus({ busy: false, status: failStatus, isManual, trigger: syncTrigger });
    if (isManual && onMessage) {
      onMessage(
        error.status === 401
          ? "ERP sync failed: Invalid credentials. Check your Settings."
          : error.status === 410
            ? "ERP sync failed: Session expired. Check your Settings."
            : error.message || "Failed to sync ERP data."
      );
    }
    return { status: failStatus, error };
  } finally {
    const curLock = readLocal(SYNC_LOCK_KEY, null);
    if (curLock?.tabId === tabId) {
      removeLocal(SYNC_LOCK_KEY);
    }
    syncInProgress = false;
  }
}

export async function checkFreshnessAndSync({ isUserAction = false, trigger = "AUTO_15MIN" } = {}) {
  if (syncInProgress) return { skipped: true, reason: "in_progress" };
  if (typeof navigator !== "undefined" && !navigator.onLine) return { skipped: true, reason: "offline" };

  const lastUp = readLocal(STORAGE_KEYS.lastUpdated, null);
  const lastAttempt = readLocal(LAST_ATTEMPT_KEY, null);
  const SYNC_INTERVAL = SYNC_INTERVALS_MS.attendance; // 15 minutes (900,000 ms)
  const now = Date.now();

  let timeSinceLastUp = Infinity;
  if (lastUp) {
    const parsedTime = new Date(lastUp).getTime();
    if (!Number.isNaN(parsedTime)) {
      timeSinceLastUp = now - parsedTime;
    }
  }
  if (timeSinceLastUp < 0) timeSinceLastUp = Infinity;

  const timeSinceLastAttempt = lastAttempt && !Number.isNaN(lastAttempt) ? now - lastAttempt : Infinity;
  const isAttemptExpired = timeSinceLastAttempt >= ATTEMPT_COOLDOWN_MS || timeSinceLastAttempt < 0;

  if (timeSinceLastUp >= SYNC_INTERVAL) {
    if (isUserAction || isAttemptExpired) {
      writeLocal(LAST_ATTEMPT_KEY, now);
      return await performSharedSync({ isManual: false, trigger });
    }
  }
  return { skipped: true, reason: "fresh" };
}
