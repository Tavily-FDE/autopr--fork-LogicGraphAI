import type { Config } from "tailwindcss";

const config: Config = {
  // 1. Enable dark mode via class
  darkMode: 'class', 
  
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Add custom colors to match the reference
        'google-blue': '#1a73e8',
        'dark-bg': '#171717',
        'dark-surface': '#212121',
      },
      fontFamily: {
        sans: ['var(--font-montserrat)', 'sans-serif'],
      }
    },
  },
  plugins: [],
};
export default config;