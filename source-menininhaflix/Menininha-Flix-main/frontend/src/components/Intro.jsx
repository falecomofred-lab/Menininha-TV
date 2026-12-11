import { useEffect, useState } from 'react'
import { definirSomAtivo, tocarAssinatura } from '../audio'

/**
 * Abertura do app: a Menininha aparece, o nome se monta letra a letra e o
 * cortinado abre. Roda uma vez por sessao (sessionStorage) e pode ser pulada
 * com qualquer tecla ou clique - abertura que voce nao consegue pular vira
 * irritacao na segunda vez.
 */
const CHAVE = 'menininhaflix:intro'
const NOME = 'Menininha TV'

export default function Intro({ onFim }) {
  const [saindo, setSaindo] = useState(false)
  const [letras, setLetras] = useState(0)

  useEffect(() => {
    const passo = setInterval(() => {
      setLetras((n) => {
        if (n >= NOME.length) {
          clearInterval(passo)
          return n
        }
        return n + 1
      })
    }, 85)
    return () => clearInterval(passo)
  }, [])

  useEffect(() => {
    const encerrar = (comSom = false) => {
      if (saindo) return
      if (comSom) {
        definirSomAtivo(true)
        void tocarAssinatura('abertura')
      }
      setSaindo(true)
      sessionStorage.setItem(CHAVE, '1')
      setTimeout(onFim, 700)
    }
    const t = setTimeout(() => encerrar(false), 2900)
    const pular = (evento) => {
      if (evento.target?.closest?.('button')) return
      encerrar(false)
    }
    window.addEventListener('keydown', pular)
    window.addEventListener('click', pular)
    // Tenta o autoplay quando permitido; se o navegador bloquear, o botão
    // “Entrar com som” fornece a interação explícita exigida pela política.
    void tocarAssinatura('abertura')
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', pular)
      window.removeEventListener('click', pular)
    }
  }, [saindo, onFim])

  return (
    <div
      className={`fixed inset-0 z-[100] bg-netflix-dark flex items-center justify-center overflow-hidden
                  transition-opacity duration-700 ${saindo ? 'opacity-0' : 'opacity-100'}`}
    >
      {/* halo pulsando atras */}
      <div className="absolute w-[80vmin] h-[80vmin] rounded-full bg-netflix-red/20 blur-[90px] animate-pulseglow" />

      <div className="relative flex flex-col items-center gap-6">
        <img
          src="/menininha.png"
          alt=""
          aria-hidden="true"
          className="h-[38vh] w-auto object-contain animate-entrada
                     drop-shadow-[0_0_60px_rgba(229,9,20,0.55)]"
        />

        <h1 className="text-4xl md:text-6xl font-extrabold text-netflix-red tracking-tight">
          {NOME.slice(0, letras)}
          <span className="inline-block w-[3px] h-[0.9em] align-middle ml-1 bg-netflix-red animate-cursor" />
        </h1>
      </div>

      {/* cortinado que abre */}
      <div
        className={`absolute inset-y-0 left-0 w-1/2 bg-black transition-transform duration-700 ease-in-out ${
          saindo ? '-translate-x-full' : 'translate-x-0 opacity-0'
        }`}
      />
      <div
        className={`absolute inset-y-0 right-0 w-1/2 bg-black transition-transform duration-700 ease-in-out ${
          saindo ? 'translate-x-full' : 'translate-x-0 opacity-0'
        }`}
      />

      <div className="absolute bottom-7 flex flex-wrap items-center justify-center gap-2 px-4 text-xs">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            const continuar = () => {
              definirSomAtivo(true)
              void tocarAssinatura('abertura')
              setSaindo(true)
              sessionStorage.setItem(CHAVE, '1')
              setTimeout(onFim, 700)
            }
            continuar()
          }}
          autoFocus
          className="rounded-full bg-netflix-red px-4 py-2 font-semibold text-white transition hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-white"
        >
          Entrar com som
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            definirSomAtivo(false)
            setSaindo(true)
            sessionStorage.setItem(CHAVE, '1')
            setTimeout(onFim, 700)
          }}
          className="rounded-full bg-white/10 px-4 py-2 text-gray-300 transition hover:bg-white/20 hover:text-white focus:outline-none focus:ring-2 focus:ring-white"
        >
          Continuar sem som
        </button>
        <span className="basis-full text-center text-[11px] text-gray-600">
          A assinatura é original e o som pode ser ativado ou desativado em qualquer momento.
        </span>
      </div>
    </div>
  )
}

export function deveMostrarIntro() {
  try {
    return sessionStorage.getItem(CHAVE) !== '1'
  } catch {
    return false
  }
}

