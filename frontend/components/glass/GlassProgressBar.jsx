import React from "react";

export function GlassProgressBar({ value = 0, tone = "cream", height = "h-2.5", className = "" }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));

  const fillColors = {
    cream: "bg-gradient-to-r from-[#dfd0ba] to-[#f5ebd9]",
    safe: "bg-gradient-to-r from-emerald-400 to-teal-300",
    warning: "bg-gradient-to-r from-amber-400 to-yellow-300",
    danger: "bg-gradient-to-r from-rose-500 to-rose-400",
  };

  return (
    <div className={`w-full overflow-hidden rounded-full bg-white/[0.10] ${height} ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-700 ease-out ${fillColors[tone] || fillColors.cream}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
