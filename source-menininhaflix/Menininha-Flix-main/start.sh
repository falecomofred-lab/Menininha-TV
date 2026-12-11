#!/usr/bin/env bash
# ===========================================================
#  MenininhaFlix - inicializador (Linux / macOS)
#  Uso:  ./start.sh
# ===========================================================
set -e
cd "$(dirname "$0")"

echo
echo "  MenininhaFlix"
echo "  -------------"
echo

# --- 1. Python -----------------------------------------------------------
if ! command -v python3 >/dev/null 2>&1; then
  echo "[ERRO] Python 3 nao encontrado. Instale e tente de novo."
  exit 1
fi

# --- 2. Ambiente virtual e dependencias ----------------------------------
# o venv guarda caminho absoluto: ao trocar de maquina ou de ponto de
# montagem do pendrive ele para de funcionar. Testamos de verdade.
if backend/venv/bin/python -c "import fastapi, uvicorn, httpx" 2>/dev/null; then
  echo "[1/4] Ambiente Python ja existe."
  echo "[2/4] Dependencias ja instaladas."
else
  [ -d backend/venv ] && echo "[1/4] Ambiente nao funciona aqui. Recriando..." && rm -rf backend/venv
  [ -d backend/venv ] || echo "[1/4] Criando ambiente Python..."
  python3 -m venv backend/venv
  echo "[2/4] Instalando dependencias do backend..."
  backend/venv/bin/pip install --quiet --upgrade pip
  backend/venv/bin/pip install --quiet -r backend/requirements.txt
fi

[ -f backend/.env ] || cp backend/.env.example backend/.env

# --- 3. Interface compilada ----------------------------------------------
if [ ! -f "frontend/dist/index.html" ]; then
  if ! command -v npm >/dev/null 2>&1; then
    echo "[ERRO] Interface nao compilada e Node.js nao encontrado."
    echo "Instale o Node.js em https://nodejs.org e rode de novo."
    exit 1
  fi
  echo "[3/4] Compilando a interface (so na primeira vez, pode demorar)..."
  (cd frontend && npm install && npm run build)
else
  echo "[3/4] Interface ja compilada."
fi

# --- 4. Servidor ----------------------------------------------------------
echo "[4/4] Iniciando o servidor..."
echo
IPLOCAL=$(hostname -I 2>/dev/null | awk '{print $1}')
echo "  Neste computador:  http://localhost:8000"
[ -n "$IPLOCAL" ] && echo "  Na TV ou celular:  http://$IPLOCAL:8000"
echo "  Para parar: Ctrl+C"
echo

(sleep 2 && (xdg-open http://localhost:8000 2>/dev/null || open http://localhost:8000 2>/dev/null || true)) &

cd backend
# 0.0.0.0 = aceita conexao da rede local (necessario para a TV alcancar)
exec ../backend/venv/bin/python -m uvicorn main:app --host 0.0.0.0 --port 8000
