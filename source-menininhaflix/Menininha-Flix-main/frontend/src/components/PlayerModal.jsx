import { useEffect, useRef, useState } from 'react'
import Hls from 'hls.js'
import { salvarProgresso } from './MidiaSection'
import { tocarAssinatura } from '../audio'

export default function PlayerModal({ channel, onClose, perfilId }) {
  const videoRef = useRef(null)
  const [erro, setErro] = useState(null)
  const [carregando, setCarregando] = useState(true)

  // fechar com ESC
  useEffect(() => {
    const aoTeclar = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [onClose])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !channel?.url) return

    setErro(null)
    setCarregando(true)

    const streamUrl = `/api/stream?url=${encodeURIComponent(channel.url)}`

    // as funcoes precisam ser nomeadas para poderem ser removidas depois
    const aoTocar = () => setCarregando(false)
    const aoComecar = () => void tocarAssinatura('conteudo')
    const aoFalhar = () => {
      setErro('Nao foi possivel reproduzir este canal. Ele pode estar offline ou bloqueado na sua regiao.')
      setCarregando(false)
    }

    video.addEventListener('playing', aoTocar)
    video.addEventListener('play', aoComecar)

    let hls = null

    // ---- arquivo local: nao e HLS, e video sob demanda -------------------
    // Aqui o navegador toca o arquivo direto. O backend responde a Range,
    // entao arrastar a barra funciona sem baixar o filme inteiro.
    if (channel.local) {
      let salvar = null
      const aoCarregar = () => {
        if (channel.retomar > 5 && channel.retomar < video.duration - 20) {
          video.currentTime = channel.retomar
        }
        setCarregando(false)
      }
      const aoErrar = () => {
        setErro(
          'Este arquivo nao tocou no navegador. Quase sempre e o codec: converta para MP4 (H.264 + AAC).'
        )
        setCarregando(false)
      }
      video.src = channel.url
      video.addEventListener('loadedmetadata', aoCarregar)
      video.addEventListener('error', aoErrar)
      video.play().catch(() => setCarregando(false))
      salvar = setInterval(() => {
        if (video.duration && !video.paused) {
          salvarProgresso(perfilId, channel.id, video.currentTime, video.duration)
        }
      }, 5000)

      return () => {
        clearInterval(salvar)
        if (video.duration) salvarProgresso(perfilId, channel.id, video.currentTime, video.duration)
        video.removeEventListener('playing', aoTocar)
        video.removeEventListener('play', aoComecar)
        video.removeEventListener('loadedmetadata', aoCarregar)
        video.removeEventListener('error', aoErrar)
        video.removeAttribute('src')
        video.load()
      }
    }

    // Clássicos remotos são arquivos MP4, não canais HLS. Eles continuam
    // passando pelo proxy validado, mas não devem ser entregues ao hls.js.
    if (channel.remote) {
      const aoCarregar = () => setCarregando(false)
      const aoErrar = () => {
        setErro('Não foi possível abrir este clássico remoto. Verifique a origem e tente novamente.')
        setCarregando(false)
      }
      video.src = streamUrl
      video.addEventListener('loadedmetadata', aoCarregar)
      video.addEventListener('error', aoErrar)
      video.play().catch(() => setCarregando(false))
      return () => {
        video.removeEventListener('playing', aoTocar)
        video.removeEventListener('play', aoComecar)
        video.removeEventListener('loadedmetadata', aoCarregar)
        video.removeEventListener('error', aoErrar)
        video.removeAttribute('src')
        video.load()
      }
    }

    if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        manifestLoadingTimeOut: 20000,
        manifestLoadingMaxRetry: 2,
        fragLoadingMaxRetry: 3,
      })
      hls.loadSource(streamUrl)
      hls.attachMedia(video)
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {
          // autoplay bloqueado pelo navegador: o usuario usa o botao play
          setCarregando(false)
        })
      })
      hls.on(Hls.Events.ERROR, (_evento, dados) => {
        if (!dados.fatal) return
        if (dados.type === Hls.ErrorTypes.NETWORK_ERROR) {
          hls.startLoad()
          return
        }
        if (dados.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError()
          return
        }
        aoFalhar()
      })
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = streamUrl
      video.addEventListener('error', aoFalhar)
      video.play().catch(() => setCarregando(false))
    } else {
      setErro('Seu navegador nao suporta HLS.')
      setCarregando(false)
    }

    return () => {
      video.removeEventListener('playing', aoTocar)
      video.removeEventListener('play', aoComecar)
      video.removeEventListener('error', aoFalhar)
      if (hls) hls.destroy()
      video.removeAttribute('src')
      video.load()
    }
  }, [channel])

  return (
    <div
      className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl aspect-video bg-black rounded-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Fechar"
          className="absolute top-3 right-3 z-20 bg-netflix-red hover:bg-red-700 text-white rounded-full w-10 h-10 flex items-center justify-center text-2xl leading-none"
        >
          &times;
        </button>

        <video ref={videoRef} controls autoPlay playsInline className="w-full h-full bg-black" />

        {carregando && !erro && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black pointer-events-none">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-netflix-red mb-4" />
            <p className="text-gray-300 px-4 text-center">Carregando {channel.name}...</p>
          </div>
        )}

        {erro && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black px-6 text-center">
            <p className="text-netflix-red text-lg mb-4">{erro}</p>
            <button
              onClick={onClose}
              className="bg-netflix-red text-white px-6 py-2 rounded hover:bg-red-700"
            >
              Fechar
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
