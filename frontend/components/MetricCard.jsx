export function MetricCard({ label, value, helper, tone = "" }) {
  return (
    <section className={`rounded-[24px] border border-white/[0.15] bg-white/[0.08] p-4 backdrop-blur-[20px] shadow-glass ${tone}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">{label}</p>
        <span className="h-2 w-2 rounded-full bg-[#e9dcc9]" aria-hidden="true" />
      </div>
      <p className="mt-2.5 rounded-2xl border border-white/[0.10] bg-white/[0.05] px-3 py-2 text-xl font-black tracking-tight text-[#e9dcc9]">
        {value}
      </p>
      {helper ? <p className="mt-2 text-xs font-medium text-slate-400">{helper}</p> : null}
    </section>
  );
}

