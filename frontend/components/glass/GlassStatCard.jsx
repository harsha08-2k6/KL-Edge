import React from "react";
import { GlassCard } from "./GlassCard.jsx";

export function GlassStatCard({ label, value, helper, icon: Icon, rightBadge, accent = "cream", className = "" }) {
  const valueColor =
    accent === "cream"
      ? "text-[#fbbf24]"
      : accent === "safe"
      ? "text-emerald-400"
      : accent === "danger"
      ? "text-rose-400"
      : "text-[#fafafa]";

  return (
    <GlassCard className={`p-4 md:p-5 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {Icon && <Icon size={14} className="shrink-0 text-[#fbbf24]" />}
          <p className="truncate font-display text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400">
            {label}
          </p>
        </div>
        {rightBadge}
      </div>
      <p className={`mt-2.5 font-display text-2xl md:text-3xl font-bold tracking-tight ${valueColor}`}>
        {value}
      </p>
      {helper && (
        <p className="mt-1.5 text-xs font-medium text-zinc-400">{helper}</p>
      )}
    </GlassCard>
  );
}
