/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "Plus Jakarta Sans", "system-ui", "sans-serif"],
      },
      colors: {
        canvas: "#F4F4F2",
        panel: "#FFFFFF",
        ink: {
          DEFAULT: "#141416",
          secondary: "#52525B",
          muted: "#71717A",
        },
        line: {
          DEFAULT: "#E6E6E9",
          subtle: "#EFEFF2",
        },
        accent: {
          DEFAULT: "#315EFB",
          hover: "#254EDB",
        },
      },
    },
  },
  plugins: [],
};

