/** @type {import('tailwindcss').Config} */
import animate from "tailwindcss-animate";
import colors from "tailwindcss/colors";

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./pages/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
    "./App.jsx",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Jersey 20"', '"JetBrains Mono"', "ui-sans-serif", "system-ui", "sans-serif"],
        display: ['"Jersey 20"', '"JetBrains Mono"', "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        ink: "#fafafa",
        paper: "#09090b",
        surface: "#121215",
        cream: {
          DEFAULT: "#f59e0b",
          soft: "#fbbf24",
          muted: "#b45309",
        },
        mist: "#a1a1aa",
        navy: "#18181b",
        mint: "#4ade80",
        lime: "#a3e635",
        coral: "#fb7185",
        amber: {
          ...colors.amber,
          DEFAULT: "#f59e0b",
        },
        violet: "#c084fc",
      },
      borderRadius: {
        glass: "0px",
        "glass-lg": "0px",
      },
      boxShadow: {
        soft: "4px 4px 0px #000000",
        glass: "4px 4px 0px rgba(0, 0, 0, 0.85)",
        "glass-sm": "2px 2px 0px rgba(0, 0, 0, 0.85)",
      },
    },
  },
  plugins: [animate],
};