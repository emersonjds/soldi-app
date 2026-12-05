const palette = require("./src/shared/config/palette.json");

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: palette,
      borderRadius: {
        card: "16px",
      },
    },
  },
  plugins: [],
};
