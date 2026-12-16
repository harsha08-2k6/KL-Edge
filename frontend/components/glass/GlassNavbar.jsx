import React, { useMemo, useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Search, User, X } from "lucide-react";
import { readLocal, STORAGE_KEYS } from "../../utils/storage.js";

const QUICK_ROUTES = [
  { label: "Dashboard", path: "/", keywords: "home dashboard overview" },
  { label: "Attendance", path: "/subjects", keywords: "attendance percentage subjects classes" },
  { label: "Timetable", path: "/timetable", keywords: "timetable schedule classes today" },
  { label: "Exam Seating", path: "/seating-plan", keywords: "seating exam room seat insem endsem" },
  { label: "CGPA & Results", path: "/cgpa", keywords: "cgpa grades gpa results" },
  { label: "Faculty Directory", path: "/faculty", keywords: "faculty teachers cabin professors" },
  { label: "Campus Map", path: "/map", keywords: "map campus navigation route blocks" },
  { label: "Moodle Assignments", path: "/assignments", keywords: "moodle lms assignments deadlines" },
  { label: "Academic Calendar", path: "/calendar", keywords: "calendar holidays events" },
  { label: "Streaks & Leaderboard", path: "/streak", keywords: "streak leaderboard rank" },
  { label: "Mini-Games", path: "/more/games", keywords: "games snake tic tac toe" },
  { label: "Settings", path: "/settings", keywords: "settings login erp sync credentials" },
];

export function GlassNavbar({ title, subtitle = "CAMPUS COMPANION", isSubPage = false, onBack, action, showSearch = true }) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);

  const credentials = readLocal(STORAGE_KEYS.credentials, {});

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results = [];

    // Search quick pages
    QUICK_ROUTES.forEach((r) => {
      if (r.label.toLowerCase().includes(q) || r.keywords.includes(q)) {
        results.push({ type: "Page", title: r.label, sub: r.path, path: r.path });
      }
    });

    // Search local attendance subjects
    const attendance = readLocal(STORAGE_KEYS.attendance, []);
    if (Array.isArray(attendance)) {
      attendance.forEach((s) => {
        const name = String(s.subject || "");
        const code = String(s.courseCode || "");
        if (name.toLowerCase().includes(q) || code.toLowerCase().includes(q)) {
          results.push({
            type: "Course",
            title: name || code,
            sub: `${code} • ${s.final ?? s.percentage ?? "--"}%`,
            path: "/subjects",
          });
        }
      });
    }

    return results.slice(0, 6);
  }, [searchQuery]);

  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      {/* Left: Title & Mascot */}
      <div className="flex items-center gap-3 min-w-0">
        {isSubPage && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="tap flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/[0.15] bg-white/[0.08] text-slate-200 backdrop-blur-md transition-all hover:bg-white/[0.14] hover:text-white active:scale-95"
          >
            <ArrowLeft size={18} />
          </button>
        )}

        <div className="min-w-0">
          <p className="text-[10px] md:text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
            {subtitle}
          </p>
          <div className="mt-1 flex items-center gap-2.5">
            <h1 className="truncate text-xl md:text-2xl lg:text-[26px] font-black tracking-tight text-white">
              {title}
            </h1>
          </div>
        </div>
      </div>

      {/* Right: Search + Custom Action + Quick Icons */}
      <div className="flex items-center gap-2 md:gap-2.5">
        {showSearch && (
          <div ref={searchRef} className="relative hidden md:block w-60 lg:w-72">
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search courses, faculty, rooms..."
              className="h-10 w-full rounded-full border border-white/[0.15] bg-white/[0.07] pl-9 pr-8 text-xs font-medium text-white placeholder:text-slate-400 backdrop-blur-xl outline-none transition-all focus:border-[#e9dcc9]/50 focus:bg-white/[0.11]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X size={13} />
              </button>
            )}

            {searchOpen && searchQuery.trim() && (
              <div className="absolute right-0 top-12 z-50 w-80 rounded-[22px] border border-white/[0.16] bg-[#101522]/95 p-2 shadow-[0_20px_50px_rgba(0,0,0,0.75)] backdrop-blur-2xl">
                {searchResults.length > 0 ? (
                  <div className="space-y-1">
                    {searchResults.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          navigate(item.path);
                          setSearchQuery("");
                          setSearchOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors hover:bg-white/[0.09]"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="truncate text-xs font-bold text-white">{item.title}</p>
                          <p className="truncate text-[10px] text-slate-400">{item.sub}</p>
                        </div>
                        <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#e9dcc9]">
                          {item.type}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="px-3 py-4 text-center text-xs text-slate-400">
                    No matching courses or pages.{" "}
                    <Link
                      to={`/faculty`}
                      onClick={() => setSearchOpen(false)}
                      className="font-bold text-[#e9dcc9] hover:underline"
                    >
                      Search Faculty →
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {action}

        {/* Student Profile / Settings Avatar */}
        <Link
          to="/settings"
          title={credentials?.erpId ? `Student ${credentials.erpId}` : "Profile & Settings"}
          aria-label="Profile and Settings"
          className="tap flex h-10 w-10 items-center justify-center rounded-2xl border border-white/[0.15] bg-white/[0.08] text-[#e9dcc9] backdrop-blur-xl transition-all hover:bg-white/[0.14]"
        >
          <User size={17} />
        </Link>
      </div>
    </header>
  );
}
