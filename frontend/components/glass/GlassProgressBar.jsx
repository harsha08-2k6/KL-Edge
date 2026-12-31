import React from "react";

export function GlassProgressBar({ value = 0, tone = "cream", height = "h-3", className = "" }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));

  const fillColors = {
    cream: "bg-[#eab308]",
    safe: "bg-emerald-400",
    warning: "bg-amber-400",
    danger: "bg-rose-500",
  };

  return (
    <div className={`relative w-full overflow-hidden border-2 border-[#c2781a] bg-[#09090b] p-0.5 ${height} ${className}`}>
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
