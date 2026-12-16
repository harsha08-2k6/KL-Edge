import { ChevronRight, Grid3X3, Worm, Gamepad2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Layout } from "../../components/Layout.jsx";
import { GlassPanel } from "../../components/glass/index.js";

const gamesLinks = [
  {
    href: "/more/games/tic-tac-toe",
    label: "Tic-Tac-Toe",
    description: "2-player local game with X/O turns, win checks, draws, and restart.",
    icon: Grid3X3,
    marker: "XO",
  },
  {
    href: "/more/games/snake",
    label: "Snake",
    description: "Arrow/WASD & mobile swipe controls, food, growth, speed-ups, and score.",
    icon: Worm,
    marker: "SN",
  },
];

export default function Games() {
  return (
    <Layout title="Mini-Games" subtitle="CAMPUS ARCADE" backTo="/more">
      <GlassPanel className="p-5 md:p-6 mb-5 flex items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#e9dcc9]/25 bg-[#e9dcc9]/10 text-[#e9dcc9]">
          <Gamepad2 size={22} />
        </div>
        <div>
          <h2 className="text-base font-black text-white">Take a Quick Break</h2>
          <p className="text-xs text-slate-400">
            Play classic offline mini-games right inside KL Edge with desktop & mobile controls.
          </p>
        </div>
      </GlassPanel>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {gamesLinks.map((item) => (
          <Link
            key={item.href}
            to={item.href}
            className="tap group flex items-center justify-between rounded-[24px] border border-white/[0.15] bg-white/[0.08] p-5 backdrop-blur-[20px] shadow-glass transition-all duration-200 hover:bg-white/[0.12] hover:border-white/[0.24] hover:-translate-y-0.5"
          >
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/[0.14] bg-white/[0.08] text-[#e9dcc9]">
                <item.icon size={22} />
              </div>
              <div className="min-w-0">
                <p className="font-black text-white text-base">
                  <span className="mr-2 rounded-md border border-white/10 bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-black text-[#e9dcc9]">
                    {item.marker}
                  </span>
                  {item.label}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{item.description}</p>
              </div>
            </div>
            <ChevronRight size={20} className="ml-3 shrink-0 text-slate-400 group-hover:text-white transition-colors" />
          </Link>
        ))}
      </div>
    </Layout>
  );
}
