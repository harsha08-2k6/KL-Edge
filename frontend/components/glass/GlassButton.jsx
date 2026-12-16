import React from "react";

const VARIANTS = {
  primary:
    "bg-[#e9dcc9] text-[#0b0e14] border border-[#e9dcc9]/40 hover:bg-[#f3eadb] shadow-[0_8px_24px_rgba(233,220,201,0.18)]",
  glass:
    "bg-white/[0.09] text-white border border-white/[0.16] hover:bg-white/[0.15] hover:border-white/[0.25] backdrop-blur-md shadow-glass-sm",
  subtle:
    "bg-white/[0.05] text-slate-200 border border-white/[0.10] hover:bg-white/[0.11] hover:text-white",
  danger:
    "bg-rose-500/15 text-rose-300 border border-rose-400/25 hover:bg-rose-500/25",
  ghost:
    "bg-transparent text-slate-300 border border-transparent hover:bg-white/[0.08] hover:text-white",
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
      className={`tap inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition-all duration-200 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none ${VARIANTS[variant] || VARIANTS.glass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
