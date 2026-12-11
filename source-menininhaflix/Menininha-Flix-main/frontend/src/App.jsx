import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Navbar from './components/Navbar'
import CategoryRow from './components/CategoryRow'
import ChannelGrid from './components/ChannelGrid'
import PlayerModal from './components/PlayerModal'
import Loading from './components/Loading'
import Footer from './components/Footer'
import Hero from './components/Hero'
import CineSection from './components/CineSection'
import AcervoSection from './components/AcervoSection'
import MidiaSection from './components/MidiaSection'
import TvSection from './components/TvSection'
import ClassicosSection from './components/ClassicosSection'
import CardPreview from './components/CardPreview'
import FileiraCine from './components/FileiraCine'
import Intro, { deveMostrarIntro } from './components/Intro'
import Perfis, { lerPerfis, lerPerfilAtual, AvatarPequeno } from './components/Perfis'
import { ToastProvider, useToast } from './components/Toast'
import { tocarAssinatura } from './audio'
import useTeclado from './useTeclado'

// favoritos e historico sao por perfil: a chave leva o id da pessoa
const favKey = (perfil) => `menininhaflix:favoritos:${perfil?.id || 'geral'}`
const recKey = (perfil) => `menininhaflix:recentes:${perfil?.id || 'geral'}`

function lerLista(chave) {
  try {
    const b = localStorage.getItem(chave)
    return b ? JSON.parse(b) : []
  } catch {
    return []
  }
}

export default function App() {
  return (
    <ToastProvider>
      <Aplicativo />
    </ToastProvider>
  )
}

function Aplicativo() {
  const [aba, setAba] = useState('inicio')
  const [abas, setAbas] = useState([])
  const [countries, setCountries] = useState([])
  const [country, setCountry] = useState(() => localStorage.getItem('menininhaflix:pais') || 'ALL')
  const [totalCanais, setTotalCanais] = useState(0)
  const [destaques, setDestaques] = useState([])
  const [noAr, setNoAr] = useState([])
  const [gruposCine, setGruposCine] = useState([])
  const [cinePorGrupo, setCinePorGrupo] = useState({})
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState(null)

  const [conteudoAba, setConteudoAba] = useState({}) // aba -> grupos
  const [fileirasHome, setFileirasHome] = useState({}) // chave -> canais
  const [todos, setTodos] = useState(null)

  const [canalAtual, setCanalAtual] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [searchResults, setSearchResults] = useState(null)
  const [buscando, setBuscando] = useState(false)
  const toast = useToast()
  const [intro, setIntro] = useState(deveMostrarIntro)
  const [perfil, setPerfil] = useState(() => {
    const id = lerPerfilAtual()
    return lerPerfis().find((p) => p.id === id) || null
  })
  const [favoritos, setFavoritos] = useState([])
  const [recentes, setRecentes] = useState([])

  const emAndamento = useRef(new Set())

  // catalogo
  useEffect(() => {
    let ativo = true
    ;(async () => {
      try {
        setLoading(true)
        const [rc, rd, rn, rg, rp] = await Promise.all([
          fetch('/api/categories?country=' + encodeURIComponent(country)),
          fetch('/api/destaques?limit=6&country=' + encodeURIComponent(country)),
          fetch('/api/pluto/agora?limit=18'),
          fetch('/api/pluto/grupos'),
          fetch('/api/countries'),
        ])
        if (!rc.ok) throw new Error(`HTTP ${rc.status}`)
        const dc = await rc.json()
        const dd = rd.ok ? await rd.json() : { destaques: [] }
        const dn = rn.ok ? await rn.json() : { canais: [] }
        const dg = rg.ok ? await rg.json() : { grupos: [] }
        const dp = rp.ok ? await rp.json() : { countries: [] }
        if (!ativo) return
        setCountries(dp.countries || [])
        setAbas(dc.abas || [])
        setTotalCanais(dc.total_channels || 0)
        setDestaques(dd.destaques || [])
        setNoAr(dn.canais || [])
        // so os grupos com mais peso entram na home; o resto fica na aba Cine
        setGruposCine((dg.grupos || []).slice(0, 5))
        setErro(null)
      } catch {
        if (ativo) setErro('Nao foi possivel carregar o catalogo. O servidor esta rodando?')
      } finally {
        if (ativo) setLoading(false)
      }
    })()
    return () => {
      ativo = false
    }
  }, [country])

  const selecionarPais = (novoPais) => {
    setCountry(novoPais)
    localStorage.setItem('menininhaflix:pais', novoPais)
    setConteudoAba({})
    setFileirasHome({})
    setTodos(null)
    setSearchResults(null)
    emAndamento.current.clear()
  }


  // troca de perfil recarrega lista e historico daquela pessoa
  useEffect(() => {
    if (!perfil) return
    setFavoritos(lerLista(favKey(perfil)))
    setRecentes(lerLista(recKey(perfil)))
  }, [perfil])

  useEffect(() => {
    if (perfil) localStorage.setItem(favKey(perfil), JSON.stringify(favoritos))
  }, [favoritos, perfil])

  useEffect(() => {
    if (perfil) localStorage.setItem(recKey(perfil), JSON.stringify(recentes))
  }, [recentes, perfil])

  // setas do teclado e do controle da TV (desligado enquanto ha modal aberto)
  useTeclado({ ativo: !intro && !canalAtual })

  const assistir = useCallback((canal) => {
    // A chamada nasce de um clique/Enter do usuário. Isso dá ao navegador a
    // melhor chance de liberar o som sem quebrar a reprodução do vídeo.
    void tocarAssinatura('conteudo')
    setCanalAtual(canal)
    setRecentes((p) => [canal, ...p.filter((c) => c.url !== canal.url)].slice(0, 20))
  }, [country])

  // conteudo da aba selecionada
  useEffect(() => {
    const conhecida = abas.some((a) => a.id === aba)
    if (!conhecida || conteudoAba[aba]) return
    let ativo = true
    ;(async () => {
      try {
        const r = await fetch('/api/aba/' + aba + '?country=' + encodeURIComponent(country))
        const d = await r.json()
        if (ativo) setConteudoAba((p) => ({ ...p, [aba]: d.grupos || [] }))
      } catch {
        if (ativo) setConteudoAba((p) => ({ ...p, [aba]: [] }))
      }
    })()
    return () => {
      ativo = false
    }
  }, [aba, abas, conteudoAba, country])

  // aba "Todos"
  useEffect(() => {
    if (aba !== 'todos' || todos) return
    let ativo = true
    ;(async () => {
      try {
        const r = await fetch('/api/channels?limit=500&country=' + encodeURIComponent(country))
        const d = await r.json()
        if (ativo) setTodos(d.channels || [])
      } catch {
        if (ativo) setTodos([])
      }
    })()
    return () => {
      ativo = false
    }
  }, [aba, todos, country])

  const carregarCine = useCallback(async (grupo) => {
    if (emAndamento.current.has(`cine:${grupo}`)) return
    emAndamento.current.add(`cine:${grupo}`)
    try {
      const r = await fetch(`/api/pluto/canais?grupo=${encodeURIComponent(grupo)}`)
      const d = await r.json()
      setCinePorGrupo((p) => ({ ...p, [grupo]: d.canais || [] }))
    } catch {
      setCinePorGrupo((p) => ({ ...p, [grupo]: [] }))
    }
  }, [country])

  const carregarFileira = useCallback(async (chave, url) => {
    if (emAndamento.current.has(chave)) return
    emAndamento.current.add(chave)
    try {
      const r = await fetch(url)
      const d = await r.json()
      setFileirasHome((p) => ({ ...p, [chave]: d.channels || [] }))
    } catch {
      setFileirasHome((p) => ({ ...p, [chave]: [] }))
    }
  }, [country])

  // busca com debounce
  useEffect(() => {
    const termo = searchTerm.trim()
    if (termo.length < 2) {
      setSearchResults(null)
      setBuscando(false)
      return
    }
    setBuscando(true)
    const t = setTimeout(async () => {
      try {
        const r = await fetch('/api/search?q=' + encodeURIComponent(termo) + '&country=' + encodeURIComponent(country))
        const d = await r.json()
        setSearchResults(d.channels || [])
      } catch {
        setSearchResults([])
      } finally {
        setBuscando(false)
      }
    }, 350)
    return () => clearTimeout(t)
  }, [searchTerm, country])

  const alternarFavorito = useCallback(
    (canal) => {
      setFavoritos((prev) => {
        const existe = prev.some((c) => c.url === canal.url)
        toast(
          existe ? `${canal.name} saiu da sua lista` : `${canal.name} salvo na sua lista`,
          existe ? '💔' : '❤️'
        )
        return existe ? prev.filter((c) => c.url !== canal.url) : [...prev, canal]
      })
    },
    [toast]
  )

  const urlsFavoritas = useMemo(() => new Set(favoritos.map((c) => c.url)), [favoritos])

  const propsCartao = {
    onSelect: assistir,
    onToggleFavorite: alternarFavorito,
    favoriteUrls: urlsFavoritas,
  }

  const trocarAba = (nova) => {
    setAba(nova)
    setSearchTerm('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function conteudo() {
    if (searchResults !== null) {
      return (
        <div className="pt-24 animate-fadein">
          <ChannelGrid
            titulo={buscando ? 'Buscando...' : `Resultados para "${searchTerm}"`}
            channels={searchResults}
            vazio="Nenhum canal encontrado para este filtro."
            {...propsCartao}
          />
        </div>
      )
    }

    // Meus Filmes vem ANTES da checagem de loading/erro de proposito: os
    // arquivos sao locais, nao dependem da internet. Num pendrive plugado
    // numa TV sem rede, esta aba tem que abrir mesmo assim.
    if (aba === 'midia') {
      return <MidiaSection onAbrir={assistir} perfilId={perfil?.id} />
    }

    if (aba === 'classicos') {
      return <ClassicosSection onAbrir={assistir} />
    }

    // "Na TV" tambem nao depende do catalogo da internet: e so o endereco
    // desta maquina na rede local.
    if (aba === 'tv') {
      return <TvSection />
    }

    if (loading) return <Loading />
    if (erro)
      return (
        <div className="pt-32 px-6 text-center">
          <p className="text-netflix-red text-xl font-semibold mb-2">Erro de conexao</p>
          <p className="text-gray-400">{erro}</p>
        </div>
      )

    if (aba === 'favoritos') {
      return (
        <div className="pt-24 animate-fadein">
          <ChannelGrid
            titulo="Minha Lista"
            channels={favoritos}
            vazio="Voce ainda nao adicionou canais. Clique no coracao em qualquer canal."
            {...propsCartao}
          />
        </div>
      )
    }

    if (aba === 'cine') {
      return <CineSection propsCartao={propsCartao} />
    }

    if (aba === 'acervo') {
      return <AcervoSection onAssistir={assistir} />
    }

    if (aba === 'todos') {
      return (
        <div className="pt-24 animate-fadein">
          <ChannelGrid
            titulo={`Todos os canais${todos ? ` (${todos.length})` : ''}`}
            channels={todos || []}
            vazio={todos ? 'Nada aqui.' : 'Carregando...'}
            {...propsCartao}
          />
        </div>
      )
    }

    const info = abas.find((a) => a.id === aba)
    if (info) {
      const grupos = conteudoAba[aba]
      return (
        <div className="pt-24 pb-4 animate-fadein">
          <div className="px-4 md:px-10 mb-2">
            <h1 className="text-3xl font-bold">{info.nome}</h1>
            <p className="text-sm text-gray-500 mt-1">
              {info.count} {info.count === 1 ? 'canal' : 'canais'}
            </p>
          </div>
          {grupos === undefined ? (
            <div className="px-4 md:px-10 pt-6 flex gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="w-40 h-24 shrink-0 bg-white/5 rounded animate-pulse" />
              ))}
            </div>
          ) : grupos.length === 0 ? (
            <p className="px-4 md:px-10 text-gray-500 pt-6">Nenhum canal nesta secao.</p>
          ) : (
            grupos.map((g) => (
              <CategoryRow
                key={g.id}
                title={{ name: g.nome, count: g.channels.length }}
                channels={g.channels}
                onVisible={() => {}}
                {...propsCartao}
              />
            ))
          )}
        </div>
      )
    }

    // tela inicial
    return (
      <>
        <Hero destaques={destaques} onAssistir={assistir} totalCanais={totalCanais} />

        {noAr.length > 0 && (
          <FileiraCine
            titulo="No ar agora"
            subtitulo="o que esta passando neste minuto"
            canais={noAr}
            onVerTudo={() => trocarAba('cine')}
            propsCartao={propsCartao}
          />
        )}

        {/* porta de entrada do Acervo: escolher por titulo, nao por canal */}
        <button
          onClick={() => trocarAba('acervo')}
          className="mx-4 md:mx-10 mt-8 w-[calc(100%-2rem)] md:w-[calc(100%-5rem)] text-left
                     rounded-xl px-5 py-4 bg-gradient-to-r from-netflix-red/25 to-transparent
                     border border-netflix-red/30 hover:border-netflix-red/60
                     transition-colors flex items-center justify-between gap-4"
        >
          <span>
            <span className="block text-lg md:text-xl font-bold">Acervo — escolha pelo titulo</span>
            <span className="block text-sm text-gray-400 mt-0.5">
              Centenas de filmes e series da grade, com busca por nome e horario de cada sessao
            </span>
          </span>
          <span className="text-netflix-red text-2xl shrink-0">›</span>
        </button>

        {/* o unico VOD de verdade do app: os arquivos do proprio usuario */}
        <button
          onClick={() => trocarAba('midia')}
          className="mx-4 md:mx-10 mt-3 w-[calc(100%-2rem)] md:w-[calc(100%-5rem)] text-left
                     rounded-xl px-5 py-4 bg-white/[0.04] border border-white/10
                     hover:border-white/30 transition-colors flex items-center justify-between gap-4"
        >
          <span>
            <span className="block text-lg md:text-xl font-bold">Meus Filmes — sob demanda</span>
            <span className="block text-sm text-gray-400 mt-0.5">
              Seus proprios arquivos: pausar, arrastar a barra e continuar de onde parou
            </span>
          </span>
          <span className="text-gray-500 text-2xl shrink-0">›</span>
        </button>

        <button
          onClick={() => trocarAba('classicos')}
          className="mx-4 md:mx-10 mt-3 w-[calc(100%-2rem)] md:w-[calc(100%-5rem)] text-left
                     rounded-xl px-5 py-4 bg-emerald-950/30 border border-emerald-800/50
                     hover:border-emerald-500/70 transition-colors flex items-center justify-between gap-4"
        >
          <span>
            <span className="block text-lg md:text-xl font-bold">Clássicos — catálogo remoto verificado</span>
            <span className="block text-sm text-gray-400 mt-0.5">
              Obras com indicação de domínio público ou Creative Commons, separadas do seu acervo
            </span>
          </span>
          <span className="text-emerald-400 text-2xl shrink-0">›</span>
        </button>

        {gruposCine.map((g) => (
          <FileiraCine
            key={g.nome}
            titulo={g.nome}
            subtitulo={`${g.count} canais 24h`}
            canais={cinePorGrupo[g.nome]}
            aoAparecer={() => carregarCine(g.nome)}
            onVerTudo={() => trocarAba('cine')}
            propsCartao={propsCartao}
          />
        ))}

        <div className="px-4 md:px-10 pt-8 pb-1">
          <h2 className="text-xl md:text-2xl font-bold">Canais de TV</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Emissoras e canais abertos do mundo
          </p>
        </div>

        {recentes.length > 0 && (
          <CategoryRow
            title={{ name: 'Continuar assistindo', count: recentes.length }}
            channels={recentes}
            onVisible={() => {}}
            {...propsCartao}
          />
        )}
        {abas.map((a) => (
          <CategoryRow
            key={a.id}
            title={{ name: a.nome, count: a.count }}
            channels={fileirasHome[`aba:${a.id}`]}
            onVisible={() =>
              carregarFileira(
                `aba:${a.id}`,
                `/api/channels?limit=40&category=${encodeURIComponent(a.cats[0])}&country=${encodeURIComponent(country)}`
              )
            }
            onVerTudo={() => trocarAba(a.id)}
            {...propsCartao}
          />
        ))}
      </>
    )
  }

  if (intro) return <Intro onFim={() => setIntro(false)} />
  if (!perfil) return <Perfis onEscolher={setPerfil} />

  return (
    <div className="min-h-screen bg-netflix-dark text-white flex flex-col">
      <Navbar
        perfil={perfil}
        onTrocarPerfil={() => setPerfil(null)}
        abas={abas}
        country={country}
        countries={countries}
        onCountry={selecionarPais}
        aba={searchResults !== null ? '' : aba}
        onAba={trocarAba}
        searchTerm={searchTerm}
        onSearch={setSearchTerm}
        totalFavoritos={favoritos.length}
      />
      <main className="flex-1">{conteudo()}</main>
      <Footer />
      {canalAtual && (
        <PlayerModal
          channel={canalAtual}
          perfilId={perfil?.id}
          onClose={() => setCanalAtual(null)}
        />
      )}

      {/* atalhos: some depois que a pessoa ja usou uma vez */}
      <div className="hidden md:block fixed bottom-4 left-4 z-30 text-[11px] text-gray-700 pointer-events-none">
        setas navegam · Enter abre · F favorita · / busca
      </div>
    </div>
  )
}







