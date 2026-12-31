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
        <div className="flex h-12 w-12 shrink-0 items-center justify-center border-2 border-[#f59e0b] bg-amber-950/50 text-[#fbbf24]">
          <Gamepad2 size={22} />
        </div>
        <div>
          <h2 className="text-base font-bold text-[#fafafa]">Take a Quick Break</h2>
          <p className="text-xs text-zinc-400">
            Play classic offline mini-games right inside KL Edge with desktop & mobile controls.
          </p>
        </div>
      </GlassPanel>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {gamesLinks.map((item) => (
          <Link
            key={item.href}
            to={item.href}
            className="tap group flex items-center justify-between pixel-box bg-[#121215] p-5 transition-colors duration-150 hover:bg-[#1a1a1f]"
          >
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center border-2 border-[#c2781a] bg-[#18181b] text-[#fbbf24]">
                <item.icon size={22} />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-[#fafafa] text-base">
                  <span className="mr-2 border-2 border-[#78350f] bg-[#18181b] px-1.5 py-0.5 text-[10px] font-bold text-[#fbbf24]">
                    {item.marker}
                  </span>
                  {item.label}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">{item.description}</p>
              </div>
            </div>
            <ChevronRight size={20} className="ml-3 shrink-0 text-zinc-400 group-hover:text-[#fbbf24] transition-colors" />
          </Link>
        ))}
      </div>
    </Layout>
  );
}
