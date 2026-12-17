import React from "react";
import { Link } from "react-router-dom";
import { GitHubLogo, LinkedInLogo, SOCIAL_LINKS } from "./SocialLinks.jsx";

export function Footer() {
  return (
    <footer className="mt-8 border-t border-white/[0.10] pt-6 pb-8 text-center text-xs text-slate-400">
      <div className="mx-auto max-w-md space-y-4">
        <div>
          <div className="flex justify-center gap-2 flex-wrap text-slate-300 font-semibold">
            <Link to="/privacy" className="hover:text-[#e9dcc9] transition-colors">Privacy</Link>
            <span className="text-slate-600">•</span>
            <Link to="/documentation" className="hover:text-[#e9dcc9] transition-colors">Documentation</Link>
            <span className="text-slate-600">•</span>
            <a href="mailto:tsivaharshavardhanreddy08@gmail.com" className="hover:text-[#e9dcc9] transition-colors">Report a Bug</a>
          </div>
        </div>

        <div className="pt-3 border-t border-white/[0.08] text-[10px] text-slate-400 space-y-2">
          <p className="font-bold text-slate-300">
            Developed by Siva Harsha Vardhan Reddy Tamalampudi • <a href={SOCIAL_LINKS.portfolio} target="_blank" rel="noreferrer" className="text-[#e9dcc9] hover:underline">View Portfolio</a>
          </p>
          <div className="flex items-center justify-center gap-2 pt-0.5">
            <a
              href={SOCIAL_LINKS.github}
              target="_blank"
              rel="noreferrer"
              className="tap inline-flex items-center gap-1.5 rounded-xl border border-white/[0.15] bg-white/[0.07] px-3 py-1.5 text-[11px] font-bold text-white transition-all hover:bg-white/[0.14]"
              title="GitHub Profile"
              aria-label="GitHub Profile"
            >
              <GitHubLogo className="h-3.5 w-3.5 text-white" />
              <span>GitHub</span>
            </a>
            <a
              href={SOCIAL_LINKS.linkedin}
              target="_blank"
              rel="noreferrer"
              className="tap inline-flex items-center gap-1.5 rounded-xl border border-sky-400/25 bg-sky-500/10 px-3 py-1.5 text-[11px] font-bold text-sky-300 transition-all hover:bg-sky-500/20"
              title="LinkedIn Profile"
              aria-label="LinkedIn Profile"
            >
              <LinkedInLogo className="h-3.5 w-3.5 text-sky-300" />
              <span>LinkedIn</span>
            </a>
          </div>
          <p className="px-4 leading-normal italic text-slate-400">
            KL-Edge is an independent student project and is not affiliated with or endorsed by the university. All academic data is retrieved from the official student portal.
          </p>
          <div className="pt-1">
            <p className="font-bold text-slate-300">© 2026 KL-Edge • v2.0.0</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
