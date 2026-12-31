import { useState, useEffect } from "react";
import { BookOpen, ExternalLink, Clock } from "lucide-react";
import { Layout } from "../components/Layout.jsx";
import { GlassCard, GlassPanel } from "../components/glass/index.js";
import { readLocal, STORAGE_KEYS } from "../utils/storage.js";

const getUrgency = (dueDateStr) => {
  if (!dueDateStr) return { color: "border-[#78350f] bg-[#18181b]", text: "text-zinc-400", label: "No Date", dot: "○" };
  const due = new Date(dueDateStr).getTime();
  const now = Date.now();
  const diffDays = Math.ceil((due - now) / (1000 * 60 * 60 * 24));
  if (diffDays <= 1) return { color: "border-rose-500 bg-rose-950/40", text: "text-rose-400 font-bold", label: diffDays <= 0 ? "Due today" : "Due tomorrow", dot: "●" };
  if (diffDays <= 3) return { color: "border-amber-500 bg-amber-950/40", text: "text-amber-300 font-bold", label: `Due in ${diffDays} days`, dot: "●" };
  if (diffDays <= 7) return { color: "border-[#c2781a] bg-[#18181b]", text: "text-[#fbbf24] font-bold", label: `Due in ${diffDays} days`, dot: "○" };
  return { color: "border-emerald-500/70 bg-emerald-950/30", text: "text-emerald-400 font-bold", label: `Due in ${diffDays} days`, dot: "○" };
};

export default function Assignments() {
  const [lmsAssignments, setLmsAssignments] = useState([]);

  useEffect(() => {
    setLmsAssignments(readLocal(STORAGE_KEYS.lmsAssignments, []));
  }, []);

  return (
    <Layout title="Moodle Assignments" subtitle="COURSEWORK & DEADLINES">
      <div className="space-y-3.5">
        {lmsAssignments.length === 0 ? (
          <GlassPanel className="p-10 text-center">
            <BookOpen size={34} className="mx-auto text-slate-500 mb-3" />
            <p className="text-base font-black text-white">No pending assignments</p>
            <p className="mt-1 text-xs font-semibold text-slate-400">You're all caught up!</p>
          </GlassPanel>
        ) : (
          lmsAssignments.map((assignment) => {
            const urgency = getUrgency(assignment.dueDate);
            return (
              <GlassCard
                key={assignment.id}
                hover
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 md:p-5 border ${urgency.color}`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    {assignment.course}
                  </p>
                  <h4 className="mt-1 text-sm md:text-base font-black text-white leading-snug">
                    {assignment.title}
                  </h4>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-300">
                      <Clock size={12} className="text-slate-400" />
                      Due: {assignment.dueDateText || new Date(assignment.dueDate).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </span>
                    <span className={urgency.text}>
                      {urgency.dot} {urgency.label}
                    </span>
                  </div>
                </div>
                <a
                  href={assignment.lmsLink}
                  target="_blank"
                  rel="noreferrer"
                  className="tap pixel-btn-primary inline-flex items-center justify-center gap-1.5 whitespace-nowrap px-4 py-2.5 text-xs font-bold"
                >
                  <span>Open Moodle</span>
                  <ExternalLink size={13} />
                </a>
              </GlassCard>
            );
          })
        )}
      </div>
    </Layout>
  );
}
