// Placeholder local em SVG (data URI), usado apenas pelas capas do Archive.
// Os logos dos canais nao precisam disso: o /api/logo do backend ja garante
// que sempre volta uma imagem (logo real ou monograma gerado).
export const PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450">
      <rect width="300" height="450" fill="#1f1f1f"/>
      <text x="150" y="230" font-family="Helvetica, Arial, sans-serif"
            font-size="20" fill="#777" text-anchor="middle">SEM CAPA</text>
    </svg>`
  )

// Passa a capa pelo backend: evita hotlink bloqueado e centraliza o cache.
export function logoUrl(url, nome = '') {
  if (!url) return PLACEHOLDER
  if (url.startsWith('/api/')) return url
  const extra = nome ? `&nome=${encodeURIComponent(nome)}` : ''
  return `/api/logo?url=${encodeURIComponent(url)}${extra}`
}

export function onImgError(event) {
  if (event.target.dataset.fallbackApplied) return
  event.target.dataset.fallbackApplied = '1'
  event.target.src = PLACEHOLDER
}
