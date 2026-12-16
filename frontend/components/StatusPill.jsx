const toneClasses = {
  safe: "bg-emerald-500/15 text-emerald-300 border border-emerald-400/25",
  good: "bg-[#e9dcc9]/15 text-[#e9dcc9] border border-[#e9dcc9]/25",
  warning: "bg-amber-500/15 text-amber-300 border border-amber-400/25",
  danger: "bg-rose-500/15 text-rose-300 border border-rose-400/25"
};

export function StatusPill({ status }) {
  return (
    <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-bold tracking-wide ${toneClasses[status.tone] || toneClasses.warning}`}>
      {status.label}
    </span>
  );
}

