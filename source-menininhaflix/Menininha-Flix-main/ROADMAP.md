# MenininhaFlix — plano técnico

Documento de engenharia. O que já existe, o que foi verificado na prática, e
o que vem depois em ordem de retorno sobre esforço.

---

## 1. Fontes de conteúdo — o que foi testado

| Fonte | Situação | Verificação |
|---|---|---|
| **iptv-org API** | ✅ em produção | 478 canais BR+português, 14.553 streams limpos no total |
| **Pluto TV Brasil (ao vivo)** | ✅ em produção | 175 canais, frame de vídeo real extraído via ffmpeg |
| **Pluto TV (VOD)** | ❌ bloqueado | devolve cartão *"não está mais disponível neste dispositivo"* |
| **Internet Archive** | ✅ Clássicos | catálogo remoto limitado a itens com domínio público/Creative Commons indicado |
| **YouTube RSS** | ⚠️ removido | funciona sem chave, mas conteúdo disperso |
| **Samsung TV Plus BR** | ❓ não confirmado | i.mjh.nz não expõe região `br` |

### Por que o Pluto ao vivo vale mais que o VOD bloqueado

Os canais do Pluto são temáticos e rodam 24h. Na prática, **"Cine Terror" é um
acervo de filmes de terror tocando o dia inteiro** — o usuário não escolhe o
filme, mas encontra filme. Com a grade de programação exibida, ele sabe o que
está passando e o que vem depois, que é 80% do valor de um catálogo.

### O que o Pluto entrega e o iptv-org não

- `art` — imagem 1000×562 de verdade, não um logo quadrado. É o que torna
  possível um card no estilo Netflix.
- `programs` — grade com horário. Origem do "No ar agora" e "A seguir".
- `description` — sinopse em português escrita pelo canal.
- grupos já em português: Filmes, Séries, Novelas, Anime, Nickelodeon.

Endpoint da fonte: `https://i.mjh.nz/PlutoTV/.channels.json`
Stream: `https://jmp2.uk/plu-{id}.m3u8`

---

## 2. Preview no hover — como foi feito

O efeito parece simples e é onde a maioria dos projetos amadores derruba o
navegador. Cinco decisões que separam "efeito bonito" de "app travado":

**Espera de 700ms.** Só carrega depois do mouse parado. Sem isso, arrastar o
mouse por uma fileira abre dez streams de uma vez.

**Um preview por vez no app inteiro.** Uma referência de módulo guarda quem
está tocando e derruba o anterior. É a diferença entre 1 stream e 10.

**Limpeza agressiva.** `hls.destroy()`, remover `src`, `load()`. Player de HLS
que não é destruído continua baixando segmento em segundo plano — e o usuário
só percebe quando a internet da casa engasga.

**`capLevelToPlayerSize: true`.** Sem isso o hls.js baixa 1080p para um card
de 280 pixels. Com isso ele escolhe a faixa compatível com o tamanho real.
Buffer limitado a 6 segundos, porque preview não precisa de mais.

**Respeita o aparelho.** Não roda em tela de toque (não existe hover),
nem com economia de dados ligada, nem com `prefers-reduced-motion`.

Arquivo: `frontend/src/components/CardPreview.jsx`

---

## 3. Próximos passos, por retorno sobre esforço

### Alto retorno, baixo esforço

**1. Cache de catálogo em disco (2h).** Implementado em
`backend/dados/catalogo.json`, com validade configurável por `CACHE_TTL`, gravação
atômica e fallback para a última versão quando a internet cai. O endpoint
`POST /api/refresh` remove o arquivo e força nova carga.

**2. Verificação de canais em segundo plano (4h).** Hoje só os 36 candidatos a
destaque são testados. Uma tarefa que testa todos a cada 6h e marca
`online: true/false` elimina a frustração de clicar em canal morto — que é a
reclamação número um de qualquer app de IPTV.

**3. Continuar assistindo com retomada (3h).** Já existe o histórico; falta
gravar o minuto. Em canal ao vivo não faz sentido, mas prepara o terreno.

### Alto retorno, esforço médio

**4. EPG completo via XMLTV (1–2 dias).** O Pluto já dá grade. Para os canais
do iptv-org, o projeto `iptv-org/epg` gera XMLTV, mas exige rodar um coletor em
Node periodicamente. Com isso o app ganha uma **grade de programação de
verdade** — o recurso que separa "lista de canais" de "guia de TV".

**5. Busca com significado (1 dia).** Hoje a busca é `includes()` no nome.
Trocar por um índice invertido com normalização de acento e busca aproximada
(Fuse.js ou MiniSearch no cliente) faz "globo news" achar "GloboNews" e
"jornada" achar "Jornada nas Estrelas".

**6. Sprites de miniatura no player (1 dia).** Passar o mouse na barra de
progresso e ver o frame. Padrão da indústria (formato BIF, criado pela Roku).
Em canal ao vivo tem uso limitado; entra junto com o VOD.

### Transformadores, esforço alto

**7. Banco de dados (2–3 dias).** SQLite com SQLModel. Favoritos e histórico
saem do `localStorage` e passam a ser por conta, sincronizando entre TV,
celular e computador. É o pré-requisito de tudo que vem depois.

**8. Metadados do TMDB (2 dias).** Chave gratuita. Cruzar o título que está no
ar com o TMDB traz pôster, sinopse, elenco e nota. O card deixa de mostrar
"Assassino em Série" como texto e passa a mostrar o pôster do filme. É o maior
salto visual disponível.

**9. PWA instalável (1 dia).** `manifest.json` + service worker. Vira ícone na
tela do celular e da TV, abre em tela cheia, e o catálogo fica em cache.

---

## 4. Práticas que este projeto já segue

- **HLS com fallback nativo.** hls.js no Chrome/Firefox, HLS nativo no Safari.
  Nunca carregar biblioteca onde o navegador já resolve.
- **Reescrita de manifesto no proxy.** Variantes, chaves e segmentos passam
  todos pelo backend. É o único jeito de contornar CORS em HLS.
- **Imagem com garantia de renderização.** O backend tenta cada logo cadastrado
  e, se todos falharem, gera um monograma SVG determinístico. O frontend recebe
  uma URL que sempre funciona e nunca precisa tratar erro de imagem.
- **Carregamento por visibilidade.** `IntersectionObserver` com margem de
  400px: a fileira só busca dados quando está perto da tela.
- **Navegação por controle remoto.** Setas com geometria real, não ordem do
  DOM. `:focus-visible` como cursor na TV.
- **Degradação sem JavaScript.** A versão de bolso é HTML puro, porque o
  visualizador do iPhone não executa JavaScript.

## 5. O que este projeto deliberadamente NÃO faz

- **Não contorna bloqueio de plataforma.** O VOD do Pluto foi testado, está
  bloqueado, e ficou de fora. Contornar seria violar termo de uso.
- **Não agrega canal pirata.** A blocklist de DMCA do iptv-org é aplicada, e
  canais de "filme completo dublado" no YouTube foram deliberadamente
  excluídos — quase sempre são reupload não autorizado.
- **Não remove anúncio.** Onde a fonte é gratuita com anúncio, o anúncio fica.

---

## 6. Implementações desta rodada

**Assinatura sonora original.** A abertura agora oferece “Entrar com som” ou
“Continuar sem som”. A assinatura é sintetizada localmente pela Web Audio API e
não copia melodia, ritmo ou gravação de outra plataforma. A mesma vinheta pode
ser acionada no início de canais e vídeos. O controle de som fica na barra
superior e a reprodução continua mesmo quando o navegador bloqueia autoplay.

**Uso em televisão.** A aba “Na TV” ganhou tela cheia, compartilhamento do
endereço pelo dispositivo e instruções para navegador da TV, espelhamento,
AirPlay, Transmitir guia e Chromecast. O manifesto web solicita modo fullscreen
horizontal. A aplicação continua usando URL local como caminho principal, porque
não existe um protocolo de pareamento universal entre TVs.

**Segurança do proxy.** O proxy de HLS agora bloqueia localhost, domínios `.local`,
endereços privados, link-local, multicast e outras origens não globais. Isso não
substitui a verificação de direitos da fonte; reduz apenas o risco de o endpoint
ser usado para acessar serviços internos da rede.

**EPG.** O projeto não fixa mais um `guide.xml` público inexistente. O backend
agora lê um XMLTV local em `backend/dados/guide.xml` ou no caminho definido por
`EPG_XMLTV_PATH`. O EPG oficial `iptv-org/epg` ainda precisa executar um coletor
por fonte e gerar o próprio XMLTV; automatizar essa atualização continua separado
porque depende de escolher fontes e manter um processo periódico.

## Fontes

- iptv-org API — https://github.com/iptv-org/api
- iptv-org EPG — https://github.com/iptv-org/epg
- Catálogo Pluto por região — https://i.mjh.nz/
- hls.js (configuração) — https://github.com/video-dev/hls.js/blob/master/docs/API.md
- HLS (RFC 8216) — https://datatracker.ietf.org/doc/html/rfc8216
- TMDB API — https://developer.themoviedb.org/docs
- Formato BIF (miniaturas) — https://developer.roku.com/docs/developer-program/media-playback/trick-mode/bif-file-creation.md
