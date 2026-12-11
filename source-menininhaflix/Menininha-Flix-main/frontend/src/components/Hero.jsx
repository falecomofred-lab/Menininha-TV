import { useEffect, useRef, useState } from 'react'
import Hls from 'hls.js'

const TROCA_MS = 22000 // tempo de cada canal em destaque

/**
 * Banner da tela inicial.
 *
 * Fundo: o canal em destaque tocando ao vivo, mudo, atras do degrade.
 * Se o canal nao abrir em 8s, cai para a arte estatica e vai para o proximo.
 * A Menininha fica por cima, recortada, com respiracao e brilho.
 */
export default function Hero({ destaques, onAssistir, totalCanais }) {
  const [i, setI] = useState(0)
  const [tocando, setTocando] = useState(false)
  const videoRef = useRef(null)

  const canal = destaques[i]

  // roda o carrossel
  useEffect(() => {
    if (destaques.length < 2) return
    const t = setInterval(() => setI((v) => (v + 1) % destaques.length), TROCA_MS)
    return () => clearInterval(t)
  }, [destaques.length])

  // liga o stream do canal atual, mudo
  useEffect(() => {
    const video = videoRef.current
    if (!video || !canal?.url) return

    setTocando(false)
    let hls = null
    let morto = false

    const desistir = () => {
      if (morto) return
      morto = true
      setTocando(false)
      if (destaques.length > 1) setI((v) => (v + 1) % destaques.length)
    }

    const limite = setTimeout(desistir, 8000)
    const aoTocar = () => {
      if (morto) return
      clearTimeout(limite)
      setTocando(true)
    }
    video.addEventListener('playing', aoTocar)

    const src = `/api/stream?url=${encodeURIComponent(canal.url)}`

    if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: false, maxBufferLength: 12 })
      hls.loadSource(src)
      hls.attachMedia(video)
      hls.on(Hls.Events.MANIFEST_PARSED, () => video.play().catch(() => {}))
      hls.on(Hls.Events.ERROR, (_e, d) => d.fatal && desistir())
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src
      video.play().catch(() => {})
      video.addEventListener('error', desistir)
    } else {
      desistir()
    }

    return () => {
      morto = true
      clearTimeout(limite)
      video.removeEventListener('playing', aoTocar)
      video.removeEventListener('error', desistir)
      if (hls) hls.destroy()
      video.removeAttribute('src')
      video.load()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canal?.url])

  return (
    <section className="relative min-h-[64vh] md:min-h-[82vh] flex items-end overflow-hidden">
      {/* arte de base: aparece enquanto o canal nao abre */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-opacity duration-1000"
        style={{ backgroundImage: 'url(/hero.jpg)', opacity: tocando ? 0 : 1 }}
      />

      {/* canal ao vivo, mudo */}
      <video
        ref={videoRef}
        muted
        playsInline
        autoPlay
        className="absolute inset-0 w-full h-full object-cover transition-opacity duration-1000"
        style={{ opacity: tocando ? 0.55 : 0 }}
      />

      {/* degrades para o texto ficar legivel */}
      <div className="absolute inset-0 bg-gradient-to-r from-netflix-dark via-netflix-dark/80 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-netflix-dark to-transparent" />

      {/* a Menininha, recortada e respirando */}
      <img
        src="/menininha.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute right-0 bottom-0
                   h-[75%] md:h-[96%] w-auto object-contain
                   drop-shadow-[0_0_45px_rgba(229,9,20,0.35)]
                   animate-respira origin-bottom"
      />

      <div className="relative px-4 md:px-10 pb-10 md:pb-14 max-w-2xl animate-subir">
        <h1 className="text-5xl md:text-7xl font-extrabold text-netflix-red mb-3 drop-shadow-[0_4px_20px_rgba(0,0,0,0.95)]">
          Menininha TV
        </h1>
        <p className="text-base md:text-xl text-gray-100 mb-5 drop-shadow-lg">
          Canais de TV do Brasil e do mundo, organizados por filmes, séries, esportes e muito mais.
        </p>

        {canal && (
          <div key={canal.url} className="mb-5 animate-fadein">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white bg-netflix-red px-2 py-0.5 rounded">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                Ao vivo
              </span>
              {canal.quality && (
                <span className="text-[11px] text-gray-300 border border-gray-600 px-1.5 py-0.5 rounded">
                  {canal.quality}
                </span>
              )}
            </div>
            <p className="text-xl md:text-2xl font-semibold text-white drop-shadow">{canal.name}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => canal && onAssistir(canal)}
            className="bg-white hover:bg-gray-200 text-black font-bold px-7 py-2.5 rounded
                       flex items-center gap-2 transition-transform hover:scale-105"
          >
            <span className="text-lg leading-none">&#9654;</span> Assistir
          </button>
          <span className="self-center text-sm text-gray-400">
            <strong className="text-white">{totalCanais}</strong> canais brasileiros
          </span>
        </div>

        {destaques.length > 1 && (
          <div className="flex gap-1.5 mt-6">
            {destaques.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setI(idx)}
                aria-label={`Destaque ${idx + 1}`}
                className={`h-1 rounded-full transition-all duration-300 ${
                  idx === i ? 'w-8 bg-netflix-red' : 'w-4 bg-white/30 hover:bg-white/60'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

