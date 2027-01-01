import React from "react";
import { X } from "lucide-react";

export function GlassModal({ open, onClose, title, subtitle, children, maxWidth = "max-w-md", className = "" }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 animate-in fade-in duration-100"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        className={`relative w-full ${maxWidth} pixel-box-bright bg-[#121215] p-6 text-[#fafafa] animate-in zoom-in-95 duration-100 ${className}`}
      >
        {(title || onClose) && (
          <div className="mb-4 flex items-start justify-between gap-3 border-b-2 border-[#164e63] pb-3">
            <div>
              {title && <h3 className="font-display text-base font-bold tracking-wide text-[#fafafa]">{title}</h3>}
              {subtitle && <p className="mt-1 text-xs font-medium text-zinc-400">{subtitle}</p>}
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="tap flex h-8 w-8 shrink-0 items-center justify-center border-2 border-[#0e7490] bg-[#18181b] text-zinc-300 transition-colors hover:border-[#22d3ee] hover:text-[#38bdf8]"
              >
                <X size={15} />
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
