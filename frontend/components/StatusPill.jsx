const toneClasses = {
  safe: "bg-emerald-950/70 text-emerald-400 border-2 border-emerald-500",
  good: "bg-amber-950/60 text-[#fbbf24] border-2 border-[#f59e0b]",
  warning: "bg-amber-950/60 text-amber-300 border-2 border-amber-500",
  danger: "bg-rose-950/70 text-rose-400 border-2 border-rose-500"
};

export function StatusPill({ status }) {
  return (
    <span className={`inline-flex h-6 items-center px-2.5 font-display text-[10px] font-bold tracking-wide ${toneClasses[status.tone] || toneClasses.warning}`}>
      {status.label}
    </span>
  );
}

