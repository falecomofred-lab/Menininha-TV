import { useEffect, useRef } from 'react'
import Row from './Row'
import CardPreview from './CardPreview'

/**
 * Fileira dos canais com arte larga. Carrega os dados so quando chega perto
 * da tela - com 20 fileiras na home, buscar tudo de uma vez travaria a
 * abertura por vários segundos.
 */
export default function FileiraCine({
  titulo,
  subtitulo,
  canais,
  aoAparecer,
  onVerTudo,
  propsCartao,
}) {
  const ref = useRef(null)
  const pediu = useRef(false)

  useEffect(() => {
    if (!aoAparecer || !ref.current || pediu.current) return
    const obs = new IntersectionObserver(
      (e) => {
        if (e[0].isIntersecting) {
          pediu.current = true
          aoAparecer()
          obs.disconnect()
        }
      },
      { rootMargin: '400px' }
    )
    obs.observe(ref.current)
    return () => obs.disconnect()
  }, [aoAparecer])

  return (
    <div ref={ref}>
      <Row titulo={titulo} subtitulo={subtitulo ? `· ${subtitulo}` : ''} onVerTudo={onVerTudo}>
        {canais === undefined
          ? Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="w-72 aspect-video shrink-0 bg-white/5 rounded-lg animate-pulse" />
            ))
          : canais.map((c) => <CardPreview key={c.id} item={c} {...propsCartao} />)}
      </Row>
    </div>
  )
}
