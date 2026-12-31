import React from "react";

export function GlassCard({ children, className = "", hover = false, strong = false, onClick, as: Component = "div", ...props }) {
  const surfaceClass = strong
    ? "bg-[#18181b] pixel-box-bright"
    : "bg-[#121215] pixel-box";
  const hoverClass = hover
    ? "transition-transform duration-150 hover:bg-[#1a1a1f] hover:-translate-y-0.5"
    : "transition-colors duration-150";

  return (
    <Component
      onClick={onClick}
      className={`${surfaceClass} ${hoverClass} ${className}`}
      {...props}
    >
      {children}
    </Component>
  );
}
