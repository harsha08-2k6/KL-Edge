import React from "react";

export function GlassCard({ children, className = "", hover = false, strong = false, onClick, as: Component = "div", ...props }) {
  const surfaceClass = strong
    ? "bg-white/[0.11] border-white/[0.18]"
    : "bg-white/[0.075] border-white/[0.15]";
  const hoverClass = hover
    ? "transition-all duration-250 hover:bg-white/[0.11] hover:border-white/[0.24] hover:-translate-y-0.5"
    : "transition-colors duration-200";

  return (
    <Component
      onClick={onClick}
      className={`rounded-[24px] border ${surfaceClass} backdrop-blur-[20px] shadow-glass ${hoverClass} ${className}`}
      {...props}
    >
      {children}
    </Component>
  );
}
