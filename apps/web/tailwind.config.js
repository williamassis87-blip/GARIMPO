import paleta from 'tailwindcss/colors'
import plugin from 'tailwindcss/plugin'

// Tema claro/escuro por variáveis CSS: cada tom do Tailwind vira rgb(var(--c-familia-tom)).
// No escuro a escala é espelhada (50↔950, 100↔900...), então bg-white/bg-slate-50/text-slate-900
// já funcionam nos dois temas sem precisar de "dark:" em cada componente.
const TONS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]
const FAMILIAS = { slate: paleta.slate, red: paleta.red, amber: paleta.amber, green: paleta.green, blue: paleta.blue, violet: paleta.violet, ouro: paleta.amber }

const rgb = (hex) => {
  const h = hex.replace('#', '')
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(' ')
}
const v = (nome) => `rgb(var(--c-${nome}) / <alpha-value>)`

const cores = { white: v('white'), black: v('black'), transparent: 'transparent', current: 'currentColor' }
const claro = { '--c-white': '255 255 255', '--c-black': '0 0 0' }
const escuro = { '--c-white': rgb(paleta.slate[900]), '--c-black': '255 255 255' }
for (const [fam, escala] of Object.entries(FAMILIAS)) {
  cores[fam] = {}
  TONS.forEach((t, i) => {
    cores[fam][t] = v(`${fam}-${t}`)
    claro[`--c-${fam}-${t}`] = rgb(escala[t])
    escuro[`--c-${fam}-${t}`] = rgb(escala[TONS[TONS.length - 1 - i]])
  })
}

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: cores,
    extend: { fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] } },
  },
  plugins: [plugin(({ addBase }) => addBase({ ':root': claro, '.dark': escuro }))],
}
