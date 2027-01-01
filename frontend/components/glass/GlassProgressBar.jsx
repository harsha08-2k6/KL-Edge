import React from "react";

export function GlassProgressBar({ value = 0, tone = "cream", height = "h-3", className = "" }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));

  const fillColors = {
    cream: "bg-[#06b6d4]",
    safe: "bg-emerald-400",
    warning: "bg-amber-400",
    danger: "bg-rose-500",
  };

  return (
    <div className={`relative w-full overflow-hidden border-2 border-[#0e7490] bg-[#09090b] p-0.5 ${height} ${className}`}>
      <div
        className={`h-full transition-all duration-500 ease-out ${fillColors[tone] || fillColors.cream}`}
        style={{
          width: `${clamped}%`,
          backgroundImage: "repeating-linear-gradient(90deg, transparent 0 8px, rgba(9,9,11,0.35) 8px 10px)",
        }}
      />
    </div>
  );
}
