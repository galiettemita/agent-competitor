import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0b0c10",
        panel: "#15171e",
        edge: "#262a35",
        muted: "#8b90a0",
        accent: "#6ee7b7",
      },
    },
  },
  plugins: [],
} satisfies Config;
