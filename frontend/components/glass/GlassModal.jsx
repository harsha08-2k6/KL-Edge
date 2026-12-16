import React from "react";
import { X } from "lucide-react";

export function GlassModal({ open, onClose, title, subtitle, children, maxWidth = "max-w-md", className = "" }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        className={`relative w-full ${maxWidth} rounded-[28px] border border-white/[0.16] bg-[#101521]/95 p-6 text-white shadow-[0_24px_64px_rgba(0,0,0,0.75)] backdrop-blur-2xl animate-in zoom-in-95 duration-150 ${className}`}
      >
        {(title || onClose) && (
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              {title && <h3 className="text-lg font-black tracking-tight text-white">{title}</h3>}
              {subtitle && <p className="mt-0.5 text-xs font-medium text-slate-400">{subtitle}</p>}
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="tap flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-slate-300 transition-colors hover:bg-white/[0.14] hover:text-white"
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
