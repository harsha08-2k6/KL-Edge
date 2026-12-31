import React from "react";

export function GlassPanel({ children, className = "", as: Component = "section", ...props }) {
  return (
    <Component
      className={`pixel-box bg-[#121215] ${className}`}
      {...props}
    >
      {children}
    </Component>
  );
}
