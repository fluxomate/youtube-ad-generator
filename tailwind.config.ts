import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#0C0C0E",
        foreground: "#E8E6E3",
        surface: "#141417",
        "surface-2": "#1A1A1F",
        border: "#2A2A30",

        primary: {
          DEFAULT: "var(--accent)",
          hover: "var(--accent-hover)",
          dim: "var(--accent-dim)",
          glow: "var(--accent-glow)",
        },

        sidebar: {
          bg: "#0A0A0C",
          hover: "#1A1A1F",
          active: "#2A2A30",
          text: "#8A8A92",
          "text-active": "#E8E6E3",
        },

        health: {
          green: "#34D399",
          amber: "#FBBF24",
          red: "#F87171",
        },

        txt: {
          primary: "#E8E6E3",
          secondary: "#8A8A92",
          tertiary: "#5A5A62",
        },
      },
      fontFamily: {
        sans: ['"DM Sans"', "system-ui", "-apple-system", "sans-serif"],
        serif: ['"Instrument Serif"', "Georgia", "serif"],
      },
      fontSize: {
        "heading-xl": ["2.25rem", { lineHeight: "1.1", letterSpacing: "-0.01em" }],
        "heading-lg": ["1.75rem", { lineHeight: "1.15", letterSpacing: "-0.01em" }],
        "heading-md": ["1.25rem", { lineHeight: "1.25", letterSpacing: "-0.005em" }],
        "heading-sm": ["0.875rem", { lineHeight: "1.3", letterSpacing: "0" }],
      },
      borderRadius: {
        DEFAULT: "0.75rem",
        lg: "1rem",
      },
      boxShadow: {
        sm: "0 1px 2px rgba(0, 0, 0, 0.4), 0 1px 3px rgba(0, 0, 0, 0.3)",
        md: "0 2px 4px rgba(0, 0, 0, 0.4), 0 4px 12px rgba(0, 0, 0, 0.35)",
        lg: "0 4px 8px rgba(0, 0, 0, 0.45), 0 8px 24px rgba(0, 0, 0, 0.4)",
        glow: "0 0 24px var(--accent-glow)",
      },
    },
  },
  plugins: [],
};
export default config;
