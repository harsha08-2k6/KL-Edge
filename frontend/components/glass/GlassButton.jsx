import React from "react";

const VARIANTS = {
  primary:
    "pixel-btn-primary font-display tracking-wide",
  glass:
    "pixel-box bg-[#18181b] text-[#fafafa] hover:bg-[#232329] hover:text-[#fbbf24]",
  subtle:
    "border-2 border-[#78350f] bg-[#141418] text-zinc-200 hover:border-[#c2781a] hover:bg-[#1c1c22] hover:text-white shadow-[2px_2px_0_0_#000]",
  danger:
    "border-2 border-rose-500/80 bg-rose-950/60 text-rose-300 hover:bg-rose-900/70 shadow-[2px_2px_0_0_#000]",
  ghost:
    "bg-transparent text-zinc-300 border-2 border-transparent hover:border-[#78350f] hover:bg-[#18181b] hover:text-[#fbbf24]",
};

export function GlassButton({
  children,
  variant = "glass",
  className = "",
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      className={`tap inline-flex items-center justify-center gap-2 rounded-none px-4 py-2 text-xs font-bold transition-all duration-100 active:translate-x-[1px] active:translate-y-[1px] disabled:opacity-45 disabled:pointer-events-none ${VARIANTS[variant] || VARIANTS.glass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
