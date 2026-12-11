import { useEffect, useState } from 'react'

/**
 * "Quem esta assistindo?" - perfis da casa.
 *
 * Cada pessoa tem a propria Minha Lista e o proprio historico. E o recurso
 * que mais faz diferenca em uso familiar: sem ele, a lista de um vira bagunca
 * na tela do outro.
 *
 * Fica tudo no localStorage do navegador. Nao ha senha nem conta - a ideia e
 * separar gosto, nao proteger dado.
 */
const CHAVE = 'menininhaflix:perfis'
const ATUAL = 'menininhaflix:perfilAtual'

const CORES = [
  ['#7f1d1d', '#ef4444'],
  ['#134e4a', '#14b8a6'],
  ['#1e3a8a', '#3b82f6'],
  ['#4c1d95', '#a855f7'],
  ['#713f12', '#eab308'],
  ['#831843', '#ec4899'],
]

const BICHOS = ['🐱', '🐶', '🦊', '🐼', '🦁', '🐧', '🐨', '🐯']

export function lerPerfis() {
  try {
    const b = localStorage.getItem(CHAVE)
    return b ? JSON.parse(b) : []
  } catch {
    return []
  }
}

export function lerPerfilAtual() {
  try {
    return localStorage.getItem(ATUAL) || ''
  } catch {
    return ''
  }
}

export function salvarPerfis(lista) {
  localStorage.setItem(CHAVE, JSON.stringify(lista))
}

function Avatar({ perfil, tamanho = 'w-24 h-24 text-4xl' }) {
  const [a, b] = CORES[perfil.cor % CORES.length]
  return (
    <div
      className={`${tamanho} rounded-lg flex items-center justify-center shadow-lg`}
      style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}
    >
      <span>{perfil.icone}</span>
    </div>
  )
}

export function AvatarPequeno({ perfil }) {
  if (!perfil) return null
  return <Avatar perfil={perfil} tamanho="w-8 h-8 text-base rounded-md" />
}

export default function Perfis({ onEscolher }) {
  const [perfis, setPerfis] = useState(lerPerfis)
  const [criando, setCriando] = useState(false)
  const [nome, setNome] = useState('')
  const [icone, setIcone] = useState(BICHOS[0])

  useEffect(() => {
    if (perfis.length === 0) setCriando(true)
  }, [perfis.length])

  const criar = (e) => {
    e.preventDefault()
    const n = nome.trim().slice(0, 14)
    if (!n) return
    const novo = { id: `p${Date.now()}`, nome: n, icone, cor: perfis.length }
    const lista = [...perfis, novo]
    setPerfis(lista)
    salvarPerfis(lista)
    setNome('')
    setCriando(false)
  }

  const remover = (id) => {
    const lista = perfis.filter((p) => p.id !== id)
    setPerfis(lista)
    salvarPerfis(lista)
    localStorage.removeItem(`menininhaflix:favoritos:${id}`)
    localStorage.removeItem(`menininhaflix:recentes:${id}`)
  }

  return (
    <div className="fixed inset-0 z-[95] bg-netflix-dark flex flex-col items-center justify-center px-6 animate-fadein">
      <h1 className="text-3xl md:text-5xl font-bold mb-2 text-center">Quem esta assistindo?</h1>
      <p className="text-gray-500 mb-10 text-sm">Cada pessoa tem a propria lista de canais</p>

      <div className="flex flex-wrap gap-6 md:gap-9 justify-center max-w-3xl">
        {perfis.map((p, idx) => (
          <div key={p.id} className="group/perfil relative flex flex-col items-center">
            {/* o bloco inteiro e o botao: numa TV, alvo pequeno e sofrimento */}
            <button
              data-card
              autoFocus={idx === 0}
              onClick={() => {
                localStorage.setItem(ATUAL, p.id)
                onEscolher(p)
              }}
              className="flex flex-col items-center gap-3 p-3 rounded-xl
                         transition-transform duration-200 hover:scale-110 focus:scale-110
                         focus:outline-none focus:ring-4 focus:ring-netflix-red"
            >
              <Avatar perfil={p} />
              <span className="text-gray-300 group-hover/perfil:text-white transition-colors">
                {p.nome}
              </span>
            </button>

            <button
              onClick={() => remover(p.id)}
              aria-label={`Remover ${p.nome}`}
              className="absolute -bottom-5 text-xs text-gray-700 hover:text-netflix-red
                         opacity-0 group-hover/perfil:opacity-100 transition-opacity"
            >
              remover
            </button>
          </div>
        ))}

        {perfis.length < 6 && !criando && (
          <button
            data-card
            onClick={() => setCriando(true)}
            className="flex flex-col items-center gap-3 p-3 rounded-xl text-gray-500 hover:text-white
                       transition-colors focus:outline-none focus:ring-4 focus:ring-netflix-red"
          >
            <div className="w-24 h-24 rounded-lg border-2 border-dashed border-gray-700 flex items-center justify-center text-4xl hover:border-white transition-colors">
              +
            </div>
            <span>Adicionar</span>
          </button>
        )}
      </div>

      {criando && (
        <form onSubmit={criar} className="mt-10 flex flex-col items-center gap-4 animate-subir">
          <div className="flex gap-2 flex-wrap justify-center max-w-md">
            {BICHOS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setIcone(b)}
                className={`w-11 h-11 rounded-lg text-xl transition-all ${
                  icone === b ? 'bg-netflix-red scale-110' : 'bg-white/10 hover:bg-white/20'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              autoFocus
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Nome"
              maxLength={14}
              className="bg-black/60 border border-gray-700 px-4 py-2 rounded text-white
                         focus:outline-none focus:border-netflix-red"
            />
            <button className="bg-netflix-red hover:bg-red-700 px-6 rounded font-semibold">
              Criar
            </button>
            {perfis.length > 0 && (
              <button
                type="button"
                onClick={() => setCriando(false)}
                className="px-4 text-gray-400 hover:text-white"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  )
}
