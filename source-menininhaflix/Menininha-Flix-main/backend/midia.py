"""
MenininhaFlix - Meus Filmes (video sob demanda de verdade).

Por que este arquivo existe: nenhuma fonte publica gratuita entrega VOD
moderno. Pluto bloqueia o catalogo VOD, Plex devolve 401, Tubi 404. O que
sobra e o unico acervo que e legitimamente seu: os arquivos de video que
voce ja tem no computador ou no pendrive.

Aqui o MenininhaFlix vira um servidor de midia (a mesma ideia do Jellyfin,
so que minusculo): le uma pasta, monta o catalogo, e serve o video com
suporte a Range - que e o que permite arrastar a barra, pausar e continuar
de onde parou. Isso e VOD de verdade, nao guia de programacao.

Onde colocar os videos:
    <pasta do projeto>/midia/
ou defina MIDIA_DIR no backend/.env (varias pastas separadas por ;).

Series: qualquer arquivo com S01E02, 1x02 ou "Temporada 1" no nome ou no
caminho e agrupado como episodio. O resto e filme.
"""

import hashlib
import mimetypes
import os
import re
import time
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import FileResponse, Response, StreamingResponse

import capas

router = APIRouter(prefix="/api/midia", tags=["midia"])

RAIZ_PROJETO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PADRAO = os.path.join(RAIZ_PROJETO, "midia")

# extensoes que vale a pena listar. `suportado` (mais abaixo) diz quais o
# navegador realmente toca - listar sem avisar seria enganar o usuario.
VIDEO_EXT = {".mp4", ".m4v", ".webm", ".mkv", ".mov", ".avi", ".ts", ".mpg", ".mpeg", ".wmv", ".flv"}
IMG_EXT = [".jpg", ".jpeg", ".png", ".webp"]
NATIVO = {".mp4", ".m4v", ".webm"}          # tocam em qualquer navegador
TALVEZ = {".mkv", ".mov", ".ts"}            # dependem do codec interno

LEIAME = """Coloque aqui seus videos.

  midia/
    Filmes/
      O Auto da Compadecida (2000).mp4
      O Auto da Compadecida (2000).jpg      <- capa opcional, mesmo nome
    Series/
      Chaves/
        Chaves S01E01 - A Casa da Bruxa.mp4
        Chaves S01E02.mp4
        poster.jpg                          <- capa da serie

Formato recomendado: MP4 (H.264 + AAC). E o unico que toca em qualquer
navegador, celular e smart TV sem conversao. MKV e AVI aparecem na lista,
mas podem nao tocar - depende do codec de dentro do arquivo.

Depois de adicionar arquivos, clique em "Atualizar acervo" no aplicativo.
"""

# ---------------------------------------------------------------------------
# Limpeza de nome de arquivo
# ---------------------------------------------------------------------------
_LIXO = re.compile(
    r"\b(1080p|720p|2160p|480p|4k|uhd|hdr|bluray|blu-ray|brrip|bdrip|webrip|web-dl|"
    r"webdl|hdtv|dvdrip|x264|x265|h264|h265|hevc|avc|aac|ac3|dts|dual|dublado|"
    r"legendado|leg|nacional|remux|proper|repack|extended|xvid|mp3|5\.1|10bit)\b",
    re.IGNORECASE,
)
_ANO = re.compile(r"\b(19\d{2}|20\d{2})\b")
_EPISODIO = [
    re.compile(r"[Ss](\d{1,2})[\s._-]?[Ee](\d{1,3})"),
    re.compile(r"\b(\d{1,2})x(\d{1,3})\b"),
    re.compile(r"[Tt]emporada[\s._-]*(\d{1,2}).*?[Ee]pis[oó]dio[\s._-]*(\d{1,3})"),
]


def _titulo_limpo(bruto: str) -> Tuple[str, Optional[int]]:
    """Transforma 'O.Auto.da.Compadecida.2000.1080p.x264' em ('O Auto da Compadecida', 2000)."""
    nome = re.sub(r"[._]+", " ", bruto)
    nome = re.sub(r"[\[\](){}]", " ", nome)
    ano = None
    achado = _ANO.search(nome)
    if achado:
        ano = int(achado.group(1))
        nome = nome[: achado.start()] + " " + nome[achado.end():]
    nome = _LIXO.sub(" ", nome)
    nome = re.sub(r"\s*-\s*$", "", nome)
    nome = re.sub(r"\s{2,}", " ", nome).strip(" -_")
    return (nome or bruto), ano


def _episodio_de(caminho: str, arquivo: str) -> Optional[Tuple[int, int]]:
    for rx in _EPISODIO:
        m = rx.search(arquivo) or rx.search(caminho)
        if m:
            return int(m.group(1)), int(m.group(2))
    # "Temporada 2" na pasta + numero solto no arquivo
    m = re.search(r"[Tt]emporada[\s._-]*(\d{1,2})", caminho)
    if m:
        n = re.search(r"\b(\d{1,3})\b", os.path.splitext(arquivo)[0])
        if n:
            return int(m.group(1)), int(n.group(1))
    return None


def _capa_de(caminho: str) -> Optional[str]:
    """Imagem com o mesmo nome do video, ou poster/folder/capa na pasta."""
    base, _ = os.path.splitext(caminho)
    for ext in IMG_EXT:
        if os.path.isfile(base + ext):
            return base + ext
    pasta = os.path.dirname(caminho)
    for nome in ("poster", "folder", "capa", "cover"):
        for ext in IMG_EXT:
            p = os.path.join(pasta, nome + ext)
            if os.path.isfile(p):
                return p
    return None


def _ident(caminho: str) -> str:
    return hashlib.sha1(os.path.abspath(caminho).encode("utf-8")).hexdigest()[:16]


def _pastas() -> List[str]:
    bruto = os.getenv("MIDIA_DIR", "").strip()
    if not bruto:
        return [PADRAO]
    return [p.strip() for p in bruto.split(";") if p.strip()]


# ---------------------------------------------------------------------------
# Varredura
# ---------------------------------------------------------------------------
_catalogo: Dict[str, Any] = {"quando": 0.0, "dados": None}
_por_id: Dict[str, str] = {}


def _varrer() -> Dict[str, Any]:
    filmes: List[Dict[str, Any]] = []
    series: Dict[str, Dict[str, Any]] = {}
    pastas_lidas: List[Dict[str, Any]] = []
    _por_id.clear()

    for raiz in _pastas():
        if not os.path.isdir(raiz):
            pastas_lidas.append({"caminho": raiz, "existe": False, "arquivos": 0})
            continue
        achados = 0
        for dirpath, dirnames, filenames in os.walk(raiz):
            dirnames[:] = [d for d in dirnames if not d.startswith(".")]
            for arq in sorted(filenames):
                ext = os.path.splitext(arq)[1].lower()
                if ext not in VIDEO_EXT or arq.startswith("."):
                    continue
                caminho = os.path.join(dirpath, arq)
                try:
                    tamanho = os.path.getsize(caminho)
                except OSError:
                    continue
                if tamanho < 100_000:      # provavelmente lixo/amostra
                    continue
                achados += 1

                ident = _ident(caminho)
                _por_id[ident] = caminho
                rel = os.path.relpath(caminho, raiz)
                capa = _capa_de(caminho)
                base = os.path.splitext(arq)[0]
                suporte = "sim" if ext in NATIVO else ("talvez" if ext in TALVEZ else "nao")

                item = {
                    "id": ident,
                    "arquivo": arq,
                    "ext": ext.lstrip("."),
                    "tamanho": tamanho,
                    "url": f"/api/midia/video/{ident}",
                    "capa": f"/api/midia/capa/{ident}" if capa else None,
                    "suporte": suporte,
                    "pasta": os.path.dirname(rel) or ".",
                }

                ep = _episodio_de(rel, arq)
                if ep:
                    temporada, numero = ep
                    # nome da serie: a pasta acima do episodio costuma acertar
                    pai = os.path.basename(dirpath)
                    if re.fullmatch(r"[Tt]emporada[\s._-]*\d+|[Ss]\d+", pai or ""):
                        pai = os.path.basename(os.path.dirname(dirpath))
                    bruto = pai if pai and pai != os.path.basename(raiz) else base
                    nome_serie, _ = _titulo_limpo(_EPISODIO[0].split(bruto)[0] or bruto)
                    nome_serie = nome_serie or bruto
                    chave = nome_serie.lower()

                    titulo_ep, _ = _titulo_limpo(base)
                    for rx in _EPISODIO:
                        titulo_ep = rx.sub(" ", titulo_ep)
                    titulo_ep = re.sub(r"\s{2,}", " ", titulo_ep).strip(" -_")
                    # "Chaves - A Casa da Bruxa" dentro da serie Chaves vira
                    # so "A Casa da Bruxa": repetir o nome da serie em cada
                    # linha da lista nao informa nada.
                    if titulo_ep.lower().startswith(nome_serie.lower()):
                        titulo_ep = titulo_ep[len(nome_serie):].strip(" -_·")
                    titulo_ep = titulo_ep or f"Episodio {numero}"

                    s = series.setdefault(chave, {
                        "id": hashlib.sha1(chave.encode()).hexdigest()[:16],
                        "titulo": nome_serie,
                        "capa": item["capa"],
                        "temporadas": {},
                        "total": 0,
                    })
                    if not s["capa"] and item["capa"]:
                        s["capa"] = item["capa"]
                    ep_item = dict(item)
                    ep_item.update({"temporada": temporada, "numero": numero, "titulo": titulo_ep})
                    s["temporadas"].setdefault(str(temporada), []).append(ep_item)
                    s["total"] += 1
                else:
                    titulo, ano = _titulo_limpo(base)
                    item.update({"titulo": titulo, "ano": ano})
                    filmes.append(item)

        pastas_lidas.append({"caminho": raiz, "existe": True, "arquivos": achados})

    # Capa e sinopse do TMDB, se ja estiverem no cache local. Nao ha acesso
    # a rede aqui: a varredura precisa ser rapida e funcionar offline. Quem
    # busca na internet e a rota /enriquecer, sob comando do usuario.
    for f in filmes:
        extra = capas.buscar_local(f["titulo"], f.get("ano"), serie=False)
        if extra:
            f["capa"] = f["capa"] or extra["capa_tmdb"]
            f["sinopse"] = extra["sinopse"]
            f["nota"] = extra["nota"]
    for s in series.values():
        extra = capas.buscar_local(s["titulo"], None, serie=True)
        if extra:
            s["capa"] = s["capa"] or extra["capa_tmdb"]
            s["sinopse"] = extra["sinopse"]
            s["nota"] = extra["nota"]

    for s in series.values():
        for t in s["temporadas"].values():
            t.sort(key=lambda e: e["numero"])
    filmes.sort(key=lambda f: f["titulo"].lower())
    lista_series = sorted(series.values(), key=lambda s: s["titulo"].lower())

    return {
        "pastas": pastas_lidas,
        "filmes": filmes,
        "series": lista_series,
        "total": len(filmes) + sum(s["total"] for s in lista_series),
    }


def catalogo(forcar: bool = False) -> Dict[str, Any]:
    """Cache de 60s. A varredura le disco; sem cache, cada card na tela
    dispararia um os.walk inteiro."""
    agora = time.time()
    if forcar or _catalogo["dados"] is None or agora - _catalogo["quando"] > 60:
        _catalogo["dados"] = _varrer()
        _catalogo["quando"] = agora
    return _catalogo["dados"]


def garantir_pasta() -> None:
    """Cria midia/ com um LEIA-ME na primeira execucao. Uma pasta vazia com
    instrucoes ensina mais que uma mensagem de erro."""
    alvo = PADRAO
    try:
        os.makedirs(os.path.join(alvo, "Filmes"), exist_ok=True)
        os.makedirs(os.path.join(alvo, "Series"), exist_ok=True)
        leia = os.path.join(alvo, "LEIA-ME.txt")
        if not os.path.isfile(leia):
            with open(leia, "w", encoding="utf-8") as f:
                f.write(LEIAME)
    except OSError:
        pass


# ---------------------------------------------------------------------------
# Rotas
# ---------------------------------------------------------------------------
@router.get("/acervo")
async def acervo(rescan: bool = Query(False)):
    if rescan:
        garantir_pasta()
    dados = catalogo(forcar=rescan)
    sem_capa = sum(1 for f in dados["filmes"] if not f.get("capa"))
    sem_capa += sum(1 for s in dados["series"] if not s.get("capa"))
    return {
        "total": dados["total"],
        "pastas": dados["pastas"],
        "filmes": dados["filmes"],
        "series": dados["series"],
        "tmdb": {"configurado": capas.tem_chave(), "sem_capa": sem_capa},
    }


@router.get("/enriquecer")
async def enriquecer():
    """Busca capa, sinopse e nota no TMDB para o que ainda nao tem.

    Fica separado da varredura de proposito: varrer a pasta e instantaneo e
    offline; buscar na internet nao e. O usuario decide quando pagar esse
    custo, clicando no botao.
    """
    dados = catalogo(forcar=True)
    pedidos = [{"titulo": f["titulo"], "ano": f.get("ano"), "serie": False}
               for f in dados["filmes"]]
    pedidos += [{"titulo": s["titulo"], "ano": None, "serie": True}
                for s in dados["series"]]
    resultado = await capas.enriquecer(pedidos)
    catalogo(forcar=True)      # recarrega ja com as capas novas
    return resultado


@router.get("/capa-tmdb/{arquivo}")
async def capa_tmdb(arquivo: str):
    caminho = capas.caminho_imagem(arquivo)
    if not caminho:
        raise HTTPException(status_code=404, detail="Capa nao encontrada.")
    return FileResponse(caminho, media_type="image/jpeg",
                        headers={"Cache-Control": "public, max-age=604800"})


def _resolver(ident: str) -> str:
    caminho = _por_id.get(ident)
    if not caminho:
        catalogo(forcar=True)
        caminho = _por_id.get(ident)
    if not caminho or not os.path.isfile(caminho):
        raise HTTPException(status_code=404, detail="Arquivo nao encontrado. Atualize o acervo.")
    return caminho


@router.get("/capa/{ident}")
async def capa(ident: str):
    caminho = _capa_de(_resolver(ident))
    if not caminho:
        raise HTTPException(status_code=404, detail="Sem capa.")
    tipo = mimetypes.guess_type(caminho)[0] or "image/jpeg"
    return FileResponse(caminho, media_type=tipo,
                        headers={"Cache-Control": "public, max-age=86400"})


@router.get("/video/{ident}")
async def video(ident: str, request: Request):
    """Serve o arquivo com suporte a Range.

    Sem Range o navegador baixa o arquivo inteiro antes de deixar arrastar a
    barra - e num filme de 2 GB isso significa que nada funciona. Com Range,
    pular para 1h07 baixa so o pedaco daquele minuto. E o que separa
    "arquivo servido" de "video sob demanda".
    """
    caminho = _resolver(ident)
    tamanho = os.path.getsize(caminho)
    tipo = mimetypes.guess_type(caminho)[0] or "video/mp4"
    faixa = request.headers.get("range")

    cabecalhos = {
        "Accept-Ranges": "bytes",
        "Cache-Control": "no-store",
        "Content-Disposition": "inline",
    }

    if not faixa:
        return FileResponse(caminho, media_type=tipo, headers=cabecalhos)

    m = re.match(r"bytes=(\d*)-(\d*)", faixa)
    if not m:
        raise HTTPException(status_code=416, detail="Range invalido.")
    inicio = int(m.group(1)) if m.group(1) else 0
    fim = int(m.group(2)) if m.group(2) else tamanho - 1
    fim = min(fim, tamanho - 1)
    if inicio > fim or inicio >= tamanho:
        return Response(status_code=416, headers={"Content-Range": f"bytes */{tamanho}"})

    quantidade = fim - inicio + 1

    def ler():
        restante = quantidade
        with open(caminho, "rb") as f:
            f.seek(inicio)
            while restante > 0:
                pedaco = f.read(min(1024 * 512, restante))
                if not pedaco:
                    break
                restante -= len(pedaco)
                yield pedaco

    cabecalhos.update({
        "Content-Range": f"bytes {inicio}-{fim}/{tamanho}",
        "Content-Length": str(quantidade),
    })
    return StreamingResponse(ler(), status_code=206, media_type=tipo, headers=cabecalhos)
