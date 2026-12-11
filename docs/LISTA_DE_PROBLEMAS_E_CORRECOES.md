# Lista de problemas e correções — Menininha TV

Auditoria de 06/12/2026. Projeto `com.senior.minimaltvlauncher`.
Executada por Claude a pedido de Frederico Ferreira — Venure (venure.com.br).

Severidade: CRÍTICO / ALTO / MÉDIO / BAIXO / INFORMATIVO.

---

## ALTO

### P-01 — O aplicativo não era um launcher
**Área:** AndroidManifest · **Evidência:** `intent-filter` tinha `LEANBACK_LAUNCHER` e `LAUNCHER`, sem `category.HOME`.
**Impacto:** o Android nunca oferecia o app como tela inicial; o botão Home sempre devolvia a TV ao launcher de fábrica, com as recomendações do Google TV. Era a causa de "o layout não se sustenta".
**Correção:** adicionado `intent-filter` com `category.HOME` + `category.DEFAULT`.
**Status:** CORRIGIDO · **Reteste:** build e instalação OK; Home mantém o app em tela.

### P-02 — Erro de sintaxe impedia a compilação
**Área:** `MainActivity.kt:1143` · **Evidência:** `fill.color = 00xA05AD8FF.toInt()` — um zero a mais.
**Impacto:** `compileDebugKotlin` falhava. O projeto não compilava.
**Correção:** `0xA05AD8FF.toInt()`.
**Status:** CORRIGIDO · **Reteste:** BUILD SUCCESSFUL.

### P-03 — Gradle apontado para JVM 8
**Área:** `.idea/gradle.xml` · **Evidência:** `gradleJvm = #GRADLE_LOCAL_JAVA_HOME`; Gradle 9.6 exige JVM 17+.
**Impacto:** todo build morria em 1 segundo. Os "5 erros" no editor eram consequência (dependências não resolvidas).
**Correção:** `gradleJvm = jbr-25` e `org.gradle.java.home` no `gradle.properties`.
**Status:** CORRIGIDO · **Reteste:** build completo em 28 s.

---

## MÉDIO

### P-04 — Tela de abertura era código morto
**Evidência:** `createSplash()` existia e não era chamada em lugar nenhum; `onCreate` ia direto à home.
**Correção:** ligada no `onCreate`; duração reduzida de 5,6 s para 2,6 s; pulável com OK.
**Status:** CORRIGIDO · **Reteste:** capturada em execução.

### P-05 — Banner e ícone em formato inválido para Android TV
**Evidência:** `android:banner` e `android:icon` apontavam para arte 1000×1667 retrato. A TV exige banner 320×180 paisagem e ícone quadrado.
**Correção:** geradas `tv_banner_menininha.png` (320×180) e `ic_menininha.png` (512×512).
**Status:** CORRIGIDO

### P-06 — Duas identidades visuais no mesmo app
**Evidência:** home em navy `#030818` + ciano; catálogo e player em roxo `#100E13` + rosa.
**Correção:** `bg` e `panel` alinhados ao navy da home.
**Status:** CORRIGIDO · **Reteste:** telas conferidas no emulador.

### P-07 — Back sem saída na tela inicial
**Evidência:** `if (!splashVisible) returnToHome()` nunca era verdadeiro na home.
**Correção:** máquina de telas explícita (SPLASH/HOME/CATALOGO/SAIDA/AJUSTES) e tela de saída criada.
**Status:** CORRIGIDO · **Reteste:** validado no emulador.

### P-08 — 19 alocações de objetos dentro de onDraw
**Evidência:** lint `DrawAllocation` — 15 em `HomeScreen.kt`, 4 em `MainActivity.kt`, nos fundos animados.
**Impacto:** coleta de lixo durante a animação. Em TV antiga causa engasgo visível.
**Status:** EM ABERTO — é a otimização de maior retorno se a TV travar.

### P-09 — Arte de 200×200 esticada no catálogo
**Evidência:** `menininha_premium.png` (200×200) em CENTER_CROP numa área grande.
**Correção:** substituída pela arte de 1000×1667 em FIT_CENTER. A arte pequena saiu do projeto.
**Status:** CORRIGIDO

---

## BAIXO

### P-10 — Acentuação ausente em textos de interface
"ATE LOGO", "esta aqui", "INTELIGENCIA". **Status:** CORRIGIDO.

### P-11 — Flash de cor na abertura
`windowBackground` era `#100E13` e a primeira tela é `#030818`. **Status:** CORRIGIDO.

### P-12 — targetSdk 34 com compileSdk 37
Irrelevante para instalação por pendrive; só pesaria em publicação na Play Store. **Status:** ACEITO.

### P-13 — 47 textos fixos no código (lint SetTextI18n)
Sem impacto com um idioma único. **Status:** ACEITO.

### P-14 — Distribuição como APK debug
Assinado com chave de debug: instala por pendrive, mas roda um pouco mais devagar que um release. **Status:** ACEITO para a primeira instalação.

---

## INFORMATIVO

### P-15 — Redistribuição de canais de terceiros
O app consome o catálogo público do iptv-org e aplica a blocklist de DMCA do próprio projeto (`AppRepository.kt:123`). Ainda assim, a responsabilidade legal por retransmitir conteúdo de terceiros é de quem distribui o aplicativo. Avaliar antes de qualquer divulgação além do uso doméstico.
