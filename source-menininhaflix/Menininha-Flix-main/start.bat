@echo off
REM ===========================================================
REM  MenininhaFlix - inicializador (Windows)
REM  De dois cliques neste arquivo. Funciona de pendrive.
REM
REM  Regra deste script: NUNCA fechar sem explicar o motivo.
REM  Toda saida de erro passa por :morrer, que mostra a causa e
REM  espera voce ler antes de fechar a janela.
REM ===========================================================
setlocal enabledelayedexpansion
cd /d "%~dp0"

set "LOG=%~dp0ultimo-erro.txt"
if exist "%LOG%" del "%LOG%" >nul 2>nul

echo.
echo   MenininhaFlix
echo   ----------------------------------------
echo.

REM --- 0. Estou na pasta certa? -------------------------------------------
if not exist "backend\main.py" (
  set "MOTIVO=Este start.bat nao esta na pasta do projeto. Esperava encontrar backend\main.py aqui: %~dp0"
  goto :morrer
)

REM --- 1. Python existe? ---------------------------------------------------
where python >nul 2>nul
if errorlevel 1 (
  set "MOTIVO=Python nao encontrado. Instale em https://www.python.org/downloads/ e marque 'Add Python to PATH' durante a instalacao."
  goto :morrer
)

REM --- 2. Ambiente virtual -------------------------------------------------
REM  O venv guarda o caminho ABSOLUTO de onde foi criado. Ao trocar de PC, ou
REM  quando o pendrive vira F: em vez de E:, ele para de funcionar. Por isso
REM  testamos se ele REALMENTE roda, em vez de so checar se a pasta existe.
set "VENVOK="
if exist "backend\venv\Scripts\python.exe" (
  "backend\venv\Scripts\python.exe" -c "import fastapi, uvicorn, httpx, cachetools, dotenv, qrcode" >nul 2>nul
  if not errorlevel 1 set "VENVOK=1"
)

if defined VENVOK (
  echo   [1/4] Ambiente Python: ok
  echo   [2/4] Dependencias: ok
) else (
  if exist "backend\venv" (
    echo   [1/4] O ambiente Python nao funciona neste computador. Recriando...
    rmdir /s /q "backend\venv"
  ) else (
    echo   [1/4] Criando o ambiente Python ^(so na primeira vez^)...
  )
  python -m venv "backend\venv"
  if errorlevel 1 (
    set "MOTIVO=Falha ao criar o ambiente virtual. Se o seu Python veio da Microsoft Store, instale o da python.org - a versao da Store quebra o venv."
    goto :morrer
  )
  echo   [2/4] Instalando dependencias ^(pode demorar alguns minutos^)...
  "backend\venv\Scripts\python.exe" -m pip install --quiet --upgrade pip >>"%LOG%" 2>&1
  "backend\venv\Scripts\python.exe" -m pip install --quiet -r "backend\requirements.txt" >>"%LOG%" 2>&1
  if errorlevel 1 (
    set "MOTIVO=Falha ao instalar as dependencias. O detalhe esta em ultimo-erro.txt, nesta mesma pasta."
    goto :morrer
  )
)

if not exist "backend\.env" copy /y "backend\.env.example" "backend\.env" >nul 2>nul

REM --- 3. Interface compilada ---------------------------------------------
if exist "frontend\dist\index.html" (
  echo   [3/4] Interface: ok
) else (
  where npm >nul 2>nul
  if errorlevel 1 (
    set "MOTIVO=A interface ainda nao foi compilada e o Node.js nao foi encontrado. Instale em https://nodejs.org e rode este arquivo de novo."
    goto :morrer
  )
  echo   [3/4] Compilando a interface ^(so na primeira vez, demora^)...
  pushd frontend
  call npm install >>"%LOG%" 2>&1
  call npm run build >>"%LOG%" 2>&1
  popd
  if not exist "frontend\dist\index.html" (
    set "MOTIVO=Falha ao compilar a interface. O detalhe esta em ultimo-erro.txt, nesta mesma pasta."
    goto :morrer
  )
)

REM --- 4. Sobe o servidor --------------------------------------------------
echo   [4/4] Iniciando...
echo.
echo   Para assistir na TV ou no celular desta casa, abra a aba
echo   "Na TV" dentro do aplicativo - o endereco aparece la.
echo   Se a TV nao abrir, rode liberar-firewall.bat como administrador.
echo.
start "" http://localhost:8000
pushd backend
REM main.py ja imprime os enderecos e sobe em 0.0.0.0 (necessario para a TV)
"venv\Scripts\python.exe" main.py
popd

echo.
echo   O servidor foi encerrado.
pause
exit /b 0

REM ------------------------------------------------------------------------
:morrer
echo.
echo   ====================================================
echo    NAO FOI POSSIVEL INICIAR
echo   ====================================================
echo.
echo   %MOTIVO%
echo.
if exist "%LOG%" echo   Detalhes tecnicos: %LOG%
echo.
pause
exit /b 1
