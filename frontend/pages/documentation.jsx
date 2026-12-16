import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Layout } from "../components/Layout.jsx";
import { GlassPanel } from "../components/glass/index.js";

export default function Documentation() {
  return (
    <Layout
      title="Documentation"
      subtitle="PLATFORM GUIDE"
      action={
        <Link
          to="/settings"
          className="tap inline-flex h-10 items-center gap-1.5 rounded-2xl border border-white/[0.15] bg-white/[0.08] px-3.5 text-xs font-bold text-slate-200 backdrop-blur-xl transition-colors hover:bg-white/[0.14] hover:text-white"
        >
          <ArrowLeft size={14} />
          Back
        </Link>
      }
    >
      <GlassPanel className="mx-auto max-w-2xl p-6 md:p-8 text-slate-300 leading-relaxed space-y-5 text-sm">
        <section>
          <h2 className="text-base font-black text-white">What is KL-Edge?</h2>
          <p className="mt-1.5 text-slate-300">
            KL-Edge is a student companion dashboard that provides quick access to academic information from the official university portal through a clean, cinematic interface.
          </p>
        </section>

        <section>
          <h2 className="text-base font-black text-white">Features</h2>
          <ul className="mt-1.5 list-disc list-inside space-y-1 pl-2 text-slate-300">
            <li>Attendance tracking & target calculators</li>
            <li>Timetable & daily schedule</li>
            <li>Examination seating arrangements</li>
            <li>CGPA & academic results</li>
            <li>Faculty directory & interactive campus map</li>
            <li>Moodle LMS deadlines & streaks</li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-black text-white">Technology Stack</h2>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#e9dcc9]">Frontend</p>
              <p className="mt-1 text-sm font-semibold text-white">React + Tailwind CSS</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#e9dcc9]">Backend</p>
              <p className="mt-1 text-sm font-semibold text-white">FastAPI + Python</p>
            </div>
          </div>
        </section>

        <section>
          <h2 className="text-base font-black text-white">How It Works</h2>
          <ol className="mt-1.5 list-decimal list-inside space-y-1 pl-2 text-slate-300">
            <li>Sign in using your university credentials in Settings.</li>
            <li>KL-Edge securely connects to the official student portal.</li>
            <li>Academic information is retrieved and synchronized.</li>
            <li>Your data is displayed in an organized dashboard.</li>
          </ol>
        </section>

        <section>
          <h2 className="text-base font-black text-white">Reporting Issues</h2>
          <p className="mt-1.5">
            Email: <a href="mailto:tsivaharshavardhanreddy08@gmail.com" className="text-[#e9dcc9] font-bold hover:underline">tsivaharshavardhanreddy08@gmail.com</a>
          </p>
          <p className="mt-2 font-semibold text-white">Please include:</p>
          <ul className="list-disc list-inside space-y-0.5 pl-2 text-slate-300">
            <li>Browser & Device</li>
            <li>Steps to reproduce</li>
            <li>Screenshots (if available)</li>
          </ul>
        </section>

        <section className="border-t border-white/10 pt-4">
          <h2 className="text-base font-black text-white">Disclaimer</h2>
          <p className="mt-1.5 text-slate-400">
            KL-Edge is an independent student project developed for educational purposes. It is not affiliated with or endorsed by the university.
          </p>
        </section>
      </GlassPanel>
    </Layout>
  );
}
