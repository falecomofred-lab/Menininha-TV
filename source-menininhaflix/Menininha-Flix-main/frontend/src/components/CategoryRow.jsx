import { useEffect, useRef, useState } from 'react'
import ChannelCard from './ChannelCard'
import Row from './Row'

export default function CategoryRow({
  categoria,
  title,
  onVerTudo,
  onVisible,
  channels,
  onSelect,
  onToggleFavorite,
  favoriteUrls,
}) {
  const ref = useRef(null)
  const [jaPediu, setJaPediu] = useState(false)

  // so busca os canais quando a fileira chega perto da tela
  useEffect(() => {
    if (jaPediu || !ref.current) return
    const obs = new IntersectionObserver(
      (entradas) => {
        if (entradas[0].isIntersecting) {
          setJaPediu(true)
          onVisible()
          obs.disconnect()
        }
      },
      { rootMargin: '400px' }
    )
    obs.observe(ref.current)
    return () => obs.disconnect()
  }, [jaPediu, onVisible])

  const info = categoria || title || { name: '', count: 0 }
  const carregando = channels === undefined

  return (
    <div ref={ref}>
      <Row
        titulo={info.name}
        subtitulo={info.count ? `(${info.count})` : ''}
        onVerTudo={onVerTudo}
        vazio={!carregando && channels.length === 0 ? 'Nenhum canal disponivel.' : null}
      >
        {carregando
          ? Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="w-44 h-24 shrink-0 bg-white/5 rounded animate-pulse" />
            ))
          : channels.map((canal, i) => (
              <ChannelCard
                key={`${canal.url}-${i}`}
                channel={canal}
                onSelect={onSelect}
                onToggleFavorite={onToggleFavorite}
                favorito={favoriteUrls.has(canal.url)}
              />
            ))}
      </Row>
    </div>
  )
}
