import { useEffect, useState } from 'react'

function tamanho(bytes) {
  if (!bytes) return ''
  if (bytes > 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`
  return `${Math.round(bytes / 1024 ** 2)} MB`
}

function Cartao({ item, onAbrir }) {
  return (
    <button
      data-card
      onClick={() => onAbrir(item)}
      className="group relative overflow-hidden rounded-lg bg-[#141414] text-left outline-none transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl focus-visible:ring-2 focus-visible:ring-netflix-red"
    >
      <div className="relative aspect-[2/3] bg-[#0b0b0b]">
        <img src={item.capa} alt="" loading="lazy" className="h-full w-full object-cover opacity-80 transition group-hover:opacity-100" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
        <span className="absolute left-2 top-2 rounded bg-emerald-700/90 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider">Direitos indicados</span>
        <div className="absolute inset-x-0 bottom-0 p-2.5">
          <p className="line-clamp-2 text-[13px] font-semibold leading-tight">{item.titulo}</p>
          <p className="mt-0.5 text-[11px] text-gray-400">{item.ano || 'clássico'}{item.tamanho ? ` · ${tamanho(item.tamanho)}` : ''}</p>
        </div>
        <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-3xl opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">▶</span>
      </div>
    </button>
  )
}

function Ficha({ item, onAbrir, onFechar }) {
  useEffect(() => {
    const fechar = (evento) => evento.key === 'Escape' && onFechar()
    window.addEventListener('keydown', fechar)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', fechar)
      document.body.style.overflow = ''
    }
  }, [onFechar])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm" onClick={onFechar}>
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-white/10 bg-[#141414] shadow-2xl" onClick={(evento) => evento.stopPropagation()}>
        <div className="relative aspect-video bg-black">
          <img src={item.capa} alt="" className="h-full w-full object-cover opacity-70" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-transparent to-transparent" />
          <button onClick={onFechar} aria-label="Fechar" className="absolute right-3 top-3 h-9 w-9 rounded-full bg-black/70 text-xl hover:bg-black">×</button>
          <div className="absolute inset-x-0 bottom-0 p-5">
            <h2 className="text-2xl font-bold md:text-3xl">{item.titulo}</h2>
            <p className="mt-1 text-sm text-gray-400">{item.ano || 'Clássico'} · Internet Archive</p>
          </div>
        </div>
        <div className="p-5">
          {item.descricao && <p className="mb-4 text-sm leading-relaxed text-gray-300">{item.descricao}</p>}
          <div className="rounded-lg border border-emerald-800/60 bg-emerald-950/30 p-3 text-xs leading-relaxed text-emerald-200">
            <strong>Por que este item aparece?</strong> Os metadados da fonte indicam domínio público ou Creative Commons. A fonte pode mudar o arquivo; a página de origem está disponível para conferência.
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => onAbrir(item)} className="rounded bg-netflix-red px-6 py-2.5 text-sm font-semibold hover:bg-red-700">▶ Assistir</button>
            <a href={item.fonte} target="_blank" rel="noreferrer" className="rounded bg-white/10 px-4 py-2.5 text-sm hover:bg-white/20">Ver origem e direitos</a>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ClassicosSection({ onAbrir }) {
  const [itens, setItens] = useState(undefined)
  const [busca, setBusca] = useState('')
  const [ficha, setFicha] = useState(null)
  const [offline, setOffline] = useState(false)

  const carregar = async (q = '') => {
    setItens(undefined)
    try {
      const resposta = await fetch(`/api/classicos?limit=36${q ? `&q=${encodeURIComponent(q)}` : ''}`)
      const dados = await resposta.json()
      setItens(dados.itens || [])
      setOffline(Boolean(dados.offline))
    } catch {
      setItens([])
      setOffline(true)
    }
  }

  useEffect(() => {
    void carregar()
  }, [])

  const pesquisar = (evento) => {
    evento.preventDefault()
    void carregar(busca.trim())
  }

  return (
    <div className="animate-fadein pb-10 pt-24">
      <div className="mb-5 px-4 md:px-10">
        <h1 className="text-3xl font-bold">Clássicos</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-gray-500">Um catálogo remoto limitado a itens com indicação de domínio público ou Creative Commons. Não é um catálogo comercial e fica separado de Meus Filmes.</p>
        <form onSubmit={pesquisar} className="mt-4 flex max-w-xl gap-2">
          <input value={busca} onChange={(evento) => setBusca(evento.target.value)} placeholder="Buscar clássico..." className="min-w-0 flex-1 rounded-lg border border-gray-700 bg-black/60 px-4 py-2 text-white focus:border-netflix-red focus:outline-none" />
          <button className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">Buscar</button>
        </form>
      </div>

      {offline && <p className="mx-4 mb-5 max-w-2xl rounded-lg border border-yellow-500/30 bg-yellow-500/5 p-4 text-sm text-yellow-200 md:mx-10">A fonte remota está indisponível agora. Seu VOD local continua funcionando em Meus Filmes.</p>}
      <div className="grid grid-cols-2 gap-3 px-4 sm:grid-cols-3 md:grid-cols-5 md:px-10">
        {itens === undefined
          ? Array.from({ length: 10 }).map((_, i) => <div key={i} className="aspect-[2/3] animate-pulse rounded-lg bg-white/5" />)
          : itens.map((item) => <Cartao key={item.id} item={item} onAbrir={setFicha} />)}
      </div>
      {itens?.length === 0 && !offline && <p className="px-4 py-10 text-gray-500 md:px-10">Nenhum clássico encontrado com essa busca.</p>}
      {ficha && <Ficha item={ficha} onFechar={() => setFicha(null)} onAbrir={(item) => { setFicha(null); onAbrir({ ...item, name: item.titulo, remote: true, logo: item.capa }) }} />}
    </div>
  )
}
