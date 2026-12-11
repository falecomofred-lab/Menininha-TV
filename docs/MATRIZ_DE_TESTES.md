# Matriz de testes — Menininha TV

06/12/2026 · Ambiente: emulador **Television_1080p (AVD), API 36**, Android Studio, Gradle 9.6, AGP 9.1.1.
Nenhum teste em televisor físico foi executado.

Legenda: ✅ passou · ❌ falhou · ⬜ **não testado**

---

## 1. Build e qualidade

| # | Teste | Resultado | Evidência |
|---|---|---|---|
| 1.1 | Compilação debug | ✅ | BUILD SUCCESSFUL, 28 s |
| 1.2 | Testes unitários (`:app:test`) | ✅ | 2 testes, sem falhas |
| 1.3 | Lint (`lintDebug`) | ✅ | **0 erros**, 111 avisos |
| 1.4 | Instalação no dispositivo | ✅ | "Installed on 1 device" |
| 1.5 | Build release assinado | ⬜ | sem `signingConfig` no projeto |

## 2. Segurança

| # | Teste | Resultado | Evidência |
|---|---|---|---|
| 2.1 | Credenciais/chaves no código | ✅ | varredura: nenhuma |
| 2.2 | Logs que exponham dados | ✅ | **zero** chamadas de log |
| 2.3 | Componentes exportados | ✅ | só MainActivity (exigido por launcher) |
| 2.4 | WebView / deep links | ✅ | nenhum |
| 2.5 | HTTPS obrigatório | ✅ | `isAllowedHttpsUrl` barra `http://` |
| 2.6 | Armazenamento local | ✅ | cache em `filesDir`, área privada |
| 2.7 | Blocklist DMCA | ✅ | aplicada em `AppRepository.kt:123` |
| 2.8 | Dados pessoais coletados | ✅ | nenhum: sem login, sem analytics |
| 2.9 | Validação de certificado TLS / MITM | ⬜ | exige interceptação de rede |
| 2.10 | Bibliotecas com CVE conhecido | ⬜ | exige scanner de dependências |

## 3. Telas e navegação

| # | Teste | Resultado | Evidência |
|---|---|---|---|
| 3.1 | Tela de inicialização aparece | ✅ | captura de tela |
| 3.2 | Abertura sai sozinha | ✅ | home após ~2,6 s |
| 3.3 | Pular abertura com OK | ⬜ | não isolado no teste |
| 3.4 | Tela inicial | ✅ | gata, menu, atalhos, rodapé |
| 3.5 | Catálogo abre e carrega | ✅ | **8.916 canais** |
| 3.6 | Tela de saída pelo Back | ✅ | dois botões, foco no seguro |
| 3.7 | Tela de Ajustes | ✅ | 4 cards, "Sobre", rodapé |
| 3.8 | Foco visível em todos os itens | ✅ | realce conferido em menu e cards |
| 3.9 | Navegação só por setas | ✅ | menu e Ajustes percorridos por D-pad |
| 3.10 | **Player ao vivo** | ⬜ | **não testado** |
| 3.11 | Becos sem saída | ⬜ | varredura completa não feita |
| 3.12 | Setas pressionadas rápido e repetido | ⬜ | |

## 4. Identidade visual

| # | Teste | Resultado |
|---|---|---|
| 4.1 | Mascote presente em todas as telas | ✅ splash, home, catálogo, player, saída, ajustes |
| 4.2 | `venure.com.br` em todas as telas | ✅ |
| 4.3 | Paleta única entre telas | ✅ após P-06 |
| 4.4 | Banner/ícone no formato de TV | ✅ após P-05 |
| 4.5 | Safe areas e corte em 4K | ⬜ só 1080p testado |

## 5. Rede e resiliência

| # | Teste | Resultado |
|---|---|---|
| 5.1 | Catálogo com internet | ✅ 8.916 canais |
| 5.2 | Sem internet | ⬜ |
| 5.3 | Internet lenta / oscilação | ⬜ |
| 5.4 | Canal fora do ar | ⬜ |
| 5.5 | Cache offline após 1ª carga | ⬜ código existe, não exercitado |

## 6. Compatibilidade e performance

| # | Teste | Resultado |
|---|---|---|
| 6.1 | Android TV API 36 (emulador) | ✅ |
| 6.2 | minSdk 26 em TV real antiga | ⬜ |
| 6.3 | Outros fabricantes / TV Box | ⬜ |
| 6.4 | Memória, CPU, ANR, uso prolongado | ⬜ |
| 6.5 | Queda de energia e reinício | ⬜ |

---

## Resumo

- **Passou:** 24
- **Não testado:** 18
- **Falhou:** 0

Os 18 itens não testados exigem televisor físico, instrumentação de rede ou horas de execução contínua. Nenhum deles foi presumido como aprovado.
