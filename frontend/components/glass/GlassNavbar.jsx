import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Moon, Sun, User } from "lucide-react";
import { readLocal, STORAGE_KEYS } from "../../utils/storage.js";
import { getTheme, toggleTheme } from "../../utils/theme.js";

export function GlassNavbar({ title, subtitle = "CAMPUS COMPANION", isSubPage = false, onBack, action }) {
  const credentials = readLocal(STORAGE_KEYS.credentials, {});
  const [theme, setTheme] = useState(() => getTheme());
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    const onThemeChange = (e) => {
      if (e?.detail?.theme) setTheme(e.detail.theme);
    };
    window.addEventListener("kl-edge:theme-change", onThemeChange);
    return () => window.removeEventListener("kl-edge:theme-change", onThemeChange);
  }, []);

  const handleThemeClick = (event) => {
    setAnimating(true);
    const next = toggleTheme(event);
    setTheme(next);
    setTimeout(() => setAnimating(false), 800);
  };

  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#164e63] pb-3">
      {/* Left: Title */}
      <div className="flex items-center gap-3 min-w-0">
        {isSubPage && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="tap flex h-10 w-10 shrink-0 items-center justify-center border-2 border-[#0e7490] bg-[#18181b] text-[#fafafa] transition-colors hover:border-[#22d3ee] hover:text-[#38bdf8] active:translate-x-[1px] active:translate-y-[1px] shadow-[2px_2px_0_0_#000]"
          >
            <ArrowLeft size={18} />
          </button>
        )}

        <div className="min-w-0">
          <p className="font-display text-[10px] md:text-[11px] font-bold uppercase tracking-[0.16em] text-[#06b6d4]">
            {subtitle}
          </p>
          <div className="mt-0.5 flex items-center gap-2.5">
            <h1 className="truncate font-display text-lg md:text-2xl lg:text-[24px] font-bold tracking-tight leading-snug text-[#fafafa]">
              {title}
            </h1>
          </div>
        </div>
      </div>

      {/* Right: Custom Action + Theme Moon Button + Profile Icon */}
      <div className="flex items-center gap-2 md:gap-2.5">
        {action}

        <button
          type="button"
          onClick={handleThemeClick}
          title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
          aria-label={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
          className="tap flex h-10 w-10 items-center justify-center border-2 border-[#0e7490] bg-[#18181b] text-[#38bdf8] transition-colors hover:border-[#22d3ee] hover:bg-[#232329] shadow-[2px_2px_0_0_#000] overflow-hidden"
        >
          <span
            className={`inline-flex items-center justify-center transition-transform ${
              animating ? "rotate-[360deg] scale-125" : "rotate-0 scale-100"
            }`}
            style={{
              transitionDuration: "800ms",
              transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            {theme === "dark" ? <Moon size={17} /> : <Sun size={17} />}
          </span>
        </button>

        {/* Student Profile / Settings Avatar */}
        <Link
          to="/settings"
          title={credentials?.erpId ? `Student ${credentials.erpId}` : "Profile & Settings"}
          aria-label="Profile and Settings"
          className="tap flex h-10 w-10 items-center justify-center border-2 border-[#0e7490] bg-[#18181b] text-[#38bdf8] transition-colors hover:border-[#22d3ee] hover:bg-[#232329] shadow-[2px_2px_0_0_#000]"
        >
          <User size={17} />
        </Link>
      </div>
    </header>
  );
}
