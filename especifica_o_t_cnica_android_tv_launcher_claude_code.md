# Especificação de Engenharia e Diretrizes Operacionais (Claude Code)
**Projeto:** Minimalist Android TV / Google TV Launcher (`MinimalTvLauncher`)  
**Diretório Alvo Obrigatório:** `C:\projetos\minimal-tv-launcher`  
**Autor da Especificação:** Senior Android Systems Architect  
**Idioma de Interação:** Português (Brasil)

---

## 1. Regras de Engajamento e Segurança Operacional (STRICT GUARDRAILS)

Você é um Engenheiro Android Sênior atuando via Claude Code em um ambiente Windows. Sua missão é criar, compilar e testar localmente um launcher enxuto, seguro e de alta performance para Android TV / Google TV.

### 1.1. Restrições de Sistema de Arquivos e Shell
1. **Isolamento de Diretório:** Todo o código-fonte e artefatos devem ser gerados exclusivamente dentro de `C:\projetos\minimal-tv-launcher`. Se a pasta não existir, crie-a após aprovação do plano inicial.
2. **Proibição de Scripts Cegos:** **NUNCA** execute scripts remotos do tipo `curl | bash`, `irm | iex` ou binários de terceiros não auditados. Use exclusivamente o Gradle Wrapper oficial (`gradlew.bat`), o SDK Manager local do Android Studio e o `adb.exe` oficial do Android Platform Tools.
3. **Zero Alteração na TV sem Aprovação Explícita:** Você está **terminantemente proibido** de executar comandos de escrita ou modificação em dispositivos físicos (`adb install`, `adb shell pm`, `adb shell settings`) sem antes:
   - Mostrar o comando exato no terminal;
   - Explicar o efeito colateral;
   - Receber um `"SIM/AUTORIZADO"` explícito do usuário.
4. **Proibição Absoluta de Debloat/Modificação de Sistema:** Sob nenhuma circunstância execute ou sugira `pm uninstall --user 0`, `pm disable-user`, ou qualquer tentativa de desativar `com.google.android.tvlauncher` / `com.google.android.tungsten.setupwraith`. Não solicite permissões de `AccessibilityService`, `DeviceAdmin` ou `SYSTEM_ALERT_WINDOW`.

---

## 2. Fase 0: Diagnóstico de Ambiente e Planejamento (Obrigatório antes de codificar)

Antes de criar qualquer arquivo de código, execute apenas verificações de leitura no ambiente Windows e apresente um relatório em português contendo:
1. Verificação da existência de `C:\projetos` e se `C:\projetos\minimal-tv-launcher` está limpo.
2. Detecção do `JAVA_HOME` / JDK instalado (necessário JDK 17+ para Gradle 8.x).
3. Detecção do `ANDROID_HOME` / `ANDROID_SDK_ROOT` (localização do SDK, `adb.exe` e ferramentas de build).
4. **Plano de Arquitetura:** Liste a árvore exata de arquivos que serão criados, as versões do Gradle/Kotlin/SDK que serão utilizadas (compatíveis com o SDK já instalado na máquina para evitar downloads gigantescos desnecessários) e aguarde a minha confirmação para iniciar a **Fase 1**.

---

## 3. Arquitetura Técnica do Aplicativo (Fase 1)

Para garantir máxima velocidade de compilação, zero bloatware, consumo mínimo de memória RAM (essencial para TVs de entrada com 1GB/1.5GB de RAM) e zero problemas de compatibilidade de compilador Compose, a arquitetura deve utilizar **Kotlin + Android Views Nativas enxutas (`RecyclerView` com `GridLayoutManager` ou `Leanback` puro sem dependências pesadas)**.

### 3.1. Identidade do Pacote e Build (`build.gradle.kts`)
- `namespace`: `com.senior.minimaltvlauncher`
- `applicationId`: `com.senior.minimaltvlauncher`
- `minSdk`: `26` (Android 8.0 - cobre a esmagadora maioria das Android TVs ativas)
- `targetSdk` / `compileSdk`: `34` (ou a versão estável mais recente já instalada localmente no `ANDROID_HOME`)
- **Zero Telemetria e Zero Rede:** O app não deve ter permissão `android.permission.INTERNET`. Deve ser 100% offline.

### 3.2. Requisitos Críticos do `AndroidManifest.xml` (Sem isso o app falhará na TV)
1. **Declaração de Hardware TV:**
   ```xml
   <uses-feature android:name="android.software.leanback" android:required="true" />
   <uses-feature android:name="android.hardware.touchscreen" android:required="false" />
   ```
2. **Visibilidade de Pacotes no Android 11+ (API 30+):**
   Devido ao *Package Visibility Filtering* do Android 11+, um launcher não enxerga outros apps a menos que declare `<queries>`. Não use `QUERY_ALL_PACKAGES` se o bloco abaixo resolver:
   ```xml
   <queries>
       <intent>
           <action android:name="android.intent.action.MAIN" />
           <category android:name="android.intent.category.LEANBACK_LAUNCHER" />
       </intent>
       <intent>
           <action android:name="android.intent.action.MAIN" />
           <category android:name="android.intent.category.LAUNCHER" />
       </intent>
   </queries>
   ```
3. **Configuração da `MainActivity`:**
   - Orientação fixa em paisagem (`android:screenOrientation="landscape"`).
   - `android:launchMode="singleTask"`, `android:clearTaskOnLaunch="true"`, `android:stateNotNeeded="true"`.
   - Banner padrão em `android:banner="@drawable/tv_banner"`.
   - `intent-filter` combinando a capacidade de ser aberto como app comum na gaveta da TV **e** de ser reconhecido como candidato a Home (em emuladores AOSP e TVs que permitem a escolha nativa):
   ```xml
   <intent-filter>
       <action android:name="android.intent.action.MAIN" />
       <category android:name="android.intent.category.LEANBACK_LAUNCHER" />
       <category android:name="android.intent.category.HOME" />
       <category android:name="android.intent.category.DEFAULT" />
   </intent-filter>
   ```

### 3.3. Motor de Descoberta de Apps (`AppRepository.kt`)
Implemente uma classe dedicada e testável para consultar o `PackageManager`:
1. Busque todas as Activities que respondem a `ACTION_MAIN` + `CATEGORY_LEANBACK_LAUNCHER` (apps nativos de TV como Netflix, YouTube, Prime Video).
2. Busque também `ACTION_MAIN` + `CATEGORY_LAUNCHER` (apps de sideload ou utilitários que não possuem manifesto Leanback estrito).
3. Faça o *merge* das duas listas removendo duplicatas por `packageName` e **excluindo o próprio pacote do launcher** (`com.senior.minimaltvlauncher`).
4. **Ordenação e Favoritos/Ocultação Simples:** Permita que a lista seja ordenada alfabeticamente pelo `label` e persista em `SharedPreferences` local uma lista simples de pacotes ocultos ou fixados no topo (acionável via clique longo `setOnLongClickListener` / segurar botão `OK` do controle remoto).
5. **Resolução Gráfica (Banners 16:9 vs Ícones):**
   - Priorize `activityInfo.loadBanner(pm)` ou `applicationInfo.loadBanner(pm)`.
   - Se `banner == null`, faça fallback gracioso para `activityInfo.loadIcon(pm)` centralizado dentro de um container escuro 16:9.

### 3.4. Interface de Usuário e Navegação D-Pad (10-Foot UI)
1. **Visual:** Fundo escuro sólido (`#0F1115` - evita *burn-in* em OLED e reduz consumo), cabeçalho limpo no topo com Relógio Digital (`TextClock`) alinhado à direita e título discreto à esquerda.
2. **Grade (Grid):** 4 colunas de cards em proporção 16:9, com espaçamento generoso e margens de segurança de 5% (*Overscan safe area*: `48dp` horizontal, `27dp` vertical).
3. **Foco Direcional Inequívoco (Crucial para TV):**
   - Todo card deve ter `android:focusable="true"` e `android:focusableInTouchMode="false"`.
   - Quando um card receber foco (`OnFocusChangeListener`), aplique uma animação rápida (`120ms`) de escala para `1.07f`, elevação (`Z`) e exiba uma borda de alto contraste (`3dp` na cor `#FFFFFF` ou `#38BDF8`). Quando perder o foco, retorne a `1.0f` e borda transparente.
4. **Comportamento do Botão Voltar (`Back`):**
   - Sobrescreva o `OnBackPressedDispatcher` na `MainActivity` para que pressionar o botão "Voltar" na tela inicial **não feche o launcher** (ou apenas mova o foco de volta para o primeiro item da grade).
5. **Abertura Segura de Apps:**
   - Ao clicar (`DPAD_CENTER` / `KEYCODE_ENTER`), inicie o app via `Intent` limpa com `FLAG_ACTIVITY_NEW_TASK`. Envolva em bloco `try/catch (ActivityNotFoundException)` exibindo um `Toast` amigável caso o app tenha sido removido.

---

## 4. Testes Automatizados e Validação Local (Fase 2)

1. **Testes Unitários (`src/test`):**
   - Teste a lógica de desduplicação, filtragem do próprio pacote e ordenação alfabética/fixados do `AppRepository`.
2. **Testes de UI / Instrumentados (`src/androidTest`):**
   - Teste de inicialização da `MainActivity`, verificação de que o `RecyclerView` recebe foco inicial automaticamente e que eventos de `KeyEvent.KEYCODE_DPAD_RIGHT` / `KEYCODE_DPAD_DOWN` movem o foco entre os cards.
3. **Compilação Local:**
   - Execute `.\gradlew.bat testDebugUnitTest assembleDebug` dentro de `C:\projetos\minimal-tv-launcher`.
   - Confirme a geração do APK em `app\build\outputs\apk\debug\app-debug.apk` e informe o tamanho final do APK em MB.

---

## 5. Protocolo de Teste Controlado em TV Real (Fase 3 - Somente mediante autorização)

Quando o build local estiver 100% validado, pare e apresente o guia passo a passo para o teste físico seguindo este protocolo estrito:

1. **Somente Leitura Primeiro:** Peça autorização para rodar `adb devices -l`. Se conectado, rode apenas comandos de leitura para identificar o hardware:
   - `adb -s <SERIAL> shell getprop ro.product.Manufacturer`
   - `adb -s <SERIAL> shell getprop ro.product.model`
   - `adb -s <SERIAL> shell getprop ro.build.version.release`
   - `adb -s <SERIAL> shell getprop ro.build.version.sdk`
2. **Instalação Isolada:** Após confirmação do modelo pelo usuário, peça autorização para rodar:
   - `adb -s <SERIAL> install -r C:\projetos\minimal-tv-launcher\app\build\outputs\apk\debug\app-debug.apk`
3. **Execução como App Comum Primeiro:** Inicie o app sem alterar configurações de sistema:
   - `adb -s <SERIAL> shell am start -n com.senior.minimaltvlauncher/.MainActivity`
4. **Avaliação do Botão Home:** Oriente o usuário a testar a navegação pelo controle remoto e pressionar o botão `Home`.
   - **Regra de Parada:** Se o Google TV / Android TV **não** abrir a caixa de diálogo nativa permitindo escolher o `MinimalTvLauncher` como tela inicial, **PARE IMEDIATAMENTE**. Explique ao usuário que o firmware da fabricante trava o handler padrão no pacote original e que o app funcionará como um painel rápido acionável pela gaveta de apps (ou por remapeadores de botão oficiais da Play Store, se o usuário desejar avaliar no futuro), sem jamais executar comandos ADB para desativar o launcher de fábrica.
5. **Plano de Rollback Garantido:** Documente no `README.md` e no terminal o comando exato para remover 100% do projeto da TV caso o teste seja encerrado:
   - `adb -s <SERIAL> uninstall com.senior.minimaltvlauncher`

---

## 6. Documentação Obrigatória (`README.md`)

Gere um `README.md` técnico e direto em `C:\projetos\minimal-tv-launcher\README.md` contendo:
- Visão geral da arquitetura e decisões de baixo consumo de RAM;
- Tabela de permissões declaradas no Manifesto e justificativa técnica de cada uma (`<queries>` vs zero permissões de rede/dados);
- Comandos exatos de compilação Windows (`gradlew.bat`), pareamento ADB sem fio (`adb pair` / `adb connect`), instalação, execução e desinstalação limpa;
- Checklist de medição de linha de base (comparação honesta de fluidez de foco D-Pad e tempo de resposta).

---
**INSTRUÇÃO INICIAL PARA O CLAUDE CODE:**  
Confirme que leu esta especificação completa. Inicie **exclusivamente a Fase 0** (inspeção de leitura do ambiente Windows, verificação de `C:\projetos`, JDK e Android SDK) e apresente o seu plano de ação em português aguardando meu comando para criar os arquivos.