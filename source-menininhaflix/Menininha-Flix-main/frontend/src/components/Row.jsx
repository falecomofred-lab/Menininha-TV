import { useRef, useState } from 'react'

/** Fileira horizontal com setas de rolagem suave. */
export default function Row({ titulo, subtitulo, children, vazio, onVerTudo }) {
  const ref = useRef(null)
  const [temEsq, setTemEsq] = useState(false)
  const [temDir, setTemDir] = useState(true)

  const conferir = () => {
    const el = ref.current
    if (!el) return
    setTemEsq(el.scrollLeft > 8)
    setTemDir(el.scrollLeft + el.clientWidth < el.scrollWidth - 8)
  }

  const rolar = (dir) => {
    const el = ref.current
    if (!el) return
    el.scrollBy({ left: dir * (el.clientWidth * 0.85), behavior: 'smooth' })
  }

  return (
    <section className="group/row relative px-4 md:px-10 py-4">
      <div className="flex items-baseline gap-3 mb-3">
        <h2 className="text-lg md:text-xl font-semibold text-gray-200">
          {titulo}
          {subtitulo && <span className="text-gray-500 text-sm font-normal"> {subtitulo}</span>}
        </h2>
        {onVerTudo && (
          <button
            onClick={onVerTudo}
            className="text-xs text-gray-500 hover:text-white opacity-0 group-hover/row:opacity-100 transition-opacity"
          >
            Ver tudo &#8250;
          </button>
        )}
      </div>

      {vazio ? (
        <p className="text-gray-600 text-sm">{vazio}</p>
      ) : (
        <div className="relative">
          {temEsq && (
            <button
              onClick={() => rolar(-1)}
              aria-label="Anterior"
              className="hidden md:flex absolute left-0 top-0 bottom-2 z-20 w-12 items-center justify-center bg-gradient-to-r from-netflix-dark to-transparent opacity-0 group-hover/row:opacity-100 transition-opacity"
            >
              <span className="text-3xl text-white drop-shadow-lg">&#8249;</span>
            </button>
          )}

          <div
            ref={ref}
            onScroll={conferir}
            className="flex gap-3 overflow-x-auto pb-2 no-scrollbar scroll-smooth"
          >
            {children}
          </div>

          {temDir && (
            <button
              onClick={() => rolar(1)}
              aria-label="Proximo"
              className="hidden md:flex absolute right-0 top-0 bottom-2 z-20 w-12 items-center justify-center bg-gradient-to-l from-netflix-dark to-transparent opacity-0 group-hover/row:opacity-100 transition-opacity"
            >
              <span className="text-3xl text-white drop-shadow-lg">&#8250;</span>
            </button>
          )}
        </div>
      )}
    </section>
  )
}
