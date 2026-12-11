import { useEffect, useState } from 'react'

/**
 * "Na TV" — como abrir o MenininhaFlix na smart TV e no celular.
 *
 * O app ja escuta em 0.0.0.0 desde sempre; o que faltava era a pessoa
 * descobrir o endereco sem abrir prompt de comando. Aqui ele aparece em
 * corpo gigante, porque quem digita isso esta do outro lado da sala, com
 * um controle remoto, olhando para a tela do notebook.
 *
 * Decisoes:
 *  - o endereco vem em fonte enorme e monoespacada: 0 e O, 1 e l precisam
 *    ser distinguiveis a tres metros de distancia.
 *  - o QR e para o CELULAR. Smart TV nao le QR; por isso ele nao substitui
 *    o endereco escrito, aparece ao lado dele.
 *  - o aviso do firewall vem antes do problema acontecer. E a causa numero
 *    um de "a TV nao abre", e a mensagem de erro do lado da TV nao ajuda em
 *    nada a descobrir isso.
 */
export default function TvSection() {
  const [rede, setRede] = useState(undefined)
  const [copiado, setCopiado] = useState('')
  const [cheia, setCheia] = useState(false)

  useEffect(() => {
    ;(async () => {
      try {
        const r = await fetch('/api/rede')
        setRede(await r.json())
      } catch {
        setRede({ ips: [], urls: [], principal: null })
      }
    })()
  }, [])

  const copiar = async (texto) => {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(texto)
      setTimeout(() => setCopiado(''), 2000)
    } catch {
      /* sem permissao de area de transferencia: o endereco esta na tela */
    }
  }

  const compartilhar = async (texto) => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'MenininhaFlix', text: 'Abrir na rede de casa', url: texto })
        return
      } catch {
        /* cancelar o compartilhamento não é erro */
      }
    }
    await copiar(texto)
  }

  const alternarTelaCheia = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
        setCheia(false)
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen()
        setCheia(true)
      }
    } catch {
      /* algumas TVs não expõem Fullscreen API */
    }
  }

  if (rede === undefined) {
    return (
      <div className="pt-24 px-4 md:px-10">
        <div className="h-40 bg-white/5 rounded-xl animate-pulse max-w-3xl" />
      </div>
    )
  }

  const url = rede.principal
  const outras = (rede.urls || []).slice(1)

  return (
    <div className="pt-24 pb-10 animate-fadein px-4 md:px-10">
      <h1 className="text-3xl font-bold">Assistir na TV</h1>
      <p className="text-sm text-gray-500 mt-1">
        O MenininhaFlix ja esta disponivel para todos os aparelhos desta casa.
      </p>

      {!url ? (
        <div className="mt-6 max-w-2xl rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-5">
          <p className="font-semibold text-yellow-500 mb-1">
            Este computador nao esta em nenhuma rede local
          </p>
          <p className="text-sm text-gray-400 leading-relaxed">
            Conecte o computador ao wifi da casa — o mesmo da TV — e recarregue
            esta pagina. Sem rede local, so da para assistir aqui mesmo.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-6 rounded-xl border border-white/10 bg-[#141414] p-6 md:p-8
                          flex flex-col md:flex-row md:items-center gap-8">
            <div className="min-w-0 flex-1">
              <p className="text-xs uppercase tracking-wider text-gray-500 mb-3">
                Digite este endereco no navegador da TV
              </p>
              <p
                className="font-mono font-bold text-netflix-red leading-none break-all
                           text-[clamp(1.75rem,6vw,3.5rem)]"
              >
                {url.replace('http://', '')}
              </p>
              <button
                onClick={() => copiar(url)}
                className="mt-4 text-xs font-semibold bg-white/10 hover:bg-white/20 px-4 py-2 rounded"
              >
                {copiado === url ? 'Copiado!' : 'Copiar endereco'}
              </button>
              <button
                onClick={() => compartilhar(url)}
                className="mt-4 ml-2 text-xs font-semibold bg-white/10 hover:bg-white/20 px-4 py-2 rounded"
              >
                Enviar para outro aparelho
              </button>
              <button
                onClick={alternarTelaCheia}
                className="mt-4 ml-2 text-xs font-semibold bg-netflix-red hover:bg-red-700 px-4 py-2 rounded"
              >
                {cheia ? 'Sair da tela cheia' : 'Tela cheia'}
              </button>
            </div>

            {/* o QR e opcional: se a biblioteca nao estiver instalada, o bloco
                inteiro some e o endereco continua la, que e o que importa */}
            {rede.qr !== false && (
              <div className="shrink-0 text-center">
                <img
                  src={`/api/qr?texto=${encodeURIComponent(url)}`}
                  alt={`QR code para ${url}`}
                  width={180}
                  height={180}
                  onError={(e) => {
                    e.currentTarget.parentElement.style.display = 'none'
                  }}
                  className="rounded-lg bg-white p-2 w-[180px] h-[180px]"
                />
                <p className="text-[11px] text-gray-500 mt-2 max-w-[180px] leading-snug">
                  No celular, aponte a camera.
                  <br />
                  TV nao le QR — na TV, digite.
                </p>
              </div>
            )}
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3 max-w-4xl">
            {[
              ['1', 'Mesma rede', 'A TV precisa estar no mesmo wifi que este computador. Wifi de 2,4 GHz e 5 GHz da mesma casa contam como a mesma rede.'],
              ['2', 'Abra o navegador da TV', 'Samsung: Internet. LG: Web Browser. Android TV / Google TV: Chrome. Se a sua TV nao tem navegador, use um Chromecast, Fire Stick ou o celular espelhando.'],
              ['3', 'Digite o endereco', 'Exatamente como esta acima, sem www e sem https. Deixe este computador ligado com o MenininhaFlix aberto.'],
            ].map(([n, titulo, texto]) => (
              <div key={n} className="rounded-lg border border-white/10 bg-white/[0.03] p-4">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full
                                 bg-netflix-red text-xs font-bold mb-2">
                  {n}
                </span>
                <p className="font-semibold text-sm">{titulo}</p>
                <p className="text-xs text-gray-400 leading-relaxed mt-1">{texto}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 max-w-4xl rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <p className="font-semibold text-sm mb-2">Formas de usar em uma tela maior</p>
            <div className="grid gap-3 md:grid-cols-3 text-xs text-gray-400 leading-relaxed">
              <p><strong className="text-gray-200">Navegador da TV:</strong> é o modo mais compatível. Abra o endereço acima na mesma rede Wi-Fi, deixe este computador ligado e use as setas do controle.</p>
              <p><strong className="text-gray-200">Espelhamento:</strong> no Android use Transmitir/Tela sem fio; no iPhone ou Mac use AirPlay; no Chrome use Transmitir guia. O sistema operacional faz o pareamento.</p>
              <p><strong className="text-gray-200">Chromecast:</strong> o projeto não depende de um receptor proprietário. Para reprodução direta, abra a URL no navegador da TV; para enviar uma aba, use o recurso de transmissão do navegador.</p>
            </div>
            <p className="text-[11px] text-gray-600 mt-3">Não existe um protocolo universal de “parear” qualquer navegador com qualquer televisão. Manter o app acessível por URL local evita depender de um modelo específico de Chromecast, AirPlay ou DLNA.</p>
          </div>

          {outras.length > 0 && (
            <div className="mt-6 max-w-4xl">
              <p className="text-xs uppercase tracking-wider text-gray-500 mb-2">
                Se o endereco acima nao funcionar, tente
              </p>
              <div className="flex flex-wrap gap-2">
                {outras.map((u) => (
                  <button
                    key={u}
                    onClick={() => copiar(u)}
                    className="font-mono text-sm bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded"
                  >
                    {copiado === u ? 'copiado!' : u.replace('http://', '')}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-gray-600 mt-2">
                Este computador tem mais de uma placa de rede. Um destes e o wifi da casa.
              </p>
            </div>
          )}

          <div className="mt-8 max-w-4xl rounded-lg border border-yellow-500/25 bg-yellow-500/5 p-5">
            <p className="font-semibold text-sm text-yellow-500 mb-1">
              A TV nao abre? Quase sempre e o Firewall do Windows
            </p>
            <p className="text-xs text-gray-400 leading-relaxed">
              Por padrao o Windows bloqueia conexoes de fora vindo para o Python. Na pasta do
              projeto tem o arquivo <code className="text-gray-300">liberar-firewall.bat</code>:
              clique nele com o botao direito e escolha{' '}
              <strong className="text-gray-300">Executar como administrador</strong>. Ele libera
              so a porta {rede.porta} e so na rede privada. Precisa fazer uma vez so.
            </p>
          </div>

          <p className="mt-8 text-xs text-gray-600 leading-relaxed max-w-2xl">
            Tudo isso acontece dentro da sua casa: o video vai deste computador direto para a TV
            pelo roteador, sem passar por nenhum servidor na internet. Se o computador desligar,
            a TV para — e o preco de nao depender de ninguem.
          </p>
        </>
      )}
    </div>
  )
}
