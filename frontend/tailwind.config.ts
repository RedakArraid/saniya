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
          DEFAULT: '#493024',
          dark: '#3A251B',
          light: '#795039',
        },
        cocoa: '#795039',
        caramel: '#BC916A',
        green: {
          DEFAULT: '#626D48',
          dark: '#4F593A',
          pale: '#E4E9DD',
          range: '#E4E9DD',
        },
        sage: '#B4BFA5',
        cream: '#FAF7F0',
        beige: '#E9DDCE',
        offwhite: '#FFFDF9',
        border: '#DFD2C3',
        'pink-range': '#F6EAE7',
        'yellow-range': '#F7EEDB',
      },
      fontFamily: {
        logo: ['var(--font-libre-baskerville)', 'Georgia', 'serif'],
        serif: ['var(--font-cormorant)', 'Georgia', 'serif'],
        sans: ['var(--font-manrope)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
