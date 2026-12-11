"""
MenininhaFlix - canais brasileiros do Pluto TV.

Por que esta fonte importa mais que a lista M3U comum:

  - 175 canais BR ja agrupados em portugues (Filmes, Series, Anime, Infantil,
    Novelas, Nickelodeon, South Park, Jornada nas Estrelas...)
  - cada canal traz `art`: uma arte 1000x562 de verdade, nao so o logo. E o
    que permite um card no estilo Netflix em vez de quadradinho com logo.
  - cada canal traz `programs`: a grade de programacao com horario. Da para
    mostrar "no ar agora" e "a seguir" sem inventar nada.
  - descricao em portugues escrita pelo proprio canal.

Fonte do catalogo: i.mjh.nz (Matt Huisman), que consolida o Pluto por regiao.
O video sai do proprio Pluto pelo redirecionador jmp2.uk/plu-{id}.m3u8.

IMPORTANTE: o catalogo VOD do Pluto e bloqueado para players de terceiros
(testado: devolve um cartao preto no lugar do filme). Os canais AO VIVO daqui
funcionam normalmente - e sao canais tematicos 24h, entao "Cine Terror" ja e
na pratica um acervo de filmes de terror rodando o dia inteiro.
"""

import time
from typing import Any, Dict, List, Optional

import httpx
from cachetools import TTLCache
from fastapi import APIRouter, HTTPException, Query

router = APIRouter(prefix="/api/pluto", tags=["pluto"])

FONTE = "https://i.mjh.nz/PlutoTV/.channels.json"
STREAM = "https://jmp2.uk/plu-{id}.m3u8"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36"

_cache: TTLCache = TTLCache(maxsize=2, ttl=3 * 60 * 60)

# ordem em que os grupos aparecem; o que nao estiver aqui vai para o fim
ORDEM = [
    "Filmes", "Séries", "Novelas", "Infantil", "Nickelodeon", "Anime",
    "Comédia", "South Park", "Jornada nas Estrelas", "Retrô", "Reality",
    "MTV", "Música", "Esportes", "Investigação", "Mistérios e Sobrenatural",
    "Curiosidades", "Natureza", "Estilo de Vida", "Notícias", "TV Brasileira",
]


async def carregar(regiao: str = "br") -> Dict[str, Any]:
    chave = f"pluto:{regiao}"
    if chave in _cache:
        return _cache[chave]

    try:
        async with httpx.AsyncClient(timeout=90.0, follow_redirects=True,
                                     headers={"User-Agent": UA}) as client:
            resp = await client.get(FONTE)
            resp.raise_for_status()
            dados = resp.json()
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Falha ao ler o catalogo Pluto: {exc}")

    reg = (dados.get("regions") or {}).get(regiao)
    if not reg:
        raise HTTPException(status_code=404, detail=f"Regiao {regiao} nao existe nesta fonte.")

    canais: List[Dict[str, Any]] = []
    for cid, c in (reg.get("channels") or {}).items():
        canais.append(
            {
                "id": cid,
                "name": c.get("name") or "Sem nome",
                "url": STREAM.format(id=cid),
                "grupo": c.get("group") or "Outros",
                "numero": c.get("chno"),
                "descricao": (c.get("description") or "").strip(),
                "logo": c.get("logo") or "",
                # arte larga: e ela que faz o card parecer Netflix
                "arte": c.get("art") or "",
                "programas": c.get("programs") or [],
                "fonte": "pluto",
            }
        )

    canais.sort(key=lambda c: (c.get("numero") or 9999))
    grupos = sorted({c["grupo"] for c in canais},
                    key=lambda g: (ORDEM.index(g) if g in ORDEM else 99, g))

    saida = {"regiao": regiao, "total": len(canais), "grupos": grupos, "canais": canais}
    _cache[chave] = saida
    return saida


def _agora_e_depois(programas: List[List]) -> Dict[str, Optional[str]]:
    """Descobre o que esta no ar agora e o que vem a seguir.

    `programas` e uma lista de [timestamp_de_inicio, titulo]. O programa
    atual e o ultimo cujo inicio ja passou.
    """
    agora = int(time.time())
    atual = proximo = None
    inicio_atual = None
    for i, item in enumerate(programas):
        try:
            ts, titulo = int(item[0]), item[1]
        except (ValueError, IndexError, TypeError):
            continue
        if ts <= agora:
            atual, inicio_atual = titulo, ts
            proximo = programas[i + 1][1] if i + 1 < len(programas) else None
        else:
            if atual is None:
                proximo = titulo
            break
    return {"agora": atual, "depois": proximo, "comecou": inicio_atual}


def _enxuto(c: Dict[str, Any]) -> Dict[str, Any]:
    d = {k: v for k, v in c.items() if k != "programas"}
    d.update(_agora_e_depois(c.get("programas") or []))
    return d


@router.get("/grupos")
async def grupos(regiao: str = Query("br")):
    cat = await carregar(regiao)
    cont: Dict[str, int] = {}
    for c in cat["canais"]:
        cont[c["grupo"]] = cont.get(c["grupo"], 0) + 1
    return {
        "regiao": regiao,
        "total": cat["total"],
        "grupos": [{"nome": g, "count": cont[g]} for g in cat["grupos"]],
    }


@router.get("/canais")
async def canais(
    grupo: Optional[str] = Query(None),
    regiao: str = Query("br"),
    limit: int = Query(200, ge=1, le=500),
):
    cat = await carregar(regiao)
    itens = cat["canais"]
    if grupo:
        itens = [c for c in itens if c["grupo"].lower() == grupo.lower()]
    return {"total": len(itens), "canais": [_enxuto(c) for c in itens[:limit]]}


@router.get("/agora")
async def agora(regiao: str = Query("br"), limit: int = Query(20, ge=1, le=60)):
    """Fileira 'No ar agora': canais com programa identificado e arte.

    E o equivalente honesto do 'Em alta' da Netflix: em vez de um ranking
    inventado, mostra o que esta realmente passando neste minuto.
    """
    cat = await carregar(regiao)

    # Um canal de cada grupo antes de repetir grupo. Sem isso a fileira
    # "No ar agora" ficava identica a fileira "Filmes" logo abaixo, porque
    # os canais de filme sao os primeiros da lista.
    por_grupo: Dict[str, List[Dict[str, Any]]] = {}
    for c in cat["canais"]:
        info = _agora_e_depois(c.get("programas") or [])
        if not (info["agora"] and c["arte"]):
            continue
        por_grupo.setdefault(c["grupo"], []).append(_enxuto(c))

    ordem_grupos = [g for g in cat["grupos"] if g in por_grupo]
    destaque: List[Dict[str, Any]] = []
    rodada = 0
    while len(destaque) < limit and ordem_grupos:
        avancou = False
        for g in ordem_grupos:
            if rodada < len(por_grupo[g]):
                destaque.append(por_grupo[g][rodada])
                avancou = True
                if len(destaque) >= limit:
                    break
        if not avancou:
            break
        rodada += 1

    return {"total": len(destaque), "canais": destaque}


# ---------------------------------------------------------------------------
# Acervo por titulo
# ---------------------------------------------------------------------------
# A pergunta "posso escolher um filme em vez de um canal?" tem uma resposta
# parcial dentro do que ja temos: cada canal publica a propria grade. Virando
# essa grade do avesso - de "canal -> programas" para "titulo -> onde e
# quando passa" - o usuario navega por TITULO, nao por canal.
#
# O que isso E: um guia de programacao navegavel, com busca por nome.
# O que isso NAO E: video sob demanda. Nao da para comecar do inicio nem
# pausar - o filme esta passando no horario dele. A honestidade aqui importa
# mais que o marketing: a interface diz "comeca as 21:40", nao "assistir".


@router.get("/titulos")
async def titulos(
    grupo: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    regiao: str = Query("br"),
    limit: int = Query(120, ge=1, le=600),
):
    cat = await carregar(regiao)
    agora = int(time.time())

    # titulo -> lista de exibicoes
    catalogo: Dict[str, Dict[str, Any]] = {}
    for c in cat["canais"]:
        if grupo and c["grupo"].lower() != grupo.lower():
            continue
        programas = c.get("programas") or []
        for i, item in enumerate(programas):
            try:
                ts, titulo = int(item[0]), str(item[1]).strip()
            except (ValueError, IndexError, TypeError):
                continue
            if not titulo:
                continue
            fim = int(programas[i + 1][0]) if i + 1 < len(programas) else ts + 3600
            if fim < agora:      # ja acabou
                continue
            reg = catalogo.setdefault(titulo, {
                "titulo": titulo, "grupo": c["grupo"], "arte": c["arte"],
                "logo": c["logo"], "exibicoes": [],
            })
            reg["exibicoes"].append({
                "inicio": ts,
                "no_ar": ts <= agora < fim,
                "canal": c["name"],
                "canal_id": c["id"],
                "url": c["url"],
            })

    itens = list(catalogo.values())

    if q:
        termo = q.strip().lower()
        itens = [t for t in itens if termo in t["titulo"].lower()]

    for t in itens:
        t["exibicoes"].sort(key=lambda e: e["inicio"])
        t["no_ar"] = any(e["no_ar"] for e in t["exibicoes"])
        t["proxima"] = t["exibicoes"][0]["inicio"]
        t["vezes"] = len(t["exibicoes"])

    # quem esta no ar primeiro; depois o que comeca antes
    itens.sort(key=lambda t: (not t["no_ar"], t["proxima"]))
    return {"total": len(itens), "titulos": itens[:limit]}


@router.get("/titulos/grupos")
async def titulos_grupos(regiao: str = Query("br")):
    """Quantos titulos distintos cada grupo tem na grade."""
    cat = await carregar(regiao)
    agora = int(time.time())
    por_grupo: Dict[str, set] = {}
    for c in cat["canais"]:
        for item in (c.get("programas") or []):
            try:
                ts, titulo = int(item[0]), str(item[1]).strip()
            except (ValueError, IndexError, TypeError):
                continue
            if titulo and ts >= agora - 3600:
                por_grupo.setdefault(c["grupo"], set()).add(titulo)
    ordem = [g for g in cat["grupos"] if g in por_grupo]
    return {
        "grupos": [{"nome": g, "count": len(por_grupo[g])} for g in ordem],
        "total": len({t for s in por_grupo.values() for t in s}),
    }
