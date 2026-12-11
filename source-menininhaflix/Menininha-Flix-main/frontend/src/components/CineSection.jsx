import { useEffect, useRef, useState } from 'react'
import Row from './Row'
import CardPreview from './CardPreview'

/**
 * Secao "Cine" - canais tematicos brasileiros do Pluto TV.
 *
 * Diferente das outras fileiras do app, aqui cada canal tem arte larga,
 * sinopse e grade de programacao. E o material que permite a experiencia
 * parecida com Netflix: card grande com preview e "no ar agora".
 */
function LinhaGrupo({ grupo, propsCartao }) {
  const ref = useRef(null)
  const [canais, setCanais] = useState(undefined)
  const pediu = useRef(false)

  useEffect(() => {
    if (!ref.current) return
    const obs = new IntersectionObserver(
      async (e) => {
        if (!e[0].isIntersecting || pediu.current) return
        pediu.current = true
        obs.disconnect()
        try {
          const r = await fetch(`/api/pluto/canais?grupo=${encodeURIComponent(grupo.nome)}`)
          const d = await r.json()
          setCanais(d.canais || [])
        } catch {
          setCanais([])
        }
      },
      { rootMargin: '400px' }
    )
    obs.observe(ref.current)
    return () => obs.disconnect()
  }, [grupo.nome])

  return (
    <div ref={ref}>
      <Row titulo={grupo.nome} subtitulo={`(${grupo.count})`}>
        {canais === undefined
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="w-72 aspect-video shrink-0 bg-white/5 rounded-lg animate-pulse" />
            ))
          : canais.map((c) => <CardPreview key={c.id} item={c} {...propsCartao} />)}
      </Row>
    </div>
  )
}

export default function CineSection({ propsCartao }) {
  const [grupos, setGrupos] = useState([])
  const [total, setTotal] = useState(0)
  const [erro, setErro] = useState(null)

  useEffect(() => {
    let ativo = true
    ;(async () => {
      try {
        const r = await fetch('/api/pluto/grupos')
        if (!r.ok) throw new Error('falha')
        const d = await r.json()
        if (!ativo) return
        setGrupos(d.grupos || [])
        setTotal(d.total || 0)
      } catch {
        if (ativo) setErro('Nao foi possivel carregar os canais tematicos.')
      }
    })()
    return () => {
      ativo = false
    }
  }, [])

  if (erro) return <p className="pt-32 text-center text-gray-400">{erro}</p>

  return (
    <div className="pt-24 pb-4 animate-fadein">
      <div className="px-4 md:px-10 mb-3">
        <h1 className="text-3xl font-bold">Cine</h1>
        <p className="text-sm text-gray-500 mt-1">
          {total} canais tematicos em portugues, 24 horas por dia. Passe o mouse para espiar.
        </p>
      </div>
      {grupos.map((g) => (
        <LinhaGrupo key={g.nome} grupo={g} propsCartao={propsCartao} />
      ))}
    </div>
  )
}
