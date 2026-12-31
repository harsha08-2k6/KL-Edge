import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, User } from "lucide-react";
import { readLocal, STORAGE_KEYS } from "../../utils/storage.js";

export function GlassNavbar({ title, subtitle = "CAMPUS COMPANION", isSubPage = false, onBack, action }) {
  const credentials = readLocal(STORAGE_KEYS.credentials, {});

  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#78350f] pb-3">
      {/* Left: Title */}
      <div className="flex items-center gap-3 min-w-0">
        {isSubPage && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="tap flex h-10 w-10 shrink-0 items-center justify-center border-2 border-[#c2781a] bg-[#18181b] text-[#fafafa] transition-colors hover:border-[#facc15] hover:text-[#fbbf24] active:translate-x-[1px] active:translate-y-[1px] shadow-[2px_2px_0_0_#000]"
          >
            <ArrowLeft size={18} />
          </button>
        )}

        <div className="min-w-0">
          <p className="font-display text-[10px] md:text-[11px] font-bold uppercase tracking-[0.16em] text-[#f59e0b]">
            {subtitle}
          </p>
          <div className="mt-0.5 flex items-center gap-2.5">
            <h1 className="truncate font-display text-lg md:text-2xl lg:text-[24px] font-bold tracking-tight leading-snug text-[#fafafa]">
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
          className="tap flex h-10 w-10 items-center justify-center border-2 border-[#c2781a] bg-[#18181b] text-[#fbbf24] transition-colors hover:border-[#facc15] hover:bg-[#232329] shadow-[2px_2px_0_0_#000]"
        >
          <User size={17} />
        </Link>
      </div>
    </header>
  );
}
