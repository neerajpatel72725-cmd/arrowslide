import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { fontFamily: { sans: ["Arial", "Helvetica", "sans-serif"] }, boxShadow: { soft: "0 16px 45px rgba(20, 42, 75, .08)" } } },
  plugins: []
};
export default config;