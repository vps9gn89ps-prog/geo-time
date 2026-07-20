import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  safelist: [
    // Dynamic class patterns used throughout
    'col-span-1', 'col-span-2', 'col-span-3',
    'lg:col-span-2', 'lg:col-span-3',
    'md:grid-cols-2', 'md:grid-cols-3',
    'md:flex-row', 'md:w-64',
  ],
  theme: {
    extend: {
      colors: {
        'bg-primary': 'var(--bg-color)',
        'bg-secondary': 'var(--bg-secondary)',
        'accent-primary': 'var(--accent-primary)',
        'accent-secondary': 'var(--accent-secondary)',
        'accent-light': 'var(--accent-light)',
        'text-primary': 'var(--text-primary)',
        'text-secondary': 'var(--text-secondary)',
        'border-color': 'var(--border-color)',
        'success': 'var(--success)',
        'danger': 'var(--danger)',
        'warning': 'var(--warning)',
      },
      boxShadow: {
        'card': '0 1px 3px rgba(0, 0, 0, 0.05)',
      },
      animation: {
        'fade-in': 'fadeIn 0.6s ease forwards',
        'pulse-slow': 'pulse 3s infinite',
      },
    },
  },
  plugins: [],
}

export default config
