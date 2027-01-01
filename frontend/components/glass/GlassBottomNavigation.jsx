import React from "react";
import { Link, useLocation } from "react-router-dom";
import { LayoutGrid, BarChart2, Calendar, Users, Menu } from "lucide-react";

const MOBILE_NAV_ITEMS = [
  { href: "/", label: "DASH", icon: LayoutGrid },
  { href: "/subjects", label: "ATTEND", icon: BarChart2, aliases: ["/subject-names"] },
  { href: "/timetable", label: "TIME", icon: Calendar, aliases: ["/calendar"] },
  { href: "/faculty", label: "FACULTY", icon: Users },
  {
    href: "/more",
    label: "MENU",
    icon: Menu,
    aliases: [
      "/seating-plan",
      "/cgpa",
      "/map",
      "/assignments",
      "/streak",
      "/settings",
      "/privacy",
      "/documentation",
      "/games",
      "/more/games",
      "/games/tic-tac-toe",
      "/more/games/tic-tac-toe",
      "/games/snake",
      "/more/games/snake",
    ],
  },
];

export function GlassBottomNavigation() {
  const location = useLocation();

  return (
    <nav className="lg:hidden fixed inset-x-3 bottom-3 z-30 mx-auto max-w-md pixel-box-bright bg-[#121215] px-2 py-1.5">
      <div className="grid grid-cols-5 gap-1">
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            location.pathname === item.href || (item.aliases || []).includes(location.pathname);

          return (
            <Link
              key={item.href}
              to={item.href}
              title={item.label}
              aria-label={item.label}
              className={`tap flex h-12 flex-col items-center justify-center font-display text-[9px] font-bold tracking-wider transition-colors duration-100 ${
                active
                  ? "border-2 border-[#06b6d4] bg-[#06b6d4] text-[#09090b] shadow-[2px_2px_0_0_#000]"
                  : "border-2 border-transparent text-zinc-400 hover:text-[#38bdf8]"
              }`}
            >
              <Icon size={17} aria-hidden="true" />
              <span className="mt-0.5">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
