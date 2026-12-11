"""
MenininhaFlix - descobrir o endereco na rede local e mostrar na tela.

Por que isto existe: o MenininhaFlix ja sobe em 0.0.0.0, entao qualquer
aparelho no mesmo wifi consegue abrir. O que faltava era a pessoa DESCOBRIR
o endereco sem abrir prompt de comando - e digitar isso no controle remoto
de uma smart TV sem errar.

Duas rotas:
    /api/rede        -> todos os enderecos de rede local desta maquina
    /api/qr?texto=   -> QR code em SVG (celular abre apontando a camera)

O QR e gerado no proprio servidor, em SVG, sem depender de nenhum site
externo. Isso importa: o projeto tem que funcionar de pendrive numa casa
sem internet, e uma imagem vinda de api.qrserver.com quebraria exatamente
nessa hora.
"""

import ipaddress
import os
import socket
from typing import Any, Dict, List

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

# O QR e um confort, nao o recurso. Se a biblioteca nao estiver instalada
# (venv antigo, por exemplo), o aplicativo INTEIRO nao pode cair por causa
# disso: o endereco escrito na tela e o que realmente importa. Um import
# solto no topo derrubava o servidor no arranque - foi exatamente o que
# aconteceu na primeira versao deste arquivo.
try:
    import qrcode
except ImportError:  # pragma: no cover
    qrcode = None

router = APIRouter(prefix="/api", tags=["rede"])


def _privado(ip: str) -> bool:
    try:
        end = ipaddress.ip_address(ip)
    except ValueError:
        return False
    return end.version == 4 and end.is_private and not end.is_loopback


def _ip_principal() -> str:
    """O IP que o sistema usaria para sair para a internet.

    Nao envia nada: um socket UDP so escolhe a rota. E o jeito confiavel de
    saber qual das placas de rede vale, quando a maquina tem wifi e cabo e
    adaptadores virtuais do VirtualBox/WSL ao mesmo tempo.
    """
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(0.5)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip if _privado(ip) else ""
    except Exception:
        return ""


def enderecos() -> List[str]:
    achados: List[str] = []
    principal = _ip_principal()
    if principal:
        achados.append(principal)
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if _privado(ip) and ip not in achados:
                achados.append(ip)
    except Exception:
        pass
    return achados


@router.get("/rede")
async def rede():
    porta = int(os.getenv("PORTA", "8000"))
    ips = enderecos()
    # sufixo :8000 some quando a porta e 80 - menos coisa para digitar no
    # controle da TV, que e onde cada caractere custa caro
    sufixo = "" if porta == 80 else f":{porta}"
    return {
        "porta": porta,
        "ips": ips,
        "urls": [f"http://{ip}{sufixo}" for ip in ips],
        "principal": f"http://{ips[0]}{sufixo}" if ips else None,
        "maquina": socket.gethostname(),
        "qr": qrcode is not None,
    }


@router.get("/qr")
async def qr(texto: str = Query(..., min_length=1, max_length=512)):
    """QR em SVG, modulos pretos sobre fundo branco.

    O fundo branco nao e decoracao: leitor de QR precisa de contraste, e o
    app inteiro tem fundo preto. Sem o retangulo branco atras, a camera do
    celular nao le.
    """
    if qrcode is None:
        raise HTTPException(
            status_code=503,
            detail="Biblioteca de QR nao instalada. Rode: pip install qrcode",
        )
    try:
        codigo = qrcode.QRCode(border=2, error_correction=qrcode.constants.ERROR_CORRECT_M)
        codigo.add_data(texto)
        codigo.make(fit=True)
        matriz = codigo.get_matrix()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Nao foi possivel gerar o QR: {exc}")

    lado = len(matriz)
    partes = []
    for y, linha in enumerate(matriz):
        x = 0
        while x < lado:
            if linha[x]:
                inicio = x
                while x < lado and linha[x]:
                    x += 1
                partes.append(f"M{inicio} {y}h{x - inicio}v1h-{x - inicio}z")
            else:
                x += 1

    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {lado} {lado}" '
        f'shape-rendering="crispEdges" width="320" height="320">'
        f'<rect width="{lado}" height="{lado}" fill="#ffffff"/>'
        f'<path d="{"".join(partes)}" fill="#000000"/></svg>'
    )
    return Response(
        content=svg.encode("utf-8"),
        media_type="image/svg+xml",
        headers={"Cache-Control": "public, max-age=300"},
    )
