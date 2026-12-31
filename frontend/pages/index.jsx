import { RefreshCw, Bell, Flame, X, Zap, BookOpen, Calendar, MapPin, GraduationCap, Users, Gamepad2, ChevronRight, Clock, Award, CheckCircle2, AlertCircle, ExternalLink } from "lucide-react";
import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { Link, useNavigate, Navigate } from "react-router-dom";
import { Layout } from "../components/Layout.jsx";
import { Footer } from "../components/Footer.jsx";
import { Toast } from "../components/Toast.jsx";
import { GlassCard, GlassPanel, GlassButton, GlassProgressBar, GlassSectionHeader, GlassModal, GlassInput } from "../components/glass/index.js";
import { connectLMS, disconnectLMS, syncLMS } from "../utils/api.js";
import { performSharedSync, isSyncInProgress } from "../utils/autoSync.js";
import { readLocal, STORAGE_KEYS, writeLocal, removeLocal } from "../utils/storage.js";
import { formatNotificationDay, getSlotTimeText } from "../utils/notifications.js";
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
    
    let lastUpdateTs = Date.now();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        const now = Date.now();
        if (now - lastUpdateTs > 60000) {
          lastUpdateTs = now;
          updateStreak();
        }
      }
    };
    
    document.addEventListener("visibilitychange", handleVisibility);
    
    return () => {
      if (idleCallbackId) cancelIdleCallback(idleCallbackId);
      if (timeoutId) clearTimeout(timeoutId);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [updateStreak]);

  const [rawSubjects, setRawSubjects] = useState(() => readLocal(STORAGE_KEYS.attendance, []));
  const [lastUpdated, setLastUpdated] = useState(() => readLocal(STORAGE_KEYS.lastUpdated, null));
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncStatus, setSyncStatus] = useState("IDLE");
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
    const up = readLocal(STORAGE_KEYS.lastUpdated, null);
    setLastUpdated(up);
    setRelativeTime(getRelativeTimeString(up));
    const timetableData = readLocal(STORAGE_KEYS.timetable, { grid: [], mappings: [] });
    setTimetableGrid(Array.isArray(timetableData) ? timetableData : timetableData.grid || []);
    setCustomSubjectNames(readLocal(STORAGE_KEYS.subjectNames, {}));
    setNotifications(readLocal("kl-edge.recentUpdates", []));
    setCgpaData(readLocal(STORAGE_KEYS.cgpa, null));
    setTargetAttendance(readLocal("kl-edge.target", 75));
  }, []);

  const performBackgroundSync = useCallback(async (isManual = false, trigger = null) => {
    await performSharedSync({
      isManual,
      trigger: trigger || (isManual ? "MANUAL" : "AUTO_15MIN"),
      onMessage: (msg) => setMessage(msg),
      onSuccessMessage: (msg, durationMs) => {
        setSuccessMessage(msg);
        setTimeout(() => setSuccessMessage(""), durationMs || 3000);
      },
      onChanges: (changes) => {
        setSyncChanges(changes);
        setShowChangesPopup(true);
      }
    });
  }, []);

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

  const handleFullResync = useCallback(async () => {
    const lmsTok = readLocal(STORAGE_KEYS.lmsToken, null);
    const tasks = [
      performBackgroundSync(true, "MANUAL"),
      updateStreak()
    ];
    if (lmsTok) {
      tasks.push(handleLmsSync(lmsTok));
    }
    await Promise.allSettled(tasks);
  }, [performBackgroundSync, updateStreak, handleLmsSync]);

  useEffect(() => {
    loadLocalData();
    if (isSyncInProgress()) {
      setSyncBusy(true);
      setSyncStatus("SYNCING");
    }

    let idleResetTimer;
    const handleSyncStatus = (e) => {
      const detail = e?.detail || {};
      clearTimeout(idleResetTimer);
      setSyncBusy(Boolean(detail.busy));
      if (detail.status) {
        setSyncStatus(detail.status);
        if (!detail.busy && detail.status !== "IDLE") {
          idleResetTimer = setTimeout(() => setSyncStatus("IDLE"), 5000);
        }
      }
    };

    const handleSyncUpdated = (e) => {
      loadLocalData();
      const detail = e?.detail || {};
      if (!detail.isManual && Array.isArray(detail.changes) && detail.changes.length > 0) {
        setSyncChanges(detail.changes);
        setShowChangesPopup(true);
      }
    };

    window.addEventListener("kl-edge:sync-status", handleSyncStatus);
    window.addEventListener("kl-edge:sync-updated", handleSyncUpdated);
    return () => {
      clearTimeout(idleResetTimer);
      window.removeEventListener("kl-edge:sync-status", handleSyncStatus);
      window.removeEventListener("kl-edge:sync-updated", handleSyncUpdated);
    };
  }, [loadLocalData]);

  useEffect(() => {
    const interval = setInterval(() => {
      const up = readLocal(STORAGE_KEYS.lastUpdated, null);
      setRelativeTime(getRelativeTimeString(up));
    }, 30000);
    return () => clearInterval(interval);
  }, []);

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
    if (diffDays <= 7) return { color: "border-[#fbbf24]/20 bg-white/[0.06]", text: "text-[#fbbf24] font-bold", label: `Due in ${diffDays} days`, dot: "○" };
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
              className="tap flex h-10 items-center gap-1.5 border-2 border-[#c2781a] bg-[#18181b] px-3 font-display text-xs font-bold text-[#fbbf24] transition-colors hover:border-[#facc15] hover:bg-[#232329] shadow-[2px_2px_0_0_#000]"
              title={`${streakStats.streak} Day Streak`}
            >
              <Flame size={15} className="text-amber-400" />
              <span>{streakStats.streak}</span>
            </Link>
          )}

          <button
            onClick={handleFullResync}
            disabled={syncBusy || lmsBusy}
            className="tap pixel-btn-primary inline-flex h-10 items-center gap-1.5 px-3.5 font-display text-xs font-bold disabled:opacity-50"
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
                <div className="font-display text-xs font-bold uppercase tracking-wider text-[#fbbf24] flex items-center gap-1.5">
                  <Calendar size={13} /> {relativeDay}{timeStr ? `, ${timeStr}` : ""}
                </div>
                <div className="text-lg font-bold text-[#fafafa] leading-tight">
                  {ch.subject || ch.newSubject || ch.courseCode}
                </div>
                <div className="border-2 border-[#78350f] bg-[#18181b] p-3.5 text-xs font-semibold text-zinc-200 space-y-1.5">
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
                  <div key={idx} className="border-2 border-[#78350f] bg-[#18181b] p-3 text-xs font-semibold text-zinc-200">
                    <div className="flex justify-between items-start gap-2">
                      <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">{relativeDay}</span>
                      <span className="text-[10px] text-[#fbbf24] font-bold">{changeDesc}</span>
                    </div>
                    <h4 className="mt-1 text-sm font-bold text-[#fafafa] leading-tight">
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
      <div className="mb-4 flex items-center justify-between border-2 border-[#78350f] bg-[#121215] px-4 py-2.5 text-xs font-semibold text-zinc-300 shadow-[3px_3px_0_0_#000]">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2.5 w-2.5 ${
              syncStatus === "SYNCING"
                ? "bg-amber-400 animate-pulse"
                : syncStatus === "LIVE_SYNCED"
                ? "bg-emerald-400"
                : syncStatus === "PARTIAL"
                ? "bg-amber-300"
                : syncStatus === "CACHED_ONLY"
                ? "bg-sky-400"
                : syncStatus === "FAILED"
                ? "bg-rose-400"
                : "bg-[#f59e0b]"
            }`}
          />
          <span>
            {syncStatus === "SYNCING" && "Syncing ERP & streak data..."}
            {syncStatus === "LIVE_SYNCED" && "Live ERP data synced"}
            {syncStatus === "PARTIAL" && "Partial sync (some modules cached/failed)"}
            {syncStatus === "CACHED_ONLY" && `Showing cached data (${relativeTime})`}
            {syncStatus === "FAILED" && "Couldn't refresh. Showing saved data."}
            {syncStatus === "IDLE" && `Last updated ${relativeTime}`}
          </span>
        </div>
        <span className="font-mono text-[11px] text-zinc-400">
          {lastUpdated ? new Date(lastUpdated).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Auto-sync"}
        </span>
      </div>

      {message && (
        <div className="mb-4 border-2 border-[#f59e0b] bg-amber-950/50 px-4 py-2.5 text-xs font-bold text-amber-200">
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
              <p className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-[#fbbf24]">
                ATTENDANCE
              </p>
              <Link
                to="/subjects"
                aria-label="Manage Attendance"
                className="flex h-9 w-9 items-center justify-center border-2 border-[#c2781a] bg-[#18181b] text-[#fbbf24] transition-colors hover:border-[#facc15] hover:bg-[#232329]"
              >
                <Zap size={16} />
              </Link>
            </div>

            <div className="mt-3">
              <p className="font-display text-4xl md:text-5xl font-bold tracking-tight text-[#fafafa]">
                {attendancePct != null ? `${attendancePct}%` : "--"}
              </p>
              <div className="mt-4">
                <GlassProgressBar value={attendancePct ?? 0} tone={attendanceBarTone} height="h-3" />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between font-display text-[10px] font-bold tracking-wider">
              <span className="text-zinc-400 uppercase">TARGET: {targetAttendance}%</span>
              <Link to="/subjects" className="inline-flex items-center gap-1 text-[#fbbf24] hover:underline uppercase">
                MANAGE <ChevronRight size={13} />
              </Link>
            </div>
          </GlassCard>

          {/* Next / Ongoing Class Card */}
          <GlassCard className="col-span-1 lg:col-span-4 p-4 md:p-6 flex flex-col justify-between">
            <div className="flex items-center gap-2 text-zinc-400">
              <BookOpen size={14} className="shrink-0 text-[#fbbf24]" />
              <p className="font-display text-[10px] font-bold uppercase tracking-[0.14em]">
                {presentClass ? "ONGOING" : "NEXT"}
              </p>
            </div>

            {isTodayHoliday && todayHoliday ? (
              <div className="my-3">
                <p className="text-base md:text-lg font-bold text-[#fafafa] leading-tight line-clamp-2">
                  {todayHoliday.name}
                </p>
                <p className="mt-1.5 text-xs font-bold text-[#fbbf24]">Holiday • No classes</p>
              </div>
            ) : activeFocusClass ? (
              <div className="my-3">
                <p className="font-display text-lg md:text-2xl font-bold text-[#fafafa] leading-tight truncate">
                  {activeFocusClass.courseCode || activeFocusClass.subjectName}
                </p>
                <p className="mt-1 text-xs font-medium text-zinc-300 truncate">
                  {activeFocusClass.subjectName}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold text-[#fbbf24]">
                  <span>{activeFocusClass.timeString || activeFocusClass.slot}</span>
                  {activeFocusClass.classTypeLabel && (
                    <span className="border-2 border-[#c2781a] bg-amber-950/50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#fbbf24]">
                      {activeFocusClass.classTypeLabel}
                    </span>
                  )}
                  {activeFocusClass.classroom && (
                    <span className="border-2 border-[#78350f] bg-[#18181b] px-2 py-0.5 text-[11px] text-[#fafafa]">
                      {activeFocusClass.classroom}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="my-3">
                <p className="font-display text-base md:text-lg font-bold text-[#fafafa]">All Done</p>
                <p className="mt-1 text-xs font-medium text-zinc-400">No more classes today</p>
              </div>
            )}

            <Link to="/timetable" className="font-display text-[10px] font-bold uppercase tracking-wider text-zinc-400 hover:text-[#fbbf24]">
              {classesRemaining > 0 ? `${classesRemaining} remaining today` : "View schedule →"}
            </Link>
          </GlassCard>

          {/* Academic Snapshot Card (CGPA & Streak / Assignments) */}
          <GlassCard className="col-span-1 lg:col-span-3 p-4 md:p-6 flex flex-col justify-between">
            <div className="flex items-center gap-2 text-zinc-400">
              <Award size={14} className="shrink-0 text-[#fbbf24]" />
              <p className="font-display text-[10px] font-bold uppercase tracking-[0.14em]">ACADEMICS</p>
            </div>

            <div className="my-3">
              <p className="font-display text-lg md:text-2xl font-bold text-[#fafafa] leading-tight">
                {cgpaValue != null ? `${cgpaValue} CGPA` : `${rawSubjects.length} Courses`}
              </p>
              <p className="mt-1.5 text-xs font-bold text-[#fbbf24]">
                {lmsToken
                  ? urgentAssignmentsCount > 0
                    ? `${urgentAssignmentsCount} urgent due`
                    : `${lmsAssignments.length} assignments`
                  : `${streakStats.streak || 0} day streak`}
              </p>
            </div>

            <Link to="/cgpa" className="font-display text-[10px] font-bold uppercase tracking-wider text-zinc-400 hover:text-[#fbbf24]">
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
                <span className="border-2 border-[#c2781a] bg-[#18181b] px-3 py-1 font-display text-[10px] font-bold text-[#fbbf24]">
                  {todayName}
                </span>
              }
              className="mb-4"
            />

            {isTodayHoliday && todayHoliday ? (
              <div className="border-2 border-[#c2781a] bg-[#18181b] p-5">
                <p className="font-display text-xs font-bold uppercase tracking-wider text-[#fbbf24]">
                  {todayHoliday.isSocialService ? "Social Service Activity" : "University Holiday"}
                </p>
                <h3 className="mt-1.5 text-lg font-bold text-[#fafafa]">{todayHoliday.name}</h3>
                {todayHoliday.subEvent && (
                  <p className="mt-1 text-xs font-semibold text-zinc-300">{todayHoliday.subEvent}</p>
                )}
                <div className="mt-4 flex items-center justify-between border-t-2 border-[#78350f] pt-3">
                  <span className="text-xs text-zinc-400">Timetable suspended today</span>
                  <Link to="/calendar" className="text-xs font-bold text-[#fbbf24] hover:underline">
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
                      className="flex items-center gap-4 border-2 border-[#78350f] bg-[#18181b] px-4 py-3.5 transition-colors hover:border-[#c2781a] hover:bg-[#1f1f25]"
                    >
                      <div className="w-16 shrink-0 text-center">
                        <p className="font-mono text-sm font-bold text-[#fafafa] leading-tight">{mainTime}</p>
                        {meridiem && <p className="text-[10px] font-bold text-zinc-400">{meridiem}</p>}
                      </div>
                      <div className="h-8 w-0.5 shrink-0 bg-[#78350f]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm md:text-base font-bold text-[#fafafa]">{cls.title}</p>
                        <p className="mt-0.5 truncate text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                          {cls.classroom ? `RM-${cls.classroom}` : cls.courseCode || "Class"}{" "}
                          {cls.classTypeLabel && (
                            <span className="text-[#fbbf24]">• {cls.classTypeLabel} </span>
                          )}
                          <span className="text-[#f59e0b]">• {cls.slot}</span>
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="border-2 border-dashed border-[#78350f] bg-[#18181b] py-10 text-center">
                <Clock size={26} className="mx-auto text-zinc-500" />
                <p className="mt-2.5 text-sm font-bold text-zinc-300">
                  {timetableGrid.length === 0 ? "No timetable synced yet" : "No classes scheduled today"}
                </p>
                <p className="mt-1 text-xs text-zinc-400">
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
                    className="tap group flex flex-col items-center justify-center gap-2.5 border-2 border-[#78350f] bg-[#18181b] p-3.5 text-center transition-colors duration-100 hover:border-[#f59e0b] hover:bg-[#232329] shadow-[2px_2px_0_0_#000]"
                  >
                    <Icon size={20} className="text-[#fbbf24] transition-transform group-hover:scale-110" />
                    <span className="font-display text-[11px] font-bold text-zinc-200 group-hover:text-[#fafafa]">{item.label}</span>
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
            className="group block pixel-box-bright bg-[#141418] p-5 md:p-6 transition-colors duration-150 hover:bg-[#1b1b21]"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start sm:items-center gap-4 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center border-2 border-[#f59e0b] bg-amber-950/50 text-[#fbbf24]">
                  <Gamepad2 size={24} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="border-2 border-[#f59e0b] bg-amber-950/60 px-2.5 py-0.5 font-display text-[9px] font-bold uppercase tracking-[0.14em] text-[#fbbf24]">
                      Featured Game
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-display text-base md:text-lg font-bold text-[#fafafa]">
                    KL University Simulator
                  </h3>
                  <p className="mt-0.5 text-xs md:text-sm text-zinc-300">
                    Experience virtual KL campus life, manage your semester, and explore the interactive simulator!
                  </p>
                </div>
              </div>

              <span className="tap pixel-btn-primary inline-flex h-11 shrink-0 items-center justify-center gap-2 px-5 font-display text-xs font-bold">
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
                <h3 className="font-display text-base md:text-lg font-bold text-[#fafafa]">Assignment Deadlines</h3>
                <p className="mt-1 text-xs md:text-sm text-zinc-400">
                  Connect your KL University LMS account to track upcoming Moodle deadlines.
                </p>
              </div>
              <GlassButton variant="primary" onClick={() => setShowLmsModal(true)} className="h-11 px-6 shrink-0">
                Connect LMS
              </GlassButton>
            </GlassPanel>
          ) : (
            <GlassPanel className="p-5 md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#78350f] pb-4 mb-4">
                <div>
                  <h3 className="font-display text-base md:text-lg font-bold text-[#fafafa] flex items-center gap-2">
                    Moodle Assignments
                    {urgentAssignmentsCount > 0 && (
                      <span className="border-2 border-[#f59e0b] bg-amber-950/60 px-2.5 py-0.5 font-display text-[10px] font-bold text-[#fbbf24]">
                        {urgentAssignmentsCount} need attention
                      </span>
                    )}
                  </h3>
                  <div className="flex items-center gap-2 mt-1 text-[11px] font-semibold text-zinc-400">
                    <span className="text-emerald-400 flex items-center gap-1">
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
                  <div className="border-2 border-rose-500 bg-rose-950/50 p-5 text-center sm:col-span-2 lg:col-span-3">
                    <AlertCircle size={20} className="mx-auto text-rose-400 mb-1" />
                    <p className="text-sm font-bold text-rose-200">LMS Sync Notice</p>
                    <p className="mt-1 text-xs text-rose-300/90">{lmsError}</p>
                  </div>
                ) : lmsAssignments.length === 0 ? (
                  <div className="text-center py-8 sm:col-span-2 lg:col-span-3">
                    <p className="text-sm font-bold text-zinc-300">No pending assignments</p>
                    <p className="mt-1 text-xs text-zinc-400">You're all caught up!</p>
                  </div>
                ) : (
                  lmsAssignments.slice(0, 3).map((assignment) => {
                    const urgency = getUrgency(assignment.dueDate);
                    return (
                      <div key={assignment.id} className={`flex flex-col justify-between gap-3 border-2 p-4 transition-colors ${urgency.color}`}>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 line-clamp-1">
                            {assignment.course}
                          </p>
                          <h4 className="mt-1 text-sm font-bold text-[#fafafa] line-clamp-2">{assignment.title}</h4>
                          <div className="mt-2.5 flex flex-col gap-1 text-xs">
                            <span className="text-zinc-300">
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
                          className="tap mt-auto flex items-center justify-center border-2 border-[#c2781a] bg-[#18181b] px-4 py-2 text-xs font-bold text-[#fafafa] transition-colors hover:border-[#facc15] hover:text-[#fbbf24]"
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
                  <Link to="/assignments" className="text-xs font-bold text-[#fbbf24] hover:underline">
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
          <div className="mb-5 flex items-center justify-center gap-2 font-display text-xs font-bold tracking-[0.2em] text-[#fbbf24] uppercase">
            <Flame size={16} className="text-amber-400" /> STREAK
          </div>
          <span className="text-[72px] leading-none font-black text-white">{streakStats?.streak || 0}</span>
          <span className="mt-2 text-xs font-black tracking-[0.3em] text-slate-400 uppercase">DAYS</span>
          <div className="mt-6 rounded-full border border-[#fbbf24]/25 bg-[#fbbf24]/10 px-5 py-2 text-xs font-bold text-[#fbbf24]">
            {streakMessage || "Keep your streak going!"}
          </div>
        </div>
      </GlassModal>

      <Footer />
    </Layout>
  );
}
