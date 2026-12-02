import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brown: {
          DEFAULT: '#5A2D17',
          dark: '#4A2412',
          light: '#7A462B',
        },
        green: {
          DEFAULT: '#5B7B2C',
          dark: '#4A6623',
          pale: '#EEF2DC',
          range: '#E8EFD3',
        },
        cream: '#FBF6F0',
        beige: '#F5EBDF',
        'pink-range': '#FBE5DF',
        'yellow-range': '#FBEFCB',
        border: '#E5D8C8',
      },
      fontFamily: {
        serif: ['var(--font-fraunces)', 'Georgia', 'serif'],
        logo: ['var(--font-cormorant)', 'Georgia', 'serif'],
        sans: ['var(--font-dm-sans)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
