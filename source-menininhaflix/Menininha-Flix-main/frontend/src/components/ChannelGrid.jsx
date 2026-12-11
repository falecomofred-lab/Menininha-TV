import ChannelCard from './ChannelCard'

export default function ChannelGrid({
  titulo,
  channels,
  vazio,
  onSelect,
  onToggleFavorite,
  favoriteUrls,
}) {
  return (
    <div className="px-4 md:px-10 animate-fadein">
      <h2 className="text-2xl font-bold mb-5">{titulo}</h2>
      {channels.length === 0 ? (
        <p className="text-gray-400">{vazio}</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4">
          {channels.map((canal, i) => (
            <ChannelCard
              key={`${canal.url}-${i}`}
              channel={canal}
              onSelect={onSelect}
              onToggleFavorite={onToggleFavorite}
              favorito={favoriteUrls.has(canal.url)}
              largura="w-full"
            />
          ))}
        </div>
      )}
    </div>
  )
}
