import React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutGrid,
  BarChart2,
  Calendar,
  Armchair,
  GraduationCap,
  Users,
  MapPin,
  BookOpen,
  Gamepad2,
  Trophy,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  ExternalLink,
} from "lucide-react";

const SIDEBAR_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutGrid },
  { href: "/subjects", label: "Attendance", icon: BarChart2, aliases: ["/subject-names"] },
  { href: "/timetable", label: "Timetable", icon: Calendar, aliases: ["/calendar"] },
  { href: "/seating-plan", label: "Exam Seating", icon: Armchair },
  { href: "/cgpa", label: "CGPA & Results", icon: GraduationCap },
  { href: "/faculty", label: "Faculty Directory", icon: Users },
  { href: "/map", label: "Campus Map", icon: MapPin },
  { href: "/assignments", label: "Moodle", icon: BookOpen },
  {
    href: "/more/games",
    label: "Mini-Games",
    icon: Gamepad2,
    aliases: ["/games", "/more/games/snake", "/more/games/tic-tac-toe", "/games/snake", "/games/tic-tac-toe"],
  },
  { href: "/streak", label: "Streaks & Leaderboard", icon: Trophy },
  { href: "https://kl-university-simulator.vercel.app/", label: "KL Simulator", icon: Sparkles, external: true },
];

export function GlassSidebar({ collapsed = false, onToggleCollapse }) {
  const location = useLocation();

  const isActive = (item) =>
    location.pathname === item.href || (item.aliases || []).includes(location.pathname);

  return (
    <aside
      className={`hidden lg:flex flex-col shrink-0 sticky top-4 h-[calc(100vh-2rem)] pixel-box bg-[#121215] transition-all duration-200 ${
        collapsed ? "w-[84px] px-3 py-4" : "w-[252px] px-4 py-5"
      }`}
    >
      {/* Brand Header */}
      <div className={`flex items-center ${collapsed ? "justify-center" : "justify-between"} gap-2 mb-5 px-1`}>
        <Link to="/" className="flex items-center min-w-0 group">
          {collapsed ? (
            <span className="font-display text-sm font-bold tracking-wider text-[#38bdf8]">KL</span>
          ) : (
            <div className="min-w-0">
              <p className="font-display text-base font-bold tracking-wide text-[#fafafa] leading-tight">KL EDGE</p>
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#06b6d4] truncate mt-0.5">
                CAMPUS COMPANION
              </p>
            </div>
          )}
        </Link>

        {!collapsed && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="flex h-8 w-8 shrink-0 items-center justify-center border-2 border-[#164e63] bg-[#18181b] text-zinc-400 transition-colors hover:border-[#06b6d4] hover:text-[#38bdf8]"
          >
            <PanelLeftClose size={16} />
          </button>
        )}
      </div>

      {collapsed && onToggleCollapse && (
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Expand sidebar"
          aria-label="Expand sidebar"
          className="mx-auto mb-4 flex h-8 w-8 items-center justify-center border-2 border-[#164e63] bg-[#18181b] text-zinc-400 transition-colors hover:border-[#06b6d4] hover:text-[#38bdf8]"
        >
          <PanelLeftOpen size={16} />
        </button>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto pr-0.5 custom-scrollbar">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = !item.external && isActive(item);
          const itemClass = `group flex items-center gap-3 px-3 py-2.5 text-[13px] font-semibold transition-colors duration-100 ${
            collapsed ? "justify-center px-0" : ""
          } ${
            active
              ? "border-2 border-[#06b6d4] bg-[#06b6d4] text-[#09090b] shadow-[2px_2px_0_0_#000]"
              : item.external
              ? "border-2 border-[#0e7490] bg-[#18181b] text-[#38bdf8] hover:border-[#22d3ee] hover:bg-[#232329]"
              : "border-2 border-transparent text-zinc-300 hover:border-[#164e63] hover:bg-[#18181b] hover:text-[#38bdf8]"
          }`;

          if (item.external) {
            return (
              <a
                key={item.href}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                title={collapsed ? item.label : undefined}
                className={itemClass}
              >
                <Icon size={18} className="shrink-0 text-[#38bdf8]" />
                {!collapsed && (
                  <>
                    <span className="truncate flex-1">{item.label}</span>
                    <ExternalLink size={13} className="shrink-0 opacity-80" />
                  </>
                )}
              </a>
            );
          }

          return (
            <Link
              key={item.href}
              to={item.href}
              title={collapsed ? item.label : undefined}
              className={itemClass}
            >
              <Icon
                size={18}
                className={`shrink-0 transition-colors ${
                  active ? "text-[#09090b]" : "text-zinc-400 group-hover:text-[#38bdf8]"
                }`}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Settings */}
      <div className="mt-4 pt-3 border-t-2 border-[#164e63]">
        <Link
          to="/settings"
          title={collapsed ? "Settings" : undefined}
          className={`group flex items-center gap-3 px-3 py-2.5 text-[13px] font-semibold transition-colors duration-100 ${
            collapsed ? "justify-center px-0" : ""
          } ${
            location.pathname === "/settings"
              ? "border-2 border-[#06b6d4] bg-[#06b6d4] text-[#09090b] shadow-[2px_2px_0_0_#000]"
              : "border-2 border-transparent text-zinc-300 hover:border-[#164e63] hover:bg-[#18181b] hover:text-[#38bdf8]"
          }`}
        >
          <Settings
            size={18}
            className={`shrink-0 transition-colors ${
              location.pathname === "/settings"
                ? "text-[#09090b]"
                : "text-zinc-400 group-hover:text-[#38bdf8]"
            }`}
          />
          {!collapsed && <span className="truncate">Settings</span>}
        </Link>
      </div>
    </aside>
  );
}
