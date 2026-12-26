import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef7f4',
          100: '#d5ece4',
          500: '#1f8a70',
          600: '#18705b',
          700: '#145a49',
          900: '#0d3b30',
        },
      },
    },
  },
  plugins: [],
};

export default config;
