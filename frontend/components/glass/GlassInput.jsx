import React from "react";

export function GlassInput({ className = "", icon: Icon, ...props }) {
  if (Icon) {
    return (
      <div className="relative w-full">
        <Icon
          size={16}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#fbbf24]"
        />
        <input
          className={`h-11 w-full rounded-none border-2 border-[#c2781a] bg-[#18181b] pl-10 pr-4 text-sm font-semibold text-[#fafafa] placeholder:text-zinc-500 outline-none transition-colors focus:border-[#facc15] focus:bg-[#1f1f24] shadow-[inset_2px_2px_0_0_rgba(0,0,0,0.65)] ${className}`}
          {...props}
        />
      </div>
    );
  }

  return (
    <input
      className={`h-11 w-full rounded-none border-2 border-[#c2781a] bg-[#18181b] px-4 text-sm font-semibold text-[#fafafa] placeholder:text-zinc-500 outline-none transition-colors focus:border-[#facc15] focus:bg-[#1f1f24] shadow-[inset_2px_2px_0_0_rgba(0,0,0,0.65)] ${className}`}
      {...props}
    />
  );
}
