@echo off
REM ===========================================================
REM  MenininhaFlix - liberar a porta no Firewall do Windows
REM
REM  Por que este arquivo existe: o Windows bloqueia por padrao
REM  conexoes vindas de FORA do computador. Por isso o app abre
REM  em http://localhost:8000 e nao abre na TV, mesmo estando as
REM  duas no mesmo wifi.
REM
REM  O que ele faz: cria UMA regra de entrada, so para a porta
REM  8000, so no perfil de rede PRIVADA (a rede de casa). Nao
REM  expoe nada para a internet - seu roteador continua sendo a
REM  porta de entrada, e ela segue fechada.
REM
REM  Clique com o botao DIREITO neste arquivo e escolha
REM  "Executar como administrador".
REM ===========================================================
setlocal
set "PORTA=8000"
set "REGRA=MenininhaFlix (porta %PORTA%)"

echo.
echo   MenininhaFlix - liberar o acesso da TV
echo   ----------------------------------------
echo.

REM --- precisa ser administrador -----------------------------------------
net session >nul 2>nul
if errorlevel 1 (
  echo   Este arquivo precisa ser executado como ADMINISTRADOR.
  echo.
  echo   Feche esta janela, clique com o botao DIREITO em
  echo   liberar-firewall.bat e escolha:
  echo.
  echo       "Executar como administrador"
  echo.
  pause
  exit /b 1
)

REM --- ja existe? entao so recria, para nao duplicar ----------------------
netsh advfirewall firewall show rule name="%REGRA%" >nul 2>nul
if not errorlevel 1 (
  echo   Regra antiga encontrada. Recriando...
  netsh advfirewall firewall delete rule name="%REGRA%" >nul 2>nul
)

netsh advfirewall firewall add rule ^
  name="%REGRA%" ^
  dir=in ^
  action=allow ^
  protocol=TCP ^
  localport=%PORTA% ^
  profile=private ^
  description="Permite que a TV e o celular desta casa abram o MenininhaFlix." >nul

if errorlevel 1 (
  echo   NAO FOI POSSIVEL criar a regra.
  echo   Verifique se o Firewall do Windows esta ativo e tente de novo.
  echo.
  pause
  exit /b 1
)

echo   Pronto. A porta %PORTA% esta liberada na rede de casa.
echo.
echo   Agora abra o MenininhaFlix, va na aba "Na TV" e digite o
echo   endereco que aparece la no navegador da sua televisao.
echo.
echo   Se a TV ainda nao abrir, confira se o Windows classificou
echo   seu wifi como rede "Particular" e nao "Publica":
echo     Configuracoes ^> Rede e Internet ^> Wi-Fi ^> sua rede
echo.
pause
exit /b 0
