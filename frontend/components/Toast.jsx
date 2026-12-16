import React, { useEffect } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";

export function Toast({ message, type = "success", duration = 3000, onClose }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, duration);
    return () => clearTimeout(timer);
  }, [duration, onClose]);

  const isSuccess = type === "success";

  return (
    <div className="fixed top-4 left-1/2 z-50 w-full max-w-sm -translate-x-1/2 px-4 transition-all duration-300 animate-slide-in">
      <div className="flex items-center gap-3 rounded-2xl border border-white/[0.18] bg-[#101522]/90 p-3.5 text-white shadow-[0_18px_48px_rgba(0,0,0,0.65)] backdrop-blur-xl">
        <div className={`flex-shrink-0 ${isSuccess ? "text-emerald-400" : "text-rose-400"}`}>
          {isSuccess ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
        </div>
        <div className="flex-1 text-sm font-bold text-white">
          {message}
        </div>
        <button
          onClick={onClose}
          className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
          aria-label="Close notification"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
