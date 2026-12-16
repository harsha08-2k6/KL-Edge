import { Plus, RotateCcw, Save } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Layout } from "../components/Layout.jsx";
import { GlassPanel, GlassCard, GlassButton, GlassInput } from "../components/glass/index.js";
import { readLocal, STORAGE_KEYS, writeLocal } from "../utils/storage.js";
import { extractTimetableCourseCodes, normalizeSubjectKey } from "../utils/timetable.js";

function getAttendanceKey(item) {
  return normalizeSubjectKey(item?.courseCode || item?.code || item?.subjectCode);
}

export default function SubjectNames() {
  const [attendance, setAttendance] = useState([]);
  const [timetable, setTimetable] = useState({ grid: [], mappings: [] });
  const [syncOptions, setSyncOptions] = useState({});
  const [subjectNames, setSubjectNames] = useState({});
  const [newKey, setNewKey] = useState("");
  const [newName, setNewName] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    setAttendance(readLocal(STORAGE_KEYS.attendance, []));
    setTimetable(readLocal(STORAGE_KEYS.timetable, { grid: [], mappings: [] }));
    setSyncOptions(readLocal(STORAGE_KEYS.syncOptions, {}));
    setSubjectNames(readLocal(STORAGE_KEYS.subjectNames, {}));
  }, []);

  const timetableCodes = useMemo(() => extractTimetableCourseCodes(timetable), [timetable]);

  const rows = useMemo(() => {
    const byKey = new Map();
    const attendanceNames = new Map();

    attendance.forEach((item) => {
      const key = getAttendanceKey(item);
      const subject = String(item?.subject || item?.course || item?.title || "").trim();
      if (key && subject) {
        attendanceNames.set(key, subject);
      }
      if (key && subject && !byKey.has(key)) {
        byKey.set(key, {
          key,
          defaultName: subject,
          source: "Attendance"
        });
      }
    });

    timetableCodes.forEach((key) => {
      if (byKey.has(key)) {
        byKey.set(key, {
          ...byKey.get(key),
          source: "Attendance + Timetable"
        });
        return;
      }

      byKey.set(key, {
        key,
        defaultName: attendanceNames.get(key) || "",
        source: "Timetable"
      });
    });

    Object.keys(subjectNames).forEach((key) => {
      const normalizedKey = normalizeSubjectKey(key);
      if (normalizedKey && !byKey.has(normalizedKey)) {
        byKey.set(normalizedKey, {
          key: normalizedKey,
          defaultName: "",
          source: "Custom"
        });
      }
    });

    return Array.from(byKey.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [attendance, subjectNames, timetableCodes]);

  const selectedTerm = [
    timetable?.academicYear || syncOptions.academicYear,
    timetable?.semesterId || syncOptions.semesterId
  ].filter(Boolean).join(" / ");
  const timetableCodeCount = timetableCodes.length;

  const updateName = (key, value) => {
    setSubjectNames((current) => ({
      ...current,
      [normalizeSubjectKey(key)]: value
    }));
  };

  const resetName = (key) => {
    setSubjectNames((current) => {
      const next = { ...current };
      delete next[normalizeSubjectKey(key)];
      return next;
    });
  };

  const saveNames = () => {
    const cleaned = {};
    Object.entries(subjectNames).forEach(([key, value]) => {
      const normalizedKey = normalizeSubjectKey(key);
      const name = String(value || "").trim();
      if (normalizedKey && name) {
        cleaned[normalizedKey] = name;
      }
    });

    setSubjectNames(cleaned);
    writeLocal(STORAGE_KEYS.subjectNames, cleaned);
    setMessage("Subject names saved.");
    window.setTimeout(() => setMessage(""), 2200);
  };

  const addCustomName = () => {
    const key = normalizeSubjectKey(newKey);
    const name = newName.trim();
    if (!key || !name) {
      setMessage("Enter a timetable code/text and subject name.");
      return;
    }

    setSubjectNames((current) => ({
      ...current,
      [key]: name
    }));
    setNewKey("");
    setNewName("");
    setMessage("Custom subject added. Save to keep it.");
  };

  return (
    <Layout title="Subject Names" subtitle="TIMETABLE DISPLAY">
      <GlassPanel className="p-5 mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Custom Aliases</p>
            <h2 className="mt-0.5 text-xl font-black text-white">Subject Names</h2>
            <p className="mt-0.5 text-xs font-semibold text-slate-400">
              {selectedTerm || "No year or semester selected"} • {timetableCodeCount} timetable code{timetableCodeCount === 1 ? "" : "s"}
            </p>
          </div>
          <GlassButton type="button" onClick={saveNames} variant="primary" className="h-10 px-4">
            <Save size={15} />
            Save
          </GlassButton>
        </div>

        {message && (
          <p className="mt-3 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2 text-xs font-bold text-[#e9dcc9]">
            {message}
          </p>
        )}

        <div className="mt-4 grid gap-2.5 md:grid-cols-[1fr_1.4fr_auto]">
          <GlassInput
            value={newKey}
            onChange={(event) => setNewKey(event.target.value)}
            placeholder="Course code or timetable text"
          />
          <GlassInput
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="Subject name"
          />
          <GlassButton type="button" onClick={addCustomName} variant="glass" className="h-11 px-4">
            <Plus size={15} />
            Add
          </GlassButton>
        </div>
      </GlassPanel>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {rows.length ? (
          rows.map((row) => {
            const displayValue = subjectNames[row.key] ?? row.defaultName;

            return (
              <GlassCard key={row.key} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">{row.source}</p>
                    <p className="truncate text-sm font-black text-white">{row.key}</p>
                    {row.defaultName && (
                      <p className="mt-0.5 truncate text-xs font-medium text-slate-400">{row.defaultName}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => resetName(row.key)}
                    title="Reset name"
                    aria-label={`Reset ${row.key}`}
                    className="tap inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.06] text-slate-300 hover:bg-white/[0.14] hover:text-white"
                  >
                    <RotateCcw size={14} />
                  </button>
                </div>
                <GlassInput
                  value={displayValue}
                  onChange={(event) => updateName(row.key, event.target.value)}
                  placeholder="Subject name"
                  className="mt-3"
                />
              </GlassCard>
            );
          })
        ) : (
          <GlassCard className="p-8 text-center md:col-span-2">
            <p className="font-black text-white">No attendance subjects yet.</p>
            <p className="mt-1 text-sm text-slate-400">Sync attendance or add a custom timetable subject above.</p>
          </GlassCard>
        )}
      </div>
    </Layout>
  );
}
