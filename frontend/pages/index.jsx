import { RefreshCw, Bell, Flame, X, Zap, BookOpen, Calendar, MapPin, GraduationCap, Users, Gamepad2, ChevronRight, Clock, Award, CheckCircle2, AlertCircle, ExternalLink } from "lucide-react";
import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { Link, useNavigate, Navigate } from "react-router-dom";
import { Layout } from "../components/Layout.jsx";
import { Footer } from "../components/Footer.jsx";
import { Toast } from "../components/Toast.jsx";
import { GlassCard, GlassPanel, GlassButton, GlassProgressBar, GlassSectionHeader, GlassModal, GlassInput } from "../components/glass/index.js";
import { syncAttendanceOnly, syncTimetableOnly, syncSeatingPlanOnly, syncCgpaOnly, connectLMS, disconnectLMS, syncLMS } from "../utils/api.js";
import { readLocal, STORAGE_KEYS, writeLocal, removeLocal, mergeSeatingPlans } from "../utils/storage.js";
import { processSyncUpdates, formatNotificationDay, getSlotTimeText } from "../utils/notifications.js";
import {
  getCurrentAndNextClass,
  buildWeekSchedule,
  getTodayRows,
  mergeConsecutiveClasses,
  buildSubjectNameMap,
  getSubjectDisplayName,
  parseCellValue,
  formatSlotStartTime,
  dayNames
} from "../utils/timetable.js";
import { enrichSubjects } from "../utils/attendance.js";
import { logVisit, getStreakStats, fetchVisits, syncLeaderboard, getTodayStr } from "../utils/streak.js";
import {
  AUTO_SYNC_INTERVAL_MS,
  LAST_LIVE_SYNC_KEY,
  LAST_SYNC_ATTEMPT_KEY,
  acquireCrossTabSyncLock,
  releaseCrossTabSyncLock,
  isAutoSyncOverdue,
  getNextSyncCountdownMs,
  formatCountdown,
  formatIstTime,
  getTabId,
} from "../utils/autoSync.js";

function getRelativeTimeString(timestamp) {
  if (!timestamp) return "Never updated";
  try {
    const timeMs = new Date(timestamp).getTime();
    if (isNaN(timeMs)) return "Never updated";
    const diffMs = Date.now() - timeMs;
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return "just now";
    if (diffMins === 1) return "1 min ago";
    if (diffMins < 60) return `${diffMins} min ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours === 1) return "1 hour ago";
    if (diffHours < 24) return `${diffHours} hours ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "yesterday";
    return `${diffDays} days ago`;
  } catch (e) {
    return "Never updated";
  }
}

function getTimeGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  if (hour >= 17 && hour < 21) return "Good evening";
  return "Good night";
}

export default function Home() {
  const navigate = useNavigate();
  const [timeGreeting, setTimeGreeting] = useState(() => getTimeGreeting());

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeGreeting(getTimeGreeting());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const hasCredentials = useMemo(() => {
    const credentials = readLocal(STORAGE_KEYS.credentials, {});
    const syncOptions = readLocal(STORAGE_KEYS.syncOptions, {});
    return !!(credentials.erpId && credentials.password && syncOptions.academicYear && syncOptions.semesterId);
  }, []);

  const [streakStats, setStreakStats] = useState({ streak: 0, activeDaysThisMonth: 0, visits: [] });
  const [showStreakWelcome, setShowStreakWelcome] = useState(false);
  const [streakMessage, setStreakMessage] = useState("");

  const updateStreak = useCallback(async () => {
    const credentials = readLocal(STORAGE_KEYS.credentials, {});
    const erpId = credentials.erpId;
    if (!erpId) return;
    
    const prevStreakCount = readLocal("streak_last_count", 0);
    
    try {
      // Load logVisit and fetchVisits concurrently using Promise.all
      const [, visits] = await Promise.all([
        logVisit(erpId),
        fetchVisits(erpId)
      ]);
      
      const todayStr = getTodayStr();
      const visitList = Array.isArray(visits) ? visits : [];
      const combinedVisits = visitList.includes(todayStr) ? visitList : [...visitList, todayStr];
      const currentStats = getStreakStats(combinedVisits);
      setStreakStats(currentStats);
      
      const today = new Date().toDateString();
      const lastShownDate = readLocal("streak_last_shown_date", "");
      
      if (lastShownDate !== today) {
        if (currentStats.streak === 1 && prevStreakCount > 1) {
          setStreakMessage(`Oh no! You lost your ${prevStreakCount}-day streak. Time to start a new one!`);
          setShowStreakWelcome(true);
          setTimeout(() => setShowStreakWelcome(false), 4000);
        } else if (currentStats.streak > 0) {
          setStreakMessage(`Welcome back! You are on a ${currentStats.streak} day streak!`);
          setShowStreakWelcome(true);
          setTimeout(() => setShowStreakWelcome(false), 2500);
        }
        writeLocal("streak_last_shown_date", today);
      }
      
      writeLocal("streak_last_count", currentStats.streak);
      
      // Fire-and-forget leaderboard sync in the background so it doesn't block the UI
      void syncLeaderboard(erpId, currentStats, true).catch(() => {});
    } catch (err) {
      console.warn("[streak] updateStreak failed:", err);
    }
  }, []);

  useEffect(() => {
    // Defer streak update to avoid chaining critical requests on initial load
    let idleCallbackId;
    let timeoutId;
    
    const runUpdate = () => {
      updateStreak();
    };

    if ('requestIdleCallback' in window) {
      idleCallbackId = requestIdleCallback(runUpdate, { timeout: 3000 });
    } else {
      timeoutId = setTimeout(runUpdate, 2000);
    }
    
    let lastUpdateTs = 0;
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        const now = Date.now();
        if (now - lastUpdateTs > 15000) {
          lastUpdateTs = now;
          updateStreak();
        }
      }
    };
    
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleVisibility);
    
    return () => {
      if (idleCallbackId) cancelIdleCallback(idleCallbackId);
      if (timeoutId) clearTimeout(timeoutId);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleVisibility);
    };
  }, [updateStreak]);

  const [rawSubjects, setRawSubjects] = useState(() => readLocal(STORAGE_KEYS.attendance, []));
  const [lastUpdated, setLastUpdated] = useState(() => readLocal(STORAGE_KEYS.lastUpdated, null));
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncStatus, setSyncStatus] = useState("idle");
  const [dataSourceStatus, setDataSourceStatus] = useState(() => (readLocal(LAST_LIVE_SYNC_KEY, null) ? "live" : "cache"));
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== "undefined" ? navigator.onLine : true));
  const [lastLiveSync, setLastLiveSync] = useState(() => readLocal(LAST_LIVE_SYNC_KEY, null));
  const [nextSyncIn, setNextSyncIn] = useState(() =>
    formatCountdown(getNextSyncCountdownMs(readLocal(LAST_LIVE_SYNC_KEY, null)))
  );
  const [moduleStates, setModuleStates] = useState({
    attendance: "idle",
    timetable: "idle",
    seatingPlan: "idle",
    cgpa: "idle",
  });
  const [relativeTime, setRelativeTime] = useState(() => getRelativeTimeString(readLocal(STORAGE_KEYS.lastUpdated, null)));
  const [message, setMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [syncChanges, setSyncChanges] = useState([]);
  const [showChangesPopup, setShowChangesPopup] = useState(false);
  const [notifications, setNotifications] = useState(() => readLocal("kl-edge.recentUpdates", []));
  const [showNotificationsPanel, setShowNotificationsPanel] = useState(false);
  const [timetableGrid, setTimetableGrid] = useState(() => {
    const timetableData = readLocal(STORAGE_KEYS.timetable, { grid: [], mappings: [] });
    return Array.isArray(timetableData) ? timetableData : timetableData.grid || [];
  });
  const [customSubjectNames, setCustomSubjectNames] = useState(() => readLocal(STORAGE_KEYS.subjectNames, {}));
  const [cgpaData, setCgpaData] = useState(() => readLocal(STORAGE_KEYS.cgpa, null));
  const [targetAttendance, setTargetAttendance] = useState(() => readLocal("kl-edge.target", 75));
  const syncInProgressRef = useRef(false);
  const autoSyncAttemptedRef = useRef(false);

  // LMS State
  const [lmsToken, setLmsToken] = useState(() => readLocal(STORAGE_KEYS.lmsToken, null));
  const [lmsAssignments, setLmsAssignments] = useState(() => readLocal(STORAGE_KEYS.lmsAssignments, []));
  const [lmsLastSynced, setLmsLastSynced] = useState(() => readLocal(STORAGE_KEYS.lmsLastSynced, null));
  const [showLmsModal, setShowLmsModal] = useState(false);
  const [lmsUsername, setLmsUsername] = useState("");
  const [lmsPassword, setLmsPassword] = useState("");
  const [lmsBusy, setLmsBusy] = useState(false);
  const [lmsError, setLmsError] = useState("");

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const loadLocalData = useCallback(() => {
    setRawSubjects(readLocal(STORAGE_KEYS.attendance, []));
    const up = readLocal(LAST_LIVE_SYNC_KEY, null) || readLocal(STORAGE_KEYS.lastUpdated, null);
    setLastUpdated(up);
    setLastLiveSync(readLocal(LAST_LIVE_SYNC_KEY, null));
    setRelativeTime(getRelativeTimeString(up));
    const timetableData = readLocal(STORAGE_KEYS.timetable, { grid: [], mappings: [] });
    setTimetableGrid(Array.isArray(timetableData) ? timetableData : timetableData.grid || []);
    setCustomSubjectNames(readLocal(STORAGE_KEYS.subjectNames, {}));
    setNotifications(readLocal("kl-edge.recentUpdates", []));
    setCgpaData(readLocal(STORAGE_KEYS.cgpa, null));
    setTargetAttendance(readLocal("kl-edge.target", 75));
  }, []);

  const performBackgroundSync = useCallback(async (syncMode = "initial") => {
    // syncMode: "initial" (forceRefresh=false) | "auto" (forceRefresh=true) | "manual" (forceRefresh=true)
    const isManual = syncMode === "manual" || syncMode === true;
    const isAuto = syncMode === "auto";
    const forceRefresh = isManual || isAuto;
    const syncTrigger = isManual ? "manual" : isAuto ? "auto" : "initial";

    if (syncInProgressRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOnline(false);
      setSyncStatus("offline");
      if (isManual) {
        setMessage("Offline. Showing cached data");
      }
      return;
    }

    const credentials = readLocal(STORAGE_KEYS.credentials, {});
    const syncOptions = readLocal(STORAGE_KEYS.syncOptions, {});
    if (!credentials.erpId || !credentials.password) {
      if (isManual) {
        setMessage("Please set credentials in Settings first.");
      }
      return;
    }
    if (!syncOptions.academicYear || !syncOptions.semesterId) {
      if (isManual) {
        setMessage("Please choose academic year and semester in Settings first.");
      }
      return;
    }

    const tabId = getTabId();
    if (!isManual && !acquireCrossTabSyncLock(tabId)) {
      return;
    }

    const captchaSessionId = readLocal(STORAGE_KEYS.captchaSessionId, "");
    syncInProgressRef.current = true;
    writeLocal(LAST_SYNC_ATTEMPT_KEY, Date.now());
    setSyncBusy(true);
    setSyncStatus("syncing");
    setModuleStates({
      attendance: "syncing",
      timetable: "syncing",
      seatingPlan: "syncing",
      cgpa: "syncing",
    });
    setMessage("");
    setSuccessMessage("");

    try {
      const baseParams = {
        ...credentials,
        ...syncOptions,
        captcha: "",
        captchaSessionId,
        forceRefresh,
        syncTrigger
      };

      const classifyOutcome = (res) => {
        const metaStatus = res?.meta?.sync_status;
        if (metaStatus === "auth_required") return "auth_required";
        if (metaStatus === "error") return "error";
        if (res?.meta?.data_source === "cache" || res?.cached) return "cache";
        if (metaStatus === "empty" || res?.status === "empty") return "empty";
        return "live";
      };

      // Dispatch all modules concurrently using Promise.allSettled for individual non-blocking loading
      const attendancePromise = syncAttendanceOnly(baseParams)
        .then((res) => {
          if (Array.isArray(res?.attendance) && res.attendance.length > 0) {
            writeLocal(STORAGE_KEYS.attendance, res.attendance);
            loadLocalData();
          }
          if (res?.captchaSessionId) {
            writeLocal(STORAGE_KEYS.captchaSessionId, res.captchaSessionId);
          }
          setModuleStates((prev) => ({ ...prev, attendance: classifyOutcome(res) }));
          return res;
        })
        .catch((err) => {
          setModuleStates((prev) => ({ ...prev, attendance: err?.status === 401 || err?.status === 410 ? "auth_required" : "error" }));
          throw err;
        });

      const timetablePromise = syncTimetableOnly(baseParams)
        .then((res) => {
          if (res?.grid?.length > 0) {
            const timetableToSave = { ...res, academicYear: syncOptions.academicYear, semesterId: syncOptions.semesterId };
            writeLocal(STORAGE_KEYS.timetable, timetableToSave);
            writeLocal(STORAGE_KEYS.timetableStatus, {
              status: res.meta?.sync_status || res.status || "ok",
              source: res.meta?.data_source || res.source || (res.cached ? "cache" : "live"),
              refreshedAt: res.meta?.last_successful_sync || res.refreshedAt || new Date().toISOString(),
              cachedAt: res.cachedAt || null,
              mappingsCount: (res.mappings || []).length,
              message: res.meta?.error_message || res.message || ""
            });
            loadLocalData();
          }
          if (res?.captchaSessionId) {
            writeLocal(STORAGE_KEYS.captchaSessionId, res.captchaSessionId);
          }
          setModuleStates((prev) => ({ ...prev, timetable: classifyOutcome(res) }));
          return res;
        })
        .catch((err) => {
          setModuleStates((prev) => ({ ...prev, timetable: err?.status === 401 || err?.status === 410 ? "auth_required" : "error" }));
          throw err;
        });

      const seatingPromise = syncSeatingPlanOnly(baseParams)
        .then((res) => {
          if (res?.seatingPlan?.length > 0) {
            const existingPlans = readLocal(STORAGE_KEYS.seatingPlan, []);
            writeLocal(STORAGE_KEYS.seatingPlan, mergeSeatingPlans(existingPlans, res.seatingPlan));
          }
          if (res?.captchaSessionId) {
            writeLocal(STORAGE_KEYS.captchaSessionId, res.captchaSessionId);
          }
          setModuleStates((prev) => ({ ...prev, seatingPlan: classifyOutcome(res) }));
          return res;
        })
        .catch((err) => {
          setModuleStates((prev) => ({ ...prev, seatingPlan: err?.status === 401 || err?.status === 410 ? "auth_required" : "error" }));
          throw err;
        });

      const cgpaPromise = syncCgpaOnly(baseParams)
        .then((res) => {
          if (res?.cgpa && (res.cgpa.value != null || res.cgpa.subjects?.length > 0 || res.cgpa.semesters?.length > 0)) {
            writeLocal(STORAGE_KEYS.cgpa, res.cgpa);
            loadLocalData();
          }
          if (res?.captchaSessionId) {
            writeLocal(STORAGE_KEYS.captchaSessionId, res.captchaSessionId);
          }
          setModuleStates((prev) => ({ ...prev, cgpa: classifyOutcome(res) }));
          return res;
        })
        .catch((err) => {
          setModuleStates((prev) => ({ ...prev, cgpa: err?.status === 401 || err?.status === 410 ? "auth_required" : "error" }));
          throw err;
        });

      const [attOutcome, ttOutcome, seatOutcome, cgpaOutcome] = await Promise.allSettled([
        attendancePromise,
        timetablePromise,
        seatingPromise,
        cgpaPromise
      ]);

      const outcomes = [
        { name: "Attendance", o: attOutcome },
        { name: "Timetable", o: ttOutcome },
        { name: "Seating Plan", o: seatOutcome },
        { name: "CGPA", o: cgpaOutcome },
      ];
      const failedModules = outcomes.filter(({ o }) => o.status === "rejected" || ["error", "auth_required"].includes(o.value?.meta?.sync_status));
      const liveModules = outcomes.filter(
        ({ o }) => o.status === "fulfilled" && (o.value?.meta?.data_source === "live" || (o.value?.cached === false && !["error", "auth_required"].includes(o.value?.meta?.sync_status)))
      );
      const anySuccess = outcomes.some(({ o }) => o.status === "fulfilled" && !["error", "auth_required"].includes(o.value?.meta?.sync_status));

      if (liveModules.length > 0) {
        const nowIso = new Date().toISOString();
        writeLocal(LAST_LIVE_SYNC_KEY, nowIso);
        writeLocal(STORAGE_KEYS.lastUpdated, nowIso);
        setLastLiveSync(nowIso);
        setDataSourceStatus("live");
      } else if (anySuccess) {
        setDataSourceStatus("cache");
      }

      // Check changes for notifications safely
      try {
        const payloadForChanges = {
          attendance: attOutcome.status === "fulfilled" ? attOutcome.value?.attendance : [],
          timetable: ttOutcome.status === "fulfilled" ? ttOutcome.value : {},
          seatingPlan: seatOutcome.status === "fulfilled" ? seatOutcome.value?.seatingPlan : []
        };
        const changes = processSyncUpdates(payloadForChanges);
        if (changes && changes.length > 0) {
          setSyncChanges(changes);
          setShowChangesPopup(true);
        }
      } catch (err) {
        console.warn("[sync:updates] Failed to detect changes:", err);
      }

      loadLocalData();
      const needsAuth = failedModules.some(({ o }) => o.reason?.status === 401 || o.reason?.status === 410 || o.value?.meta?.sync_status === "auth_required");

      if (failedModules.length === 0 && liveModules.length === outcomes.length) {
        setSyncStatus("success");
        if (isManual || isAuto) {
          setSuccessMessage("All ERP data updated successfully");
          setTimeout(() => setSuccessMessage(""), 3500);
        }
      } else if (failedModules.length === 0 && liveModules.length === 0) {
        // All modules returned cached data: do NOT report a live sync success
        setSyncStatus("cached");
        if (isManual) {
          setMessage("Showing cached data. Click Resync again if ERP was slow.");
        }
      } else if (failedModules.length < outcomes.length) {
        setSyncStatus("partial");
        if (isManual || isAuto) {
          setMessage(
            needsAuth
              ? "Authentication required. Please log in again"
              : "Partially synced. Some modules could not be updated"
          );
        }
      } else {
        setSyncStatus(needsAuth ? "auth_required" : "failed");
        if (isManual || isAuto) {
          setMessage(
            needsAuth
              ? "Authentication required. Please log in again"
              : "ERP unavailable. Showing last synced data"
          );
        }
      }
    } catch (error) {
      console.error("Sync failed:", error);
      setSyncStatus(error?.status === 401 || error?.status === 410 ? "auth_required" : "failed");
      if (isManual || isAuto) {
        setMessage(
          error.status === 401 || error.status === 410
            ? "Authentication required. Please log in again"
            : "ERP unavailable. Showing last synced data"
        );
      }
    } finally {
      releaseCrossTabSyncLock(tabId);
      syncInProgressRef.current = false;
      setSyncBusy(false);
    }
  }, [loadLocalData]);

  const toggleNotificationsPanel = useCallback(() => {
    setShowNotificationsPanel((prev) => {
      const next = !prev;
      if (next) {
        const updated = notifications.map((n) => ({ ...n, read: true }));
        writeLocal("kl-edge.recentUpdates", updated);
        setNotifications(updated);
      }
      return next;
    });
  }, [notifications]);

  // LMS Handlers
  const handleLmsConnect = async (e) => {
    e.preventDefault();
    if (!lmsUsername || !lmsPassword) return;
    setLmsBusy(true);
    setLmsError("");
    try {
      const res = await connectLMS(lmsUsername, lmsPassword);
      writeLocal(STORAGE_KEYS.lmsToken, res.lmsToken);
      writeLocal(STORAGE_KEYS.lmsCredentials, { username: lmsUsername, password: lmsPassword });
      setLmsToken(res.lmsToken);
      setShowLmsModal(false);
      await handleLmsSync(res.lmsToken);
    } catch (err) {
      setLmsError(err.message || "Failed to connect to LMS");
    } finally {
      setLmsBusy(false);
    }
  };

  const handleLmsSync = useCallback(async (token = lmsToken) => {
    setLmsBusy(true);
    const lmsCreds = readLocal(STORAGE_KEYS.lmsCredentials, {});
    const credentials = readLocal(STORAGE_KEYS.credentials, {});
    const username = lmsCreds.username || credentials.erpId || "";
    const password = lmsCreds.password || "";

    try {
      const res = await syncLMS(token, { username, password });
      if (res.lmsToken && res.lmsToken !== token) {
        writeLocal(STORAGE_KEYS.lmsToken, res.lmsToken);
        setLmsToken(res.lmsToken);
      }
      writeLocal(STORAGE_KEYS.lmsAssignments, res.assignments || []);
      writeLocal(STORAGE_KEYS.lmsLastSynced, res.syncedAt);
      setLmsAssignments(res.assignments || []);
      setLmsLastSynced(res.syncedAt);
      setLmsError("");
    } catch (err) {
      const errMsg = err.message || "Failed to sync assignments. The LMS might be down.";
      setLmsError(errMsg);
      if (err.status === 401 && (!username || !password)) {
        handleLmsDisconnect();
      }
    } finally {
      setLmsBusy(false);
    }
  }, [lmsToken]);

  const handleLmsDisconnect = async () => {
    if (lmsToken) {
      try { await disconnectLMS(lmsToken); } catch(e) {}
    }
    removeLocal(STORAGE_KEYS.lmsToken);
    removeLocal(STORAGE_KEYS.lmsCredentials);
    removeLocal(STORAGE_KEYS.lmsAssignments);
    removeLocal(STORAGE_KEYS.lmsLastSynced);
    setLmsToken(null);
    setLmsAssignments([]);
    setLmsLastSynced(null);
  };

  const checkFreshnessAndSync = useCallback(async (isUserAction = false) => {
    if (syncInProgressRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOnline(false);
      setSyncStatus("offline");
      return;
    }

    const lastLive = readLocal(LAST_LIVE_SYNC_KEY, null);
    const lastAttempt = readLocal(LAST_SYNC_ATTEMPT_KEY, null);
    const now = Date.now();

    if (!lastLive) {
      // First-time load without live sync timestamp: allow fast initial cached load (forceRefresh=false)
      if (isUserAction) {
        await performBackgroundSync("initial");
      }
      return;
    }

    if (isAutoSyncOverdue(lastLive, lastAttempt, now, AUTO_SYNC_INTERVAL_MS)) {
      await performBackgroundSync("auto");
    }
  }, [performBackgroundSync]);

  const handleFullResync = useCallback(async () => {
    const lmsTok = readLocal(STORAGE_KEYS.lmsToken, null);
    const tasks = [
      performBackgroundSync("manual"),
      updateStreak()
    ];
    if (lmsTok) {
      tasks.push(handleLmsSync(lmsTok));
    }
    await Promise.allSettled(tasks);
  }, [performBackgroundSync, updateStreak, handleLmsSync]);

  const checkFreshnessRef = useRef(checkFreshnessAndSync);
  useEffect(() => {
    checkFreshnessRef.current = checkFreshnessAndSync;
  }, [checkFreshnessAndSync]);

  useEffect(() => {
    loadLocalData();
  }, [loadLocalData]);

  useEffect(() => {
    if (!hasCredentials) return;
    let timeout;
    timeout = setTimeout(() => {
      Promise.allSettled([
        checkFreshnessRef.current(true),
        updateStreak()
      ]).catch(() => {});
    }, 100);
    return () => clearTimeout(timeout);
  }, [hasCredentials, updateStreak]);

  useEffect(() => {
    if (!hasCredentials) return;

    let wakeTimeoutId;
    const handleWakeCheck = () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setIsOnline(false);
        setSyncStatus("offline");
        return;
      }
      setIsOnline(true);
      if (document.visibilityState === "visible") {
        clearTimeout(wakeTimeoutId);
        wakeTimeoutId = setTimeout(() => {
          void checkFreshnessRef.current(false);
        }, 2000);
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      setSyncStatus("offline");
    };

    const handleStorage = (e) => {
      if (e.key === LAST_LIVE_SYNC_KEY || e.key === STORAGE_KEYS.lastUpdated) {
        loadLocalData();
      }
    };

    window.addEventListener("focus", handleWakeCheck);
    window.addEventListener("online", handleWakeCheck);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("storage", handleStorage);
    document.addEventListener("visibilitychange", handleWakeCheck);

    // Single 15-minute auto-sync interval (not recreated on renders)
    const autoSyncInterval = setInterval(() => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      if (document.visibilityState === "visible") {
        void checkFreshnessRef.current(false);
      }
    }, AUTO_SYNC_INTERVAL_MS);

    // 1-second countdown + relative-time tick
    const countdownInterval = setInterval(() => {
      const liveIso = readLocal(LAST_LIVE_SYNC_KEY, null);
      const up = liveIso || readLocal(STORAGE_KEYS.lastUpdated, null);
      setRelativeTime(getRelativeTimeString(up));
      setNextSyncIn(formatCountdown(getNextSyncCountdownMs(liveIso)));
    }, 1000);

    return () => {
      clearTimeout(wakeTimeoutId);
      clearInterval(autoSyncInterval);
      clearInterval(countdownInterval);
      window.removeEventListener("focus", handleWakeCheck);
      window.removeEventListener("online", handleWakeCheck);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("storage", handleStorage);
      document.removeEventListener("visibilitychange", handleWakeCheck);
    };
  }, [hasCredentials, loadLocalData]);

  const { present: presentClass, next: nextClass, remaining: classesRemaining, isHoliday: isTodayHoliday, holiday: todayHoliday } = useMemo(() => {
    return getCurrentAndNextClass(timetableGrid, rawSubjects, customSubjectNames);
  }, [timetableGrid, rawSubjects, customSubjectNames]);

  const todayName = dayNames[new Date().getDay()];
  const subjectMap = useMemo(() => buildSubjectNameMap(rawSubjects, customSubjectNames), [rawSubjects, customSubjectNames]);

  const todaySchedule = useMemo(() => {
    if (!Array.isArray(timetableGrid) || !timetableGrid.length) return [];
    const { schedule } = buildWeekSchedule(timetableGrid);
    const rows = schedule[todayName]?.length ? schedule[todayName] : getTodayRows(timetableGrid, todayName);
    return mergeConsecutiveClasses(rows || []).map((item) => {
      const parsed = parseCellValue(item.value);
      const displayTitle = getSubjectDisplayName(parsed.courseCode, subjectMap) || parsed.courseCode || item.value;
      const startTime = formatSlotStartTime(item.slot);
      return {
        ...item,
        courseCode: parsed.courseCode,
        classroom: parsed.classroom,
        classType: parsed.classType,
        classTypeLabel: parsed.classTypeLabel,
        title: displayTitle,
        startTime: startTime || item.slot
      };
    });
  }, [timetableGrid, todayName, subjectMap]);

  const dashboardStats = useMemo(() => {
    // 1. Next Class Time
    let nextClassMins = null;
    if (nextClass) {
      const currentMinutes = new Date().getHours() * 60 + new Date().getMinutes();
      nextClassMins = Math.max(0, nextClass.startMinutes - currentMinutes);
    }

    // 2. Overall Attendance using existing enrichSubjects calculation
    const enriched = enrichSubjects(rawSubjects, targetAttendance);
    let overallAttendance = null;
    if (enriched.length > 0) {
      const valid = enriched.filter((s) => Number.isFinite(Number(s.final)));
      if (valid.length > 0) {
        const sum = valid.reduce((acc, s) => acc + Number(s.final), 0);
        overallAttendance = Math.round(sum / valid.length);
      }
    }

    // 3. Assignments Due Today
    const assignmentsDueToday = lmsAssignments.filter(a => {
      if (!a.dueDate) return false;
      const diffDays = Math.ceil((new Date(a.dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      return diffDays <= 0;
    });

    return {
      nextClass,
      nextClassMins,
      overallAttendance,
      assignmentsDueToday,
      classesRemaining
    };
  }, [nextClass, rawSubjects, targetAttendance, lmsAssignments, classesRemaining]);

  const getUrgency = (dueDateStr) => {
    if (!dueDateStr) return { color: "border-white/10 bg-white/[0.05]", text: "text-slate-400", label: "No Date", dot: "○" };
    const due = new Date(dueDateStr).getTime();
    const now = Date.now();
    const diffDays = Math.ceil((due - now) / (1000 * 60 * 60 * 24));
    if (diffDays <= 1) return { color: "border-rose-400/25 bg-rose-500/[0.08]", text: "text-rose-300 font-bold", label: diffDays <= 0 ? "Due today" : "Due tomorrow", dot: "●" };
    if (diffDays <= 3) return { color: "border-amber-400/25 bg-amber-500/[0.08]", text: "text-amber-300 font-bold", label: `Due in ${diffDays} days`, dot: "●" };
    if (diffDays <= 7) return { color: "border-[#e9dcc9]/20 bg-white/[0.06]", text: "text-[#e9dcc9] font-bold", label: `Due in ${diffDays} days`, dot: "○" };
    return { color: "border-white/12 bg-white/[0.05]", text: "text-slate-300 font-semibold", label: `Due in ${diffDays} days`, dot: "○" };
  };

  const urgentAssignmentsCount = lmsAssignments.filter(a => {
    const diffDays = Math.ceil((new Date(a.dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return diffDays <= 3;
  }).length;

  const credentialsObj = readLocal(STORAGE_KEYS.credentials, {});
  const displayName = String(
    credentialsObj?.nickname ||
    credentialsObj?.displayName ||
    credentialsObj?.name ||
    credentialsObj?.studentName ||
    credentialsObj?.fullName ||
    credentialsObj?.erpId ||
    ""
  ).trim();
  const studentGreeting = displayName ? `${timeGreeting}, ${displayName}!` : `${timeGreeting}!`;
  const cgpaValue = typeof cgpaData === "number" ? cgpaData : cgpaData?.value;

  if (!hasCredentials) {
    return <Navigate to="/settings" replace />;
  }

  const attendancePct = dashboardStats.overallAttendance;
  const attendanceBarTone =
    attendancePct == null ? "cream" : attendancePct >= targetAttendance ? "cream" : attendancePct >= 65 ? "warning" : "danger";

  const activeFocusClass = presentClass || nextClass;

  return (
    <Layout
      title={studentGreeting}
      subtitle="CAMPUS COMPANION"
      width="full"
      showSearch={false}
      action={
        <div className="flex items-center gap-2">
          {streakStats.streak > 0 && (
            <Link
              to="/streak"
              className="tap flex h-10 items-center gap-1.5 rounded-2xl border border-white/[0.15] bg-white/[0.08] px-3 text-xs font-black text-[#e9dcc9] backdrop-blur-xl transition-all hover:bg-white/[0.14]"
              title={`${streakStats.streak} Day Streak`}
            >
              <Flame size={15} className="text-amber-400" />
              <span>{streakStats.streak}</span>
            </Link>
          )}

          <button
            onClick={handleFullResync}
            disabled={syncBusy || lmsBusy}
            className="tap inline-flex h-10 items-center gap-1.5 rounded-2xl border border-[#e9dcc9]/30 bg-[#e9dcc9] px-3.5 text-xs font-black text-[#0b0e14] shadow-[0_8px_24px_rgba(233,220,201,0.18)] transition-all hover:bg-[#f3eadb] active:scale-[0.98] disabled:opacity-50"
          >
            <RefreshCw size={14} className={syncBusy ? "animate-spin" : ""} />
            <span>{syncBusy ? "Syncing..." : "Resync"}</span>
          </button>
        </div>
      }
    >
      {/* Schedule Changes Modal */}
      <GlassModal
        open={showChangesPopup && syncChanges.length > 0}
        onClose={() => setShowChangesPopup(false)}
        title={syncChanges.length === 1 ? "Class Schedule Updated" : `${syncChanges.length} Class Changes`}
        subtitle="Detected during latest ERP synchronization"
      >
        {syncChanges.length === 1 ? (
          (() => {
            const ch = syncChanges[0];
            const relativeDay = formatNotificationDay(ch.day);
            const timeStr = ch.slot ? getSlotTimeText(ch.slot) : (ch.newSlot ? getSlotTimeText(ch.newSlot) : "");
            return (
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#e9dcc9] flex items-center gap-1.5">
                  <Calendar size={13} /> {relativeDay}{timeStr ? `, ${timeStr}` : ""}
                </div>
                <div className="text-lg font-black text-white leading-tight">
                  {ch.subject || ch.newSubject || ch.courseCode}
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 text-xs font-semibold text-slate-200 space-y-1.5">
                  {ch.type === "room_changed" && (
                    <div>Room: <span className="line-through text-rose-300">{ch.oldRoom}</span> → <span className="text-emerald-300 font-bold">{ch.newRoom}</span></div>
                  )}
                  {ch.type === "rescheduled" && (
                    <div>Moved from <span className="line-through text-rose-300">{getSlotTimeText(ch.oldSlot)}</span> → <span className="text-emerald-300 font-bold">{getSlotTimeText(ch.newSlot)}</span></div>
                  )}
                  {ch.type === "subject_changed" && (
                    <div>Subject: <span className="line-through text-rose-300">{ch.oldSubject}</span> → <span className="text-emerald-300 font-bold">{ch.newSubject}</span></div>
                  )}
                  {ch.type === "added" && (
                    <div className="text-emerald-300 font-bold">New class added in Room {ch.room}</div>
                  )}
                  {ch.type === "cancelled" && (
                    <div className="text-rose-300 font-bold">Class is cancelled</div>
                  )}
                  {ch.type === "faculty_changed" && (
                    <div>Faculty: <span className="line-through text-rose-300">{ch.oldFaculty}</span> → <span className="text-emerald-300 font-bold">{ch.newFaculty}</span></div>
                  )}
                </div>
              </div>
            );
          })()
        ) : (
          <div>
            <div className="max-h-[260px] overflow-y-auto space-y-2.5 pr-1 custom-scrollbar">
              {syncChanges.map((ch, idx) => {
                const relativeDay = formatNotificationDay(ch.day);
                let changeDesc = "Updated";
                if (ch.type === "room_changed") changeDesc = "Room changed";
                else if (ch.type === "rescheduled") changeDesc = "Rescheduled";
                else if (ch.type === "subject_changed") changeDesc = "Subject changed";
                else if (ch.type === "added") changeDesc = "Class added";
                else if (ch.type === "cancelled") changeDesc = "Cancelled";
                else if (ch.type === "faculty_changed") changeDesc = "Faculty changed";

                return (
                  <div key={idx} className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-xs font-semibold text-slate-200">
                    <div className="flex justify-between items-start gap-2">
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{relativeDay}</span>
                      <span className="text-[10px] text-[#e9dcc9] font-bold">{changeDesc}</span>
                    </div>
                    <h4 className="mt-1 text-sm font-black text-white leading-tight">
                      {ch.subject || ch.newSubject || ch.courseCode}
                    </h4>
                  </div>
                );
              })}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <GlassButton
                variant="primary"
                onClick={() => {
                  setShowChangesPopup(false);
                  toggleNotificationsPanel();
                }}
              >
                View History
              </GlassButton>
              <GlassButton variant="subtle" onClick={() => setShowChangesPopup(false)}>
                Dismiss
              </GlassButton>
            </div>
          </div>
        )}
      </GlassModal>

      {/* Notifications Modal */}
      <GlassModal
        open={showNotificationsPanel}
        onClose={() => setShowNotificationsPanel(false)}
        title="Recent Updates"
        subtitle="Timetable and seating changes"
      >
        <div className="max-h-[340px] overflow-y-auto space-y-2.5 pr-1 custom-scrollbar">
          {notifications.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm font-bold text-slate-300">No recent changes detected</p>
              <p className="mt-1 text-xs text-slate-400">Changes to your timetable or seating plan will appear here.</p>
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl border p-3.5 ${
                  item.type === "room_change"
                    ? "border-rose-400/20 bg-rose-500/[0.08]"
                    : "border-emerald-400/20 bg-emerald-500/[0.08]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-300">
                    {item.type === "room_change" ? "Timetable" : "Seating Plan"}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <h5 className="mt-1 text-xs font-black text-white">{item.title}</h5>
                <p className="mt-1 text-[11px] text-slate-300 leading-relaxed">{item.message}</p>
              </div>
            ))
          )}
        </div>
        {notifications.length > 0 && (
          <div className="mt-4 border-t border-white/10 pt-3 text-right">
            <button
              onClick={() => {
                writeLocal("kl-edge.recentUpdates", []);
                setNotifications([]);
              }}
              className="text-xs font-bold text-rose-300 hover:underline"
            >
              Clear All History
            </button>
          </div>
        )}
      </GlassModal>

      {/* LMS Connection Modal */}
      <GlassModal
        open={showLmsModal}
        onClose={() => setShowLmsModal(false)}
        title="Connect KL University LMS"
        subtitle="Login with your Moodle credentials"
      >
        <form onSubmit={handleLmsConnect} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300">LMS Username</label>
            <GlassInput
              type="text"
              value={lmsUsername}
              onChange={(e) => setLmsUsername(e.target.value)}
              placeholder="Enter university ID"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300">LMS Password</label>
            <GlassInput
              type="password"
              value={lmsPassword}
              onChange={(e) => setLmsPassword(e.target.value)}
              placeholder="Enter LMS password"
              required
            />
          </div>
          {lmsError && <p className="text-xs font-bold text-rose-300">{lmsError}</p>}
          <div className="flex gap-2 pt-2">
            <GlassButton type="submit" variant="primary" disabled={lmsBusy} className="flex-1 h-11">
              {lmsBusy ? "Connecting..." : "Connect LMS"}
            </GlassButton>
            <GlassButton type="button" variant="subtle" onClick={() => setShowLmsModal(false)} className="h-11">
              Cancel
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* Subtle Sync Status Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.12] bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-slate-300 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              !isOnline || syncStatus === "offline"
                ? "bg-slate-400"
                : syncStatus === "syncing"
                ? "bg-amber-400 animate-pulse"
                : syncStatus === "success"
                ? "bg-emerald-400"
                : syncStatus === "partial" || syncStatus === "cached"
                ? "bg-amber-400"
                : syncStatus === "failed" || syncStatus === "auth_required"
                ? "bg-rose-400"
                : "bg-[#e9dcc9]/80"
            }`}
          />
          <span>
            {(!isOnline || syncStatus === "offline") && "Offline. Showing cached data"}
            {isOnline && syncStatus === "syncing" && "Syncing live ERP data..."}
            {isOnline && syncStatus === "success" && "All ERP data updated successfully"}
            {isOnline && syncStatus === "partial" && "Partially synced. Some modules could not be updated"}
            {isOnline && syncStatus === "cached" && "Showing cached data"}
            {isOnline && syncStatus === "auth_required" && "Authentication required. Please log in again"}
            {isOnline && syncStatus === "failed" && "ERP unavailable. Showing last synced data"}
            {isOnline && syncStatus === "idle" && `Last live sync ${relativeTime}`}
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span className={dataSourceStatus === "live" ? "text-emerald-300 font-bold" : "text-sky-300 font-bold"}>
            {dataSourceStatus === "live" ? "Live" : "Cached"}
          </span>
          <span>
            Last: {lastLiveSync ? formatIstTime(lastLiveSync) : lastUpdated ? formatIstTime(lastUpdated) : "Never"}
          </span>
          {isOnline && lastLiveSync && (
            <span className="text-[#e9dcc9]/90">
              Next in {nextSyncIn}
            </span>
          )}
        </div>
      </div>

      {message && (
        <div className="mb-4 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-200 backdrop-blur-md">
          {message}
        </div>
      )}

      {/* Main Dashboard Bento Grid */}
      <div className="space-y-4 md:space-y-5">
        {/* Top Row: Attendance + Next/Ongoing Class + Quick Stats */}
        <section className="grid grid-cols-2 lg:grid-cols-12 gap-3.5 md:gap-4">
          {/* Primary Attendance Hero Card */}
          <GlassCard strong className="col-span-2 lg:col-span-5 p-5 md:p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#e9dcc9]">
                ATTENDANCE
              </p>
              <Link
                to="/subjects"
                aria-label="Manage Attendance"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.08] text-[#e9dcc9] transition-colors hover:bg-white/[0.16]"
              >
                <Zap size={16} />
              </Link>
            </div>

            <div className="mt-3">
              <p className="text-4xl md:text-5xl font-black tracking-tight text-white">
                {attendancePct != null ? `${attendancePct}%` : "--"}
              </p>
              <div className="mt-4">
                <GlassProgressBar value={attendancePct ?? 0} tone={attendanceBarTone} height="h-2.5" />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between text-[11px] font-bold tracking-wider">
              <span className="text-slate-400 uppercase">TARGET: {targetAttendance}%</span>
              <Link to="/subjects" className="inline-flex items-center gap-1 text-[#e9dcc9] hover:underline uppercase">
                MANAGE <ChevronRight size={13} />
              </Link>
            </div>
          </GlassCard>

          {/* Next / Ongoing Class Card */}
          <GlassCard className="col-span-1 lg:col-span-4 p-4 md:p-6 flex flex-col justify-between">
            <div className="flex items-center gap-2 text-slate-400">
              <BookOpen size={14} className="shrink-0" />
              <p className="text-[11px] font-bold uppercase tracking-[0.16em]">
                {presentClass ? "ONGOING" : "NEXT"}
              </p>
            </div>

            {isTodayHoliday && todayHoliday ? (
              <div className="my-3">
                <p className="text-base md:text-lg font-black text-white leading-tight line-clamp-2">
                  {todayHoliday.name}
                </p>
                <p className="mt-1.5 text-xs font-bold text-[#e9dcc9]">Holiday • No classes</p>
              </div>
            ) : activeFocusClass ? (
              <div className="my-3">
                <p className="text-lg md:text-2xl font-black text-white leading-tight truncate">
                  {activeFocusClass.courseCode || activeFocusClass.subjectName}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-300 truncate">
                  {activeFocusClass.subjectName}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold text-[#e9dcc9]">
                  <span>{activeFocusClass.timeString || activeFocusClass.slot}</span>
                  {activeFocusClass.classTypeLabel && (
                    <span className="rounded-lg border border-[#e9dcc9]/30 bg-[#e9dcc9]/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#e9dcc9]">
                      {activeFocusClass.classTypeLabel}
                    </span>
                  )}
                  {activeFocusClass.classroom && (
                    <span className="rounded-lg border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[11px] text-white">
                      {activeFocusClass.classroom}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="my-3">
                <p className="text-base md:text-lg font-black text-white">All Done</p>
                <p className="mt-1 text-xs font-medium text-slate-400">No more classes today</p>
              </div>
            )}

            <Link to="/timetable" className="text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-[#e9dcc9]">
              {classesRemaining > 0 ? `${classesRemaining} remaining today` : "View schedule →"}
            </Link>
          </GlassCard>

          {/* Academic Snapshot Card (CGPA & Streak / Assignments) */}
          <GlassCard className="col-span-1 lg:col-span-3 p-4 md:p-6 flex flex-col justify-between">
            <div className="flex items-center gap-2 text-slate-400">
              <Award size={14} className="shrink-0" />
              <p className="text-[11px] font-bold uppercase tracking-[0.16em]">ACADEMICS</p>
            </div>

            <div className="my-3">
              <p className="text-lg md:text-2xl font-black text-white leading-tight">
                {cgpaValue != null ? `${cgpaValue} CGPA` : `${rawSubjects.length} Courses`}
              </p>
              <p className="mt-1.5 text-xs font-bold text-[#e9dcc9]">
                {lmsToken
                  ? urgentAssignmentsCount > 0
                    ? `${urgentAssignmentsCount} urgent due`
                    : `${lmsAssignments.length} assignments`
                  : `${streakStats.streak || 0} day streak`}
              </p>
            </div>

            <Link to="/cgpa" className="text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-[#e9dcc9]">
              View results →
            </Link>
          </GlassCard>
        </section>

        {/* Middle Row: Today's Schedule + Quick Access */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Today's Schedule Panel */}
          <GlassPanel className="lg:col-span-7 p-5 md:p-6">
            <GlassSectionHeader
              title="TODAY'S SCHEDULE"
              icon={Calendar}
              right={
                <span className="rounded-full border border-white/[0.12] bg-white/[0.08] px-3 py-1 text-[11px] font-bold text-slate-300">
                  {todayName}
                </span>
              }
              className="mb-4"
            />

            {isTodayHoliday && todayHoliday ? (
              <div className="rounded-2xl border border-[#e9dcc9]/20 bg-white/[0.06] p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#e9dcc9]">
                  {todayHoliday.isSocialService ? "Social Service Activity" : "University Holiday"}
                </p>
                <h3 className="mt-1.5 text-lg font-black text-white">{todayHoliday.name}</h3>
                {todayHoliday.subEvent && (
                  <p className="mt-1 text-xs font-semibold text-slate-300">{todayHoliday.subEvent}</p>
                )}
                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                  <span className="text-xs text-slate-400">Timetable suspended today</span>
                  <Link to="/calendar" className="text-xs font-bold text-[#e9dcc9] hover:underline">
                    Academic Calendar →
                  </Link>
                </div>
              </div>
            ) : todaySchedule.length > 0 ? (
              <div className="space-y-2.5">
                {todaySchedule.map((cls, idx) => {
                  const timeParts = String(cls.startTime || "").split(" ");
                  const mainTime = timeParts[0] || cls.slot;
                  const meridiem = timeParts[1] || "";
                  return (
                    <div
                      key={`${cls.slot}-${idx}`}
                      className="flex items-center gap-4 rounded-[22px] border border-white/[0.12] bg-white/[0.06] px-4 py-3.5 transition-all hover:bg-white/[0.10]"
                    >
                      <div className="w-14 shrink-0 text-center">
                        <p className="text-sm font-black text-white leading-tight">{mainTime}</p>
                        {meridiem && <p className="text-[10px] font-bold text-slate-400">{meridiem}</p>}
                      </div>
                      <div className="h-8 w-px shrink-0 bg-white/[0.12]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm md:text-base font-bold text-white">{cls.title}</p>
                        <p className="mt-0.5 truncate text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          {cls.classroom ? `RM-${cls.classroom}` : cls.courseCode || "Class"}{" "}
                          {cls.classTypeLabel && (
                            <span className="text-[#e9dcc9]">• {cls.classTypeLabel} </span>
                          )}
                          <span className="text-[#e9dcc9]/80">• {cls.slot}</span>
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] py-10 text-center">
                <Clock size={26} className="mx-auto text-slate-500" />
                <p className="mt-2.5 text-sm font-bold text-slate-300">
                  {timetableGrid.length === 0 ? "No timetable synced yet" : "No classes scheduled today"}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {timetableGrid.length === 0 ? "Click Resync above to load your schedule." : "Enjoy your free day!"}
                </p>
              </div>
            )}
          </GlassPanel>

          {/* Quick Access Grid Panel */}
          <GlassPanel className="lg:col-span-5 p-5 md:p-6 flex flex-col">
            <GlassSectionHeader title="QUICK ACCESS" className="mb-4" />
            <div className="grid grid-cols-3 gap-2.5 md:gap-3 flex-1">
              {[
                { to: "/timetable", label: "Timetable", icon: Calendar },
                { to: "/map", label: "Campus Map", icon: MapPin },
                { to: "/cgpa", label: "CGPA", icon: GraduationCap },
                { to: "/faculty", label: "Faculty", icon: Users },
                { to: "/assignments", label: "Moodle", icon: BookOpen },
                { to: "/more/games", label: "Games", icon: Gamepad2 },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="tap group flex flex-col items-center justify-center gap-2.5 rounded-[22px] border border-white/[0.12] bg-white/[0.06] p-3.5 text-center transition-all duration-200 hover:bg-white/[0.12] hover:border-white/[0.22] hover:-translate-y-0.5"
                  >
                    <Icon size={20} className="text-[#e9dcc9] transition-transform group-hover:scale-110" />
                    <span className="text-xs font-bold text-slate-200 group-hover:text-white">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </GlassPanel>
        </section>

        {/* Featured Game Spotlight: KL University Simulator */}
        <section>
          <a
            href="https://kl-university-simulator.vercel.app/"
            target="_blank"
            rel="noreferrer"
            className="group block rounded-[28px] border border-[#e9dcc9]/25 bg-gradient-to-r from-white/[0.11] via-white/[0.08] to-[#e9dcc9]/[0.08] p-5 md:p-6 backdrop-blur-[22px] shadow-glass transition-all duration-250 hover:border-[#e9dcc9]/45 hover:bg-white/[0.13] hover:-translate-y-0.5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start sm:items-center gap-4 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#e9dcc9]/30 bg-[#e9dcc9]/15 text-[#e9dcc9] transition-transform duration-200 group-hover:scale-105">
                  <Gamepad2 size={24} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-[#e9dcc9]/30 bg-[#e9dcc9]/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.16em] text-[#e9dcc9]">
                      Featured Game
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-base md:text-lg font-black text-white">
                    KL University Simulator
                  </h3>
                  <p className="mt-0.5 text-xs md:text-sm text-slate-300">
                    Experience virtual KL campus life, manage your semester, and explore the interactive simulator!
                  </p>
                </div>
              </div>

              <span className="tap inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl border border-[#e9dcc9]/40 bg-[#e9dcc9] px-5 text-xs font-black text-[#0b0e14] shadow-[0_8px_24px_rgba(233,220,201,0.2)] transition-all group-hover:bg-[#f3eadb]">
                <span>Play Now</span>
                <ExternalLink size={14} />
              </span>
            </div>
          </a>
        </section>

        {/* Moodle / Assignments Panel */}
        <section>
          {!lmsToken ? (
            <GlassPanel className="p-5 md:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h3 className="text-base md:text-lg font-black text-white">Assignment Deadlines</h3>
                <p className="mt-1 text-xs md:text-sm text-slate-400">
                  Connect your KL University LMS account to track upcoming Moodle deadlines.
                </p>
              </div>
              <GlassButton variant="primary" onClick={() => setShowLmsModal(true)} className="h-11 px-6 shrink-0">
                Connect LMS
              </GlassButton>
            </GlassPanel>
          ) : (
            <GlassPanel className="p-5 md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.10] pb-4 mb-4">
                <div>
                  <h3 className="text-base md:text-lg font-black text-white flex items-center gap-2">
                    Moodle Assignments
                    {urgentAssignmentsCount > 0 && (
                      <span className="rounded-full border border-[#e9dcc9]/30 bg-[#e9dcc9]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#e9dcc9]">
                        {urgentAssignmentsCount} need attention
                      </span>
                    )}
                  </h3>
                  <div className="flex items-center gap-2 mt-1 text-[11px] font-semibold text-slate-400">
                    <span className="text-emerald-300 flex items-center gap-1">
                      <CheckCircle2 size={12} /> LMS Connected
                    </span>
                    <span>•</span>
                    <span>Last synced: {getRelativeTimeString(lmsLastSynced)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <GlassButton variant="subtle" onClick={() => handleLmsSync()} disabled={lmsBusy}>
                    {lmsBusy ? "Syncing..." : "Sync Now"}
                  </GlassButton>
                  <GlassButton variant="danger" onClick={handleLmsDisconnect}>
                    Disconnect
                  </GlassButton>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {lmsError ? (
                  <div className="rounded-2xl border border-rose-400/25 bg-rose-500/10 p-5 text-center sm:col-span-2 lg:col-span-3">
                    <AlertCircle size={20} className="mx-auto text-rose-300 mb-1" />
                    <p className="text-sm font-black text-rose-200">LMS Sync Notice</p>
                    <p className="mt-1 text-xs text-rose-300/90">{lmsError}</p>
                  </div>
                ) : lmsAssignments.length === 0 ? (
                  <div className="text-center py-8 sm:col-span-2 lg:col-span-3">
                    <p className="text-sm font-bold text-slate-300">No pending assignments</p>
                    <p className="mt-1 text-xs text-slate-400">You're all caught up!</p>
                  </div>
                ) : (
                  lmsAssignments.slice(0, 3).map((assignment) => {
                    const urgency = getUrgency(assignment.dueDate);
                    return (
                      <div key={assignment.id} className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 backdrop-blur-md transition-colors ${urgency.color}`}>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 line-clamp-1">
                            {assignment.course}
                          </p>
                          <h4 className="mt-1 text-sm font-black text-white line-clamp-2">{assignment.title}</h4>
                          <div className="mt-2.5 flex flex-col gap-1 text-xs">
                            <span className="text-slate-300">
                              Due: {assignment.dueDateText || new Date(assignment.dueDate).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                            </span>
                            <span className={urgency.text}>
                              {urgency.dot} {urgency.label}
                            </span>
                          </div>
                        </div>
                        <a
                          href={assignment.lmsLink}
                          target="_blank"
                          rel="noreferrer"
                          className="tap mt-auto flex items-center justify-center rounded-xl border border-white/15 bg-white/[0.10] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-white/[0.18]"
                        >
                          Open LMS
                        </a>
                      </div>
                    );
                  })
                )}
              </div>

              {lmsAssignments.length > 3 && (
                <div className="mt-4 text-center">
                  <Link to="/assignments" className="text-xs font-bold text-[#e9dcc9] hover:underline">
                    View all {lmsAssignments.length} assignments →
                  </Link>
                </div>
              )}
            </GlassPanel>
          )}
        </section>
      </div>

      {/* Success Toast */}
      {successMessage && (
        <Toast message={successMessage} type="success" onClose={() => setSuccessMessage("")} />
      )}

      {/* Streak Welcome Modal */}
      <GlassModal
        open={showStreakWelcome}
        onClose={() => setShowStreakWelcome(false)}
        maxWidth="max-w-[300px]"
      >
        <div className="flex flex-col items-center py-4 text-center">
          <div className="mb-5 flex items-center justify-center gap-2 text-xs font-black tracking-[0.2em] text-[#e9dcc9] uppercase">
            <Flame size={16} className="text-amber-400" /> STREAK
          </div>
          <span className="text-[72px] leading-none font-black text-white">{streakStats?.streak || 0}</span>
          <span className="mt-2 text-xs font-black tracking-[0.3em] text-slate-400 uppercase">DAYS</span>
          <div className="mt-6 rounded-full border border-[#e9dcc9]/25 bg-[#e9dcc9]/10 px-5 py-2 text-xs font-bold text-[#e9dcc9]">
            {streakMessage || "Keep your streak going!"}
          </div>
        </div>
      </GlassModal>

      <Footer />
    </Layout>
  );
}
