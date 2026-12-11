"""
MenininhaFlix - fonte de canais ao vivo.

Usa a API JSON publica do iptv-org em vez do arquivo index.m3u. Vantagens:

  - 41 mil canais com metadados estruturados (pais, idioma, site, categorias)
  - 43 mil logos, VARIOS por canal -> da para tentar o proximo quando um falha
  - 30 categorias curadas em vez de 175 group-titles bagunçados
  - flag is_nsfw e blocklist de DMCA -> filtragem confiavel, nao por palavra
  - bandeiras e nomes de 250 paises

Docs: https://github.com/iptv-org/api
"""

import asyncio
import hashlib
import json
import os
import time
import unicodedata
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from cachetools import TTLCache
from dotenv import load_dotenv

load_dotenv()

API = "https://iptv-org.github.io/api"
# feeds.json e o unico lugar que traz o IDIOMA de cada canal. Sem ele o app
# so consegue filtrar por pais - e ai perde os canais em portugues que sao
# distribuidos por CDN estrangeiro (Pluto TV Brasil, Samsung TV Plus etc.).
ARQUIVOS = ("channels", "streams", "logos", "categories", "countries", "blocklist", "feeds")

UA = "MenininhaFlix/1.2"

_CACHE_TTL = max(300, int(os.getenv("CACHE_TTL", "43200")))
_CACHE_FILE = Path(
    os.getenv("CATALOGO_CACHE", str(Path(__file__).resolve().parent / "dados" / "catalogo.json"))
)
_cache: TTLCache = TTLCache(maxsize=2, ttl=_CACHE_TTL)
_lock = asyncio.Lock()


def _ler_cache_disco(aceitar_expirado: bool = False) -> Optional[Dict[str, Any]]:
    """Lê o último catálogo salvo sem impedir o app de funcionar offline."""
    try:
        idade = time.time() - _CACHE_FILE.stat().st_mtime
        if not aceitar_expirado and idade > _CACHE_TTL:
            return None
        bruto = json.loads(_CACHE_FILE.read_text(encoding="utf-8"))
        dados = bruto.get("catalogo") if isinstance(bruto, dict) else None
        return dados if isinstance(dados, dict) and "channels" in dados else None
    except (OSError, ValueError, TypeError):
        return None


def _salvar_cache_disco(catalogo: Dict[str, Any]) -> None:
    """Grava atomicamente: queda durante a escrita não corrompe o catálogo."""
    try:
        _CACHE_FILE.parent.mkdir(parents=True, exist_ok=True)
        temporario = _CACHE_FILE.with_suffix(".tmp")
        temporario.write_text(
            json.dumps({"version": 1, "saved_at": int(time.time()), "catalogo": catalogo}, ensure_ascii=False),
            encoding="utf-8",
        )
        temporario.replace(_CACHE_FILE)
    except OSError:
        # Pendrive ou pasta protegida: a memória continua sendo suficiente.
        pass


def cache_em_disco() -> bool:
    try:
        return _CACHE_FILE.is_file()
    except OSError:
        return False


def limpar_cache_disco() -> None:
    try:
        _CACHE_FILE.unlink(missing_ok=True)
    except OSError:
        pass


async def _baixar(client: httpx.AsyncClient, nome: str) -> Any:
    resp = await client.get(f"{API}/{nome}.json")
    resp.raise_for_status()
    return resp.json()


async def carregar() -> Dict[str, Any]:
    """Baixa e monta o catalogo. Protegido por lock para nao baixar 6 arquivos
    varias vezes se chegarem requisicoes simultaneas com o cache frio."""
    if "catalogo" in _cache:
        return _cache["catalogo"]

    salvo = _ler_cache_disco()
    if salvo is not None:
        _cache["catalogo"] = salvo
        return salvo

    async with _lock:
        if "catalogo" in _cache:  # outra requisicao ja montou enquanto esperavamos
            return _cache["catalogo"]

        try:
            async with httpx.AsyncClient(
                timeout=120.0, follow_redirects=True, headers={"User-Agent": UA}
            ) as client:
                partes = await asyncio.gather(*(_baixar(client, n) for n in ARQUIVOS))

            dados = dict(zip(ARQUIVOS, partes))
            catalogo = _montar(dados)
            _salvar_cache_disco(catalogo)
            _cache["catalogo"] = catalogo
            return catalogo
        except Exception:
            # Se a internet caiu depois de uma primeira execução, não deixar a
            # TV sem catálogo. O usuário verá a última versão conhecida.
            antigo = _ler_cache_disco(aceitar_expirado=True)
            if antigo is not None:
                _cache["catalogo"] = antigo
                return antigo
            raise


def _montar(d: Dict[str, Any]) -> Dict[str, Any]:
    # idioma por canal, tirado dos feeds
    idiomas_por_canal: Dict[str, set] = {}
    for f in d.get("feeds") or []:
        ch = f.get("channel")
        if not ch:
            continue
        idiomas_por_canal.setdefault(ch, set()).update(f.get("languages") or [])

    canais_raw: List[Dict] = d["channels"]
    streams_raw: List[Dict] = d["streams"]
    logos_raw: List[Dict] = d["logos"]
    categorias_raw: List[Dict] = d["categories"]
    paises_raw: List[Dict] = d["countries"]
    blocklist: List[Dict] = d["blocklist"]

    bloqueados = {b["channel"] for b in blocklist}
    paises = {p["code"]: p for p in paises_raw}
    nomes_cat = {c["id"]: c["name"] for c in categorias_raw}

    # logos por canal, melhores primeiro: em uso, depois maior area
    logos_por_canal: Dict[str, List[str]] = {}
    for lg in logos_raw:
        ch = lg.get("channel")
        url = lg.get("url")
        if not ch or not url:
            continue
        area = (lg.get("width") or 0) * (lg.get("height") or 0)
        logos_por_canal.setdefault(ch, []).append((0 if lg.get("in_use") else 1, -area, url))

    for ch, lista in logos_por_canal.items():
        lista.sort()
        logos_por_canal[ch] = [u for _, _, u in lista]

    canais = {c["id"]: c for c in canais_raw}

    # um mesmo canal costuma ter varios streams (qualidades/servidores
    # diferentes). Ficamos com o melhor de cada canal para nao repetir card.
    ordem_qualidade = {"2160p": 5, "1440p": 4, "1080p": 3, "720p": 2, "576p": 1, "480p": 0}

    melhor_por_canal: Dict[str, Dict] = {}
    sem_canal: List[Dict] = []
    urls_vistas = set()

    for s in streams_raw:
        if not s.get("url") or s["url"] in urls_vistas:
            continue
        urls_vistas.add(s["url"])
        ch = s.get("channel")
        if not ch:
            sem_canal.append(s)
            continue
        pontos = ordem_qualidade.get((s.get("quality") or "").lower(), -1)
        atual = melhor_por_canal.get(ch)
        if atual is None or pontos > ordem_qualidade.get((atual.get("quality") or "").lower(), -1):
            melhor_por_canal[ch] = s

    catalogo: List[Dict[str, Any]] = []

    for s in list(melhor_por_canal.values()) + sem_canal:
        url = s["url"]
        ch_id = s.get("channel")
        canal = canais.get(ch_id) if ch_id else None

        # filtros de seguranca: NSFW declarado, categoria XXX e blocklist DMCA
        if canal:
            if canal.get("is_nsfw"):
                continue
            if "xxx" in (canal.get("categories") or []):
                continue
            if ch_id in bloqueados:
                continue

        nome = (canal or {}).get("name") or s.get("title") or "Sem nome"
        cats = (canal or {}).get("categories") or []
        pais_code = (canal or {}).get("country") or ""
        pais = paises.get(pais_code, {})

        catalogo.append(
            {
                "id": ch_id or "",
                "name": nome,
                "url": url,
                "quality": s.get("quality") or "",
                "categories": cats or ["outros"],
                "country": pais_code,
                "country_name": pais.get("name", ""),
                "flag": pais.get("flag", ""),
                "website": (canal or {}).get("website") or "",
                "languages": sorted(idiomas_por_canal.get(ch_id or "", ())),
                # o frontend recebe UMA url que sempre renderiza (ver /api/logo)
                "logo": f"/api/logo?ch={ch_id}&nome={_q(nome)}"
                if ch_id
                else f"/api/logo?nome={_q(nome)}",
            }
        )

    # contagem por categoria
    contagem: Dict[str, int] = {}
    for c in catalogo:
        for cat in c["categories"]:
            contagem[cat] = contagem.get(cat, 0) + 1

    categorias = [
        {"id": cid, "name": nomes_cat.get(cid, cid.title()), "count": n}
        for cid, n in contagem.items()
        if cid != "xxx"
    ]
    categorias.sort(key=lambda c: (c["id"] == "outros", -c["count"], c["name"].lower()))

    # paises com mais canais, para as fileiras por pais
    cont_pais: Dict[str, int] = {}
    for c in catalogo:
        if c["country"]:
            cont_pais[c["country"]] = cont_pais.get(c["country"], 0) + 1
    top_paises = [
        {
            "code": code,
            "name": paises.get(code, {}).get("name", code),
            "flag": paises.get(code, {}).get("flag", ""),
            "count": n,
        }
        for code, n in sorted(cont_pais.items(), key=lambda kv: -kv[1])
    ]

    return {
        "channels": catalogo,
        "categories": categorias,
        "countries": top_paises,
        "logos_por_canal": logos_por_canal,
        "total": len(catalogo),
    }


def _q(texto: str) -> str:
    from urllib.parse import quote

    return quote(texto, safe="")


def _normalizar_busca(texto: str) -> str:
    base = unicodedata.normalize("NFKD", texto)
    return "".join(c for c in base if not unicodedata.combining(c)).lower().strip()


async def logos_do_canal(ch_id: str) -> List[str]:
    cat = await carregar()
    return cat["logos_por_canal"].get(ch_id, [])


def _ordem_estavel(url: str, semente: str) -> str:
    """Embaralhamento deterministico: a mesma fileira sempre vem na mesma
    ordem, mas fileiras diferentes nao comecam todas pelos mesmos canais
    (em ordem alfabetica, 'General', 'Religious' e 'United States' abriam
    todas com os mesmos 3ABN)."""
    return hashlib.md5(f"{semente}|{url}".encode("utf-8")).hexdigest()


async def filtrar(
    categoria: Optional[str] = None,
    pais: Optional[str] = None,
    idioma: Optional[str] = None,
    busca: Optional[str] = None,
    limit: int = 60,
    offset: int = 0,
) -> Dict[str, Any]:
    """Filtra o catalogo.

    `pais` e `idioma` sao somados com OU: passar pais="BR" e idioma="por"
    devolve os canais do Brasil MAIS os canais em portugues de qualquer pais.
    """
    cat = await carregar()
    itens = cat["channels"]

    if categoria:
        itens = [c for c in itens if categoria in c["categories"]]

    if pais and idioma:
        alvo_p, alvo_i = pais.upper(), idioma.lower()
        itens = [
            c for c in itens
            if c["country"].upper() == alvo_p or alvo_i in c.get("languages", [])
        ]
        pais = None
    elif idioma:
        alvo_i = idioma.lower()
        itens = [c for c in itens if alvo_i in c.get("languages", [])]

    if pais:
        alvo = pais.upper()
        itens = [c for c in itens if c["country"] == alvo]
    if busca:
        # na busca o usuario espera ordem alfabetica, nao embaralhada
        termo = _normalizar_busca(busca)
        itens = sorted(
            (c for c in itens if termo in _normalizar_busca(c["name"])),
            key=lambda c: c["name"].lower(),
        )
    else:
        semente = categoria or pais or "todos"
        itens = sorted(itens, key=lambda c: _ordem_estavel(c["url"], semente))

    return {"channels": itens[offset : offset + limit], "total": len(itens)}
