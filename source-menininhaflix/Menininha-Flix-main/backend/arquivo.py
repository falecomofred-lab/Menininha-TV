"""Catálogo remoto de clássicos com direitos explicitamente indicados.

Esta fonte não tenta substituir um catálogo comercial. Cada item só entra quando
os metadados do Internet Archive trazem uma indicação reconhecível de domínio
público ou Creative Commons. O item continua sendo remoto e pode sair do ar;
por isso a interface o apresenta como "Clássicos" e não como filmes atuais.
"""

import asyncio
import html
import re
from typing import Any, Dict, List, Optional
from urllib.parse import quote

import httpx
from cachetools import TTLCache
from fastapi import APIRouter, Query

router = APIRouter(prefix="/api/classicos", tags=["classicos"])

BUSCA = "https://archive.org/advancedsearch.php"
METADADOS = "https://archive.org/metadata/{identificador}"
COLECOES = ("feature_films", "silent_films", "classic_tv")
_CACHE: TTLCache = TTLCache(maxsize=8, ttl=6 * 60 * 60)


def _texto_direitos(item: Dict[str, Any]) -> str:
    return " ".join(
        str(item.get(campo) or "")
        for campo in ("rights", "licenseurl", "license", "description")
    ).strip()


def _direitos_explicitos(item: Dict[str, Any]) -> bool:
    texto = _texto_direitos(item).lower()
    marcas = (
        "public domain",
        "domínio público",
        "dominio publico",
        "creativecommons.org",
        "creative commons",
        "cc0",
    )
    return any(marca in texto for marca in marcas)


def _limpar_html(texto: str) -> str:
    sem_tags = re.sub(r"<[^>]+>", " ", texto or "")
    return html.unescape(re.sub(r"\s+", " ", sem_tags)).strip()


def _ano(item: Dict[str, Any]) -> Optional[int]:
    bruto = str(item.get("year") or item.get("date") or "")
    encontrado = re.search(r"\b(18\d{2}|19\d{2}|20\d{2})\b", bruto)
    return int(encontrado.group(1)) if encontrado else None


async def _buscar_colecao(client: httpx.AsyncClient, colecao: str, termo: str) -> List[Dict[str, Any]]:
    consulta = f"collection:{colecao} AND mediatype:movies AND licenseurl:*"
    parametros = [
        ("q", consulta),
        ("fl[]", "identifier"),
        ("fl[]", "title"),
        ("fl[]", "description"),
        ("fl[]", "date"),
        ("fl[]", "year"),
        ("fl[]", "rights"),
        ("fl[]", "licenseurl"),
        ("rows", "24"),
        ("page", "1"),
        ("output", "json"),
        ("sort[]", "downloads desc"),
    ]
    if termo:
        parametros[0] = ("q", f"{consulta} AND title:({termo})")
    resposta = await client.get(BUSCA, params=parametros)
    resposta.raise_for_status()
    docs = resposta.json().get("response", {}).get("docs", [])
    return [doc for doc in docs if doc.get("identifier") and _direitos_explicitos(doc)]


async def _montar_item(client: httpx.AsyncClient, doc: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    identificador = str(doc["identifier"])
    try:
        resposta = await client.get(METADADOS.format(identificador=quote(identificador, safe="")))
        resposta.raise_for_status()
        meta = resposta.json()
    except (httpx.HTTPError, ValueError):
        return None

    if not _direitos_explicitos({**doc, **(meta.get("metadata") or {})}):
        return None

    arquivos = []
    for arquivo in meta.get("files") or []:
        nome = str(arquivo.get("name") or "")
        formato = str(arquivo.get("format") or "").lower()
        if not nome.lower().endswith((".mp4", ".m4v", ".webm")):
            continue
        if "thumb" in nome.lower() or "sample" in nome.lower():
            continue
        if formato and not any(p in formato for p in ("mpeg4", "mp4", "webm", "h.264")):
            continue
        arquivos.append(arquivo)

    if not arquivos:
        return None
    arquivos.sort(key=lambda f: int(f.get("size") or 0))
    escolhido = arquivos[0]
    nome_arquivo = str(escolhido.get("name"))
    metadados = {**doc, **(meta.get("metadata") or {})}
    titulo = _limpar_html(str(metadados.get("title") or identificador))
    direitos = _limpar_html(_texto_direitos(metadados))
    return {
        "id": identificador,
        "titulo": titulo,
        "ano": _ano(metadados),
        "descricao": _limpar_html(str(metadados.get("description") or ""))[:900],
        "capa": f"https://archive.org/services/img/{quote(identificador, safe='')}?cnt=1",
        "url": f"https://archive.org/download/{quote(identificador, safe='')}/{quote(nome_arquivo, safe='/')}",
        "tamanho": int(escolhido.get("size") or 0),
        "direitos": direitos[:500],
        "fonte": f"https://archive.org/details/{quote(identificador, safe='')}",
        "mediaType": "video",
        "classico": True,
    }


@router.get("")
async def classicos(
    q: Optional[str] = Query(None, max_length=80),
    limit: int = Query(24, ge=1, le=48),
):
    termo = re.sub(r"[^\w\sÀ-ÿ-]", " ", (q or "").strip())[:80].strip()
    chave = f"{termo.lower()}:{limit}"
    if chave in _CACHE:
        return _CACHE[chave]

    try:
        async with httpx.AsyncClient(timeout=35.0, follow_redirects=True) as client:
            colecoes = await asyncio.gather(
                *(_buscar_colecao(client, colecao, termo) for colecao in COLECOES),
                return_exceptions=True,
            )
            documentos: Dict[str, Dict[str, Any]] = {}
            for resultado in colecoes:
                if isinstance(resultado, Exception):
                    continue
                for doc in resultado:
                    documentos.setdefault(doc["identifier"], doc)
            itens = await asyncio.gather(
                *(_montar_item(client, doc) for doc in list(documentos.values())[: limit * 2]),
                return_exceptions=True,
            )
    except httpx.HTTPError:
        return {"itens": [], "total": 0, "offline": True, "aviso": "Fonte remota indisponível."}

    validos = [item for item in itens if isinstance(item, dict)]
    resposta = {
        "itens": validos[:limit],
        "total": len(validos[:limit]),
        "offline": False,
        "aviso": "Clássicos com licença indicada nos metadados; não é um catálogo comercial.",
    }
    _CACHE[chave] = resposta
    return resposta
