import { useEffect, useMemo, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { Settings, RefreshCw, Calendar, MapPin, Armchair, Clock } from "lucide-react";
import { Layout } from "../components/Layout.jsx";
import { GlassPanel, GlassCard, GlassButton } from "../components/glass/index.js";
import { readLocal, STORAGE_KEYS, writeLocal, mergeSeatingPlans } from "../utils/storage.js";
import { fetchSeatingPlan, fetchTimetable, syncSeatingPlanOnly } from "../utils/api.js";
import {
  buildMeta,
  parseMonth,
  parseDateValue,
  parseSlotValue,
  formatSlotText,
  getExamType,
  matchesAcademicYear,
  matchesSemester,
  matchesStudent,
  getExamGroup
} from "../utils/seating.js";

export default function SeatingPlan() {
  const [rawPlan, setRawPlan] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [syncOptions, setSyncOptions] = useState({});
  const [credentials, setCredentials] = useState({});
  const [isFetching, setIsFetching] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState("");

  const reloadSettings = useCallback(() => {
    setRawPlan(readLocal(STORAGE_KEYS.seatingPlan, []));
    setAttendance(readLocal(STORAGE_KEYS.attendance, []));
    setSyncOptions(readLocal(STORAGE_KEYS.syncOptions, {}));
    setCredentials(readLocal(STORAGE_KEYS.credentials, {}));
  }, []);

  useEffect(() => {
    reloadSettings();

    // Auto-refresh when student changes settings in another tab or navigates back
    const handleStorage = (e) => {
      if (
        !e.key ||
        e.key === STORAGE_KEYS.syncOptions ||
        e.key === STORAGE_KEYS.credentials ||
        e.key === STORAGE_KEYS.seatingPlan
      ) {
        reloadSettings();
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener("focus", reloadSettings);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", reloadSettings);
    };
  }, [reloadSettings]);

  // Fetch backend-filtered seating plan and timetable metadata concurrently using Promise.allSettled
  useEffect(() => {
    if (credentials.erpId && syncOptions.academicYear && syncOptions.semesterId) {
      setIsFetching(true);
      const query = {
        erpId: credentials.erpId,
        academicYear: syncOptions.academicYear,
        semesterId: syncOptions.semesterId
      };

      Promise.allSettled([
        fetchSeatingPlan(query),
        fetchTimetable(query)
      ])
        .then(([seatingOutcome, timetableOutcome]) => {
          if (
            seatingOutcome.status === "fulfilled" &&
            seatingOutcome.value?.seatingPlan &&
            Array.isArray(seatingOutcome.value.seatingPlan) &&
            seatingOutcome.value.seatingPlan.length > 0
          ) {
            const currentStored = readLocal(STORAGE_KEYS.seatingPlan, []);
            const updated = mergeSeatingPlans(currentStored, seatingOutcome.value.seatingPlan);
            writeLocal(STORAGE_KEYS.seatingPlan, updated);
            setRawPlan(updated);
          }

          if (
            timetableOutcome.status === "fulfilled" &&
            timetableOutcome.value?.mappings &&
            Array.isArray(timetableOutcome.value.mappings) &&
            timetableOutcome.value.mappings.length > 0
          ) {
            const currentTT = readLocal(STORAGE_KEYS.timetable, { grid: [], mappings: [] });
            if (!currentTT.mappings || currentTT.mappings.length === 0) {
              writeLocal(STORAGE_KEYS.timetable, { ...currentTT, mappings: timetableOutcome.value.mappings });
            }
          }
        })
        .finally(() => setIsFetching(false));
    }
  }, [credentials.erpId, syncOptions.academicYear, syncOptions.semesterId]);

  const handleRefreshSeating = async () => {
    if (!credentials.erpId || !credentials.password) {
      setRefreshMessage("Please enter your ERP credentials in Login Settings first.");
      setTimeout(() => setRefreshMessage(""), 4000);
      return;
    }
    if (!syncOptions.academicYear || !syncOptions.semesterId) {
      setRefreshMessage("Please choose your academic year and semester in Login Settings.");
      setTimeout(() => setRefreshMessage(""), 4000);
      return;
    }

    setIsRefreshing(true);
    setRefreshMessage("");

    try {
      const captchaSessionId = readLocal(STORAGE_KEYS.captchaSessionId, "");
      const res = await syncSeatingPlanOnly({
        erpId: credentials.erpId,
        password: credentials.password,
        academicYear: syncOptions.academicYear,
        semesterId: syncOptions.semesterId,
        captchaSessionId,
        forceRefresh: true
      });

      if (res && res.seatingPlan && Array.isArray(res.seatingPlan)) {
        const currentStored = readLocal(STORAGE_KEYS.seatingPlan, []);
        const updated = mergeSeatingPlans(currentStored, res.seatingPlan);
        writeLocal(STORAGE_KEYS.seatingPlan, updated);
        setRawPlan(updated);
        setRefreshMessage(`Seating synchronized! Found ${res.count ?? res.seatingPlan.length} exam arrangements. ✅`);
      } else {
        setRefreshMessage("Sync completed. No new seating arrangements found on ERP.");
      }
    } catch (err) {
      console.error("[seating:sync] Error:", err);
      setRefreshMessage("Seating sync failed. Please check ERP credentials or portal status.");
    } finally {
      setIsRefreshing(false);
      setTimeout(() => setRefreshMessage(""), 4000);
    }
  };

  const entries = useMemo(() => {
    if (Array.isArray(rawPlan)) return rawPlan;
    if (rawPlan && Array.isArray(rawPlan.entries)) return rawPlan.entries;
    return [];
  }, [rawPlan]);

  // Dynamic heading reflecting selected Academic Year and Semester from Login Settings
  const pageHeading = useMemo(() => {
    const parts = [];
    if (syncOptions.academicYear) parts.push(syncOptions.academicYear);
    if (syncOptions.semesterId) parts.push(String(syncOptions.semesterId).toUpperCase());
    if (parts.length > 0) {
      return `${parts.join(" ")} - SEATING PLAN`;
    }
    return "SEATING PLAN";
  }, [syncOptions.academicYear, syncOptions.semesterId]);

  // Filter seating plan strictly for the student's selected Academic Year and Semester
  const matchingEntries = useMemo(() => {
    if (!entries.length) return [];
    const targetYear = syncOptions.academicYear;
    const targetSem = syncOptions.semesterId;
    const studentId = credentials.erpId;

    if (!targetYear || !targetSem) return [];

    const filtered = entries.filter((entry) => {
      // 1. Student association check
      if (!matchesStudent(entry, studentId)) return false;
      // 2. Academic Year filter
      if (!matchesAcademicYear(entry, targetYear)) return false;
      // 3. Semester filter
      if (!matchesSemester(entry, targetSem)) return false;
      return true;
    });

    // Deduplicate matching entries defensively to ensure no duplicate cards appear
    return mergeSeatingPlans([], filtered);
  }, [entries, syncOptions.academicYear, syncOptions.semesterId, credentials.erpId]);

  // Group all available exam seating plans (INSEM 01, INSEM 02, and ENDSEM) within the selected session
  const groups = useMemo(() => {
    if (!matchingEntries.length) return [];

    const sorted = [...matchingEntries].sort((a, b) => {
      const aDate = parseDateValue(a.date);
      const bDate = parseDateValue(b.date);
      if (aDate != null && bDate != null && aDate !== bDate) {
        return aDate - bDate;
      }
      if (aDate != null && bDate == null) return -1;
      if (aDate == null && bDate != null) return 1;

      const aSlot = parseSlotValue(a.examSlot || a.time);
      const bSlot = parseSlotValue(b.examSlot || b.time);
      if (aSlot !== bSlot) return aSlot - bSlot;

      const aKey = `${a.courseCode || ""}${a.subject || ""}`.toLowerCase();
      const bKey = `${b.courseCode || ""}${b.subject || ""}`.toLowerCase();
      return aKey.localeCompare(bKey);
    });

    const inSemEntries = sorted.filter((entry) => {
      const text = getExamType(entry).toLowerCase();
      return (
        text.includes("in sem") ||
        text.includes("insem") ||
        text.includes("in semester") ||
        text.includes("in-sem")
      );
    });

    const inSemMonths = Array.from(
      new Set(inSemEntries.map((entry) => parseMonth(entry.date)).filter(Boolean))
    ).sort((a, b) => a - b);
    const splitMonth =
      inSemMonths.length > 1 ? inSemMonths[Math.floor((inSemMonths.length - 1) / 2)] : null;

    const inSem1 = [];
    const inSem2 = [];
    const endSem = [];

    sorted.forEach((entry) => {
      const groupType = getExamGroup(entry, splitMonth);
      if (groupType === "insem1") {
        inSem1.push(entry);
      } else if (groupType === "insem2") {
        inSem2.push(entry);
      } else if (groupType === "endsem") {
        endSem.push(entry);
      }
    });

    const deduplicateGroupItems = (items) => {
      const map = new Map();
      items.forEach((item) => {
        const code = String(item.courseCode || item.code || item.subjectCode || item.subject || "").trim().toUpperCase();
        const key = code || `${item.date}_${item.room}_${item.seat}`;
        if (!map.has(key)) {
          map.set(key, { ...item });
        } else {
          const prev = map.get(key);
          const isValid = (v) => v && String(v).trim().toLowerCase() !== "na" && String(v).trim() !== "-";
          map.set(key, {
            ...prev,
            ...item,
            room: isValid(item.room) ? item.room : prev.room,
            seat: isValid(item.seat) ? item.seat : prev.seat,
            block: isValid(item.block) ? item.block : prev.block,
            date: item.date || prev.date,
            time: item.time || prev.time || item.examSlot || prev.examSlot,
            examSlot: item.examSlot || prev.examSlot || item.time || prev.time,
            subject: isValid(item.subject) ? item.subject : (prev.subject || item.subject)
          });
        }
      });
      return Array.from(map.values());
    };

    const result = [];
    if (inSem1.length) result.push({ id: "insem1", label: "INSEM 01", items: deduplicateGroupItems(inSem1) });
    if (inSem2.length) result.push({ id: "insem2", label: "INSEM 02", items: deduplicateGroupItems(inSem2) });
    if (endSem.length) result.push({ id: "endsem", label: "ENDSEM (Semester End Examination)", items: deduplicateGroupItems(endSem) });
    return result;
  }, [matchingEntries]);

  const courseMap = useMemo(() => {
    const map = {};
    attendance.forEach((item) => {
      if (item.courseCode && item.subject) {
        map[item.courseCode.trim().toUpperCase()] = item.subject.trim();
      }
    });
    const tt = readLocal(STORAGE_KEYS.timetable, { mappings: [] });
    (tt?.mappings || []).forEach((m) => {
      const code = (m.code || m.courseCode || "").trim().toUpperCase();
      const title = (m.title || m.courseTitle || m.subject || "").trim();
      if (code && title && !map[code]) {
        map[code] = title;
      }
    });
    return map;
  }, [attendance]);

  return (
    <Layout
      title={pageHeading}
      subtitle="EXAMINATION SEATING"
      action={
        <div className="flex items-center gap-2">
          <GlassButton
            onClick={handleRefreshSeating}
            disabled={isRefreshing}
            variant="primary"
            className="h-10"
            title="Sync latest seating arrangements from ERP"
          >
            <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
            <span className="hidden sm:inline">{isRefreshing ? "Syncing..." : "Sync Seating"}</span>
          </GlassButton>
        </div>
      }
    >
      <div className="space-y-5">
        {refreshMessage && (
          <div className="rounded-2xl border border-white/[0.15] bg-white/[0.08] px-4 py-3 text-xs font-bold text-[#e9dcc9] backdrop-blur-xl">
            {refreshMessage}
          </div>
        )}

        {/* Active Session Card */}
        <GlassPanel className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 md:p-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
              Active Session from Login Settings
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#e9dcc9] px-3 py-1 text-xs font-black text-[#0b0e14]">
                {syncOptions.academicYear || "Academic Year Not Set"}
              </span>
              <span className="rounded-full border border-white/[0.14] bg-white/[0.08] px-3 py-1 text-xs font-bold text-white">
                {syncOptions.semesterId || "Semester Not Set"}
              </span>
              {matchingEntries.length > 0 && (
                <span className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] font-bold text-slate-300">
                  {matchingEntries.length} exam{matchingEntries.length === 1 ? "" : "s"}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <GlassButton onClick={handleRefreshSeating} disabled={isRefreshing} variant="glass">
              <RefreshCw size={13} className={isRefreshing ? "animate-spin" : ""} />
              <span>{isRefreshing ? "Syncing..." : "Sync Seating"}</span>
            </GlassButton>
            <Link
              to="/settings"
              className="tap inline-flex items-center gap-1.5 rounded-2xl border border-white/[0.14] bg-white/[0.06] px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-white/[0.12] hover:text-white transition-colors"
            >
              <Settings size={13} />
              <span>Settings</span>
            </Link>
          </div>
        </GlassPanel>

        {/* Content Section or Empty State */}
        {matchingEntries.length === 0 ? (
          <GlassCard className="p-10 text-center space-y-3">
            <Armchair className="mx-auto text-slate-500" size={36} />
            <p className="font-black text-white text-base">
              No seating plan available for the selected academic year and semester.
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Currently filtering for <b className="text-slate-200">{syncOptions.academicYear || "unspecified year"}</b> •{" "}
              <b className="text-slate-200">{syncOptions.semesterId || "unspecified semester"}</b>.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <GlassButton onClick={handleRefreshSeating} disabled={isRefreshing} variant="primary">
                <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
                <span>{isRefreshing ? "Syncing ERP..." : "Sync from ERP"}</span>
              </GlassButton>
              <Link
                to="/settings"
                className="tap inline-flex items-center gap-1.5 rounded-2xl border border-white/[0.14] bg-white/[0.08] px-4 py-2 text-xs font-bold text-white hover:bg-white/[0.14] transition-colors"
              >
                <Settings size={14} />
                <span>Open Login Settings</span>
              </Link>
            </div>
          </GlassCard>
        ) : (
          <section className="space-y-6">
            {groups.map((group) => (
              <div key={group.id} className="space-y-3">
                <div className="flex items-center justify-between border-b border-white/[0.10] pb-2">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2 w-2 rounded-full bg-[#e9dcc9]" />
                    <h2 className="text-sm font-black text-white tracking-wide uppercase">{group.label}</h2>
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/[0.07] px-3 py-0.5 text-[10px] font-bold text-[#e9dcc9]">
                    {group.items.length} exam{group.items.length === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {group.items.map((entry, index) => {
                    const code = (entry.courseCode || entry.code || entry.subjectCode || "").trim().toUpperCase();
                    const mappedSubject = code ? courseMap[code] : null;
                    let title = mappedSubject || entry.subject || entry.course || entry.title || code || "Seating";

                    if (code && title.toUpperCase().startsWith(code)) {
                      const stripped = title.slice(code.length).replace(/^[\s\-:–—]+/, "").trim();
                      if (stripped) {
                        title = stripped;
                      }
                    }

                    const isTitleSameAsCode = code && title.trim().toUpperCase() === code;
                    const examTypeLabel = entry.examType || "EXAM";

                    return (
                      <GlassCard
                        key={`${group.id}-${code || title}-${index}`}
                        hover
                        className="p-4 md:p-5 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {code && !isTitleSameAsCode && (
                              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                                {code}
                              </span>
                            )}
                            {examTypeLabel && (
                              <span className="rounded-full border border-white/10 bg-white/[0.07] px-2 py-0.5 text-[9px] font-bold uppercase text-[#e9dcc9]">
                                {examTypeLabel}
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 font-black text-sm md:text-base text-white leading-snug">{title}</p>
                        </div>

                        {/* Room and Seat Highlights */}
                        <div className="mt-3.5 flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.08] text-xs font-bold">
                          {entry.room && (
                            <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#e9dcc9]/25 bg-[#e9dcc9]/10 px-2.5 py-1 text-[#e9dcc9]">
                              <MapPin size={12} />
                              <span>Room {entry.room}</span>
                            </span>
                          )}
                          {entry.seat && (
                            <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.07] px-2.5 py-1 text-white">
                              <Armchair size={12} className="text-slate-300" />
                              <span>Seat {entry.seat}</span>
                            </span>
                          )}
                          {entry.block && (
                            <span className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-1 text-xs text-slate-300">
                              <span>Block {entry.block}</span>
                            </span>
                          )}
                        </div>

                        {/* Date & Time Slot */}
                        {(entry.date || entry.time || entry.examSlot) && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-400">
                            {entry.date && (
                              <span className="inline-flex items-center gap-1.5">
                                <Calendar size={11} className="text-slate-400" />
                                <span>{entry.date}</span>
                              </span>
                            )}
                            {(entry.time || entry.examSlot) && (
                              <span className="inline-flex items-center gap-1.5">
                                <Clock size={11} className="text-slate-400" />
                                <span>{formatSlotText(entry.time || entry.examSlot)}</span>
                              </span>
                            )}
                          </div>
                        )}
                      </GlassCard>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>
        )}
      </div>
    </Layout>
  );
}
