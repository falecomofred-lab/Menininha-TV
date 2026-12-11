import { useEffect, useMemo, useState } from 'react'

/**
 * Meus Filmes — video sob demanda de verdade.
 *
 * Diferenca em relacao a todo o resto do app: aqui o video e um arquivo, nao
 * um canal. Da para pausar, arrastar a barra e continuar de onde parou. E o
 * unico lugar do MenininhaFlix onde o usuario manda no tempo.
 *
 * Decisoes:
 *  - o estado vazio nao e um erro, e um tutorial. Quem abre esta aba pela
 *    primeira vez nao tem nada la dentro; a tela ensina onde colocar.
 *  - arquivos que o navegador provavelmente nao toca (avi, mkv) aparecem com
 *    aviso em vez de sumir. Esconder o arquivo faria a pessoa achar que o app
 *    nao leu a pasta.
 *  - o progresso fica no localStorage por perfil, entao "continuar assistindo"
 *    e por pessoa, nao por aparelho.
 */

function tamanhoLegivel(bytes) {
  if (!bytes) return ''
  const gb = bytes / 1073741824
  if (gb >= 1) return `${gb.toFixed(1)} GB`
  return `${Math.round(bytes / 1048576)} MB`
}

export function chaveProgresso(perfilId) {
  return `menininhaflix:progresso:${perfilId || 'geral'}`
}

export function lerProgresso(perfilId) {
  try {
    return JSON.parse(localStorage.getItem(chaveProgresso(perfilId)) || '{}')
  } catch {
    return {}
  }
}

export function salvarProgresso(perfilId, id, segundos, duracao) {
  try {
    const mapa = lerProgresso(perfilId)
    if (!duracao || segundos < 15 || segundos > duracao - 25) delete mapa[id]
    else mapa[id] = { s: Math.floor(segundos), d: Math.floor(duracao), q: Date.now() }
    localStorage.setItem(chaveProgresso(perfilId), JSON.stringify(mapa))
    // avisa a tela do acervo: sem isto, a fileira "Continuar assistindo" e o
    // botao "Continuar de X min" so apareceriam depois de recarregar a pagina
    window.dispatchEvent(new CustomEvent('menininhaflix:progresso'))
  } catch {
    /* modo anonimo: sem progresso, o resto continua funcionando */
  }
}

function Aviso({ suporte }) {
  // series nao tem `suporte` (quem tem e o episodio) — nao avisar a toa
  if (!suporte || suporte === 'sim') return null
  const texto =
    suporte === 'talvez'
      ? 'Pode nao tocar (depende do codec)'
      : 'Este formato nao toca no navegador'
  return (
    <span
      title={texto}
      className="absolute top-2 right-2 text-[10px] bg-yellow-500/90 text-black
                 font-bold px-1.5 py-0.5 rounded"
    >
      !
    </span>
  )
}

function Cartao({ item, subtitulo, progresso, onAbrir }) {
  const pct = progresso?.d ? Math.min(100, (progresso.s / progresso.d) * 100) : 0
  return (
    <div
      data-card
      tabIndex={0}
      role="button"
      onClick={() => onAbrir(item)}
      onKeyDown={(e) => e.key === 'Enter' && onAbrir(item)}
      className="group/m relative rounded-lg overflow-hidden bg-[#141414] outline-none
                 border border-white/5 transition-all duration-200 cursor-pointer
                 hover:border-white/20 hover:-translate-y-0.5 hover:shadow-xl
                 focus-visible:ring-2 focus-visible:ring-netflix-red"
    >
      <div className="relative aspect-[2/3] bg-[#0b0b0b] flex items-center justify-center">
        {item.capa ? (
          <img src={item.capa} alt="" loading="lazy" className="w-full h-full object-cover" />
        ) : (
          <span className="text-5xl opacity-20">🎬</span>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
        <Aviso suporte={item.suporte} />

        <div className="absolute inset-0 flex items-center justify-center opacity-0
                        group-hover/m:opacity-100 transition-opacity bg-black/40">
          <span className="text-3xl">▶</span>
        </div>

        <div className="absolute bottom-0 inset-x-0 p-2.5">
          <p className="text-[13px] font-semibold leading-tight line-clamp-2 drop-shadow">
            {item.titulo}
          </p>
          <p className="text-[11px] text-gray-400 truncate mt-0.5">{subtitulo}</p>
        </div>

        {pct > 0 && (
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-white/20">
            <div className="h-full bg-netflix-red" style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>
    </div>
  )
}

function minutos(seg) {
  return Math.max(1, Math.round(seg / 60))
}

/** Ficha do filme: capa grande, sinopse e a escolha entre continuar e recomecar. */
function FichaFilme({ filme, progresso, onAbrir, onFechar }) {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onFechar()
    window.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', esc)
      document.body.style.overflow = ''
    }
  }, [onFechar])

  const p = progresso?.[filme.id]

  return (
    <div
      onClick={onFechar}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center
                 justify-center p-4 animate-fadein"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#141414] rounded-xl border border-white/10
                   shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        {/* poster ao lado do texto: capa de filme e retrato, cortar num banner
            16:9 decapitaria a arte */}
        <div className="relative p-5 flex gap-5">
          <button
            onClick={onFechar}
            aria-label="Fechar"
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/70 text-xl leading-none hover:bg-black"
          >
            ×
          </button>

          <div className="w-28 md:w-40 shrink-0 aspect-[2/3] rounded-lg overflow-hidden
                          bg-[#0b0b0b] flex items-center justify-center">
            {filme.capa ? (
              <img src={filme.capa} alt="" className="w-full h-full object-cover" />
            ) : (
              <span className="text-4xl opacity-20">🎬</span>
            )}
          </div>

          <div className="min-w-0 pr-8">
            <h2 className="text-2xl md:text-3xl font-bold leading-tight">{filme.titulo}</h2>
            <p className="text-sm text-gray-400 mt-1.5 flex flex-wrap items-center gap-2">
              {filme.ano && <span>{filme.ano}</span>}
              {filme.nota > 0 && <span className="text-yellow-500">★ {filme.nota}</span>}
              <span>{filme.ext.toUpperCase()}</span>
              <span>{tamanhoLegivel(filme.tamanho)}</span>
            </p>
            {filme.suporte !== 'sim' && (
              <p className="text-xs text-yellow-500 mt-1.5">
                Formato {filme.ext.toUpperCase()}: pode nao tocar no navegador.
              </p>
            )}
            {filme.sinopse && (
              <p className="text-sm text-gray-300 leading-relaxed mt-3 line-clamp-6">
                {filme.sinopse}
              </p>
            )}
          </div>
        </div>

        <div className="px-5 pb-5">
          <div className="flex flex-wrap gap-2">
            {p ? (
              <>
                <button
                  onClick={() => onAbrir(filme, p.s)}
                  className="bg-netflix-red hover:bg-red-700 px-6 py-2.5 rounded font-semibold text-sm"
                >
                  ▶ Continuar de {minutos(p.s)} min
                </button>
                <button
                  onClick={() => onAbrir(filme, 0)}
                  className="bg-white/10 hover:bg-white/20 px-5 py-2.5 rounded font-semibold text-sm"
                >
                  Comecar do inicio
                </button>
              </>
            ) : (
              <button
                onClick={() => onAbrir(filme, 0)}
                className="bg-netflix-red hover:bg-red-700 px-6 py-2.5 rounded font-semibold text-sm"
              >
                ▶ Assistir
              </button>
            )}
          </div>

          <p className="text-[11px] text-gray-600 mt-5 break-all">{filme.pasta}/{filme.arquivo}</p>
        </div>
      </div>
    </div>
  )
}

function FichaSerie({ serie, progresso, onAbrir, onFechar }) {
  const temporadas = Object.keys(serie.temporadas).sort((a, b) => a - b)
  const [temp, setTemp] = useState(temporadas[0])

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
        className="w-full max-w-2xl bg-[#141414] rounded-xl border border-white/10
                   shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        <div className="relative p-5 flex gap-5">
          <button
            onClick={onFechar}
            aria-label="Fechar"
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/70 text-xl leading-none hover:bg-black"
          >
            ×
          </button>

          <div className="w-28 md:w-40 shrink-0 aspect-[2/3] rounded-lg overflow-hidden
                          bg-[#0b0b0b] flex items-center justify-center">
            {serie.capa ? (
              <img src={serie.capa} alt="" className="w-full h-full object-cover" />
            ) : (
              <span className="text-4xl opacity-20">📺</span>
            )}
          </div>

          <div className="min-w-0 pr-8">
            <h2 className="text-2xl md:text-3xl font-bold leading-tight">{serie.titulo}</h2>
            <p className="text-sm text-gray-400 mt-1.5 flex flex-wrap items-center gap-2">
              <span>
                {serie.total} episodios · {temporadas.length}{' '}
                {temporadas.length === 1 ? 'temporada' : 'temporadas'}
              </span>
              {serie.nota > 0 && <span className="text-yellow-500">★ {serie.nota}</span>}
            </p>
            {serie.sinopse && (
              <p className="text-sm text-gray-300 leading-relaxed mt-3 line-clamp-6">
                {serie.sinopse}
              </p>
            )}
          </div>
        </div>

        <div className="px-5 pb-5">
          {temporadas.length > 1 && (
            <div className="flex gap-2 mb-4 overflow-x-auto no-scrollbar">
              {temporadas.map((t) => (
                <button
                  key={t}
                  onClick={() => setTemp(t)}
                  className={`shrink-0 text-xs font-semibold px-3.5 py-1.5 rounded-full ${
                    temp === t ? 'bg-netflix-red' : 'bg-white/10 text-gray-300 hover:bg-white/20'
                  }`}
                >
                  Temporada {t}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-2">
            {(serie.temporadas[temp] || []).map((ep) => {
              const p = progresso[ep.id]
              const pct = p?.d ? Math.min(100, (p.s / p.d) * 100) : 0
              return (
                <button
                  key={ep.id}
                  onClick={() => onAbrir(ep)}
                  className="relative w-full flex items-center gap-3 px-4 py-3 rounded-lg
                             bg-white/5 hover:bg-white/10 text-left transition-colors overflow-hidden"
                >
                  <span className="text-gray-500 font-bold w-8 shrink-0">{ep.numero}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold truncate">{ep.titulo}</span>
                    <span className="block text-xs text-gray-500">
                      {ep.ext.toUpperCase()} · {tamanhoLegivel(ep.tamanho)}
                      {ep.suporte !== 'sim' && ' · pode nao tocar'}
                    </span>
                  </span>
                  <span className="text-netflix-red shrink-0">▶</span>
                  {pct > 0 && (
                    <span
                      className="absolute bottom-0 left-0 h-[3px] bg-netflix-red"
                      style={{ width: `${pct}%` }}
                    />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

function Vazio({ pastas, atualizando, onAtualizar }) {
  const caminho = pastas?.[0]?.caminho || 'a pasta midia do projeto'
  return (
    <div className="px-4 md:px-10 pt-6 max-w-3xl">
      <div className="rounded-xl border border-white/10 bg-[#141414] p-6">
        <p className="text-lg font-semibold mb-2">Sua pasta de videos esta vazia</p>
        <p className="text-sm text-gray-400 leading-relaxed">
          Este e o unico lugar do MenininhaFlix com video sob demanda de verdade:
          pausar, arrastar a barra, continuar de onde parou. O acervo e o seu —
          os arquivos que voce ja tem.
        </p>

        <p className="text-xs uppercase tracking-wider text-gray-500 mt-5 mb-2">
          Coloque os arquivos aqui
        </p>
        <code className="block text-[12px] bg-black/60 border border-gray-800 rounded px-3 py-2
                         text-gray-300 break-all">
          {caminho}
        </code>

        <pre className="text-[11px] text-gray-500 mt-4 leading-relaxed whitespace-pre-wrap">
{`midia/
  Filmes/
    O Auto da Compadecida (2000).mp4
    O Auto da Compadecida (2000).jpg     <- capa opcional
  Series/
    Chaves/
      Chaves S01E01 - A Casa da Bruxa.mp4
      poster.jpg`}
        </pre>

        <p className="text-xs text-gray-500 mt-4 leading-relaxed">
          Use <strong className="text-gray-300">MP4 (H.264 + AAC)</strong>. E o unico formato que
          toca em qualquer navegador, celular e smart TV sem conversao. MKV e AVI aparecem na
          lista com um aviso, porque podem nao tocar.
        </p>

        <button
          onClick={onAtualizar}
          disabled={atualizando}
          className="mt-5 bg-netflix-red hover:bg-red-700 disabled:opacity-50
                     px-5 py-2 rounded font-semibold text-sm"
        >
          {atualizando ? 'Lendo a pasta...' : 'Ja coloquei — atualizar acervo'}
        </button>
      </div>
    </div>
  )
}

export default function MidiaSection({ onAbrir, perfilId }) {
  const [dados, setDados] = useState(undefined)
  const [busca, setBusca] = useState('')
  const [atualizando, setAtualizando] = useState(false)
  const [serie, setSerie] = useState(null)
  const [filme, setFilme] = useState(null)
  const [buscandoCapas, setBuscandoCapas] = useState(false)
  const [recadoCapas, setRecadoCapas] = useState('')
  const [progresso, setProgresso] = useState(() => lerProgresso(perfilId))

  const carregar = async (rescan = false) => {
    if (rescan) setAtualizando(true)
    try {
      const r = await fetch(`/api/midia/acervo${rescan ? '?rescan=true' : ''}`)
      setDados(await r.json())
    } catch {
      setDados({ total: 0, filmes: [], series: [], pastas: [] })
    } finally {
      setAtualizando(false)
    }
  }

  const buscarCapas = async () => {
    setBuscandoCapas(true)
    setRecadoCapas('')
    try {
      const r = await fetch('/api/midia/enriquecer')
      const d = await r.json()
      if (!d.ok) {
        setRecadoCapas(
          d.motivo === 'chave_invalida'
            ? 'A chave TMDB foi recusada. Confira o valor de TMDB_API_KEY em backend/.env.'
            : 'Falta a chave do TMDB (veja abaixo como pegar a sua, e gratis).'
        )
      } else if (d.buscados === 0) {
        setRecadoCapas('Tudo que da para achar ja esta no cache.')
      } else {
        setRecadoCapas(`${d.encontrados} de ${d.buscados} encontrados no TMDB.`)
      }
      await carregar(true)
    } catch {
      setRecadoCapas('Nao foi possivel falar com o TMDB. Sem internet?')
    } finally {
      setBuscandoCapas(false)
    }
  }

  useEffect(() => {
    carregar(false)
    setProgresso(lerProgresso(perfilId))
  }, [perfilId])

  useEffect(() => {
    const atualizar = () => setProgresso(lerProgresso(perfilId))
    window.addEventListener('menininhaflix:progresso', atualizar)
    window.addEventListener('focus', atualizar)
    return () => {
      window.removeEventListener('menininhaflix:progresso', atualizar)
      window.removeEventListener('focus', atualizar)
    }
  }, [perfilId])

  const { filmes, series, continuar } = useMemo(() => {
    const t = busca.trim().toLowerCase()
    const f = (dados?.filmes || []).filter((x) => !t || x.titulo.toLowerCase().includes(t))
    const s = (dados?.series || []).filter((x) => !t || x.titulo.toLowerCase().includes(t))

    const todos = [
      ...(dados?.filmes || []),
      ...(dados?.series || []).flatMap((x) =>
        Object.values(x.temporadas).flat().map((e) => ({ ...e, titulo: `${x.titulo} — ${e.titulo}` }))
      ),
    ]
    const c = todos
      .filter((x) => progresso[x.id])
      .sort((a, b) => (progresso[b.id]?.q || 0) - (progresso[a.id]?.q || 0))
      .slice(0, 10)
    return { filmes: f, series: s, continuar: c }
  }, [dados, busca, progresso])

  if (dados === undefined) {
    return (
      <div className="pt-24 px-4 md:px-10">
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="aspect-video bg-white/5 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  // `de` permite recomecar do zero mesmo havendo progresso salvo
  const abrir = (item, de) => {
    onAbrir({
      ...item,
      local: true,
      name: item.titulo,
      url: item.url,
      retomar: de === undefined ? progresso[item.id]?.s || 0 : de,
    })
    setSerie(null)
    setFilme(null)
  }

  return (
    <div className="pt-24 pb-6 animate-fadein">
      <div className="px-4 md:px-10 mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Meus Filmes</h1>
          <p className="text-sm text-gray-500 mt-1">
            {dados.total > 0
              ? `${dados.total} arquivos na sua pasta · sob demanda de verdade`
              : 'Video sob demanda a partir dos seus proprios arquivos'}
          </p>
        </div>
        {dados.total > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {dados.tmdb?.sem_capa > 0 && (
              <button
                onClick={buscarCapas}
                disabled={buscandoCapas}
                className="text-xs font-semibold bg-netflix-red hover:bg-red-700
                           disabled:opacity-50 px-4 py-2 rounded"
              >
                {buscandoCapas
                  ? 'Buscando no TMDB...'
                  : `Buscar capas e sinopses (${dados.tmdb.sem_capa})`}
              </button>
            )}
            <button
              onClick={() => carregar(true)}
              disabled={atualizando}
              className="text-xs font-semibold bg-white/10 hover:bg-white/20 disabled:opacity-50
                         px-4 py-2 rounded"
            >
              {atualizando ? 'Lendo...' : 'Atualizar acervo'}
            </button>
          </div>
        )}
      </div>

      {recadoCapas && (
        <p className="px-4 md:px-10 -mt-1 mb-4 text-xs text-gray-400">{recadoCapas}</p>
      )}

      {dados.total > 0 && !dados.tmdb?.configurado && dados.tmdb?.sem_capa > 0 && (
        <div className="mx-4 md:mx-10 mb-5 rounded-lg border border-white/10 bg-white/[0.03] p-4">
          <p className="text-sm font-semibold mb-1">Quer capas e sinopses de verdade?</p>
          <p className="text-xs text-gray-400 leading-relaxed">
            Crie uma conta gratuita em{' '}
            <a
              href="https://www.themoviedb.org/settings/api"
              target="_blank"
              rel="noreferrer"
              className="text-netflix-red underline"
            >
              themoviedb.org
            </a>
            , copie sua chave de API e coloque em <code className="text-gray-300">backend/.env</code>:
          </p>
          <code className="block text-[12px] bg-black/60 border border-gray-800 rounded px-3 py-2
                           text-gray-300 mt-2">
            TMDB_API_KEY=sua_chave_aqui
          </code>
          <p className="text-xs text-gray-500 mt-2">
            Depois reinicie o app e clique em "Buscar capas e sinopses". As imagens sao baixadas
            para o disco — depois disso o acervo funciona sem internet.
          </p>
        </div>
      )}

      {dados.total === 0 ? (
        <Vazio pastas={dados.pastas} atualizando={atualizando} onAtualizar={() => carregar(true)} />
      ) : (
        <>
          <div className="px-4 md:px-10">
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar nos seus arquivos..."
              className="w-full md:w-96 bg-black/60 border border-gray-700 text-white
                         px-4 py-2 rounded-lg focus:outline-none focus:border-netflix-red"
            />
          </div>

          {continuar.length > 0 && !busca && (
            <section className="px-4 md:px-10 mt-7">
              <h2 className="text-xl font-bold mb-3">Continuar assistindo</h2>
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {continuar.map((item) => (
                  <Cartao
                    key={`c-${item.id}`}
                    item={item}
                    subtitulo={`faltam ${Math.max(
                      1,
                      Math.round(((progresso[item.id].d - progresso[item.id].s) / 60))
                    )} min`}
                    progresso={progresso[item.id]}
                    onAbrir={abrir}
                  />
                ))}
              </div>
            </section>
          )}

          {series.length > 0 && (
            <section className="px-4 md:px-10 mt-7">
              <h2 className="text-xl font-bold mb-3">Series ({series.length})</h2>
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {series.map((s) => (
                  <Cartao
                    key={s.id}
                    item={s}
                    subtitulo={`${s.total} episodios`}
                    onAbrir={() => setSerie(s)}
                  />
                ))}
              </div>
            </section>
          )}

          {filmes.length > 0 && (
            <section className="px-4 md:px-10 mt-7">
              <h2 className="text-xl font-bold mb-3">Filmes ({filmes.length})</h2>
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {filmes.map((f) => (
                  <Cartao
                    key={f.id}
                    item={f}
                    subtitulo={`${f.ano ? `${f.ano} · ` : ''}${f.ext.toUpperCase()} · ${tamanhoLegivel(f.tamanho)}`}
                    progresso={progresso[f.id]}
                    onAbrir={setFilme}
                  />
                ))}
              </div>
            </section>
          )}

          {filmes.length === 0 && series.length === 0 && (
            <p className="px-4 md:px-10 text-gray-500 pt-8">Nenhum arquivo com esse nome.</p>
          )}
        </>
      )}

      {filme && (
        <FichaFilme
          filme={filme}
          progresso={progresso}
          onAbrir={abrir}
          onFechar={() => setFilme(null)}
        />
      )}

      {serie && (
        <FichaSerie
          serie={serie}
          progresso={progresso}
          onAbrir={abrir}
          onFechar={() => setSerie(null)}
        />
      )}

      <p className="px-4 md:px-10 mt-10 text-xs text-gray-600 leading-relaxed max-w-2xl">
        Os arquivos ficam no seu computador ou pendrive. O MenininhaFlix so os
        le e serve na rede local — nada e enviado para a internet.
      </p>
    </div>
  )
}
