import { useEffect, useMemo, useState, useCallback } from "react";
import { GraduationCap, Award, Calculator, RefreshCw, Plus, Trash2, RotateCcw } from "lucide-react";
import { Layout } from "../components/Layout.jsx";
import { GlassCard, GlassPanel, GlassProgressBar, GlassSectionHeader, GlassInput, GlassButton } from "../components/glass/index.js";
import { readLocal, writeLocal, STORAGE_KEYS } from "../utils/storage.js";
import { syncCgpaOnly } from "../utils/api.js";

const GRADE_OPTIONS = [
  { label: "O (10)", value: 10 },
  { label: "A+ (9)", value: 9 },
  { label: "A (8)", value: 8 },
  { label: "B+ (7)", value: 7 },
  { label: "B (6)", value: 6 },
  { label: "C (5)", value: 5 },
  { label: "P (4)", value: 4 },
  { label: "F (0)", value: 0 },
];

export default function Cgpa() {
  const [rawCgpa, setRawCgpa] = useState(null);
  const [targetCgpa, setTargetCgpa] = useState("9.0");
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState("");
  const [calcCourses, setCalcCourses] = useState([
    { id: 1, name: "Course 1", credits: "3", grade: 10 },
    { id: 2, name: "Course 2", credits: "4", grade: 9 },
  ]);

  const handleLiveSync = useCallback(async () => {
    const credentials = readLocal(STORAGE_KEYS.credentials, {});
    const syncOptions = readLocal(STORAGE_KEYS.syncOptions, {});
    if (!credentials?.erpId || !credentials?.password) {
      setSyncNotice("Please configure your ERP credentials in Settings first.");
      return;
    }
    setSyncing(true);
    setSyncNotice("");
    try {
      const res = await syncCgpaOnly({
        erpId: credentials.erpId,
        password: credentials.password,
        academicYear: syncOptions?.academicYear || "",
        semesterId: syncOptions?.semesterId || "",
        captchaSessionId: readLocal(STORAGE_KEYS.captchaSessionId, ""),
        forceRefresh: true,
      });
      if (res?.captchaSessionId) {
        writeLocal(STORAGE_KEYS.captchaSessionId, res.captchaSessionId);
      }
      if (res?.cgpa && (res.cgpa.value != null || res.cgpa.subjects?.length > 0 || res.cgpa.semesters?.length > 0)) {
        writeLocal(STORAGE_KEYS.cgpa, res.cgpa);
        setRawCgpa(res.cgpa);
        setSyncNotice("CGPA synced from ERP.");
      } else {
        setSyncNotice("ERP returned no CGPA records yet.");
      }
    } catch (err) {
      setSyncNotice(
        err?.status === 410 || err?.status === 401
          ? "ERP session expired. Please Resync from the Dashboard."
          : err?.message || "Failed to sync CGPA from ERP."
      );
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

  const calcStats = useMemo(() => {
    let addedCredits = 0;
    let addedPoints = 0;
    for (const row of calcCourses) {
      const cr = Number(row.credits);
      const gp = Number(row.grade);
      if (Number.isFinite(cr) && cr > 0 && Number.isFinite(gp) && gp >= 0) {
        addedCredits += cr;
        addedPoints += cr * gp;
      }
    }
    const termSgpa = addedCredits > 0 ? (addedPoints / addedCredits).toFixed(2) : null;
    let projectedCgpa = null;
    if (addedCredits > 0 && Number.isFinite(numericCgpa) && totalCredits > 0) {
      projectedCgpa = (((numericCgpa * totalCredits) + addedPoints) / (totalCredits + addedCredits)).toFixed(2);
    }
    return { addedCredits, termSgpa, projectedCgpa };
  }, [calcCourses, numericCgpa, totalCredits]);

  const handleAddCalcCourse = () => {
    setCalcCourses((prev) => [
      ...prev,
      { id: Date.now(), name: `Course ${prev.length + 1}`, credits: "3", grade: 9 },
    ]);
  };

  const handleUpdateCalcCourse = (id, field, value) => {
    setCalcCourses((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveCalcCourse = (id) => {
    setCalcCourses((prev) => (prev.length > 1 ? prev.filter((row) => row.id !== id) : prev));
  };

  const handleResetCalc = () => {
    setCalcCourses([{ id: Date.now(), name: "Course 1", credits: "3", grade: 10 }]);
  };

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
      {syncNotice && (
        <div className="mb-4 rounded-2xl border border-white/[0.14] bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-[#e9dcc9]">
          {syncNotice}
        </div>
      )}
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

          {/* Semester History + Manual Credit-Based CGPA Calculator */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {cgpa.semesters?.length > 0 && (
              <section className="lg:col-span-4 space-y-3">
                <GlassSectionHeader title="SEMESTER HISTORY" icon={Award} />
                <div className="grid grid-cols-1 gap-3.5">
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

            {/* Manual Credit-Based CGPA Calculator */}
            <section className={`${cgpa.semesters?.length > 0 ? "lg:col-span-8" : "lg:col-span-12"} space-y-3`}>
              <GlassSectionHeader
                title="CREDIT-BASED CGPA CALCULATOR"
                icon={Calculator}
                right={
                  <button
                    type="button"
                    onClick={handleResetCalc}
                    className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-bold text-slate-300 transition-colors hover:bg-white/[0.12] hover:text-white"
                    title="Reset calculator"
                  >
                    <RotateCcw size={10} />
                    <span>Reset</span>
                  </button>
                }
              />
              <GlassCard className="p-4 md:p-5 space-y-4">
                {/* Column Headers */}
                <div className="grid grid-cols-12 gap-2.5 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  <span className="col-span-5 sm:col-span-6">Course</span>
                  <span className="col-span-3 sm:col-span-2">Credits</span>
                  <span className="col-span-3 sm:col-span-3">Grade</span>
                  <span className="col-span-1" />
                </div>

                {/* Course Rows */}
                <div className="space-y-2.5">
                  {calcCourses.map((row) => (
                    <div key={row.id} className="grid grid-cols-12 gap-2.5 items-center">
                      <div className="col-span-5 sm:col-span-6">
                        <GlassInput
                          value={row.name}
                          onChange={(e) => handleUpdateCalcCourse(row.id, "name", e.target.value)}
                          placeholder="Course name"
                          className="h-10 py-2 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="col-span-3 sm:col-span-2">
                        <GlassInput
                          type="number"
                          min="0"
                          step="0.5"
                          value={row.credits}
                          onChange={(e) => handleUpdateCalcCourse(row.id, "credits", e.target.value)}
                          placeholder="Cr"
                          className="h-10 py-2 text-xs sm:text-sm text-center"
                        />
                      </div>
                      <div className="col-span-3 sm:col-span-3">
                        <select
                          value={row.grade}
                          onChange={(e) => handleUpdateCalcCourse(row.id, "grade", Number(e.target.value))}
                          className="h-10 w-full rounded-2xl border border-white/[0.15] bg-[#131822] px-2.5 text-xs sm:text-sm font-semibold text-white outline-none transition-colors focus:border-[#e9dcc9]/60"
                        >
                          {GRADE_OPTIONS.map((opt) => (
                            <option key={opt.label} value={opt.value} className="bg-[#0b0e14] text-white">
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleRemoveCalcCourse(row.id)}
                          disabled={calcCourses.length <= 1}
                          aria-label="Remove course"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.10] bg-white/[0.04] text-slate-400 transition-colors hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-30 disabled:pointer-events-none"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add Course + Live Result Footer */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
                  <GlassButton
                    type="button"
                    onClick={handleAddCalcCourse}
                    variant="primary"
                    className="h-9 px-4 text-xs"
                  >
                    <Plus size={14} />
                    <span>Add Course</span>
                  </GlassButton>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <div className="rounded-xl border border-white/[0.10] bg-white/[0.05] px-3 py-1.5">
                      <span className="text-slate-400 font-semibold">Credits: </span>
                      <span className="font-bold text-white">{calcStats.addedCredits}</span>
                    </div>
                    <div className="rounded-xl border border-[#e9dcc9]/25 bg-[#e9dcc9]/10 px-3 py-1.5">
                      <span className="text-[#e9dcc9]/80 font-semibold">Term SGPA: </span>
                      <span className="font-black text-[#e9dcc9]">{calcStats.termSgpa ?? "--"}</span>
                    </div>
                    {calcStats.projectedCgpa && (
                      <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5">
                        <span className="text-emerald-200/80 font-semibold">New CGPA: </span>
                        <span className="font-black text-emerald-300">{calcStats.projectedCgpa}</span>
                      </div>
                    )}
                  </div>
                </div>
              </GlassCard>
            </section>
          </div>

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
