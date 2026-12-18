// Design system do Garimpo: tokens semânticos por variáveis CSS (escuro padrão + claro equivalente).
// Use as classes semânticas (bg-fundo, bg-superficie, text-texto, text-suave, border-borda...).
const v = (nome) => `rgb(var(--${nome}) / <alpha-value>)`

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        fundo: v('fundo'),
        fundo2: v('fundo-2'),
        superficie: v('superficie'),
        elevada: v('elevada'),
        borda: v('borda'),
        divisor: v('divisor'),
        texto: v('texto'),
        suave: v('suave'),
        fraco: v('fraco'),
        sucesso: v('sucesso'),
        oportunidade: v('oportunidade'),
        atencao: v('atencao'),
        info: v('info'),
        marca: v('marca'),
      },
      fontFamily: { sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'] },
      fontSize: { '2xs': ['11px', '16px'], xs: ['12px', '16px'], sm: ['13px', '20px'], base: ['14px', '22px'] },
      borderRadius: { DEFAULT: '6px', md: '8px', lg: '10px', xl: '14px' },
      boxShadow: {
        painel: '0 24px 48px -12px rgb(0 0 0 / 0.45)',
        menu: '0 8px 24px -6px rgb(0 0 0 / 0.35)',
      },
      keyframes: {
        entrarDireita: { from: { transform: 'translateX(24px)', opacity: 0 }, to: { transform: 'none', opacity: 1 } },
        entrarBaixo: { from: { transform: 'translateY(24px)', opacity: 0 }, to: { transform: 'none', opacity: 1 } },
        aparecer: { from: { opacity: 0 }, to: { opacity: 1 } },
      },
      animation: {
        entrarDireita: 'entrarDireita 180ms cubic-bezier(.2,.8,.2,1)',
        entrarBaixo: 'entrarBaixo 200ms cubic-bezier(.2,.8,.2,1)',
        aparecer: 'aparecer 150ms ease-out',
      },
    },
  },
  plugins: [],
}
