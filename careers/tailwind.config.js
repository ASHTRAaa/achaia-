/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Plus Jakarta Sans", "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        ink: {
          DEFAULT: "#111111",
          secondary: "#555555",
          muted: "#737373",
        },
        surface: {
          DEFAULT: "#FFFFFF",
          subtle: "#F7F7F8",
          border: "#E5E5E7",
        },
        brand: {
          blue: "#315EFB",
        },
      },
    },
  },
  plugins: [],
};

