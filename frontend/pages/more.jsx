import { Armchair, BookMarked, Calendar, ChevronRight, Flame, Gamepad2, GraduationCap, MapPin, Settings, BookOpen } from "lucide-react";
import { Link } from "react-router-dom";
import { Layout } from "../components/Layout.jsx";

const moreLinks = [
  { href: "/seating-plan", label: "Exam Seating", description: "Find your exam rooms and seat allocations.", icon: Armchair },
  { href: "/cgpa", label: "CGPA & Results", description: "Check your semester-wise GPA and grades.", icon: GraduationCap },
  { href: "/map", label: "Campus Map", description: "Interactive map navigation with shortest-path routing.", icon: MapPin },
  { href: "/assignments", label: "Moodle", description: "View upcoming LMS assignment deadlines.", icon: BookOpen },
  { href: "/streak", label: "Streaks & Leaderboard", description: "View your active days and campus rankings.", icon: Flame },
  { href: "/calendar", label: "Academic Calendar", description: "University holidays, festivals, and exam dates.", icon: Calendar },
  { href: "/subject-names", label: "Subject Names", description: "Customize course names used in your timetable.", icon: BookMarked },
  { href: "/more/games", label: "Mini-Games", description: "Take a quick break with Snake & Tic-Tac-Toe.", icon: Gamepad2 },
  { href: "/settings", label: "Settings", description: "Configure login credentials and sync preferences.", icon: Settings },
];

export default function More() {
  return (
    <Layout title="Menu" subtitle="ALL MODULES">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
        {moreLinks.map((item) => (
          <Link
            key={item.href}
            to={item.href}
            className="tap group flex flex-row items-center justify-between md:flex-col md:items-start md:justify-between rounded-[24px] border border-white/[0.15] bg-white/[0.08] p-4 md:p-5 backdrop-blur-[20px] shadow-glass transition-all duration-200 hover:bg-white/[0.12] hover:border-white/[0.24] hover:-translate-y-0.5"
          >
            <div className="flex items-center gap-4 md:flex-col md:items-start md:gap-3.5 w-full">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/[0.14] bg-white/[0.08] text-[#e9dcc9] transition-transform group-hover:scale-105">
                <item.icon size={20} />
              </div>
              <div className="min-w-0">
                <p className="font-black text-white md:text-base">{item.label}</p>
                <p className="text-xs text-slate-400 md:mt-1 leading-relaxed">{item.description}</p>
              </div>
            </div>
            <ChevronRight size={18} className="text-slate-400 md:hidden shrink-0" />
          </Link>
        ))}
      </div>
    </Layout>
  );
}
