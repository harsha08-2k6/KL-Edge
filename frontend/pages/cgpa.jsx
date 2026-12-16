import { useEffect, useMemo, useState, useCallback } from "react";
import { GraduationCap, Award, Calculator, RefreshCw } from "lucide-react";
import { Layout } from "../components/Layout.jsx";
import { GlassCard, GlassPanel, GlassProgressBar, GlassSectionHeader, GlassInput, GlassButton } from "../components/glass/index.js";
import { readLocal, writeLocal, STORAGE_KEYS } from "../utils/storage.js";
import { syncCgpaOnly } from "../utils/api.js";

export default function Cgpa() {
  const [rawCgpa, setRawCgpa] = useState(null);
  const [targetCgpa, setTargetCgpa] = useState("9.0");
  const [syncing, setSyncing] = useState(false);

  const handleLiveSync = useCallback(async () => {
    const credentials = readLocal(STORAGE_KEYS.credentials, {});
    const syncOptions = readLocal(STORAGE_KEYS.syncOptions, {});
    if (!credentials?.erpId || !credentials?.password || !syncOptions?.academicYear || !syncOptions?.semesterId) {
      return;
    }
    setSyncing(true);
    try {
      const res = await syncCgpaOnly({
        erpId: credentials.erpId,
        password: credentials.password,
        academicYear: syncOptions.academicYear,
        semesterId: syncOptions.semesterId,
        captchaSessionId: readLocal(STORAGE_KEYS.captchaSessionId, ""),
        forceRefresh: true,
      });
      if (res?.cgpa && (res.cgpa.value != null || res.cgpa.subjects?.length > 0 || res.cgpa.semesters?.length > 0)) {
        writeLocal(STORAGE_KEYS.cgpa, res.cgpa);
        setRawCgpa(res.cgpa);
      }
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    setRawCgpa(readLocal(STORAGE_KEYS.cgpa, null));
  }, []);

  const cgpa = useMemo(() => {
    if (typeof rawCgpa === "number") return { value: rawCgpa, semesters: [], subjects: [] };
    if (rawCgpa && typeof rawCgpa === "object") return { semesters: [], subjects: [], ...rawCgpa };
    return null;
  }, [rawCgpa]);

  const numericCgpa = Number(cgpa?.value);
  const cgpaPercent = Number.isFinite(numericCgpa) ? Math.min(100, Math.max(0, (numericCgpa / 10) * 100)) : 0;

  const totalCredits = useMemo(() => {
    if (!cgpa?.subjects?.length) return 0;
    return cgpa.subjects.reduce((acc, s) => acc + (Number(s.credits) || 0), 0);
  }, [cgpa]);

  const requiredNextSgpa = useMemo(() => {
    const target = Number(targetCgpa);
    if (!Number.isFinite(numericCgpa) || !Number.isFinite(target) || target <= 0 || target > 10) return null;
    // Simple 1-semester projection assuming equal weight next semester
    const next = target * 2 - numericCgpa;
    return Math.round(next * 100) / 100;
  }, [numericCgpa, targetCgpa]);

  return (
    <Layout
      title="CGPA & Results"
      subtitle="ACADEMIC PERFORMANCE"
      action={
        <GlassButton onClick={handleLiveSync} disabled={syncing} variant="primary" className="h-10">
          <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
          <span>{syncing ? "Syncing..." : "Sync CGPA"}</span>
        </GlassButton>
      }
    >
      {cgpa ? (
        <div className="space-y-5">
          {/* Top Overview + Target Estimator */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <GlassPanel className="lg:col-span-7 p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#e9dcc9]">
                  OVERALL CGPA
                </p>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/[0.14] bg-white/[0.08] text-[#e9dcc9]">
                  <GraduationCap size={18} />
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-baseline gap-2">
                  <p className="text-4xl md:text-5xl font-black tracking-tight text-white">
                    {cgpa.value != null ? cgpa.value : "--"}
                  </p>
                  <span className="text-sm font-bold text-slate-400">/ 10.0</span>
                </div>
                <div className="mt-4">
                  <GlassProgressBar value={cgpaPercent} tone="cream" height="h-2.5" />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-400">
                <span>
                  {cgpa.subjects?.length || 0} Graded Courses
                  {totalCredits > 0 ? ` • ${totalCredits} Credits` : ""}
                </span>
                {cgpa.updatedAt && (
                  <span>Updated {new Date(cgpa.updatedAt).toLocaleDateString()}</span>
                )}
              </div>
            </GlassPanel>

            {/* Target CGPA Estimator */}
            <GlassCard className="lg:col-span-5 p-6 flex flex-col justify-between">
              <div>
                <GlassSectionHeader title="TARGET CGPA ESTIMATOR" icon={Calculator} className="mb-3" />
                <label className="block text-xs font-semibold text-slate-400 mb-2">
                  Desired Target CGPA (out of 10)
                </label>
                <GlassInput
                  type="number"
                  step="0.05"
                  min="0"
                  max="10"
                  value={targetCgpa}
                  onChange={(e) => setTargetCgpa(e.target.value)}
                />
              </div>

              <div className="mt-4 rounded-2xl border border-white/[0.10] bg-white/[0.05] p-3.5">
                {requiredNextSgpa != null ? (
                  requiredNextSgpa > 10 ? (
                    <p className="text-xs font-bold text-amber-300">
                      Needs {requiredNextSgpa} SGPA next term (above 10.0). Adjust over multiple semesters.
                    </p>
                  ) : requiredNextSgpa <= 0 ? (
                    <p className="text-xs font-bold text-emerald-300">
                      You have already exceeded this target!
                    </p>
                  ) : (
                    <p className="text-xs font-semibold text-slate-300">
                      Estimated SGPA needed next term:{" "}
                      <span className="font-black text-[#e9dcc9]">{requiredNextSgpa}</span>
                    </p>
                  )
                ) : (
                  <p className="text-xs text-slate-400">Enter a valid target CGPA between 0 and 10.</p>
                )}
              </div>
            </GlassCard>
          </div>

          {/* Semester History if present */}
          {cgpa.semesters?.length > 0 && (
            <section className="space-y-3">
              <GlassSectionHeader title="SEMESTER HISTORY" icon={Award} />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {cgpa.semesters.map((sem, idx) => (
                  <GlassCard key={idx} hover className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {sem.academicYear || "Semester"}
                      </p>
                      <p className="mt-0.5 text-sm font-black text-white">
                        {sem.semester || sem.name || `Semester ${idx + 1}`}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/[0.12] bg-white/[0.08] px-3.5 py-2 text-right">
                      <p className="text-[9px] font-bold uppercase text-slate-400">SGPA</p>
                      <p className="text-lg font-black text-[#e9dcc9]">{sem.sgpa ?? sem.gpa ?? "--"}</p>
                    </div>
                  </GlassCard>
                ))}
              </div>
            </section>
          )}

          {/* Subject Wise Grades */}
          <section className="space-y-3">
            <GlassSectionHeader
              title="SUBJECT-WISE GRADES"
              right={
                cgpa.subjects?.length > 0 && (
                  <span className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-bold text-slate-300">
                    {cgpa.subjects.length} courses
                  </span>
                )
              }
            />
            {cgpa.subjects?.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {cgpa.subjects.map((sub, idx) => (
                  <GlassCard key={idx} hover className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                        {sub.courseCode || "Course"}
                      </p>
                      <p className="mt-1 truncate text-sm font-black text-white">
                        {sub.subject || "Subject"}
                      </p>
                      {sub.credits ? (
                        <p className="mt-1 text-[11px] font-semibold text-slate-400">
                          Credits: {sub.credits}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-right">
                      {sub.points ? (
                        <div className="hidden sm:block">
                          <p className="text-[9px] font-bold uppercase text-slate-400">Points</p>
                          <p className="text-sm font-black text-white">{sub.points}</p>
                        </div>
                      ) : null}
                      <div className="rounded-2xl border border-[#e9dcc9]/25 bg-[#e9dcc9]/10 px-3.5 py-2">
                        <p className="text-[9px] font-bold uppercase text-[#e9dcc9]/80">Grade</p>
                        <p className="text-base font-black text-[#e9dcc9]">{sub.grade}</p>
                      </div>
                    </div>
                  </GlassCard>
                ))}
              </div>
            ) : (
              <GlassCard className="p-8 text-center">
                <p className="text-sm font-semibold text-slate-400">No subject-wise grades found.</p>
              </GlassCard>
            )}
          </section>
        </div>
      ) : (
        <GlassCard className="p-10 text-center">
          <GraduationCap size={36} className="mx-auto text-slate-500 mb-3" />
          <p className="font-black text-white text-base">No CGPA saved yet</p>
          <p className="mt-1 text-sm text-slate-400">
            Resync from the Dashboard or Settings to retrieve your CGPA data from ERP.
          </p>
        </GlassCard>
      )}
    </Layout>
  );
}
