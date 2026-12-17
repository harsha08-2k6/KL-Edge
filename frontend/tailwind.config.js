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
        sans: ['"Plus Jakarta Sans"', "ui-sans-serif", "system-ui", "sans-serif"],
        display: ['"Plus Jakarta Sans"', "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        ink: "#f8fafc",
        paper: "#0b0e14",
        surface: "rgba(255, 255, 255, 0.08)",
        cream: {
          DEFAULT: "#e9dcc9",
          soft: "#f3eadb",
          muted: "#c7b8a3",
        },
        mist: "#94a3b8",
        navy: "#162033",
        mint: "#34d399",
        lime: "#b9d957",
        coral: "#fb7185",
        amber: {
          ...colors.amber,
          DEFAULT: "#fbbf24",
        },
        violet: "#a78bfa",
      },
      borderRadius: {
        glass: "24px",
        "glass-lg": "28px",
      },
      boxShadow: {
        soft: "0 16px 40px rgba(0, 0, 0, 0.42)",
        glass: "0 20px 50px rgba(0, 0, 0, 0.50), inset 0 1px 0 rgba(255, 255, 255, 0.12)",
        "glass-sm": "0 8px 24px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.10)",
      },
    },
  },
  plugins: [animate],
};