import { StatusPill } from "./StatusPill.jsx";
import { GlassCard } from "./glass/GlassCard.jsx";
import { GlassProgressBar } from "./glass/GlassProgressBar.jsx";

const cells = ["L", "T", "P", "S"];
const cellLabel = { L: "Lecture", T: "Tutorial", P: "Practical", S: "Skill" };

export function SubjectTable({ subjects }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {subjects.map((subject) => {
        const activeCells = cells.filter((cell) => subject[cell] != null);
        const hasLtpsData = activeCells.length > 0;
        const pct = Number(subject.final) || 0;
        const barTone = pct >= 85 ? "cream" : pct >= 75 ? "safe" : pct >= 65 ? "warning" : "danger";

        return (
          <GlassCard key={subject.courseCode} hover className="p-4 md:p-5 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="font-display text-[10px] md:text-xs font-bold uppercase tracking-[0.14em] text-zinc-400">
                      {subject.courseCode}
                    </p>
                    {subject.section && (
                      <span className="border-2 border-[#78350f] bg-[#18181b] px-2 py-0.5 font-display text-[9px] font-bold text-[#fbbf24]">
                        Sec {subject.section}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm md:text-base font-bold text-[#fafafa] leading-snug">
                    {subject.subject}
                  </p>
                  {(subject.faculty || subject.facultyName) && (
                    <p className="mt-1 truncate text-xs font-medium text-zinc-400">
                      {subject.faculty || subject.facultyName}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span className="font-display text-xl md:text-2xl font-bold tracking-tight text-[#fafafa]">
                    {subject.final}%
                  </span>
                  <StatusPill status={subject.status} />
                </div>
              </div>

              <div className="mt-3.5">
                <GlassProgressBar value={pct} tone={barTone} height="h-2.5" />
              </div>

              {/* Shortage / Skippable guidance if present */}
              {(subject.neededToTarget > 0 || subject.skippable > 0) && (
                <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold">
                  {subject.neededToTarget > 0 ? (
                    <span className="text-rose-400">
                      Attend next {subject.neededToTarget} class{subject.neededToTarget === 1 ? "" : "es"} to reach target
                    </span>
                  ) : (
                    <span className="text-[#fbbf24]">
                      Can skip {subject.skippable} class{subject.skippable === 1 ? "" : "es"} safely
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* LTPS breakdown */}
            {hasLtpsData && (
              <div className="mt-4 pt-3.5 border-t-2 border-[#78350f] grid grid-cols-2 gap-2">
                {activeCells.map((cell, idx) => {
                  const conducted = subject[`${cell}_conducted`];
                  const attended = subject[`${cell}_attended`];
                  const isLastOdd = activeCells.length % 2 !== 0 && idx === activeCells.length - 1;

                  return (
                    <div
                      key={cell}
                      className={`${isLastOdd ? "col-span-2" : "col-span-1"} border-2 border-[#78350f] bg-[#18181b] px-3 py-2 flex flex-col justify-between`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-[9px] md:text-[10px] font-bold uppercase tracking-wider text-zinc-400 truncate">
                          {cellLabel[cell]}
                        </span>
                        <span
                          className={`shrink-0 font-display text-xs font-bold ${
                            subject[cell] >= 85
                              ? "text-emerald-400"
                              : subject[cell] >= 75
                              ? "text-[#fbbf24]"
                              : subject[cell] >= 65
                              ? "text-amber-300"
                              : "text-rose-400"
                          }`}
                        >
                          {subject[cell]}%
                        </span>
                      </div>
                      {conducted != null && attended != null && (
                        <p className="mt-1 text-[10px] md:text-xs font-semibold text-zinc-400 whitespace-nowrap">
                          {attended}/{conducted} classes
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {!hasLtpsData && subject.conducted != null && subject.attended != null && (
              <div className="mt-4 pt-3.5 border-t-2 border-[#78350f]">
                <div className="border-2 border-[#78350f] bg-[#18181b] px-3 py-2 flex items-center justify-between gap-2">
                  <p className="font-display text-[10px] font-bold uppercase tracking-wider text-zinc-400">Classes</p>
                  <p className="text-xs font-semibold text-zinc-300 whitespace-nowrap">
                    {subject.attended}/{subject.conducted} classes{" "}
                    {subject.absent != null ? `(${subject.absent} absent)` : ""}
                  </p>
                </div>
              </div>
            )}
          </GlassCard>
        );
      })}
    </div>
  );
}
