import { useState, useEffect, useCallback } from "react";
import { Layout } from "../components/Layout.jsx";
import { GlassPanel, GlassCard } from "../components/glass/index.js";
import { getStreakStats, logVisit, syncLeaderboard, fetchVisits } from "../utils/streak.js";
import { readLocal, STORAGE_KEYS, writeLocal } from "../utils/storage.js";
import { Flame, Calendar as CalendarIcon, Info, Trophy, Users, Globe } from "lucide-react";

export default function Streak() {
  const [stats, setStats] = useState({ streak: 0, longestStreak: 0, totalActiveDays: 0, activeDaysThisMonth: 0, visits: [] });
  const [leaderboard, setLeaderboard] = useState([]);
  const [userRank, setUserRank] = useState(null);
  const [userData, setUserData] = useState(null);
  const [activeTab, setActiveTab] = useState("overall");
  
  const [isPublic, setIsPublic] = useState(() => {
    return readLocal("kl-edge.leaderboardPublic", true);
  });
  
  const credentials = readLocal(STORAGE_KEYS.credentials, { erpId: "" });
  const erpId = credentials.erpId;

  const fetchLeaderboard = useCallback(async () => {
    if (!erpId) return;
    try {
      const API_BASE = import.meta.env.VITE_API_BASE || "";
      const res = await fetch(`${API_BASE}/api/leaderboard?erpId=${erpId}&group=${activeTab}`);
      const data = await res.json();
      setLeaderboard(data.leaderboard || []);
      setUserRank(data.userRank);
      setUserData(data.userData);
    } catch (e) {
      console.error(e);
    }
  }, [erpId, activeTab]);

  const updateStreak = useCallback(async () => {
    if (!erpId) return;
    
    await logVisit(erpId);
    const visits = await fetchVisits(erpId);
    
    const currentStats = getStreakStats(visits);
    setStats(currentStats);
    
    await syncLeaderboard(erpId, currentStats, isPublic);
    await fetchLeaderboard();
  }, [isPublic, erpId, fetchLeaderboard]);

  useEffect(() => {
    updateStreak();
    
    let lastUpdateTs = Date.now();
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
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleVisibility);
    };
  }, [updateStreak]);

  const togglePrivacy = () => {
    const nextVal = !isPublic;
    setIsPublic(nextVal);
    writeLocal("kl-edge.leaderboardPublic", nextVal);
  };

  const visitsSet = new Set(stats.visits);
  
  // Basic calendar logic
  const today = new Date();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay(); // 0 is Sunday
  
  const firstDayShifted = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;

  const calendarDays = [];
  for (let i = 0; i < firstDayShifted; i++) {
    calendarDays.push(null);
  }
  for (let i = 1; i <= daysInMonth; i++) {
    const d = new Date(currentYear, currentMonth, i);
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    calendarDays.push({
      date: i,
      dateStr,
      isSunday: d.getDay() === 0,
      isVisited: visitsSet.has(dateStr),
      isFuture: d > today
    });
  }

  const weekDays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  return (
    <Layout title="Streaks & Leaderboard" subtitle="ENGAGEMENT & RANKINGS">
      <div className="space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* MY STREAK Section */}
          <GlassPanel className="lg:col-span-7 p-5 md:p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/[0.10]">
              <div className="flex items-center gap-2">
                <Flame size={18} className="text-amber-400" />
                <h2 className="text-xs font-bold text-[#e9dcc9] uppercase tracking-[0.18em]">MY STREAK</h2>
              </div>
              <span className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-bold text-slate-300">
                Active Tracker
              </span>
            </div>

            <div className="mt-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/25 bg-amber-500/10 text-amber-300">
                  <Flame size={30} />
                </div>
                <div>
                  <p className="text-3xl md:text-4xl font-black text-white">{stats.streak} Days</p>
                  <div className="flex flex-wrap gap-3 text-xs font-semibold text-slate-400 mt-1.5">
                    <span>Longest: <b className="text-[#e9dcc9]">{stats.longestStreak} Days</b></span>
                    <span>•</span>
                    <span>Total Active: <b className="text-white">{stats.totalActiveDays}</b></span>
                  </div>
                </div>
              </div>
            </div>
          </GlassPanel>

          {/* Privacy + Info Column */}
          <div className="lg:col-span-5 space-y-4">
            <GlassCard className="flex items-center justify-between p-5">
              <div className="min-w-0 flex-1 pr-3">
                <h4 className="text-sm font-black text-white">Appear on Leaderboard</h4>
                <p className="mt-0.5 text-xs text-slate-400">
                  {isPublic ? "Your ERP ID is visible on public rankings" : "Hidden from public rankings"}
                </p>
              </div>
              <button
                type="button"
                onClick={togglePrivacy}
                className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border border-white/15 transition-colors duration-200 ease-in-out focus:outline-none"
                style={{ backgroundColor: isPublic ? "#e9dcc9" : "rgba(255, 255, 255, 0.14)" }}
              >
                <span className="sr-only">Toggle Privacy</span>
                <span
                  className="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#0b0e14] shadow transition duration-200 ease-in-out"
                  style={{ transform: isPublic ? "translateX(20px)" : "translateX(0px)" }}
                />
              </button>
            </GlassCard>

            <GlassCard className="flex items-start gap-3 p-4">
              <Info className="mt-0.5 text-[#e9dcc9] shrink-0" size={16} />
              <p className="text-xs font-medium text-slate-300 leading-relaxed">
                Sundays missed don&apos;t break your streak. Visiting on Sundays still counts toward your total!
              </p>
            </GlassCard>
          </div>
        </div>

        {/* LEADERBOARD + CALENDAR */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEADERBOARD Section */}
          <GlassPanel className="lg:col-span-6 p-5 md:p-6">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.10] mb-4">
              <div className="flex items-center gap-2">
                <Trophy size={18} className="text-[#e9dcc9]" />
                <h2 className="text-xs font-bold text-[#e9dcc9] uppercase tracking-[0.18em]">STREAK LEADERBOARD</h2>
              </div>
            </div>

            <div className="space-y-2">
              {leaderboard.map((user, idx) => {
                const rank = idx + 1;
                let medal = "";
                if (rank === 1) medal = "#1";
                else if (rank === 2) medal = "#2";
                else if (rank === 3) medal = "#3";

                const isMe = user.erp_id === erpId || (user.erp_id.includes("***") && userRank === rank && isPublic);

                return (
                  <div
                    key={idx}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border transition-colors ${
                      isMe
                        ? "border-[#e9dcc9]/30 bg-[#e9dcc9]/12"
                        : "border-white/[0.08] bg-white/[0.04]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 text-center font-bold text-sm text-slate-400">{medal || `${rank}.`}</span>
                      <span className={`font-black text-sm ${isMe ? "text-[#e9dcc9]" : "text-white"}`}>
                        {user.erp_id} {isMe ? "(You)" : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                      <Flame size={14} className="text-amber-400" />
                      {user.current_streak} days
                    </div>
                  </div>
                );
              })}

              {leaderboard.length === 0 && (
                <div className="text-center py-6 text-slate-400 text-xs font-bold">No leaderboard data available yet</div>
              )}

              {userRank && userRank > leaderboard.length && (
                <>
                  <div className="text-center text-slate-500 pb-1">•••</div>
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl border border-[#e9dcc9]/30 bg-[#e9dcc9]/12">
                    <div className="flex items-center gap-3">
                      <span className="w-6 text-center font-bold text-sm text-slate-300">{userRank}.</span>
                      <span className="font-black text-sm text-[#e9dcc9]">{erpId} (You)</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                      <Flame size={14} className="text-amber-400" />
                      {stats.streak} days
                    </div>
                  </div>
                </>
              )}
            </div>
          </GlassPanel>

          {/* Activity Calendar */}
          <GlassPanel className="lg:col-span-6 p-5 md:p-6">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.10] mb-4">
              <div className="flex items-center gap-2">
                <CalendarIcon size={17} className="text-[#e9dcc9]" />
                <h3 className="text-sm font-black text-white">
                  {today.toLocaleString("default", { month: "long" })} {currentYear}
                </h3>
              </div>
              <span className="text-[11px] font-bold text-slate-400">
                {stats.activeDaysThisMonth || 0} active this month
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2">
              {weekDays.map((day, idx) => (
                <div key={idx} className="text-center text-[10px] font-bold text-slate-400 uppercase pb-1">
                  {day}
                </div>
              ))}

              {calendarDays.map((dayInfo, idx) => {
                if (!dayInfo) {
                  return <div key={`empty-${idx}`} className="h-11" />;
                }

                let bgColor = "border-white/[0.08] bg-white/[0.04] text-slate-400";
                let icon = null;

                if (dayInfo.isFuture) {
                  bgColor = "border-white/[0.04] bg-white/[0.02] text-slate-600";
                } else if (dayInfo.isVisited) {
                  bgColor = "border-[#e9dcc9]/35 bg-[#e9dcc9]/15 text-[#e9dcc9] font-bold";
                  icon = <Flame size={10} className="text-[#e9dcc9]" />;
                } else if (dayInfo.isSunday) {
                  bgColor = "border-emerald-400/20 bg-emerald-500/[0.08] text-emerald-300 font-bold";
                  icon = "Rest";
                } else {
                  bgColor = "border-rose-400/20 bg-rose-500/[0.08] text-rose-300 font-bold";
                  icon = "×";
                }

                return (
                  <div
                    key={dayInfo.dateStr}
                    className={`flex flex-col items-center justify-center rounded-xl border h-11 w-full ${bgColor} transition-colors`}
                    title={dayInfo.dateStr}
                  >
                    <span className="text-[11px] leading-none">{dayInfo.date}</span>
                    {icon && (
                      <span className="mt-0.5 leading-none" style={{ fontSize: icon === "Rest" ? "8px" : "10px" }}>
                        {icon}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </GlassPanel>
        </div>
      </div>
    </Layout>
  );
}
