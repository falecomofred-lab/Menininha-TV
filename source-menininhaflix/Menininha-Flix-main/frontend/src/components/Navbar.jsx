import { useEffect, useState } from 'react'

import { AvatarPequeno } from './Perfis'
import { definirSomAtivo, ouvirMudancaDeSom, somAtivo, tocarAssinatura } from '../audio'

export default function NavbarBase({ abas, aba, onAba, searchTerm, onSearch, totalFavoritos, perfil, onTrocarPerfil, country, countries, onCountry }) {
  const [mostrarBusca, setMostrarBusca] = useState(false)
  const [rolou, setRolou] = useState(false)
  const [som, setSom] = useState(somAtivo)

  useEffect(() => {
    const aoRolar = () => setRolou(window.scrollY > 40)
    aoRolar()
    window.addEventListener('scroll', aoRolar, { passive: true })
    return () => window.removeEventListener('scroll', aoRolar)
  }, [])

  useEffect(() => ouvirMudancaDeSom(setSom), [])

  const item = (id, rotulo) => (
    <button
      key={id}
      onClick={() => onAba(id)}
      className={`whitespace-nowrap transition-colors ${
        aba === id
          ? 'text-white font-semibold border-b-2 border-netflix-red pb-0.5'
          : 'text-gray-300 hover:text-white'
      }`}
    >
      {rotulo}
    </button>
  )

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-40 px-4 md:px-10 py-3 flex items-center justify-between gap-4 transition-colors duration-300 ${
        rolou ? 'bg-netflix-dark shadow-lg shadow-black/50' : 'bg-gradient-to-b from-black/90 to-transparent'
      }`}
    >
      <div className="flex items-center gap-4 md:gap-7 min-w-0">
        <button
          onClick={() => onAba('inicio')}
          className="text-netflix-red text-lg md:text-2xl font-extrabold tracking-tight shrink-0"
        >
          Menininha TV
        </button>

        <div className="flex gap-3 md:gap-4 text-xs md:text-sm overflow-x-auto no-scrollbar">
          {item('inicio', 'Inicio')}
          {item('cine', 'Cine')}
          {item('acervo', 'Acervo')}
          {item('midia', 'Meus Filmes')}
          {item('classicos', 'Clássicos')}
          {item('tv', 'Na TV')}
          {abas.map((a) => item(a.id, a.nome))}
          {item('todos', 'Todos')}
          {item('favoritos', `Minha Lista${totalFavoritos ? ` (${totalFavoritos})` : ''}`)}
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <select
          aria-label="Escolher país dos canais"
          value={country || 'ALL'}
          onChange={(e) => onCountry?.(e.target.value)}
          className="max-w-36 bg-black/70 border border-white/20 text-white text-xs px-2 py-2 rounded focus:outline-none focus:ring-2 focus:ring-netflix-red"
        >
          <option value="ALL">🌎 Todo o mundo</option>
          {(countries || []).map((p) => (
            <option key={p.code} value={p.code}>{p.flag} {p.name} ({p.count})</option>
          ))}
        </select>

        {mostrarBusca || searchTerm ? (
          <input
            autoFocus
            type="text"
            placeholder="Buscar canal..."
            className="bg-black/70 border border-gray-600 text-white px-4 py-1.5 rounded w-36 md:w-64 focus:outline-none focus:border-netflix-red"
            value={searchTerm}
            onChange={(e) => onSearch(e.target.value)}
            onBlur={() => !searchTerm && setMostrarBusca(false)}
          />
        ) : (
          <button
            onClick={() => setMostrarBusca(true)}
            data-busca
            aria-label="Buscar"
            className="text-white hover:text-gray-300"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </button>
        )}
        <button
          onClick={() => {
            const proximo = !som
            definirSomAtivo(proximo)
            setSom(proximo)
            if (proximo) void tocarAssinatura('conteudo')
          }}
          title={som ? 'Desativar som da Menininha TV' : 'Ativar som da Menininha TV'}
          aria-label={som ? 'Desativar som' : 'Ativar som'}
          className="text-white/80 hover:text-white text-lg w-8 h-8 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-netflix-red"
        >
          {som ? '🔊' : '🔇'}
        </button>
        <button
          onClick={onTrocarPerfil}
          title={`${perfil?.nome} - clique para trocar de perfil`}
          className="transition-transform hover:scale-110 focus-visible:outline-none
                     focus-visible:ring-2 focus-visible:ring-netflix-red rounded-md"
        >
          <AvatarPequeno perfil={perfil} />
        </button>
      </div>
    </nav>
  )
}


