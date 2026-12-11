/**
 * Card de canal ao vivo (fonte iptv-org: so temos logo, sem arte larga).
 *
 * O formato segue o mesmo do CardPreview - 16:9, cantos iguais, nome sobre
 * degrade - para que as duas fontes convivam na mesma tela sem parecer que
 * foram feitas por pessoas diferentes. A diferenca e que aqui o fundo e o
 * logo centralizado, nao um frame do programa.
 *
 * data-card / tabIndex: navegacao por seta e controle de TV (useTeclado.js).
 */
export default function ChannelCard({
  channel,
  onSelect,
  onToggleFavorite,
  favorito,
  largura = 'w-52',
  indice = 0,
}) {
  return (
    <div
      data-card
      tabIndex={0}
      role="button"
      aria-label={channel.name}
      onClick={() => onSelect(channel)}
      style={{ animationDelay: `${Math.min(indice, 12) * 40}ms` }}
      className={`${largura} shrink-0 group/card relative outline-none animate-cardin cursor-pointer`}
    >
      <div
        className="relative w-full aspect-video rounded-lg overflow-hidden bg-[#101010]
                   transition-all duration-300 ease-out
                   group-hover/card:scale-[1.06] group-hover/card:z-30 group-hover/card:shadow-2xl
                   group-hover/card:ring-1 group-hover/card:ring-white/20
                   group-focus-visible/card:scale-[1.06] group-focus-visible/card:z-30
                   group-focus-visible/card:ring-[3px] group-focus-visible/card:ring-netflix-red
                   group-focus-visible/card:shadow-[0_0_30px_rgba(229,9,20,0.45)]"
      >
        <img
          src={channel.logo}
          alt=""
          loading="lazy"
          className="absolute inset-0 w-full h-full object-contain p-5 pb-9
                     transition-transform duration-500 group-hover/card:scale-105"
        />

        {/* brilho que atravessa no hover */}
        <div
          className="pointer-events-none absolute inset-0 -translate-x-full
                     group-hover/card:translate-x-full transition-transform duration-[900ms] ease-out
                     bg-gradient-to-r from-transparent via-white/12 to-transparent"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />

        <span className="absolute top-2 left-2 flex items-center gap-1 text-[9px] font-bold
                         uppercase tracking-wider bg-netflix-red px-1.5 py-0.5 rounded">
          <span className="w-1 h-1 rounded-full bg-white animate-pulse" /> Ao vivo
        </span>

        {channel.quality && (
          <span className="absolute top-2 right-8 text-[9px] bg-black/70 px-1.5 py-0.5 rounded text-gray-300">
            {channel.quality}
          </span>
        )}

        <button
          data-fav
          onClick={(e) => {
            e.stopPropagation()
            onToggleFavorite(channel)
          }}
          aria-label={favorito ? 'Remover da Minha Lista' : 'Adicionar a Minha Lista'}
          className={`absolute top-1.5 right-2 text-lg leading-none transition-all
                      hover:scale-125 active:scale-90 ${
                        favorito
                          ? 'text-netflix-red animate-coracao'
                          : 'text-white/70 opacity-0 group-hover/card:opacity-100 group-focus-visible/card:opacity-100'
                      }`}
        >
          {favorito ? '♥' : '♡'}
        </button>

        <div className="absolute inset-0 flex items-center justify-center bg-black/45
                        opacity-0 group-hover/card:opacity-100 group-focus-visible/card:opacity-100
                        transition-opacity">
          <span className="text-white text-3xl drop-shadow animate-popin">&#9654;</span>
        </div>

        <p className="absolute bottom-0 inset-x-0 px-2.5 pb-2 text-[13px] font-semibold
                      leading-tight truncate drop-shadow">
          {channel.name}
        </p>
      </div>
    </div>
  )
}
