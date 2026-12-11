import { useCallback, useEffect, useRef, useState } from 'react'
import Hls from 'hls.js'

/**
 * Card estilo Netflix: arte larga e, ao passar o mouse, o canal comeca a
 * tocar mudo dentro do proprio card.
 *
 * Decisoes que fazem a diferenca entre "efeito bonito" e "app que trava":
 *
 * 1. ESPERA ANTES DE CARREGAR. So dispara depois de ~700ms com o mouse
 *    parado. Sem isso, arrastar o mouse por uma fileira abriria 10 streams.
 * 2. UM PREVIEW POR VEZ NO APP INTEIRO. Uma referencia de modulo guarda quem
 *    esta tocando e derruba o anterior. Sem isso a banda e a CPU acabam.
 * 3. LIMPEZA AGRESSIVA. hls.destroy(), remove src e load() ao sair. Player de
 *    HLS que nao e destruido continua baixando segmento em segundo plano.
 * 4. RESPEITA O USUARIO. Nao roda em tela de toque (nao existe hover),
 *    nem com economia de dados ligada, nem com prefers-reduced-motion.
 * 5. A ARTE NUNCA SOME. O video entra por cima com fade; se falhar, o card
 *    continua exatamente como estava.
 */

// quem esta tocando agora no app inteiro
let tocandoAgora = null

function podePreVisualizar() {
  if (typeof window === 'undefined') return false
  // aparelho de toque nao tem hover de verdade
  if (window.matchMedia('(hover: none)').matches) return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  const con = navigator.connection
  if (con && (con.saveData || /2g/.test(con.effectiveType || ''))) return false
  return true
}

export default function CardPreview({ item, onSelect, onToggleFavorite, favorito, largura = 'w-72' }) {
  const [ativo, setAtivo] = useState(false)
  const [tocando, setTocando] = useState(false)
  const videoRef = useRef(null)
  const timerRef = useRef(null)
  const hlsRef = useRef(null)

  const parar = useCallback(() => {
    clearTimeout(timerRef.current)
    setAtivo(false)
    setTocando(false)
    if (hlsRef.current) {
      hlsRef.current.destroy()
      hlsRef.current = null
    }
    const v = videoRef.current
    if (v) {
      v.pause()
      v.removeAttribute('src')
      v.load()
    }
    if (tocandoAgora === parar) tocandoAgora = null
  }, [])

  useEffect(() => parar, [parar])

  const entrou = () => {
    if (!podePreVisualizar() || !item.url) return
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      if (tocandoAgora && tocandoAgora !== parar) tocandoAgora()
      tocandoAgora = parar
      setAtivo(true)
    }, 700)
  }

  // liga o stream so quando o card fica "ativo"
  useEffect(() => {
    if (!ativo) return
    const v = videoRef.current
    if (!v) return
    const src = `/api/stream?url=${encodeURIComponent(item.url)}`
    const aoTocar = () => setTocando(true)
    v.addEventListener('playing', aoTocar)

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        maxBufferLength: 6, // preview nao precisa de buffer grande
        maxMaxBufferLength: 10,
        capLevelToPlayerSize: true, // nao baixa 1080p para um card de 280px
      })
      hlsRef.current = hls
      hls.loadSource(src)
      hls.attachMedia(v)
      hls.on(Hls.Events.MANIFEST_PARSED, () => v.play().catch(() => {}))
      hls.on(Hls.Events.ERROR, (_e, d) => d.fatal && parar())
    } else if (v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = src
      v.play().catch(() => {})
    }

    return () => v.removeEventListener('playing', aoTocar)
  }, [ativo, item.url, parar])

  const arte = item.arte || item.logo

  return (
    <div
      data-card
      tabIndex={0}
      role="button"
      aria-label={item.name}
      onMouseEnter={entrou}
      onMouseLeave={parar}
      onFocus={entrou}
      onBlur={parar}
      onClick={() => onSelect(item)}
      className={`${largura} shrink-0 group/pv relative outline-none cursor-pointer`}
    >
      <div
        className="relative w-full aspect-video rounded-lg overflow-hidden bg-[#0b0b0b]
                   transition-all duration-300 ease-out
                   group-hover/pv:scale-[1.06] group-hover/pv:z-30 group-hover/pv:shadow-2xl
                   group-focus-visible/pv:scale-[1.06] group-focus-visible/pv:z-30
                   group-focus-visible/pv:ring-[3px] group-focus-visible/pv:ring-netflix-red"
      >
        {arte && (
          <img
            src={arte}
            alt=""
            loading="lazy"
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
              tocando ? 'opacity-0' : 'opacity-100'
            }`}
          />
        )}

        <video
          ref={videoRef}
          muted
          playsInline
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
            tocando ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />

        <span className="absolute top-2 left-2 flex items-center gap-1 text-[9px] font-bold uppercase
                         tracking-wider bg-netflix-red px-1.5 py-0.5 rounded">
          <span className="w-1 h-1 rounded-full bg-white animate-pulse" /> Ao vivo
        </span>

        <button
          onClick={(e) => {
            e.stopPropagation()
            onToggleFavorite(item)
          }}
          data-fav
          aria-label="Favoritar"
          className={`absolute top-1.5 right-2 text-lg leading-none transition-all hover:scale-125 ${
            favorito ? 'text-netflix-red' : 'text-white/70 opacity-0 group-hover/pv:opacity-100'
          }`}
        >
          {favorito ? '♥' : '♡'}
        </button>

        <div className="absolute bottom-0 inset-x-0 p-2.5">
          <p className="text-sm font-semibold leading-tight truncate drop-shadow">{item.name}</p>
          {item.agora && (
            <p className="text-[11px] text-gray-300 truncate mt-0.5">
              <span className="text-netflix-red font-semibold">Agora: </span>
              {item.agora}
            </p>
          )}
        </div>
      </div>

      {item.depois && (
        <p className="text-[11px] text-gray-500 mt-1.5 truncate px-0.5">
          A seguir: {item.depois}
        </p>
      )}
    </div>
  )
}
