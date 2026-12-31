import React from "react";

export function GlassSectionHeader({ title, icon: Icon, right, className = "" }) {
  return (
    <div className={`flex items-center justify-between gap-3 ${className}`}>
      <div className="flex items-center gap-2 min-w-0">
        {Icon && <Icon size={15} className="shrink-0 text-[#fbbf24]" />}
        <h2 className="truncate font-display text-[11px] md:text-xs font-bold uppercase tracking-[0.14em] text-zinc-300">
          {title}
        </h2>
      </div>
      {right}
    </div>
  );
}
