import React from "react";
import { ChevronDown } from "lucide-react";

export function GlassDropdown({ className = "", children, ...props }) {
  return (
    <div className="relative w-full">
      <select
        className={`h-11 w-full appearance-none rounded-2xl border border-white/[0.15] bg-[#131824]/90 px-4 pr-9 text-sm font-semibold text-white backdrop-blur-md outline-none transition-all focus:border-[#e9dcc9]/55 ${className}`}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        size={16}
        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
      />
    </div>
  );
}
