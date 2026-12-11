/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'netflix-red': '#E50914',
        'netflix-dark': '#141414',
      },
      keyframes: {
        // a Menininha "respirando": escala e brilho bem sutis
        respira: {
          '0%, 100%': { transform: 'scale(1) translateY(0)', filter: 'brightness(1)' },
          '50%': { transform: 'scale(1.035) translateY(-6px)', filter: 'brightness(1.12)' },
        },
        fadein: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        subir: {
          '0%': { opacity: '0', transform: 'translateY(18px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        brilho: {
          '0%, 100%': { opacity: '0.25' },
          '50%': { opacity: '0.6' },
        },
        cardin: {
          '0%': { opacity: '0', transform: 'translateY(14px) scale(0.96)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        popin: {
          '0%': { opacity: '0', transform: 'scale(0.5)' },
          '70%': { transform: 'scale(1.15)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        coracao: {
          '0%': { transform: 'scale(1)' },
          '35%': { transform: 'scale(1.5)' },
          '60%': { transform: 'scale(0.9)' },
          '100%': { transform: 'scale(1)' },
        },
        toast: {
          '0%': { opacity: '0', transform: 'translateX(24px) scale(0.95)' },
          '100%': { opacity: '1', transform: 'translateX(0) scale(1)' },
        },
        entrada: {
          '0%': { opacity: '0', transform: 'scale(0.72) translateY(40px)' },
          '60%': { opacity: '1', transform: 'scale(1.04) translateY(-8px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        pulseglow: {
          '0%, 100%': { opacity: '0.35', transform: 'scale(0.92)' },
          '50%': { opacity: '0.7', transform: 'scale(1.06)' },
        },
        cursor: { '0%, 45%': { opacity: '1' }, '50%, 100%': { opacity: '0' } },
      },
      animation: {
        respira: 'respira 5.5s ease-in-out infinite',
        fadein: 'fadein 0.6s ease-out both',
        subir: 'subir 0.7s ease-out both',
        brilho: 'brilho 4s ease-in-out infinite',
        cardin: 'cardin 0.5s cubic-bezier(0.16,1,0.3,1) both',
        popin: 'popin 0.35s cubic-bezier(0.16,1,0.3,1) both',
        coracao: 'coracao 0.45s cubic-bezier(0.16,1,0.3,1)',
        toast: 'toast 0.35s cubic-bezier(0.16,1,0.3,1) both',
        entrada: 'entrada 1.1s cubic-bezier(0.16,1,0.3,1) both',
        pulseglow: 'pulseglow 2.6s ease-in-out infinite',
        cursor: 'cursor 0.9s step-end infinite',
      },
    },
  },
  plugins: [],
}
