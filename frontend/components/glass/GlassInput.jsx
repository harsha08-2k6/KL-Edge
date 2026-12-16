import React from "react";

export function GlassInput({ className = "", icon: Icon, ...props }) {
  if (Icon) {
    return (
      <div className="relative w-full">
        <Icon
          size={16}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          className={`h-11 w-full rounded-2xl border border-white/[0.15] bg-white/[0.07] pl-10 pr-4 text-sm font-semibold text-white placeholder:text-slate-400 backdrop-blur-md outline-none transition-all focus:border-[#e9dcc9]/55 focus:bg-white/[0.10] ${className}`}
          {...props}
        />
      </div>
    );
  }

  return (
    <input
      className={`h-11 w-full rounded-2xl border border-white/[0.15] bg-white/[0.07] px-4 text-sm font-semibold text-white placeholder:text-slate-400 backdrop-blur-md outline-none transition-all focus:border-[#e9dcc9]/55 focus:bg-white/[0.10] ${className}`}
      {...props}
    />
  );
}
