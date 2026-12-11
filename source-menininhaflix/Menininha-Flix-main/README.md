# MenininhaFlix

Catálogo de canais IPTV (listas M3U/M3U8) com interface estilo Netflix.
Backend em **FastAPI** (Python) e frontend em **React + Vite + Tailwind**.

## Estrutura

```
menininhaflix/
├── backend/
│   ├── main.py
│   ├── arquivo.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── index.css
│       ├── placeholder.js
│       └── components/
│           ├── Navbar.jsx
│           ├── CategoryRow.jsx
│           ├── ChannelCard.jsx
│           ├── ChannelGrid.jsx
│           ├── PlayerModal.jsx
│           ├── ClassicosSection.jsx
│           └── Loading.jsx
└── README.md
```

## Como rodar (jeito facil)

Duplo clique em **`start.bat`** (Windows) ou `./start.sh` (Linux/macOS).
Na primeira vez ele cria o ambiente Python, instala as dependencias e compila
a interface. Nas vezes seguintes so sobe o servidor e abre o navegador em
http://localhost:8000.

Depois da primeira compilacao o Node.js nao e mais necessario: o proprio
FastAPI serve a interface a partir de `frontend/dist`. Isso e o que torna o
projeto pratico num pendrive.

## Como rodar (manual, para desenvolver)

### 1) Backend

```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env      # Windows: copy .env.example .env
uvicorn main:app --reload --port 8000
```

Teste rápido: http://localhost:8000/api/categories

### 2) Frontend

```bash
cd frontend
npm install
npm run dev
```

Abra http://localhost:3000 (o Vite já redireciona `/api` para a porta 8000).

## Meus Filmes: video sob demanda de verdade

Todo o resto do app e TV ao vivo: o programa passa no horario dele. A aba
**Meus Filmes** e a excecao — le os seus proprios arquivos de video e serve
com suporte a HTTP Range, o que permite pausar, arrastar a barra e continuar
de onde parou. E a mesma ideia do Jellyfin, em versao minima.

Onde colocar os arquivos:

```
midia/
  Filmes/
    O Auto da Compadecida (2000).mp4
    O Auto da Compadecida (2000).jpg      <- capa opcional, mesmo nome
  Series/
    Chaves/
      Chaves S01E01 - A Casa da Bruxa.mp4
      poster.jpg                          <- capa da serie
```

Para usar outra pasta (um HD externo, por exemplo), defina `MIDIA_DIR` em
`backend/.env`. Varias pastas: separe com ponto e virgula.

```
MIDIA_DIR=C:\Videos;D:\Filmes
```

Series sao detectadas por `S01E02`, `1x02` ou pasta `Temporada 1`. O resto e
tratado como filme. Tags de release (1080p, x264, DUAL...) sao removidas do
titulo automaticamente.

**Formato:** use MP4 (H.264 + AAC). E o unico que toca em qualquer navegador,
celular e smart TV sem conversao. MKV e AVI aparecem na lista com um aviso `!`
porque podem nao tocar — depende do codec de dentro do arquivo.

O progresso de cada video fica no navegador, por perfil. Nada e enviado para
a internet: os arquivos so trafegam na sua rede local.

Endpoints: `GET /api/midia/acervo?rescan=true`, `GET /api/midia/video/{id}`
(aceita Range), `GET /api/midia/capa/{id}`.

### Capas e sinopses (TMDB, opcional)

Um arquivo `.mp4` nao carrega capa nem sinopse dentro dele. Quem tem isso e o
[TMDB](https://www.themoviedb.org), o mesmo banco que Jellyfin, Plex e Kodi
usam. E opcional: sem chave, a aba funciona igual, so sem capa.

1. Crie uma conta gratuita e pegue a chave em
   <https://www.themoviedb.org/settings/api>
2. Coloque em `backend/.env`:

```
TMDB_API_KEY=sua_chave_aqui
```

3. Reinicie o app e clique em **Buscar capas e sinopses** na aba Meus Filmes.

As imagens sao **baixadas para `backend/dados/capas/`**, nao apenas linkadas —
depois da primeira busca o acervo funciona sem internet, que e o ponto de rodar
de pendrive. O que nao for encontrado fica marcado no cache para nao repetir a
busca a cada varredura.

Endpoints: `GET /api/midia/enriquecer`, `GET /api/midia/capa-tmdb/{arquivo}`.

## Acervo: navegar por titulo em vez de canal

A grade de programacao de todos os canais Pluto e virada do avesso: em vez de
"canal -> programas", vira "titulo -> onde e quando passa". Da para buscar um
filme pelo nome e ver os horarios. Nao e sob demanda — quando o titulo esta no
ar, o botao fica vermelho e leva ao canal; fora do horario, so mostra a hora.

Endpoints: `GET /api/pluto/titulos`, `GET /api/pluto/titulos/grupos`.

## Endpoints

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/categories` | Categorias ordenadas por quantidade de canais |
| GET | `/api/channels?category=&limit=&offset=` | Canais, com paginação |
| GET | `/api/search?q=` | Busca por nome |
| GET | `/api/stream?url=` | Proxy HLS (reescreve o manifesto) |
| GET | `/api/logo?url=` | Proxy e cache dos logos dos canais |
| GET | `/api/classicos?q=&limit=` | Clássicos remotos com direitos indicados |
| GET | `/api/epg/status` | Status do XMLTV local opcional |
| GET | `/api/epg?canal=&agora=` | Programas do XMLTV local |
| POST | `/api/refresh` | Limpa o cache e rebaixa a lista |
| GET | `/health` | Status |

## Fonte dos canais ao vivo

O catálogo atual usa a API JSON do iptv-org para obter metadados, logos,
streams, idiomas e a blocklist. A URL `index.m3u` que aparece em exemplos
antigos não é baixada pelo código atual e não deve ser tratada como fonte de VOD.
Para trocar a origem, é necessário criar um adaptador que preserve os filtros de
NSFW, blocklist, allowlist de direitos e validação de URLs.

A partir da versão 2.0 o projeto usa a **API JSON do iptv-org**
(https://iptv-org.github.io/api) em vez do arquivo `index.m3u`. O que muda:

| | index.m3u (v1) | API JSON (v2) |
|---|---|---|
| Canais | 12.718 (com repeticao) | 11.841 unicos, melhor qualidade de cada |
| Logos | 1 URL por canal | 43.407 logos, varios por canal |
| Categorias | 175 group-titles bagunçados | 30 categorias curadas |
| Pais | nao vinha | codigo, nome e bandeira de 250 paises |
| Conteudo adulto | nenhum filtro | flag `is_nsfw` + categoria XXX |
| DMCA | nenhum filtro | `blocklist.json` oficial do projeto |

Os arquivos usados sao `channels`, `streams`, `logos`, `categories`,
`countries` e `blocklist`. Ficam em cache por 12 horas (`backend/iptv.py`).

## Logos: por que sempre aparece alguma coisa

O frontend recebe uma unica URL (`/api/logo?ch=...&nome=...`) e nunca precisa
tratar erro de imagem. O backend resolve em tres camadas:

1. tenta os logos cadastrados para aquele canal, do melhor para o pior
   (`in_use` primeiro, depois maior resolucao) - ate 3 tentativas;
2. se todos falharem, gera um **monograma SVG** com as iniciais do canal e
   uma cor derivada do hash do nome (o mesmo canal sempre na mesma cor);
3. guarda o resultado em cache por 7 dias.

Detalhe de desempenho que importa: existe **um unico** `httpx.AsyncClient`
compartilhado. Abrir um cliente por imagem refaz o handshake TLS a cada logo -
com ~80 logos na tela isso derruba a taxa de renderizacao.

## Como o catalogo e organizado

O app e **exclusivamente em portugues**. O filtro tem duas dimensoes, somadas
com OU, no `backend/.env`:

```
PAIS=BR       # canais catalogados como brasileiros
IDIOMA=por    # canais em portugues, de qualquer pais
```

**Por que as duas.** Filtrar so por `PAIS=BR` devolvia 276 canais. Muito canal
brasileiro e catalogado com `country=US` porque o CDN e americano - Pluto TV
Brasil, Samsung TV Plus, Nickelodeon, Disney, Bob Esponja, Jornada nas
Estrelas, MasterChef, CSI. Somando o idioma, o catalogo vai para **478
canais** e as abas de conteudo praticamente sextuplicam:

| Aba | So PAIS=BR | Com IDIOMA=por |
|---|---|---|
| Filmes | 7 | **38** |
| Series | 6 | **39** |
| Infantil | 11 | **44** |
| Cultura | 20 | 37 |
| Esportes | 17 | 28 |
| Variedades | 32 | 74 |
| Noticias | 27 | 32 |
| Abertos | 169 | 208 |

O idioma vem de `feeds.json` da API do iptv-org - e o unico arquivo que traz
essa informacao. Para so-Brasil estrito, apague a linha `IDIOMA` do `.env`.

Abas:

| Aba | Canais | O que entra |
|---|---|---|
| Filmes | 7 | movies, classic |
| Series | 6 | series, comedy |
| Infantil | 11 | kids, animation, family |
| Noticias | 27 | news, business, weather |
| Esportes | 17 | sports, outdoor, auto |
| Variedades | 32 | entertainment, lifestyle, cooking, travel, music |
| Cultura | 20 | culture, documentary, education, science |
| Abertos | 169 | general, public, legislative, religious, outros |

Para mudar o agrupamento, edite a lista `ABAS` em `backend/main.py`.
Para trocar o pais, mude `PAIS` no `.env` (ex.: `PAIS=PT`).

## Ver na TV pela rede wifi

Abra a aba **Na TV** dentro do aplicativo. Ela mostra o endereco desta maquina
em corpo gigante, com um QR code ao lado:

- **Na smart TV:** digite o endereco no navegador da TV (Samsung: Internet.
  LG: Web Browser. Android TV / Google TV: Chrome).
- **No celular:** aponte a camera para o QR.

O QR e gerado pelo proprio servidor (`GET /api/qr?texto=...`), em SVG, sem
depender de nenhum site externo — o projeto precisa funcionar de pendrive numa
casa sem internet, e uma imagem vinda de fora quebraria justamente ai.

Endpoints: `GET /api/rede` (todos os IPs locais e as URLs prontas),
`GET /api/qr?texto=...`.

### Se a TV nao abrir

Na esmagadora maioria das vezes e o **Firewall do Windows**, que bloqueia
conexoes vindas de fora para o Python. Rode `liberar-firewall.bat` com o botao
direito > **Executar como administrador**. Ele cria uma regra so para a porta
8000 e so no perfil de rede **privada** — nada e exposto para a internet.

Se ainda assim nao abrir, confira se o Windows classificou o wifi como rede
"Particular" e nao "Publica" (Configuracoes > Rede e Internet > Wi-Fi).

Para digitar menos no controle remoto, da para rodar na porta 80 — assim o
endereco vira so `http://192.168.0.15`. Em `backend/.env`:

```
PORTA=80
```

**Um pendrive sozinho nao funciona.** A porta USB da TV le arquivo de midia,
nao roda Python. O pendrive serve para carregar o projeto entre computadores;
quem executa e sempre um computador na rede.

## Por que nao roda no Google Colab

A pergunta aparece sempre: "da para hospedar no Colab e abrir na TV?". Nao —
e nao e limitacao tecnica, e politica de uso. A FAQ do Colab lista entre as
acoes proibidas em todos os runtimes:

> "file hosting, media serving, or other web service offerings not related to
> interactive compute"

e, no plano gratuito, "bypassing the notebook UI to interact primarily via a
web UI". O MenininhaFlix e literalmente as duas coisas. Alem disso o runtime
morre em 12 h (ou antes, por inatividade) e o endereco muda a cada sessao.

Fonte: <https://research.google.com/colaboratory/faq.html>

## Detalhes de interface

- **Abertura** com a Menininha e o nome se montando letra a letra. Roda uma
  vez por sessao (`sessionStorage`) e sai com qualquer tecla ou clique -
  abertura que nao da para pular vira irritacao na segunda vez.
- **Perfis da casa** ("Quem esta assistindo?"). Cada pessoa tem a propria
  Minha Lista e o proprio "Continuar assistindo". Tudo no `localStorage`,
  sem senha nem conta: a ideia e separar gosto, nao proteger dado.
- **Navegacao por controle de TV.** Setas andam entre os cards respeitando a
  geometria da tela, Enter abre, `F` favorita, `/` vai para a busca, `Esc`
  volta ao topo. O controle da smart TV manda as mesmas teclas que um
  teclado, entao a mesma implementacao serve para os dois. O anel vermelho
  no `:focus-visible` e o que a pessoa enxerga como cursor na televisao.
- **Avisos curtos** ao favoritar. Acao sem retorno visivel parece que nao
  funcionou - sem isso o usuario clica de novo e desfavorita sem perceber.
- **Entrada escalonada** dos cards (45ms de atraso por posicao, teto de 12)
  e brilho atravessando o card no hover.
- Tudo desliga sozinho em `prefers-reduced-motion: reduce`.

## Banner da tela inicial

O banner toca o **canal ao vivo no fundo, sem som**, trocando a cada 22
segundos, com a Menininha recortada por cima respirando (escala e brilho em
loop de 5,5s). Se o canal nao abrir em 8 segundos, o banner volta para a arte
estatica e pula para o proximo.

Os destaques passam por um **teste de saude antes de entrar**: o backend
baixa o inicio do manifesto de 36 candidatos e so promove os que respondem
com `#EXTM3U`. Sem isso o banner destacava canal com 403/503 e parecia
quebrado. O resultado fica 30 min em cache.

Como o teste roda de onde o servidor esta, um canal com bloqueio geografico
so entra nos destaques se voce estiver no Brasil - o que e o caso de uso.

## Notas importantes

- **O proxy `/api/stream` reescreve o manifesto HLS.** Sem isso, o navegador
  buscaria os segmentos `.ts` direto no servidor de origem e esbarraria em CORS.
  Variantes, chaves de criptografia (`#EXT-X-KEY`) e segmentos passam todos
  pelo backend.
- **Nem todo canal funciona.** A lista pública do iptv-org (~12.700 canais)
  tem muitos canais offline, com bloqueio geográfico ou que exigem
  `Referer` específico. Isso é característica da fonte, não do código.
- **Consumo de banda.** Como o backend faz proxy do vídeo, todo o tráfego passa
  pelo seu servidor. Em uso local isso é irrelevante; em uma VPS, não é.
- **Logos passam pelo backend** (`/api/logo`). Muitos hosts de logo bloqueiam
  hotlink ou nao enviam header CORS; alem disso, sem o proxy o navegador
  bateria em ~100 dominios diferentes so para desenhar a tela inicial.
- **Favoritos** ficam salvos no `localStorage` do navegador (não há banco de dados).
- **Uso responsável.** Este projeto apenas lê uma lista M3U pública. A
  legalidade do conteúdo depende inteiramente da lista que você configurar em
  `M3U_URL`. Retransmitir canais protegidos por direitos autorais sem
  autorização é ilegal no Brasil (Lei 9.610/1998 e art. 184 do Código Penal).

## Interface

- **Banner rotativo** na tela inicial com os titulos adicionados mais
  recentemente ao Internet Archive (`sort[]=addeddate desc`), troca a cada 8s,
  com efeito Ken Burns no fundo. Pausa quando o mouse esta em cima.
- **Aba Paises**: 250 paises com bandeira e contagem, busca aceitando
  portugues, ingles, com ou sem acento, ou o codigo (BR, US).
- **Cards** crescem no hover; os de filme abrem um painel com a sinopse.
- **Fileiras** com setas de rolagem que aparecem no hover.
- **Navbar** transparente no topo, solida ao rolar.
- Tudo respeita `prefers-reduced-motion` do sistema operacional.

## Próximos passos sugeridos

- Verificação automática de canais offline (HEAD no `.m3u8` em background)
- EPG via um coletor XMLTV próprio, seguindo o projeto `iptv-org/epg`
- Favoritos no backend com SQLite
- Dockerfile + docker-compose para rodar tudo com um comando

## EPG opcional

O endpoint de EPG lê um `guide.xml` local. Para gerar esse arquivo, escolha as
fontes compatíveis no projeto [iptv-org/epg](https://github.com/iptv-org/epg),
execute o coletor e coloque o resultado em `backend/dados/guide.xml`, ou defina
`EPG_XMLTV_PATH` no `.env`. O MenininhaFlix não usa um `guide.xml` global fixo,
porque a disponibilidade depende da fonte e do país.

## Som de abertura e início de vídeo

O projeto possui uma assinatura sonora **original da MenininhaFlix**, criada com
Web Audio API. Ela não copia a melodia, o ritmo ou a gravação de nenhuma outra
plataforma. O objetivo é o mesmo de uma vinheta curta: identificar a marca na
abertura e marcar o início de um título.

Na primeira abertura há dois caminhos: **Entrar com som** libera o áudio por uma
ação explícita do usuário, e **Continuar sem som** grava a preferência. A mesma
assinatura é acionada quando um canal ou vídeo é iniciado. O ícone de alto-falante
na barra superior permite alterar a preferência depois.

Navegadores podem bloquear áudio iniciado automaticamente. Por isso o app não
trata a reprodução sonora como requisito para assistir: se o navegador bloquear
o áudio, o vídeo continua disponível e o usuário pode ativar o som pelo botão.

## Usar na televisão pela rede Wi-Fi

O servidor escuta em `0.0.0.0`, portanto a TV e o computador precisam estar na
mesma rede local. Abra a aba **Na TV** dentro do app para ver o endereço, copiar
a URL, gerar um QR para o celular ou abrir a aplicação em tela cheia. A TV pode
usar o navegador embutido; Samsung usa Internet, LG usa Web Browser e Android TV
/ Google TV pode usar Chrome.

O manifesto web em `frontend/public/manifest.json` permite instalar a aplicação
quando o navegador da TV oferece essa opção e solicita orientação horizontal em
tela cheia. A interface também mantém foco visível, alvos grandes e navegação
por setas e Enter, que são adequados para controles remotos.

Para usar o celular ou notebook como transmissor, abra a URL no dispositivo e
use o recurso nativo de espelhamento: Transmitir/Tela sem fio no Android,
AirPlay no ecossistema Apple ou “Transmitir guia” no Chrome. Não existe um
protocolo universal que pareie qualquer navegador diretamente com qualquer TV;
por isso o modo principal continua sendo abrir a URL local no navegador da TV.

Se a TV não abrir o endereço, execute `liberar-firewall.bat` como administrador
em uma rede marcada como privada. O computador precisa permanecer ligado, porque
ele serve os arquivos locais e os streams para a TV.

## Cache offline e segurança do proxy

O catálogo do iptv-org é persistido em `backend/dados/catalogo.json` depois da
primeira carga. Isso permite iniciar o catálogo com a última versão conhecida
quando a internet estiver indisponível. O endpoint `POST /api/refresh` remove o
cache persistido e força uma nova atualização.

O proxy HLS aceita apenas origens HTTP/HTTPS públicas e bloqueia localhost,
endereços privados, link-local e outros destinos internos. Não use o proxy como
um endpoint público de retransmissão. A URL deve vir de uma fonte que você
verificou e está autorizado a reproduzir.

## Fontes

- API do iptv-org: https://github.com/iptv-org/api
- YouTube - embed oficial: https://developers.google.com/youtube/iframe_api_reference
- NASA Image and Video Library: https://api.nasa.gov/
- Termos do YouTube para embed: https://www.youtube.com/t/terms
- Internet Archive - busca: https://archive.org/advancedsearch.php
- Internet Archive - metadados: https://archive.org/services/docs/api/metadata.html
- FastAPI: https://fastapi.tiangolo.com/
- hls.js: https://github.com/video-dev/hls.js/
- Especificação HLS (RFC 8216): https://datatracker.ietf.org/doc/html/rfc8216
- Lista pública iptv-org: https://github.com/iptv-org/iptv
- Vite: https://vite.dev/
- Tailwind CSS: https://tailwindcss.com/docs/installation
