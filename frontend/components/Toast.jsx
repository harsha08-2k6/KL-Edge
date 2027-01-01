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
    <div className="fixed top-4 left-1/2 z-50 w-full max-w-sm -translate-x-1/2 px-4 transition-all duration-200 animate-slide-in">
      <div className="flex items-center gap-3 pixel-box-bright bg-[#121215] p-3.5 text-[#fafafa]">
        <div className={`flex-shrink-0 ${isSuccess ? "text-emerald-400" : "text-rose-400"}`}>
          {isSuccess ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
        </div>
        <div className="flex-1 text-sm font-bold text-[#fafafa]">
          {message}
        </div>
        <button
          onClick={onClose}
          className="border-2 border-[#164e63] bg-[#18181b] p-1 text-zinc-400 hover:border-[#06b6d4] hover:text-[#38bdf8] transition-colors"
          aria-label="Close notification"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
