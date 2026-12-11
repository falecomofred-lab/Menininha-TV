"""
MenininhaFlix - capas, sinopses e notas para a aba "Meus Filmes".

Um arquivo chamado "O.Auto.da.Compadecida.2000.1080p.x264.mp4" nao tem capa
nem sinopse dentro dele. Quem tem isso e o TMDB (themoviedb.org), o mesmo
banco que o Jellyfin, o Plex e o Kodi usam.

Duas decisoes que importam:

1. E OPCIONAL. Sem chave de API, a aba continua funcionando exatamente como
   antes - so sem capa. Nada quebra. A chave e gratuita e sai na hora em
   https://www.themoviedb.org/settings/api

2. A capa e BAIXADA para o disco, nao apenas linkada. Depois da primeira
   busca o acervo funciona sem internet - que e o ponto do projeto rodar de
   pendrive numa TV. Linkar a imagem do TMDB deixaria a tela vazia offline.

O que fica salvo (em backend/dados/):
    capas.json          -> titulo -> {tmdb_id, sinopse, nota, ano, arquivo}
    capas/<id>.jpg      -> a imagem em si

Fonte: https://developer.themoviedb.org/reference/search-movie
"""

import asyncio
import json
import os
import re
import unicodedata
from typing import Any, Dict, List, Optional

import httpx

PASTA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "dados")
PASTA_IMG = os.path.join(PASTA, "capas")
ARQUIVO = os.path.join(PASTA, "capas.json")

BASE = "https://api.themoviedb.org/3"
IMG = "https://image.tmdb.org/t/p/w780"

_memoria: Optional[Dict[str, Any]] = None


def tem_chave() -> bool:
    return bool(os.getenv("TMDB_API_KEY", "").strip())


def _chave() -> str:
    return os.getenv("TMDB_API_KEY", "").strip()


# ---------------------------------------------------------------------------
# Armazenamento
# ---------------------------------------------------------------------------
def _carregar() -> Dict[str, Any]:
    global _memoria
    if _memoria is None:
        try:
            with open(ARQUIVO, encoding="utf-8") as f:
                _memoria = json.load(f)
        except (OSError, ValueError):
            _memoria = {}
    return _memoria


def _salvar() -> None:
    try:
        os.makedirs(PASTA, exist_ok=True)
        with open(ARQUIVO, "w", encoding="utf-8") as f:
            json.dump(_carregar(), f, ensure_ascii=False, indent=1)
    except OSError:
        pass


def normalizar(titulo: str) -> str:
    """Chave estavel: sem acento, sem pontuacao, minusculo.

    'Cidade de Deus' e 'cidade de deus' tem que cair no mesmo registro, senao
    a busca se repete a cada varredura e gasta requisicao a toa.
    """
    t = unicodedata.normalize("NFKD", titulo)
    t = "".join(c for c in t if not unicodedata.combining(c))
    t = re.sub(r"[^a-z0-9 ]+", " ", t.lower())
    return re.sub(r"\s+", " ", t).strip()


def chave_de(titulo: str, ano: Optional[int], serie: bool) -> str:
    return f"{'tv' if serie else 'movie'}:{normalizar(titulo)}:{ano or ''}"


def buscar_local(titulo: str, ano: Optional[int], serie: bool) -> Optional[Dict[str, Any]]:
    """Le do cache. Nao acessa a rede - e chamada durante a varredura."""
    dados = _carregar()
    reg = dados.get(chave_de(titulo, ano, serie))
    if reg is None:
        # O ano no nome do arquivo erra com frequencia (ano de lancamento no
        # Brasil, ano do rip...). Se existe UM registro para este titulo com
        # outro ano, ele serve. Se existe mais de um, nao da para adivinhar.
        prefixo = f"{'tv' if serie else 'movie'}:{normalizar(titulo)}:"
        iguais = [v for k, v in dados.items() if k.startswith(prefixo)]
        if len(iguais) == 1:
            reg = iguais[0]
    if not reg or reg.get("vazio"):
        return None
    arq = reg.get("arquivo")
    if arq and not os.path.isfile(os.path.join(PASTA_IMG, arq)):
        arq = None
    return {
        "sinopse": reg.get("sinopse") or "",
        "nota": reg.get("nota"),
        "ano_tmdb": reg.get("ano"),
        "tmdb_id": reg.get("tmdb_id"),
        "capa_tmdb": f"/api/midia/capa-tmdb/{arq}" if arq else None,
    }


def caminho_imagem(arquivo: str) -> Optional[str]:
    """Usado pela rota que serve a imagem. Barra qualquer coisa que nao seja
    um nome de arquivo simples - sem isso, '../../algo' viraria leitura livre
    do disco."""
    if not re.fullmatch(r"[A-Za-z0-9_.-]{1,64}", arquivo or ""):
        return None
    caminho = os.path.join(PASTA_IMG, arquivo)
    return caminho if os.path.isfile(caminho) else None


# ---------------------------------------------------------------------------
# Busca no TMDB
# ---------------------------------------------------------------------------
async def _procurar(cliente: httpx.AsyncClient, titulo: str, ano: Optional[int],
                    serie: bool) -> Optional[Dict[str, Any]]:
    caminho = "/search/tv" if serie else "/search/movie"
    params = {"api_key": _chave(), "query": titulo, "language": "pt-BR",
              "include_adult": "false"}
    if ano and not serie:
        params["year"] = str(ano)

    try:
        r = await cliente.get(BASE + caminho, params=params)
        if r.status_code == 401:
            raise PermissionError("Chave TMDB invalida.")
        r.raise_for_status()
        itens = r.json().get("results") or []
    except PermissionError:
        raise
    except Exception:
        return None

    # com ano e sem resultado, tenta de novo sem o ano antes de desistir
    if not itens and ano and not serie:
        params.pop("year", None)
        try:
            r = await cliente.get(BASE + caminho, params=params)
            itens = r.json().get("results") or []
        except Exception:
            return None
    if not itens:
        return None

    alvo = normalizar(titulo)
    def pontos(it):
        nome = normalizar(it.get("title") or it.get("name") or "")
        exato = 2 if nome == alvo else (1 if alvo in nome or nome in alvo else 0)
        return (exato, it.get("popularity") or 0)

    melhor = max(itens, key=pontos)
    lancamento = (melhor.get("release_date") or melhor.get("first_air_date") or "")[:4]
    return {
        "tmdb_id": melhor.get("id"),
        "sinopse": (melhor.get("overview") or "").strip(),
        "nota": round(melhor.get("vote_average") or 0, 1) or None,
        "ano": int(lancamento) if lancamento.isdigit() else None,
        "poster": melhor.get("poster_path"),
    }


async def _baixar_capa(cliente: httpx.AsyncClient, poster: str, nome: str) -> Optional[str]:
    try:
        r = await cliente.get(IMG + poster)
        r.raise_for_status()
        os.makedirs(PASTA_IMG, exist_ok=True)
        destino = os.path.join(PASTA_IMG, nome)
        with open(destino, "wb") as f:
            f.write(r.content)
        return nome
    except Exception:
        return None


async def enriquecer(itens: List[Dict[str, Any]]) -> Dict[str, Any]:
    """itens: [{'titulo':..., 'ano':..., 'serie': bool}].

    Busca so o que ainda nao esta no cache. Registra tambem os que NAO foram
    encontrados (`vazio`), senao toda nova varredura repetiria a mesma busca
    fracassada para sempre.
    """
    if not tem_chave():
        return {"ok": False, "motivo": "sem_chave", "encontrados": 0, "buscados": 0}

    dados = _carregar()
    pendentes = []
    vistos = set()
    for it in itens:
        k = chave_de(it["titulo"], it.get("ano"), it.get("serie", False))
        if k in dados or k in vistos:
            continue
        vistos.add(k)
        pendentes.append((k, it))

    if not pendentes:
        return {"ok": True, "buscados": 0, "encontrados": 0, "total_cache": len(dados)}

    encontrados = 0
    limite = asyncio.Semaphore(6)   # TMDB nao gosta de rajada; 6 e conservador

    async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as cliente:
        async def um(k, it):
            nonlocal encontrados
            async with limite:
                achado = await _procurar(cliente, it["titulo"], it.get("ano"),
                                         it.get("serie", False))
                if not achado:
                    dados[k] = {"vazio": True}
                    return
                arquivo = None
                if achado.get("poster"):
                    tipo = "tv" if it.get("serie") else "mv"
                    arquivo = await _baixar_capa(
                        cliente, achado["poster"], f"{tipo}{achado['tmdb_id']}.jpg"
                    )
                dados[k] = {
                    "tmdb_id": achado["tmdb_id"],
                    "sinopse": achado["sinopse"],
                    "nota": achado["nota"],
                    "ano": achado["ano"],
                    "arquivo": arquivo,
                }
                encontrados += 1

        try:
            await asyncio.gather(*(um(k, it) for k, it in pendentes))
        except PermissionError:
            return {"ok": False, "motivo": "chave_invalida", "encontrados": encontrados,
                    "buscados": len(pendentes)}

    _salvar()
    return {"ok": True, "buscados": len(pendentes), "encontrados": encontrados,
            "total_cache": len(dados)}
