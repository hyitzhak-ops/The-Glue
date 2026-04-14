import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: "#f8fafc",
          raised: "#ffffff",
          muted: "#f1f5f9",
          border: "#e2e8f0",
          "border-strong": "#cbd5e1",
        },
        ink: {
          DEFAULT: "#0a0a0a",
          muted: "#64748b",
          subtle: "#94a3b8",
        },
        accent: {
          DEFAULT: "#7c3aed",
          soft: "#f5f3ff",
          blue: "#2563eb",
          orange: "#fb923c",
          "orange-soft": "#fff7ed",
        },
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        clay: "0 12px 40px -16px rgba(99, 102, 241, 0.18), 0 8px 24px -12px rgba(15, 23, 42, 0.07)",
        "clay-sm": "0 6px 20px -8px rgba(99, 102, 241, 0.12), 0 4px 12px -6px rgba(15, 23, 42, 0.06)",
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.35rem",
      },
      animation: {
        "fade-in": "fade-in 0.5s ease-out forwards",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
