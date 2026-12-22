import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Flag, Clock, Calendar, CalendarOff, Sparkles, Users } from "lucide-react";
import { Layout } from "../components/Layout.jsx";
import { GlassPanel, GlassCard } from "../components/glass/index.js";
import { readLocal, STORAGE_KEYS } from "../utils/storage.js";
import { 
  buildSubjectNameMap, 
  formatSlotWithTime, 
  getSubjectDisplayName, 
  parseCellValue,
  dayNames,
  dayOrder,
  buildWeekSchedule,
  getTodayRows,
  mergeConsecutiveClasses
} from "../utils/timetable.js";
import { 
  getWeekHolidayMap 
} from "../utils/holidays.js";

function getTodayName() {
  return dayNames[new Date().getDay()];
}

export default function Timetable() {
  const [grid, setGrid] = useState([]);
  const [syncStatus, setSyncStatus] = useState(null);
  const [attendance, setAttendance] = useState([]);
  const [customSubjectNames, setCustomSubjectNames] = useState({});
  const [showRegularWhenHoliday, setShowRegularWhenHoliday] = useState(false);

  const today = getTodayName();
  const weekMap = useMemo(() => getWeekHolidayMap(), []);

  const { schedule } = useMemo(() => buildWeekSchedule(grid), [grid]);
  const daysWithData = dayOrder.filter((day) => schedule[day]?.length);
  const [selectedDay, setSelectedDay] = useState(today);
  const selectedDayInitialized = useRef(false);

  const selectedDayInfo = weekMap[selectedDay] || null;
  const isSelectedDayHoliday = !!selectedDayInfo?.holiday;
  const selectedHoliday = selectedDayInfo?.holiday || null;

  const todayRows = daysWithData.length ? schedule[today] || [] : getTodayRows(grid, today);
  const selectedRowsRaw = daysWithData.length
    ? schedule[selectedDay] || []
    : selectedDay === today
      ? todayRows
      : [];
  const selectedRows = useMemo(() => mergeConsecutiveClasses(selectedRowsRaw), [selectedRowsRaw]);
  const totalSlots = selectedRows.length;

  useEffect(() => {
    if (selectedDayInitialized.current) return;
    if (!grid.length) return;
    selectedDayInitialized.current = true;
  }, [grid.length]);

  useEffect(() => {
    const data = readLocal(STORAGE_KEYS.timetable, { grid: [], mappings: [] });
    setSyncStatus(readLocal(STORAGE_KEYS.timetableStatus, null));
    setAttendance(readLocal(STORAGE_KEYS.attendance, []));
    setCustomSubjectNames(readLocal(STORAGE_KEYS.subjectNames, {}));
    if (Array.isArray(data)) {
      setGrid(data);
    } else {
      setGrid(data.grid || []);
    }
  }, []);

  const subjectMap = useMemo(
    () => buildSubjectNameMap(attendance, customSubjectNames),
    [attendance, customSubjectNames]
  );

  return (
    <Layout
      title="Timetable"
      subtitle="WEEKLY SCHEDULE"
      action={
        <Link
          to="/calendar"
          className="tap inline-flex h-10 items-center gap-1.5 rounded-2xl border border-white/[0.15] bg-white/[0.08] px-3.5 text-xs font-bold text-[#e9dcc9] backdrop-blur-xl transition-all hover:bg-white/[0.14]"
        >
          <CalendarDays size={15} />
          <span className="hidden sm:inline">Academic Calendar</span>
        </Link>
      }
    >
      {grid.length > 0 ? (
        <GlassPanel className="p-4 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                Selected Day
              </p>
              <div className="mt-1 flex items-center gap-2.5">
                <h2 className="text-xl md:text-2xl font-black text-white">{selectedDay}</h2>
                {selectedDayInfo?.dateKey && (
                  <span className="text-xs font-semibold text-slate-400">
                    ({selectedDayInfo.dateKey})
                  </span>
                )}
                {isSelectedDayHoliday && (
                  <span className="rounded-full border border-amber-400/25 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                    Holiday
                  </span>
                )}
              </div>
            </div>
            <span className="rounded-full border border-white/[0.12] bg-white/[0.08] px-3 py-1 text-xs font-bold text-[#e9dcc9]">
              {isSelectedDayHoliday && !showRegularWhenHoliday
                ? "Holiday"
                : `${totalSlots} slot${totalSlots === 1 ? "" : "s"}`}
            </span>
          </div>

          {/* Day Selector Pills */}
          <div className="mt-4 flex flex-wrap gap-2">
            {dayOrder.map((day) => {
              const dayInfo = weekMap[day];
              const isDayHoliday = !!dayInfo?.holiday;
              const isSelected = selectedDay === day;

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    setSelectedDay(day);
                    setShowRegularWhenHoliday(false);
                  }}
                  className={`tap relative rounded-full px-3.5 py-1.5 text-xs font-bold transition-all flex items-center gap-1.5 ${
                    isSelected
                      ? "bg-[#e9dcc9] text-[#0b0e14] shadow-sm"
                      : isDayHoliday
                      ? "border border-amber-400/20 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                      : "border border-white/[0.12] bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white"
                  }`}
                >
                  <span>{day}</span>
                  {dayInfo?.isToday && (
                    <span
                      className={`inline-block h-1.5 w-1.5 rounded-full ${
                        isSelected ? "bg-[#0b0e14]" : "bg-[#e9dcc9]"
                      }`}
                      title="Today"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Holiday View */}
          {isSelectedDayHoliday ? (
            <div className="mt-5 space-y-4">
              <div className="rounded-[24px] border border-amber-400/25 bg-amber-500/[0.08] p-6 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/25 bg-amber-500/15 text-amber-300">
                  {selectedHoliday.isSocialService ? <Users size={22} /> : selectedHoliday.isSundayFestival ? <Sparkles size={22} /> : <CalendarOff size={22} />}
                </div>
                <span className="mt-3 inline-block rounded-full border border-amber-400/25 bg-amber-500/15 px-3 py-0.5 text-[10px] font-bold text-amber-200 uppercase tracking-wider">
                  {selectedHoliday.category}
                </span>
                <h3 className="mt-2 text-xl font-black text-white">
                  Holiday due to {selectedHoliday.name}
                </h3>
                {selectedHoliday.subEvent && (
                  <p className="mt-1 text-sm font-bold text-[#e9dcc9]">
                    {selectedHoliday.subEvent}
                  </p>
                )}
                {selectedHoliday.activityNotes && (
                  <div className="mt-4 mx-auto max-w-lg rounded-2xl border border-white/10 bg-white/[0.06] p-3.5 text-left text-xs text-slate-200">
                    <p className="font-bold flex items-center gap-1.5 text-amber-300">
                      <Flag size={13} />
                      Mandatory University Requirements:
                    </p>
                    <p className="mt-1 leading-relaxed pl-5 text-slate-300">
                      {selectedHoliday.activityNotes}
                    </p>
                  </div>
                )}
                <p className="mt-3 text-xs font-semibold text-slate-400">
                  Timetable is suspended on this day. No regular classes scheduled.
                </p>

                <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => setShowRegularWhenHoliday(!showRegularWhenHoliday)}
                    className="text-xs font-bold text-slate-300 hover:text-white underline transition-colors"
                  >
                    {showRegularWhenHoliday ? "Hide regular weekday timetable" : "View regular timetable for reference"}
                  </button>
                  <Link to="/calendar" className="text-xs font-bold text-[#e9dcc9] hover:underline">
                    View Academic Calendar →
                  </Link>
                </div>
              </div>

              {showRegularWhenHoliday && (
                <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.04] p-4 space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 text-center">
                    Reference Only: Regular {selectedDay} Schedule (Suspended)
                  </p>
                  {selectedRows.length ? (
                    selectedRows.map((item, index) => {
                      const { courseCode, classroom, classTypeLabel } = parseCellValue(item.value);
                      const subjectName = getSubjectDisplayName(courseCode, subjectMap);

                      return (
                        <div
                          key={`ref-${selectedDay}-${item.slot}-${index}`}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 opacity-80"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[#e9dcc9]">
                                {formatSlotWithTime(item.slot)}
                              </p>
                              {classTypeLabel && (
                                <span className="rounded-md border border-white/15 bg-white/[0.08] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-200">
                                  {classTypeLabel}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-sm font-black text-white truncate">
                              {subjectName || courseCode}
                            </p>
                            {subjectName && (
                              <p className="text-[10px] font-semibold text-slate-400 uppercase">{courseCode}</p>
                            )}
                          </div>
                          {classroom && (
                            <span className="shrink-0 rounded-xl border border-white/10 bg-white/[0.06] px-2.5 py-1 text-xs font-bold text-white">
                              {classroom}
                            </span>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-center text-slate-400 py-2">No regular classes on this weekday.</p>
                  )}
                </div>
              )}
            </div>
          ) : selectedRows.length ? (
            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
              {selectedRows.map((item, index) => {
                const { courseCode, classroom, classTypeLabel } = parseCellValue(item.value);
                const subjectName = getSubjectDisplayName(courseCode, subjectMap);

                return (
                  <div
                    key={`${selectedDay}-${item.slot}-${index}`}
                    className="flex items-center justify-between gap-3 rounded-[22px] border border-white/[0.12] bg-white/[0.06] p-4 transition-all hover:bg-white/[0.10]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#e9dcc9]">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={12} />
                          <span>{formatSlotWithTime(item.slot)}</span>
                        </span>
                        {classTypeLabel && (
                          <span className="rounded-lg border border-[#e9dcc9]/30 bg-[#e9dcc9]/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#e9dcc9]">
                            {classTypeLabel}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm md:text-base font-black text-white leading-snug">
                        {subjectName || courseCode}
                      </p>
                      {subjectName && (
                        <p className="mt-0.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                          {courseCode}
                        </p>
                      )}
                    </div>
                    {classroom && (
                      <span className="shrink-0 rounded-xl border border-white/[0.14] bg-white/[0.08] px-3 py-1.5 text-xs font-black text-white">
                        {classroom}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-white/15 bg-white/[0.04] py-10 text-center">
              <Calendar size={28} className="mx-auto text-slate-500 mb-2" />
              <p className="font-bold text-slate-300">
                {selectedDay === "Sunday"
                  ? "It's Sunday, enjoy your holiday!"
                  : `No classes scheduled for ${selectedDay}.`}
              </p>
            </div>
          )}
        </GlassPanel>
      ) : (
        <GlassCard className="p-10 text-center">
          <Calendar size={34} className="mx-auto text-slate-500 mb-3" />
          <p className="font-black text-white text-base">
            {syncStatus?.status === "empty" ? "Timetable not available from ERP" : "No timetable synced yet"}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            {syncStatus?.message || "Configure credentials in Settings or click Resync on the Dashboard."}
          </p>
        </GlassCard>
      )}
    </Layout>
  );
}
