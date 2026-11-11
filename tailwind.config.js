/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        app: {
          bg: "#f5f6f8",
          surface: "#ffffff",
          border: "#e4e7ec",
          text: "#101828",
          muted: "#667085",
          brand: "#dc661f",
          "brand-soft": "#fdf1e9",
          sidebar: "#101828",
        },
        brand: {
          ink: "#0f172a",
          ocean: "#0f766e",
          mist: "#dff8f3",
          sand: "#f7efe4",
          amber: "#c98435",
        },
      },
      boxShadow: {
        soft: "0 20px 45px -25px rgba(15, 118, 110, 0.35)",
        card: "0 1px 2px rgba(16, 24, 40, 0.04)",
      },
      fontFamily: {
        sans: ["Inter", "Segoe UI", "sans-serif"],
      },
      backgroundImage: {
        "panel-glow":
          "radial-gradient(circle at top left, rgba(15, 118, 110, 0.16), transparent 45%), radial-gradient(circle at bottom right, rgba(201, 132, 53, 0.16), transparent 40%)",
      },
    },
  },
  plugins: [],
};
