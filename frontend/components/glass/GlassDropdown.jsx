import React from "react";
import { ChevronDown } from "lucide-react";

export function GlassDropdown({ className = "", children, ...props }) {
  return (
    <div className="relative w-full">
      <select
        className={`h-11 w-full appearance-none rounded-none border-2 border-[#0e7490] bg-[#18181b] px-4 pr-9 text-sm font-semibold text-[#fafafa] outline-none transition-colors focus:border-[#22d3ee] shadow-[inset_2px_2px_0_0_rgba(0,0,0,0.65)] ${className}`}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        size={16}
        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#38bdf8]"
      />
    </div>
  );
}
