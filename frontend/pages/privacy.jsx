import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Layout } from "../components/Layout.jsx";
import { GlassPanel } from "../components/glass/index.js";

export default function Privacy() {
  return (
    <Layout
      title="Privacy Policy"
      subtitle="DATA & SECURITY"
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
        <p className="text-xs text-[#e9dcc9] font-bold uppercase tracking-wider">Last Updated: December 16, 2026</p>

        <section>
          <h2 className="text-base font-black text-white">Overview</h2>
          <p className="mt-1.5">
            KL-Edge is an independent student project designed to help students access academic information such as attendance, timetable, CGPA, internals, and course details from the official university portal.
          </p>
          <p className="mt-2 font-bold text-rose-300">
            This project is not affiliated with, endorsed by, or maintained by the university.
          </p>
        </section>

        <section>
          <h2 className="text-base font-black text-white">Information We Access</h2>
          <p className="mt-1.5">
            When you sign in, KL-Edge may access information available from the official student portal, including:
          </p>
          <ul className="mt-1.5 list-disc list-inside space-y-0.5 pl-2 text-slate-300">
            <li>Student profile</li>
            <li>Attendance</li>
            <li>Timetable</li>
            <li>Internal marks & Exam Seating</li>
            <li>CGPA & Course information</li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-black text-white">Credentials</h2>
          <p className="mt-1.5">
            Your login credentials are used only to authenticate with the official student portal.
          </p>
          <p className="mt-2 font-bold text-white">
            KL-Edge does not permanently store your username or password on our servers.
          </p>
        </section>

        <section>
          <h2 className="text-base font-black text-white">Data Storage & Security</h2>
          <p className="mt-1.5">
            Academic data is retrieved only to display it to you within the application. KL-Edge does not sell, share, or distribute your personal information to any third party.
          </p>
        </section>

        <section className="border-t border-white/10 pt-4">
          <h2 className="text-base font-black text-white">Contact</h2>
          <p className="mt-1.5">
            For privacy concerns or questions, email:{" "}
            <a href="mailto:tsivaharshavardhanreddy08@gmail.com" className="text-[#e9dcc9] font-bold hover:underline">
              tsivaharshavardhanreddy08@gmail.com
            </a>
          </p>
        </section>
      </GlassPanel>
    </Layout>
  );
}
