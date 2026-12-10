import defaultColors from 'tailwindcss/colors'

/*
 * Palette unica per tutta la dashboard.
 * Le view storiche usano gray-, slate- e stone- in modo intercambiabile:
 * qui i tre nomi puntano alla stessa scala neutra, così ogni schermata
 * resta coerente senza riscrivere ogni classe.
 */
const neutral = {
  50:  '#F7F8FA',
  100: '#EEF0F4',
  200: '#E1E5EB',
  300: '#CAD0D9',
  400: '#98A2B3',
  500: '#667085',
  600: '#475467',
  700: '#344054',
  800: '#1D2939',
  900: '#101828',
  950: '#0B1220',
}

// Blu istituzionale: azioni primarie, selezione, link.
const brand = {
  50:  '#EEF4FF',
  100: '#DCE7FE',
  200: '#BBD0FC',
  300: '#8DB0F8',
  400: '#5B88F0',
  500: '#3867E0',
  600: '#2553C7',
  700: '#1E43A3',
  800: '#1D3A82',
  900: '#1C3366',
}

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts}'],
  theme: {
    extend: {
      colors: {
        gray:  neutral,
        slate: neutral,
        stone: neutral,
        neutral,
        brand,
        blue:  brand,
        // Successo: verde meno saturo dell'emerald di default
        emerald: {
          ...defaultColors.emerald,
          500: '#14A06B',
          600: '#0E8A5C',
          700: '#0B6E4A',
        },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'Consolas', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      boxShadow: {
        card:  '0 1px 2px rgba(16,24,40,0.04), 0 1px 3px rgba(16,24,40,0.06)',
        panel: '0 12px 32px -8px rgba(16,24,40,0.18), 0 4px 8px -4px rgba(16,24,40,0.08)',
      },
      borderRadius: {
        xl:  '0.625rem',
        '2xl': '0.875rem',
      },
    },
  },
  plugins: [],
}
