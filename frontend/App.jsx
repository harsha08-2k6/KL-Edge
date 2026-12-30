import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { Suspense, lazy, useEffect, useRef } from "react";
import { checkFreshnessAndSync } from "./utils/autoSync.js";

function lazyWithRetry(importer) {
  return lazy(async () => {
    try {
      const res = await importer();
      try {
        sessionStorage.removeItem("chunk_retry_" + window.location.pathname);
      } catch {}
      return res;
    } catch (err) {
      const isChunkError =
        err?.name === "ChunkLoadError" ||
        /failed to (fetch|load)/i.test(err?.message || "") ||
        /loading chunk/i.test(err?.message || "");

      let hasReloaded = false;
      try {
        hasReloaded = !!sessionStorage.getItem("chunk_retry_" + window.location.pathname);
      } catch {}

      if (isChunkError && !hasReloaded) {
        try {
          sessionStorage.setItem("chunk_retry_" + window.location.pathname, "true");
        } catch {}
        window.location.reload();
        return { default: () => null };
      }
      throw err;
    }
  });
}

const Home = lazyWithRetry(() => import("./pages/index.jsx"));
const Subjects = lazyWithRetry(() => import("./pages/subjects.jsx"));
const SubjectNames = lazyWithRetry(() => import("./pages/subject-names.jsx"));
const Timetable = lazyWithRetry(() => import("./pages/timetable.jsx"));
const Streak = lazyWithRetry(() => import("./pages/streak.jsx"));
const More = lazyWithRetry(() => import("./pages/more.jsx"));
const SeatingPlan = lazyWithRetry(() => import("./pages/seating-plan.jsx"));
const Cgpa = lazyWithRetry(() => import("./pages/cgpa.jsx"));
const Faculty = lazyWithRetry(() => import("./pages/faculty.jsx"));
const Settings = lazyWithRetry(() => import("./pages/settings.jsx"));
const Privacy = lazyWithRetry(() => import("./pages/privacy.jsx"));
const Documentation = lazyWithRetry(() => import("./pages/documentation.jsx"));
const Map = lazyWithRetry(() => import("./pages/map.jsx"));
const Assignments = lazyWithRetry(() => import("./pages/assignments.jsx"));
const Games = lazyWithRetry(() => import("./pages/games/index.jsx"));
const TicTacToe = lazyWithRetry(() => import("./pages/games/tic-tac-toe.jsx"));
const Snake = lazyWithRetry(() => import("./pages/games/snake.jsx"));
const CalendarPage = lazyWithRetry(() => import("./pages/calendar.jsx"));

function AutoSyncManager() {
  const initialTriggeredRef = useRef(false);

  useEffect(() => {
    if (initialTriggeredRef.current) return;
    const timeout = setTimeout(() => {
      initialTriggeredRef.current = true;
      void checkFreshnessAndSync({ isUserAction: true, trigger: "INITIAL_LOAD" }).catch(() => {});
    }, 150);
    return () => clearTimeout(timeout);
  }, []);

  useEffect(() => {
    let timeoutId;
    const handleCheck = () => {
      if (document.visibilityState === "visible") {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
          void checkFreshnessAndSync({ isUserAction: true, trigger: "AUTO_15MIN" }).catch(() => {});
        }, 2000);
      }
    };

    window.addEventListener("focus", handleCheck);
    window.addEventListener("online", handleCheck);
    document.addEventListener("visibilitychange", handleCheck);

    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener("focus", handleCheck);
      window.removeEventListener("online", handleCheck);
      document.removeEventListener("visibilitychange", handleCheck);
    };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void checkFreshnessAndSync({ isUserAction: false, trigger: "AUTO_15MIN" }).catch(() => {});
      }
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  return null;
}

export default function App() {
  return (
    <Router>
      <AutoSyncManager />
      <Suspense fallback={
        <div className="flex h-screen w-full items-center justify-center bg-[#07090e] text-slate-300 font-bold">
          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.08] px-5 py-3 backdrop-blur-xl">
            <span className="h-2.5 w-2.5 rounded-full bg-[#e9dcc9] animate-pulse" />
            <span className="text-sm tracking-wide">Loading KL Edge...</span>
          </div>
        </div>
      }>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/subjects" element={<Subjects />} />
          <Route path="/subject-names" element={<SubjectNames />} />
          <Route path="/timetable" element={<Timetable />} />
          <Route path="/streak" element={<Streak />} />
          <Route path="/more" element={<More />} />
          <Route path="/seating-plan" element={<SeatingPlan />} />
          <Route path="/cgpa" element={<Cgpa />} />
          <Route path="/faculty" element={<Faculty />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/documentation" element={<Documentation />} />
          <Route path="/map" element={<Map />} />
          <Route path="/assignments" element={<Assignments />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/more/games" element={<Games />} />
          <Route path="/more/games/tic-tac-toe" element={<TicTacToe />} />
          <Route path="/more/games/snake" element={<Snake />} />

          <Route path="/games" element={<Navigate to="/more/games" replace />} />
          <Route path="/games/tic-tac-toe" element={<Navigate to="/more/games/tic-tac-toe" replace />} />
          <Route path="/games/snake" element={<Navigate to="/more/games/snake" replace />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Router>
  );
}
