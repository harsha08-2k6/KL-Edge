import React from "react";

export function GlassSectionHeader({ title, icon: Icon, right, className = "" }) {
  return (
    <div className={`flex items-center justify-between gap-3 ${className}`}>
      <div className="flex items-center gap-2 min-w-0">
        {Icon && <Icon size={15} className="shrink-0 text-slate-400" />}
        <h2 className="truncate text-[11px] md:text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
          {title}
        </h2>
      </div>
      {right}
    </div>
  );
}
