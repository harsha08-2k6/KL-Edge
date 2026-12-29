import { Eye, EyeOff, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Layout } from "../components/Layout.jsx";
import { GlassPanel, GlassButton, GlassInput, GlassDropdown } from "../components/glass/index.js";
import { SocialLinks } from "../components/SocialLinks.jsx";
import { Footer } from "../components/Footer.jsx";
import { Toast } from "../components/Toast.jsx";
import { fetchCaptcha, syncAttendance, syncLMS, disconnectLMS } from "../utils/api.js";
import { readLocal, removeLocal, STORAGE_KEYS, writeLocal, mergeSeatingPlans } from "../utils/storage.js";
import { processSyncUpdates } from "../utils/notifications.js";

const academicYears = [
  "2026-2027",
  "2025-2026",
  "2024-2025",
  "2023-2024",
  "2022-2023",
  "2021-2022",
  "2020-2021",
  "2019-2020",
  "2018-2019",
  "2017-2018",
  "2016-2017",
  "2015-2016",
  "2014-2015",
  "2013-2014",
  "2012-2013",
  "2011-2012",
  "2010-2011",
  "2009-2010"
];

const semesters = ["Odd Sem", "Even Sem", "Summer Term", "Term3"];

function getDefaultAcademicYear(date = new Date()) {
  const year = date.getFullYear();
  const startYear = date.getMonth() >= 6 ? year : year - 1;
  return `${startYear}-${startYear + 1}`;
}

function getDefaultSemester(date = new Date()) {
  const month = date.getMonth();
  if (month >= 0 && month <= 5) return "Even Sem";
  if (month >= 6 && month <= 11) return "Odd Sem";
  return "";
}

export default function Settings() {
  const [erpId, setErpId] = useState("");
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [semesterId, setSemesterId] = useState("");
  const [captchaImage, setCaptchaImage] = useState("");
  const [captchaSessionId, setCaptchaSessionId] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [captchaBusy, setCaptchaBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [toast, setToast] = useState(null);

  // LMS state
  const [lmsUsername, setLmsUsername] = useState("");
  const [lmsPassword, setLmsPassword] = useState("");
  const [showLmsPassword, setShowLmsPassword] = useState(false);
  const [lmsToken, setLmsToken] = useState(() => readLocal(STORAGE_KEYS.lmsToken, null));
  const [lmsLastSynced, setLmsLastSynced] = useState(() => readLocal(STORAGE_KEYS.lmsLastSynced, null));
  const [lmsBusy, setLmsBusy] = useState(false);
  const [lmsMessage, setLmsMessage] = useState("");




  const initialCaptchaLoaded = useRef(false);
  const captchaRequestId = useRef(0);

  const loadCaptcha = useCallback(async ({ preserveMessage = false } = {}) => {
    const requestId = captchaRequestId.current + 1;
    captchaRequestId.current = requestId;
    setCaptchaBusy(true);
    if (!preserveMessage) {
      setMessage("");
    }
    setCaptcha("");

    try {
      const payload = await fetchCaptcha();
      if (requestId !== captchaRequestId.current) return;
      setCaptchaImage(payload.image);
      setCaptchaSessionId(payload.sessionId);
    } catch (error) {
      if (requestId !== captchaRequestId.current) return;
      setCaptchaImage("");
      setCaptchaSessionId("");
      if (error.status === 501) {
        setMessage("ERP sync is not configured on the backend. Set ERP_* env vars and restart the backend.");
      } else {
        setMessage(error.message);
      }
    } finally {
      if (requestId === captchaRequestId.current) {
        setCaptchaBusy(false);
      }
    }
  }, []);

  useEffect(() => {
    const credentials = readLocal(STORAGE_KEYS.credentials, { erpId: "", password: "" });
    const defaults = { academicYear: getDefaultAcademicYear(), semesterId: getDefaultSemester() };
    const syncOptions = readLocal(STORAGE_KEYS.syncOptions, defaults);
    setErpId(credentials.erpId || "");
    setNickname(credentials.nickname || credentials.displayName || "");
    setPassword(credentials.password || "");
    setAcademicYear(syncOptions.academicYear || defaults.academicYear);
    setSemesterId(syncOptions.semesterId || defaults.semesterId);

    const lmsCreds = readLocal(STORAGE_KEYS.lmsCredentials, { username: "", password: "" });
    setLmsUsername(lmsCreds.username || credentials.erpId || "");
    setLmsPassword(lmsCreds.password || "");
    if (!initialCaptchaLoaded.current) {
      initialCaptchaLoaded.current = true;
      loadCaptcha();
    }
  }, [loadCaptcha]);

  function saveCredentials(next = { erpId, password, nickname }) {
    writeLocal(STORAGE_KEYS.credentials, next);
  }

  function saveSyncOptions(next = { academicYear, semesterId }) {
    writeLocal(STORAGE_KEYS.syncOptions, next);
  }

  async function handleSync() {
    setBusy(true);
    setMessage("");
    saveCredentials();
    saveSyncOptions();

    try {
      const payload = await syncAttendance({ erpId, password, captcha, academicYear, semesterId, captchaSessionId, syncTrigger: "INITIAL_LOAD" });
      processSyncUpdates(payload);
      const timetable = { ...(payload.timetable || {}), academicYear, semesterId };
      writeLocal(STORAGE_KEYS.attendance, payload.attendance);
      writeLocal(STORAGE_KEYS.timetable, timetable);
      // if (payload.marks) writeLocal(STORAGE_KEYS.marks, payload.marks);
      if (payload.seatingPlan && payload.seatingPlan.length > 0) {
        const existingPlans = readLocal(STORAGE_KEYS.seatingPlan, []);
        writeLocal(STORAGE_KEYS.seatingPlan, mergeSeatingPlans(existingPlans, payload.seatingPlan));
      }
      if (payload.cgpa) writeLocal(STORAGE_KEYS.cgpa, payload.cgpa);
      writeLocal(STORAGE_KEYS.timetableStatus, {
        status: timetable?.status || (timetable?.grid?.length ? "ok" : "empty"),
        source: timetable?.source || (timetable?.cached ? "cache" : "live"),
        refreshedAt: timetable?.refreshedAt || payload.syncedAt,
        cachedAt: timetable?.cachedAt || null,
        mappingsCount: (timetable?.mappings || []).length,
        message: timetable?.message || ""
      });
      writeLocal(STORAGE_KEYS.lastUpdated, payload.syncedAt);
      if (payload.captchaSessionId) {
        writeLocal(STORAGE_KEYS.captchaSessionId, payload.captchaSessionId);
      } else if (captchaSessionId) {
        writeLocal(STORAGE_KEYS.captchaSessionId, captchaSessionId);
      }
      setCaptcha("");
      setCaptchaImage("");
      setMessage("");
      setToast({ message: "Attendance synced successfully!", type: "success" });


    } catch (error) {
      if (error.status === 501) {
        setCaptcha("");
        setCaptchaImage("");
        setCaptchaSessionId("");
        setMessage("ERP sync is not configured on the backend. Set ERP_* env vars and restart the backend.");
      } else if (error.status === 410) {
        setMessage("Captcha expired. Loading new captcha...");
        await loadCaptcha({ preserveMessage: true });
      } else if (error.status === 401) {
        setMessage(`${error.message} Check the captcha and try again with the newly loaded captcha.`);
        await loadCaptcha({ preserveMessage: true });
      } else {
        setCaptcha("");
        setCaptchaImage("");
        setCaptchaSessionId("");
        setMessage(error.message);
      }
    } finally {
      setBusy(false);
    }
  }

  function clearData() {
    removeLocal(STORAGE_KEYS.credentials);
    removeLocal(STORAGE_KEYS.syncOptions);
    removeLocal(STORAGE_KEYS.attendance);
    removeLocal(STORAGE_KEYS.timetable);
    removeLocal(STORAGE_KEYS.timetableStatus);
    removeLocal(STORAGE_KEYS.marks);
    removeLocal(STORAGE_KEYS.lastUpdated);
    removeLocal(STORAGE_KEYS.captchaSessionId);
    removeLocal(STORAGE_KEYS.lmsToken);
    removeLocal(STORAGE_KEYS.lmsCredentials);
    removeLocal(STORAGE_KEYS.lmsAssignments);
    removeLocal(STORAGE_KEYS.lmsLastSynced);
    setLmsToken(null);
    setLmsLastSynced(null);
    setLmsUsername("");
    setLmsPassword("");
    setErpId("");
    setNickname("");
    setPassword("");
    setCaptcha("");
    setCaptchaImage("");
    setCaptchaSessionId("");
    setAcademicYear("");
    setSemesterId("");
    setMessage("Local data cleared.");
  }

  async function handleLmsSync() {
    if (!lmsUsername || !lmsPassword) {
      setLmsMessage("Please enter your LMS Username and Password.");
      return;
    }
    setLmsBusy(true);
    setLmsMessage("");
    writeLocal(STORAGE_KEYS.lmsCredentials, { username: lmsUsername, password: lmsPassword });

    try {
      const res = await syncLMS(lmsToken, { username: lmsUsername, password: lmsPassword });
      writeLocal(STORAGE_KEYS.lmsToken, res.lmsToken);
      writeLocal(STORAGE_KEYS.lmsAssignments, res.assignments || []);
      writeLocal(STORAGE_KEYS.lmsLastSynced, res.syncedAt);
      setLmsToken(res.lmsToken);
      setLmsLastSynced(res.syncedAt);
      setLmsMessage("");
      setToast({ message: `LMS synced successfully! (${(res.assignments || []).length} assignments)`, type: "success" });
    } catch (err) {
      setLmsMessage(err.message || "Failed to sync LMS assignments");
      if (err.status === 401) {
        removeLocal(STORAGE_KEYS.lmsToken);
        setLmsToken(null);
      }
    } finally {
      setLmsBusy(false);
    }
  }

  async function handleLmsDisconnect() {
    if (lmsToken) {
      try { await disconnectLMS(lmsToken); } catch(e) {}
    }
    removeLocal(STORAGE_KEYS.lmsToken);
    removeLocal(STORAGE_KEYS.lmsAssignments);
    removeLocal(STORAGE_KEYS.lmsLastSynced);
    setLmsToken(null);
    setLmsLastSynced(null);
    setLmsMessage("LMS disconnected.");
    setToast({ message: "LMS account disconnected", type: "info" });
  }

  return (
    <Layout title="Settings & Profile" subtitle="ERP & LMS CONFIGURATION" action={<SocialLinks />} width="wide">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* ERP Settings Panel */}
        <GlassPanel className="lg:col-span-7 space-y-4 p-5 md:p-6">
          <div>
            <h2 className="text-base font-black text-white">KL University ERP Credentials</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Configure your university ID, password, and active academic session.
            </p>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300">ERP ID</span>
            <GlassInput
              value={erpId}
              onChange={(event) => {
                setErpId(event.target.value);
                saveCredentials({ erpId: event.target.value, password, nickname });
              }}
              placeholder="e.g. 2400030361"
              autoComplete="username"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300">
              Nickname <span className="text-slate-500 font-medium normal-case">(Optional)</span>
            </span>
            <GlassInput
              value={nickname}
              onChange={(event) => {
                setNickname(event.target.value);
                saveCredentials({ erpId, password, nickname: event.target.value });
              }}
              placeholder="Enter nickname (shows ERP ID if left blank)"
              autoComplete="nickname"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300">Password</span>
            <div className="relative flex items-center">
              <GlassInput
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  saveCredentials({ erpId, password: event.target.value, nickname });
                }}
                type={showPassword ? "text" : "password"}
                className="pr-11"
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="tap absolute right-2 inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white"
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300">Captcha</span>
            <div className="flex flex-col gap-2 sm:flex-row mb-2">
              <div className="flex h-12 min-w-40 flex-1 items-center justify-center rounded-2xl border border-white/[0.15] bg-white/[0.92] px-3">
                {captchaImage ? (
                  <img src={captchaImage} alt="ERP captcha" className="max-h-11 max-w-full object-contain" />
                ) : (
                  <span className="text-xs font-bold text-slate-600">{captchaBusy ? "Loading captcha..." : "Captcha unavailable"}</span>
                )}
              </div>
              <GlassButton
                type="button"
                onClick={loadCaptcha}
                disabled={captchaBusy || busy}
                variant="glass"
                className="h-12 px-4"
                title="Refresh captcha"
              >
                <RefreshCw size={16} className={captchaBusy ? "animate-spin" : ""} />
              </GlassButton>
            </div>
            <GlassInput
              value={captcha}
              onChange={(event) => setCaptcha(event.target.value)}
              placeholder="Enter Captcha"
              autoComplete="off"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300">Academic Year</span>
              <GlassDropdown
                value={academicYear}
                onChange={(event) => {
                  setAcademicYear(event.target.value);
                  saveSyncOptions({ academicYear: event.target.value, semesterId });
                }}
              >
                <option value="">Select Academic Year</option>
                {academicYears.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </GlassDropdown>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300">Semester</span>
              <GlassDropdown
                value={semesterId}
                onChange={(event) => {
                  setSemesterId(event.target.value);
                  saveSyncOptions({ academicYear, semesterId: event.target.value });
                }}
              >
                <option value="">Select Semester</option>
                {semesters.map((semester) => (
                  <option key={semester} value={semester}>{semester}</option>
                ))}
              </GlassDropdown>
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <GlassButton
              type="button"
              onClick={handleSync}
              disabled={busy || !erpId || !password || !academicYear || !semesterId}
              variant="primary"
              className="flex-1 h-11"
            >
              <RefreshCw size={16} className={busy ? "animate-spin" : ""} />
              {busy ? "Syncing..." : "Sync ERP"}
            </GlassButton>

            <GlassButton
              type="button"
              onClick={clearData}
              variant="danger"
              className="h-11"
            >
              <Trash2 size={16} />
              Clear Local Data
            </GlassButton>
          </div>

          {message ? (
            <p className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-xs font-bold text-[#e9dcc9]">
              {message}
            </p>
          ) : null}
        </GlassPanel>

        {/* LMS Settings Panel */}
        <GlassPanel className="lg:col-span-5 space-y-4 p-5 md:p-6 h-fit">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-white">KL University LMS</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Sync Moodle assignments & deadlines
              </p>
            </div>
            {lmsToken ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-bold text-slate-400">
                Not Connected
              </span>
            )}
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300">LMS Username</span>
            <GlassInput
              value={lmsUsername}
              onChange={(event) => {
                setLmsUsername(event.target.value);
                writeLocal(STORAGE_KEYS.lmsCredentials, { username: event.target.value, password: lmsPassword });
              }}
              placeholder="e.g. 2400030361"
              autoComplete="username"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300">LMS Password</span>
            <div className="relative flex items-center">
              <GlassInput
                value={lmsPassword}
                onChange={(event) => {
                  setLmsPassword(event.target.value);
                  writeLocal(STORAGE_KEYS.lmsCredentials, { username: lmsUsername, password: event.target.value });
                }}
                type={showLmsPassword ? "text" : "password"}
                placeholder="Enter LMS password"
                className="pr-11"
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowLmsPassword((v) => !v)}
                className="tap absolute right-2 inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white"
                title={showLmsPassword ? "Hide password" : "Show password"}
              >
                {showLmsPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>

          {lmsLastSynced && (
            <p className="text-[11px] font-semibold text-slate-400">
              Last synced: {new Date(lmsLastSynced).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
            </p>
          )}

          <div className="space-y-2.5 pt-1">
            <GlassButton
              type="button"
              onClick={handleLmsSync}
              disabled={lmsBusy || !lmsUsername || !lmsPassword}
              variant="primary"
              className="w-full h-11"
            >
              <RefreshCw size={16} className={lmsBusy ? "animate-spin" : ""} />
              {lmsBusy ? "Syncing LMS..." : "Sync LMS"}
            </GlassButton>

            {lmsToken && (
              <GlassButton
                type="button"
                onClick={handleLmsDisconnect}
                variant="danger"
                className="w-full h-11"
              >
                Disconnect LMS
              </GlassButton>
            )}
          </div>

          {lmsMessage ? (
            <p className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-xs font-bold text-[#e9dcc9]">
              {lmsMessage}
            </p>
          ) : null}
        </GlassPanel>
      </div>

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <Footer />
    </Layout>
  );
}
