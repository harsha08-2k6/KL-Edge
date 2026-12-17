import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, User } from "lucide-react";
import { readLocal, STORAGE_KEYS } from "../../utils/storage.js";

export function GlassNavbar({ title, subtitle = "CAMPUS COMPANION", isSubPage = false, onBack, action }) {
  const credentials = readLocal(STORAGE_KEYS.credentials, {});

  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      {/* Left: Title */}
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
          <div className="mt-0.5 flex items-center gap-2.5">
            <h1 className="truncate text-xl md:text-2xl lg:text-[26px] font-bold tracking-[-0.015em] leading-snug text-white">
              {title}
            </h1>
          </div>
        </div>
      </div>

      {/* Right: Custom Action + Profile Icon */}
      <div className="flex items-center gap-2 md:gap-2.5">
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
