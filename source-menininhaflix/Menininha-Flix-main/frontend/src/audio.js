const CHAVE_SOM = 'menininhaflix:somAtivo'
const EVENTO_SOM = 'menininhaflix:som'

let contexto = null
let ultimaAssinatura = 0

function lerPreferencia() {
  try {
    return localStorage.getItem(CHAVE_SOM) !== '0'
  } catch {
    return true
  }
}

export function somAtivo() {
  return lerPreferencia()
}

export function definirSomAtivo(ativo) {
  try {
    localStorage.setItem(CHAVE_SOM, ativo ? '1' : '0')
    window.dispatchEvent(new CustomEvent(EVENTO_SOM, { detail: { ativo } }))
  } catch {
    /* navegacao privada ou storage bloqueado: o app continua funcionando */
  }
}

export function ouvirMudancaDeSom(callback) {
  const atualizar = (evento) => callback(evento.detail?.ativo ?? lerPreferencia())
  window.addEventListener(EVENTO_SOM, atualizar)
  return () => window.removeEventListener(EVENTO_SOM, atualizar)
}

function obterContexto() {
  if (typeof window === 'undefined') return null
  const AudioContext = window.AudioContext || window.webkitAudioContext
  if (!AudioContext) return null
  if (!contexto) contexto = new AudioContext()
  return contexto
}

function tocarNota(ctx, destino, frequencia, inicio, duracao, ganho, tipo = 'sine') {
  const oscilador = ctx.createOscillator()
  const envelope = ctx.createGain()
  oscilador.type = tipo
  oscilador.frequency.setValueAtTime(frequencia, inicio)
  envelope.gain.setValueAtTime(0.0001, inicio)
  envelope.gain.exponentialRampToValueAtTime(ganho, inicio + 0.025)
  envelope.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao)
  oscilador.connect(envelope)
  envelope.connect(destino)
  oscilador.start(inicio)
  oscilador.stop(inicio + duracao + 0.04)
}

/**
 * Identidade sonora original: um pulso grave curto, uma quinta aberta e um
 * acorde luminoso. O desenho evita a melodia/ritmo de qualquer serviço de
 * streaming conhecido e funciona sem baixar um arquivo de audio.
 */
export async function tocarAssinatura(momento = 'abertura') {
  if (!lerPreferencia()) return false
  const agoraMs = Date.now()
  if (momento === 'conteudo' && agoraMs - ultimaAssinatura < 900) return true
  const ctx = obterContexto()
  if (!ctx) return false
  try {
    if (ctx.state === 'suspended') await ctx.resume()
    const agora = ctx.currentTime + 0.015
    const master = ctx.createGain()
    master.gain.setValueAtTime(momento === 'abertura' ? 0.8 : 0.42, agora)
    master.gain.exponentialRampToValueAtTime(0.0001, agora + 1.35)
    master.connect(ctx.destination)

    // Frequencias escolhidas para um gesto proprio: grave + quinta + acorde.
    tocarNota(ctx, master, 146.83, agora, 0.62, 0.18, 'triangle')
    tocarNota(ctx, master, 220.0, agora + 0.16, 0.58, 0.13, 'sine')
    tocarNota(ctx, master, 293.66, agora + 0.34, 0.78, 0.11, 'sine')
    tocarNota(ctx, master, 369.99, agora + 0.37, 0.72, 0.075, 'sine')
    ultimaAssinatura = agoraMs
    return true
  } catch {
    return false
  }
}

export function iniciarAudioPorGestura() {
  const ctx = obterContexto()
  if (!ctx) return Promise.resolve(false)
  return (ctx.state === 'suspended' ? ctx.resume() : Promise.resolve()).then(() => true).catch(() => false)
}
