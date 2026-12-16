import React from "react";

export function GlassPanel({ children, className = "", as: Component = "section", ...props }) {
  return (
    <Component
      className={`rounded-[28px] border border-white/[0.16] bg-white/[0.09] backdrop-blur-[22px] shadow-glass ${className}`}
      {...props}
    >
      {children}
    </Component>
  );
}
