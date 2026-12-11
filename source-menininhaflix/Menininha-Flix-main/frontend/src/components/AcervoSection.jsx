import { useEffect, useMemo, useRef, useState } from 'react'

/**
 * Acervo — navegar por TÍTULO, não por canal.
 *
 * A grade de programação de todos os canais é virada do avesso: em vez de
 * "canal → programas", vira "título → onde e quando passa". O usuário procura
 * um filme pelo nome e descobre em que canal e a que horas ele entra.
 *
 * O que isto NÃO é: vídeo sob demanda. Não dá para começar do início nem
 * pausar. Por isso o botão só diz "Assistir" quando o título está realmente
 * no ar; caso contrário mostra o horário. Prometer menos e cumprir é melhor
 * que o contrário.
 */
function horaDe(ts) {
  const d = new Date(ts * 1000)
  const hoje = new Date()
  const mesmoDia = d.toDateString() === hoje.toDateString()
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  if (mesmoDia) return `hoje ${hora}`
  const amanha = new Date(hoje.getTime() + 86400000)
  if (d.toDateString() === amanha.toDateString()) return `amanha ${hora}`
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${hora}`
}

function CartaoTitulo({ t, onAssistir }) {
  const primeira = t.exibicoes[0]
  return (
    <div
      data-card
      tabIndex={0}
      role="button"
      onClick={() => onAssistir(t)}
      className="group/t relative rounded-lg overflow-hidden bg-[#141414] outline-none
                 border border-white/5 transition-all duration-200
                 hover:border-white/20 hover:-translate-y-0.5 hover:shadow-xl
                 focus-visible:ring-2 focus-visible:ring-netflix-red cursor-pointer"
    >
      <div className="relative aspect-video bg-[#0b0b0b]">
        {t.arte && (
          <img src={t.arte} alt="" loading="lazy" className="w-full h-full object-cover opacity-60
                     group-hover/t:opacity-80 transition-opacity" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />

        {t.no_ar ? (
          <span className="absolute top-2 left-2 flex items-center gap-1 text-[9px] font-bold
                           uppercase tracking-wider bg-netflix-red px-1.5 py-0.5 rounded">
            <span className="w-1 h-1 rounded-full bg-white animate-pulse" /> No ar
          </span>
        ) : (
          <span className="absolute top-2 left-2 text-[10px] bg-black/80 px-1.5 py-0.5 rounded text-gray-300">
            {horaDe(primeira.inicio)}
          </span>
        )}

        {t.vezes > 1 && (
          <span className="absolute top-2 right-2 text-[10px] bg-black/70 px-1.5 py-0.5 rounded text-gray-400">
            {t.vezes}x
          </span>
        )}

        <div className="absolute bottom-0 inset-x-0 p-2.5">
          <p className="text-[13px] font-semibold leading-tight line-clamp-2 drop-shadow">
            {t.titulo}
          </p>
          <p className="text-[11px] text-gray-400 truncate mt-0.5">{primeira.canal}</p>
        </div>
      </div>

      <div className="px-2.5 py-2">
        <span
          className={`inline-block text-[11px] font-semibold px-2.5 py-1 rounded transition-colors ${
            t.no_ar
              ? 'bg-netflix-red text-white group-hover/t:bg-red-700'
              : 'bg-white/10 text-gray-300 group-hover/t:bg-white/20'
          }`}
        >
          {t.no_ar ? '▶ Assistir agora' : `Comeca ${horaDe(primeira.inicio)}`}
        </span>
      </div>
    </div>
  )
}

/**
 * Ficha do titulo: todas as sessoes daquele filme/episodio nos proximos dias.
 * E aqui que a experiencia deixa de ser "zapear" e vira "escolher": a pessoa
 * ve o filme, ve os horarios, e decide.
 */
function Ficha({ t, onAssistir, onFechar }) {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onFechar()
    window.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', esc)
      document.body.style.overflow = ''
    }
  }, [onFechar])

  return (
    <div
      onClick={onFechar}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center
                 justify-center p-4 animate-fadein"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#141414] rounded-xl overflow-hidden
                   border border-white/10 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        <div className="relative aspect-video bg-black">
          {t.arte && <img src={t.arte} alt="" className="w-full h-full object-cover opacity-70" />}
          <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-transparent to-transparent" />
          <button
            onClick={onFechar}
            aria-label="Fechar"
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/70 text-white
                       text-xl leading-none hover:bg-black"
          >
            ×
          </button>
          <div className="absolute bottom-0 inset-x-0 p-5">
            <h2 className="text-2xl md:text-3xl font-bold drop-shadow">{t.titulo}</h2>
            <p className="text-sm text-gray-400 mt-1">
              {t.grupo} · {t.vezes} {t.vezes === 1 ? 'sessao' : 'sessoes'} na grade
            </p>
          </div>
        </div>

        <div className="p-5">
          <p className="text-xs uppercase tracking-wider text-gray-500 mb-3">Sessoes</p>
          <div className="space-y-2">
            {t.exibicoes.map((e, i) => (
              <button
                key={`${e.canal_id}-${e.inicio}-${i}`}
                onClick={() =>
                  onAssistir({ name: `${t.titulo} · ${e.canal}`, url: e.url, logo: t.logo })
                }
                disabled={!e.no_ar}
                className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-lg
                            text-left transition-colors ${
                              e.no_ar
                                ? 'bg-netflix-red hover:bg-red-700 cursor-pointer'
                                : 'bg-white/5 text-gray-400 cursor-default'
                            }`}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold truncate">{e.canal}</span>
                  <span className="block text-xs opacity-80">{horaDe(e.inicio)}</span>
                </span>
                <span className="text-xs font-bold shrink-0">
                  {e.no_ar ? '▶ Assistir agora' : 'Programado'}
                </span>
              </button>
            ))}
          </div>

          <p className="text-[11px] text-gray-600 mt-5 leading-relaxed">
            O titulo entra no ar no horario da sessao, no canal indicado. Nao da
            para comecar do inicio nem pausar — e TV ao vivo, nao video sob demanda.
          </p>
        </div>
      </div>
    </div>
  )
}

export default function AcervoSection({ onAssistir }) {
  const [grupos, setGrupos] = useState([])
  const [grupo, setGrupo] = useState('Filmes')
  const [titulos, setTitulos] = useState(undefined)
  const [busca, setBusca] = useState('')
  const [total, setTotal] = useState(0)
  const [ficha, setFicha] = useState(null)
  const cache = useRef({})

  useEffect(() => {
    ;(async () => {
      try {
        const r = await fetch('/api/pluto/titulos/grupos')
        const d = await r.json()
        const gs = d.grupos || []
        setGrupos(gs)
        setTotal(d.total || 0)
        if (gs.length && !gs.some((g) => g.nome === 'Filmes')) setGrupo(gs[0].nome)
      } catch {
        setGrupos([])
      }
    })()
  }, [])

  useEffect(() => {
    let ativo = true
    if (cache.current[grupo]) {
      setTitulos(cache.current[grupo])
      return
    }
    setTitulos(undefined)
    ;(async () => {
      try {
        const r = await fetch(`/api/pluto/titulos?grupo=${encodeURIComponent(grupo)}&limit=300`)
        const d = await r.json()
        if (!ativo) return
        cache.current[grupo] = d.titulos || []
        setTitulos(d.titulos || [])
      } catch {
        if (ativo) setTitulos([])
      }
    })()
    return () => {
      ativo = false
    }
  }, [grupo])

  const visiveis = useMemo(() => {
    if (!titulos) return undefined
    const t = busca.trim().toLowerCase()
    if (!t) return titulos
    return titulos.filter((x) => x.titulo.toLowerCase().includes(t))
  }, [titulos, busca])

  return (
    <div className="pt-24 pb-6 animate-fadein">
      <div className="px-4 md:px-10 mb-4">
        <h1 className="text-3xl font-bold">Acervo</h1>
        <p className="text-sm text-gray-500 mt-1">
          {total} titulos na programacao dos proximos dias. Procure pelo nome do filme.
        </p>

        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por titulo..."
          className="mt-4 w-full md:w-96 bg-black/60 border border-gray-700 text-white
                     px-4 py-2 rounded-lg focus:outline-none focus:border-netflix-red"
        />

        <div className="flex gap-2 overflow-x-auto no-scrollbar mt-4 pb-1">
          {grupos.map((g) => (
            <button
              key={g.nome}
              onClick={() => setGrupo(g.nome)}
              className={`shrink-0 text-xs font-semibold px-3.5 py-1.5 rounded-full transition-colors ${
                grupo === g.nome
                  ? 'bg-netflix-red text-white'
                  : 'bg-white/10 text-gray-300 hover:bg-white/20'
              }`}
            >
              {g.nome} <span className="opacity-60">{g.count}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 md:px-10">
        {visiveis === undefined ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="aspect-video bg-white/5 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : visiveis.length === 0 ? (
          <p className="text-gray-500 py-10">Nenhum titulo com esse nome na grade.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {visiveis.map((t) => (
              <CartaoTitulo key={`${t.titulo}-${t.proxima}`} t={t} onAssistir={setFicha} />
            ))}
          </div>
        )}
      </div>

      {ficha && (
        <Ficha
          t={ficha}
          onFechar={() => setFicha(null)}
          onAssistir={(canal) => {
            setFicha(null)
            onAssistir(canal)
          }}
        />
      )}

      <p className="px-4 md:px-10 mt-8 text-xs text-gray-600 leading-relaxed max-w-2xl">
        Estes titulos passam em canais ao vivo, no horario indicado. Nao e video
        sob demanda: nao da para comecar do inicio nem pausar. Quando o titulo
        estiver no ar, o botao fica vermelho e leva direto ao canal.
      </p>
    </div>
  )
}
