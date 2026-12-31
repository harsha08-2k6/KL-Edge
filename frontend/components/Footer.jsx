import React from "react";
import { Link } from "react-router-dom";
import { GitHubLogo, LinkedInLogo, SOCIAL_LINKS } from "./SocialLinks.jsx";

export function Footer() {
  return (
    <footer className="mt-8 border-t-2 border-[#78350f] pt-6 pb-8 text-center text-xs text-zinc-400">
      <div className="mx-auto max-w-md space-y-4">
        <div>
          <div className="flex justify-center gap-2 flex-wrap text-zinc-300 font-semibold">
            <Link to="/privacy" className="hover:text-[#fbbf24] transition-colors">Privacy</Link>
            <span className="text-zinc-600">•</span>
            <Link to="/documentation" className="hover:text-[#fbbf24] transition-colors">Documentation</Link>
            <span className="text-zinc-600">•</span>
            <a href="mailto:tsivaharshavardhanreddy08@gmail.com" className="hover:text-[#fbbf24] transition-colors">Report a Bug</a>
          </div>
        </div>

        <div className="pt-3 border-t-2 border-[#78350f]/60 text-[10px] text-zinc-400 space-y-2">
          <p className="font-bold text-zinc-300">
            Developed by Siva Harsha Vardhan Reddy Tamalampudi • <a href={SOCIAL_LINKS.portfolio} target="_blank" rel="noreferrer" className="text-[#fbbf24] hover:underline">View Portfolio</a>
          </p>
          <div className="flex items-center justify-center gap-2 pt-0.5">
            <a
              href={SOCIAL_LINKS.github}
              target="_blank"
              rel="noreferrer"
              className="tap inline-flex items-center gap-1.5 border-2 border-[#c2781a] bg-[#18181b] px-3 py-1.5 text-[11px] font-bold text-[#fafafa] transition-colors hover:border-[#facc15] hover:text-[#fbbf24] shadow-[2px_2px_0_0_#000]"
              title="GitHub Profile"
              aria-label="GitHub Profile"
            >
              <GitHubLogo className="h-3.5 w-3.5 text-[#fbbf24]" />
              <span>GitHub</span>
            </a>
            <a
              href={SOCIAL_LINKS.linkedin}
              target="_blank"
              rel="noreferrer"
              className="tap inline-flex items-center gap-1.5 border-2 border-[#c2781a] bg-[#18181b] px-3 py-1.5 text-[11px] font-bold text-[#fbbf24] transition-colors hover:border-[#facc15] hover:bg-[#232329] shadow-[2px_2px_0_0_#000]"
              title="LinkedIn Profile"
              aria-label="LinkedIn Profile"
            >
              <LinkedInLogo className="h-3.5 w-3.5 text-[#fbbf24]" />
              <span>LinkedIn</span>
            </a>
          </div>
          <p className="px-4 leading-normal italic text-zinc-500">
            KL-Edge is an independent student project and is not affiliated with or endorsed by the university. All academic data is retrieved from the official student portal.
          </p>
          <div className="pt-1">
            <p className="font-display font-bold text-zinc-300">© 2026 KL-Edge • v2.0.0</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
