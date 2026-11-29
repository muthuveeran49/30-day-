/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        sunrise: {
          cream: '#FFFBF5',
          linen: '#FAF3E8',
          sand: '#F3E8D6',
          peach: '#FFD8BE',
          coral: '#FF7E5F',
          amber: '#F59E0B',
          gold: '#FBBF24',
          ink: '#29231E',
          muted: '#786E65',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Fraunces"', 'Georgia', 'serif'],
        hand: ['"Caveat"', '"Comic Sans MS"', 'cursive'],
      },
      boxShadow: {
        polaroid: '0 10px 30px -8px rgba(41, 35, 30, 0.12), 0 4px 10px -4px rgba(41, 35, 30, 0.06)',
        card: '0 20px 45px -12px rgba(245, 158, 11, 0.18), 0 8px 20px -6px rgba(41, 35, 30, 0.08)',
      },
    },
  },
  plugins: [],
};
