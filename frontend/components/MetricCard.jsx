export function MetricCard({ label, value, helper, tone = "" }) {
  return (
    <section className={`pixel-box bg-[#121215] p-4 ${tone}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="font-display text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">{label}</p>
        <span className="h-2.5 w-2.5 bg-[#f59e0b]" aria-hidden="true" />
      </div>
      <p className="mt-2.5 border-2 border-[#78350f] bg-[#18181b] px-3 py-2 font-display text-xl font-bold tracking-tight text-[#fbbf24]">
        {value}
      </p>
      {helper ? <p className="mt-2 text-xs font-medium text-zinc-400">{helper}</p> : null}
    </section>
  );
}

