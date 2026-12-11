"""Leitor opcional de XMLTV local.

O projeto iptv-org/epg gera um guide.xml a partir de fontes escolhidas pelo
usuário. Este módulo consome esse arquivo se ele existir, sem fingir que há um
EPG global estável para todos os canais.
"""

import os
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import APIRouter, Query

load_dotenv()

router = APIRouter(prefix="/api/epg", tags=["epg"])
_PADRAO = Path(__file__).resolve().parent / "dados" / "guide.xml"
_CAMINHO = Path(os.getenv("EPG_XMLTV_PATH", str(_PADRAO)))
_cache: Dict[str, Any] = {"mtime": -1.0, "programas": []}


def _data(valor: str) -> Optional[int]:
    try:
        # XMLTV costuma usar 20260911180000 +0300.
        base = (valor or "").strip().split(" ", 1)[0]
        return int(datetime.strptime(base[:14], "%Y%m%d%H%M%S").replace(tzinfo=timezone.utc).timestamp())
    except (TypeError, ValueError, OverflowError):
        return None


def _carregar() -> List[Dict[str, Any]]:
    try:
        mtime = _CAMINHO.stat().st_mtime
    except OSError:
        _cache.update({"mtime": -1.0, "programas": []})
        return []
    if _cache["mtime"] == mtime:
        return _cache["programas"]

    programas: List[Dict[str, Any]] = []
    try:
        for _evento, elemento in ET.iterparse(_CAMINHO, events=("end",)):
            if elemento.tag != "programme":
                continue
            inicio = _data(elemento.attrib.get("start", ""))
            fim = _data(elemento.attrib.get("stop", ""))
            titulo = next((x.text.strip() for x in elemento.findall("title") if x.text and x.text.strip()), "")
            if not inicio or not fim or not titulo:
                elemento.clear()
                continue
            descricao = next((x.text.strip() for x in elemento.findall("desc") if x.text and x.text.strip()), "")
            categorias = [x.text.strip() for x in elemento.findall("category") if x.text and x.text.strip()]
            programas.append({
                "canal": elemento.attrib.get("channel", ""),
                "inicio": inicio,
                "fim": fim,
                "titulo": titulo,
                "descricao": descricao[:500],
                "categorias": categorias,
            })
            elemento.clear()
    except (OSError, ET.ParseError):
        programas = []

    programas.sort(key=lambda p: (p["canal"], p["inicio"]))
    _cache.update({"mtime": mtime, "programas": programas})
    return programas


@router.get("/status")
async def status():
    programas = _carregar()
    return {
        "configurado": _CAMINHO.is_file(),
        "arquivo": str(_CAMINHO),
        "programas": len(programas),
        "fonte": "XMLTV local gerado por uma fonte escolhida pelo usuário",
    }


@router.get("")
async def epg(
    canal: Optional[str] = Query(None, max_length=120),
    agora: bool = Query(False),
    limit: int = Query(80, ge=1, le=300),
):
    programas = _carregar()
    if canal:
        termo = canal.lower()
        programas = [p for p in programas if termo in p["canal"].lower()]
    if agora:
        momento = int(time.time())
        programas = [p for p in programas if p["inicio"] <= momento < p["fim"]]
    return {"programas": programas[:limit], "total": len(programas), "configurado": _CAMINHO.is_file()}
