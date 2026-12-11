"""
MenininhaFlix - API

Somente canais brasileiros, vindos da API JSON do iptv-org (ver iptv.py).
O pais e travado em PAIS (padrao BR) - nenhum endpoint devolve canal de fora.

Rodar:
    uvicorn main:app --reload --port 8000
"""

import hashlib
import ipaddress
import os
import re
import socket
from typing import Any, Dict, List, Optional
from urllib.parse import quote, urljoin, urlparse

import httpx
from cachetools import TTLCache
from dotenv import load_dotenv
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse

import iptv
from pluto import router as pluto_router
from midia import router as midia_router, garantir_pasta
from rede import router as rede_router
from arquivo import router as classicos_router
from epg import router as epg_router

load_dotenv()

@asynccontextmanager
async def ciclo_de_vida(app: FastAPI):
    """Substitui @app.on_event, que o FastAPI depreciou."""
    yield
    if _logo_client is not None and not _logo_client.is_closed:
        await _logo_client.aclose()


app = FastAPI(title="MenininhaFlix API", version="2.2.0", lifespan=ciclo_de_vida)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # em producao, restrinja para o dominio do frontend
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(pluto_router)
app.include_router(midia_router)
app.include_router(rede_router)
app.include_router(classicos_router)
app.include_router(epg_router)

# cria midia/ com LEIA-ME na primeira execucao
garantir_pasta()

USER_AGENT = os.getenv("USER_AGENT", "VLC/3.0.20 LibVLC/3.0.20")

# O app inteiro e travado neste pais. Trocar aqui muda o catalogo todo.
PAIS = os.getenv("PAIS", "BR")
# Alem do pais, aceitamos o IDIOMA. Muito canal brasileiro (Pluto TV Brasil,
# Samsung TV Plus, Nickelodeon, Disney) e catalogado com country=US porque o
# CDN e americano - mas o audio e portugues. Filtrar so por pais deixava 202
# canais de fora, incluindo quase todo o acervo de filmes e series.
IDIOMA = os.getenv("IDIOMA", "por")

# Abas do app: cada uma junta as categorias do iptv-org que fazem sentido
# em portugues. A ordem e a ordem que aparece no menu.
# nomes das categorias do iptv-org em portugues
CATS_PT = {
    "movies": "Canais de filme", "classic": "Classicos", "series": "Seriados",
    "comedy": "Comedia", "kids": "Infantil", "animation": "Desenhos",
    "family": "Familia", "news": "Jornalismo", "business": "Economia",
    "weather": "Tempo", "sports": "Esportes", "outdoor": "Ao ar livre",
    "auto": "Automobilismo", "entertainment": "Entretenimento",
    "lifestyle": "Estilo de vida", "cooking": "Culinaria", "travel": "Viagem",
    "music": "Musica", "relax": "Relaxar", "culture": "Cultura",
    "documentary": "Documentarios", "education": "Educacao", "science": "Ciencia",
    "general": "Canais gerais", "public": "TV publica",
    "legislative": "Legislativo", "religious": "Religioso",
    "outros": "Outros", "shop": "Compras", "interactive": "Interativo",
}

ABAS: List[Dict[str, Any]] = [
    {"id": "filmes",     "nome": "Filmes",     "cats": ["movies", "classic"]},
    {"id": "series",     "nome": "Series",     "cats": ["series", "comedy"]},
    {"id": "infantil",   "nome": "Infantil",   "cats": ["kids", "animation", "family"]},
    {"id": "noticias",   "nome": "Noticias",   "cats": ["news", "business", "weather"]},
    {"id": "esportes",   "nome": "Esportes",   "cats": ["sports", "outdoor", "auto"]},
    {"id": "variedades", "nome": "Variedades", "cats": ["entertainment", "lifestyle", "cooking", "travel", "music", "relax"]},
    {"id": "cultura",    "nome": "Cultura",    "cats": ["culture", "documentary", "education", "science"]},
    {"id": "abertos",    "nome": "Abertos",    "cats": ["general", "public", "legislative", "religious", "outros", "shop", "interactive"]},
]


# ---------------------------------------------------------------------------
# Catalogo de canais com navegacao por pais.
# A ausencia do parametro preserva compatibilidade com clientes antigos;
# "ALL" mostra a base internacional completa.
def filtros_por_pais(country: Optional[str]):
    if country is None:
        return PAIS, IDIOMA
    if country.strip().upper() in {"ALL", "WORLD", "TODOS"}:
        return None, None
    return country.strip().upper(), None


@app.get("/api/countries")
async def get_countries():
    catalogo = await iptv.carregar()
    return {"countries": catalogo.get("countries", [])}


@app.get("/api/categories")
async def get_categories(country: Optional[str] = Query(None)):
    pais, idioma = filtros_por_pais(country)
    dados = await iptv.filtrar(pais=pais, idioma=idioma, limit=50000)
    canais = dados["channels"]
    abas = []
    for aba in ABAS:
        alvo = set(aba["cats"])
        n = sum(1 for c in canais if alvo & set(c["categories"]))
        if n:
            abas.append({"id": aba["id"], "nome": aba["nome"], "count": n, "cats": aba["cats"]})
    return {"pais": pais, "idioma": idioma, "abas": abas, "total_channels": dados["total"]}


@app.get("/api/aba/{aba_id}")
async def get_aba(aba_id: str, country: Optional[str] = Query(None), limit: int = Query(500, ge=1, le=2000)):
    aba = next((a for a in ABAS if a["id"] == aba_id), None)
    if aba is None:
        raise HTTPException(status_code=404, detail="Aba nao encontrada.")
    pais, idioma = filtros_por_pais(country)
    dados = await iptv.filtrar(pais=pais, idioma=idioma, limit=50000)
    canais = dados["channels"]
    grupos = []
    vistos = set()
    for cat in aba["cats"]:
        selecao = [c for c in canais if cat in c["categories"]]
        if not selecao:
            continue
        vistos.update(c["url"] for c in selecao)
        grupos.append({"id": cat, "nome": CATS_PT.get(cat, cat.title()), "channels": selecao[:limit]})
    return {"id": aba["id"], "nome": aba["nome"], "grupos": grupos, "total": len(vistos)}


destaque_cache: TTLCache = TTLCache(maxsize=64, ttl=30 * 60)


async def _stream_responde(client: httpx.AsyncClient, url: str) -> bool:
    try:
        r = await client.get(url, headers={"User-Agent": USER_AGENT},
                             timeout=httpx.Timeout(7.0, connect=4.0))
        return r.status_code < 400 and "#EXTM3U" in r.text[:400]
    except Exception:
        return False


@app.get("/api/destaques")
async def get_destaques(limit: int = Query(6, ge=1, le=12), country: Optional[str] = Query(None)):
    pais, idioma = filtros_por_pais(country)
    chave = f"destaques:{country or 'default'}:{limit}"
    if chave in destaque_cache:
        return destaque_cache[chave]
    dados = await iptv.filtrar(pais=pais, idioma=idioma, limit=50000)
    canais = dados["channels"]
    ordem = {"2160p": 0, "1440p": 1, "1080p": 2, "720p": 3, "576p": 4, "480p": 5}
    preferidas = ("news", "entertainment", "movies", "series", "sports", "general")
    def nota(c):
        cats = set(c["categories"])
        rel = min((preferidas.index(p) for p in preferidas if p in cats), default=9)
        return (rel, ordem.get((c.get("quality") or "").lower(), 8), c["name"].lower())
    candidatos = sorted(canais, key=nota)[:limit * 6]
    async with httpx.AsyncClient(follow_redirects=True) as client:
        vivos = await asyncio.gather(*(_stream_responde(client, c["url"]) for c in candidatos))
    aprovados = [c for c, ok in zip(candidatos, vivos) if ok][:limit] or candidatos[:limit]
    saida = {"destaques": aprovados, "testados": len(candidatos)}
    destaque_cache[chave] = saida
    return saida


@app.get("/api/channels")
async def get_channels(
    category: Optional[str] = Query(None),
    country: Optional[str] = Query(None),
    limit: int = Query(60, ge=1, le=500),
    offset: int = Query(0, ge=0),
):
    pais, idioma = filtros_por_pais(country)
    return await iptv.filtrar(categoria=category, pais=pais, idioma=idioma, limit=limit, offset=offset)


@app.get("/api/search")
async def search_channels(
    q: str = Query(..., min_length=2),
    country: Optional[str] = Query(None),
    limit: int = Query(120, ge=1, le=500),
):
    pais, idioma = filtros_por_pais(country)
    return await iptv.filtrar(busca=q, pais=pais, idioma=idioma, limit=limit)@app.post("/api/refresh")
async def refresh_cache():
    iptv._cache.pop("catalogo", None)
    iptv.limpar_cache_disco()
    logo_cache.clear()
    cat = await iptv.carregar()
    return {"status": "ok", "total_channels": cat["total"]}


# ---------------------------------------------------------------------------
# Logos - sempre renderiza alguma coisa
# ---------------------------------------------------------------------------
# Estrategia em tres camadas:
#   1. tenta cada logo cadastrado para o canal (o iptv-org tem varios por canal)
#   2. se todos falharem, gera um monograma SVG com as iniciais do canal
# O frontend recebe UMA url e nunca precisa lidar com erro de imagem.

logo_cache: TTLCache = TTLCache(maxsize=6000, ttl=7 * 24 * 60 * 60)

_PALETA = [
    ("#7f1d1d", "#ef4444"), ("#7c2d12", "#f97316"), ("#713f12", "#eab308"),
    ("#14532d", "#22c55e"), ("#134e4a", "#14b8a6"), ("#0c4a6e", "#0ea5e9"),
    ("#1e3a8a", "#3b82f6"), ("#312e81", "#6366f1"), ("#4c1d95", "#a855f7"),
    ("#831843", "#ec4899"), ("#3f3f46", "#a1a1aa"),
]


def _iniciais(nome: str) -> str:
    limpo = re.sub(r"[\(\[].*?[\)\]]", " ", nome)          # tira (1080p), [Geo-blocked]
    limpo = re.sub(r"[^0-9A-Za-zÀ-ÿ ]+", " ", limpo)
    partes = [p for p in limpo.split() if p]
    if not partes:
        return "TV"
    if len(partes) == 1:
        return partes[0][:2].upper()
    return (partes[0][0] + partes[1][0]).upper()


def monograma(nome: str) -> bytes:
    """SVG deterministico: mesmo canal, sempre a mesma cor."""
    txt = _iniciais(nome)
    h = int(hashlib.md5(nome.encode("utf-8")).hexdigest()[:8], 16)
    escuro, claro = _PALETA[h % len(_PALETA)]
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" width="320" height="200">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="{escuro}"/><stop offset="100%" stop-color="{claro}"/>
  </linearGradient></defs>
  <rect width="320" height="200" fill="url(#g)"/>
  <text x="160" y="100" fill="#ffffff" fill-opacity="0.92" font-size="76"
        font-family="Helvetica,Arial,sans-serif" font-weight="700"
        text-anchor="middle" dominant-baseline="central">{txt}</text>
</svg>"""
    return svg.encode("utf-8")


# Um cliente unico e reaproveitado para TODOS os logos. Abrir um
# httpx.AsyncClient por requisicao (como estava antes) refaz o handshake TLS
# a cada imagem: com ~80 logos na tela isso derrubava a taxa de renderizacao.
_logo_client: Optional[httpx.AsyncClient] = None


def _cliente_logo() -> httpx.AsyncClient:
    global _logo_client
    if _logo_client is None or _logo_client.is_closed:
        _logo_client = httpx.AsyncClient(
            timeout=httpx.Timeout(10.0, connect=6.0),
            follow_redirects=True,
            limits=httpx.Limits(max_connections=80, max_keepalive_connections=40),
            headers={"User-Agent": USER_AGENT},
        )
    return _logo_client


# (o fechamento do cliente de logos vive no lifespan, no topo do arquivo)


async def _tentar_baixar(client: httpx.AsyncClient, url: str) -> Optional[tuple]:
    try:
        resp = await client.get(url)
        if resp.status_code >= 400 or not resp.content:
            return None
        tipo = resp.headers.get("content-type", "").split(";")[0].strip().lower()
        if not tipo.startswith("image/"):
            return None
        return resp.content, tipo
    except Exception:
        return None


@app.get("/api/logo")
async def proxy_logo(
    ch: str = Query("", description="id do canal no iptv-org"),
    nome: str = Query("", description="nome do canal, usado no monograma"),
    url: str = Query("", description="url direta (usado pelas capas do Archive)"),
):
    chave = f"{ch}|{url}|{nome}"
    if chave in logo_cache:
        corpo, tipo = logo_cache[chave]
        return Response(content=corpo, media_type=tipo,
                        headers={"Cache-Control": "public, max-age=604800"})

    candidatos: List[str] = []
    if url:
        candidatos = [url]
    elif ch:
        candidatos = await iptv.logos_do_canal(ch)

    resultado = None
    if candidatos:
        client = _cliente_logo()
        for candidato in candidatos[:3]:  # 3 tentativas bastam; o resto e cauda longa
            resultado = await _tentar_baixar(client, candidato)
            if resultado:
                break

    if resultado is None:
        resultado = (monograma(nome or ch or "TV"), "image/svg+xml")

    logo_cache[chave] = resultado
    corpo, tipo = resultado
    return Response(content=corpo, media_type=tipo,
                    headers={"Cache-Control": "public, max-age=604800"})


# ---------------------------------------------------------------------------
# Proxy de stream HLS
# ---------------------------------------------------------------------------

_URI_ATTR_RE = re.compile(r'URI="([^"]+)"')


def _proxied(u: str) -> str:
    return f"/api/stream?url={quote(u, safe='')}"


def rewrite_manifest(texto: str, base_url: str) -> str:
    """Reescreve o manifesto HLS para que variantes, chaves e segmentos
    tambem passem pelo proxy (senao o navegador tenta acessar direto e
    esbarra em CORS)."""
    saida: List[str] = []

    for raw_line in texto.splitlines():
        line = raw_line.strip()

        if not line:
            saida.append(raw_line)
            continue

        if line.startswith("#"):
            def _sub(match: "re.Match[str]") -> str:
                absoluta = urljoin(base_url, match.group(1))
                return f'URI="{_proxied(absoluta)}"'

            saida.append(_URI_ATTR_RE.sub(_sub, line))
            continue

        saida.append(_proxied(urljoin(base_url, line)))

    return "\n".join(saida) + "\n"


def _url_publica(url: str) -> bool:
    """Aceita somente origens públicas no proxy; bloqueia SSRF local."""
    try:
        parte = urlparse(url)
        if parte.scheme not in {"http", "https"} or not parte.hostname:
            return False
        host = parte.hostname.lower().rstrip(".")
        if host in {"localhost", "localhost.localdomain", "metadata.google.internal"} or host.endswith(".local"):
            return False

        enderecos = []
        try:
            enderecos.append(ipaddress.ip_address(host))
        except ValueError:
            for info in socket.getaddrinfo(host, parte.port or (443 if parte.scheme == "https" else 80), type=socket.SOCK_STREAM):
                enderecos.append(ipaddress.ip_address(info[4][0]))
        return bool(enderecos) and all(endereco.is_global for endereco in enderecos)
    except (OSError, ValueError, UnicodeError):
        return False


@app.get("/api/stream")
async def proxy_stream(request: Request, url: str = Query(...)):
    if not _url_publica(url):
        raise HTTPException(status_code=400, detail="A origem do stream precisa ser uma URL publica.")

    headers = {"User-Agent": USER_AGENT, "Accept": "*/*"}
    intervalo = request.headers.get("range")
    if intervalo:
        headers["Range"] = intervalo

    client = httpx.AsyncClient(timeout=httpx.Timeout(30.0, read=None), follow_redirects=True)

    try:
        req = client.build_request("GET", url, headers=headers)
        upstream = await client.send(req, stream=True)
    except httpx.HTTPError as exc:
        await client.aclose()
        raise HTTPException(status_code=502, detail=f"Falha ao acessar o stream: {exc}")

    if upstream.status_code >= 400:
        status = upstream.status_code
        await upstream.aclose()
        await client.aclose()
        raise HTTPException(status_code=502, detail=f"O servidor do canal respondeu {status}.")

    content_type = upstream.headers.get("content-type", "").lower()
    final_url = str(upstream.url)
    eh_manifesto = (
        "mpegurl" in content_type
        or final_url.split("?")[0].lower().endswith((".m3u8", ".m3u"))
    )

    if eh_manifesto:
        corpo = await upstream.aread()
        await upstream.aclose()
        await client.aclose()
        texto = corpo.decode("utf-8", errors="ignore")
        if "#EXTM3U" not in texto:
            raise HTTPException(status_code=502, detail="Resposta nao e um manifesto HLS valido.")
        return Response(
            content=rewrite_manifest(texto, final_url),
            media_type="application/vnd.apple.mpegurl",
            headers={"Cache-Control": "no-cache"},
        )

    async def gerar():
        try:
            async for chunk in upstream.aiter_raw():
                yield chunk
        finally:
            await upstream.aclose()
            await client.aclose()

    repassar: Dict[str, str] = {}
    for h in ("content-length", "content-range", "accept-ranges"):
        if h in upstream.headers:
            repassar[h] = upstream.headers[h]
    repassar["Cache-Control"] = "no-cache"

    return StreamingResponse(
        gerar(),
        status_code=upstream.status_code,
        media_type=content_type or "application/octet-stream",
        headers=repassar,
    )


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "cached": "catalogo" in iptv._cache,
        "disk_cache": iptv.cache_em_disco(),
        "tv_ready": True,
    }


# ---------------------------------------------------------------------------
# Frontend compilado (modo "producao" / pendrive)
# ---------------------------------------------------------------------------
# Se existir frontend/dist, o proprio FastAPI serve a interface. Assim o
# projeto roda com UM processo so, sem precisar do Node em cada uso.
# Este bloco fica no fim de proposito: as rotas /api tem prioridade.

_DIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "frontend", "dist")

if os.path.isdir(_DIST):
    from fastapi.staticfiles import StaticFiles

    app.mount("/", StaticFiles(directory=_DIST, html=True), name="frontend")


# ---------------------------------------------------------------------------
# Permite subir o servidor com "python main.py", sem decorar o comando do
# uvicorn. E o jeito que a maioria das pessoas tenta primeiro.
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    import socket

    import uvicorn

    porta = int(os.getenv("PORTA", "8000"))

    def ip_local() -> str:
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
            s.close()
            return ip
        except Exception:
            return ""

    ip = ip_local()
    print()
    print("  MenininhaFlix")
    print("  " + "-" * 40)
    print(f"  Neste computador:  http://localhost:{porta}")
    if ip:
        print(f"  Na TV ou celular:  http://{ip}:{porta}")
    print("  Para parar: Ctrl+C")
    print()

    uvicorn.run(app, host="0.0.0.0", port=porta, log_level="info")

