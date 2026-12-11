# Relatório de homologação — Menininha TV

**Projeto:** Menininha TV · `com.senior.minimaltvlauncher` · versão 1.0 (versionCode 1)
**Data:** 06/12/2026 · **Responsável pelo produto:** Frederico Ferreira — Venure (venure.com.br)
**Ambiente de teste:** emulador Television_1080p (AVD), Android API 36

---

## 1. Veredito

**APROVADO PARA USO DOMÉSTICO — NÃO APROVADO PARA DISTRIBUIÇÃO PÚBLICA.**

A aplicação compila, instala, abre e cumpre seus fluxos principais. A superfície de segurança é pequena e está limpa. Não há vulnerabilidade crítica ou alta em aberto.

A ressalva não é técnica: **18 dos 42 itens da matriz de testes não puderam ser executados** — todos dependem de televisor físico, instrumentação de rede ou horas de uso contínuo. Chamar isso de homologação completa seria falso.

---

## 2. Arquitetura

Aplicativo Android nativo em Kotlin, sem Compose: as telas são construídas em código com Views (`FrameLayout`, `LinearLayout`, `RecyclerView`) e desenho em `Canvas`.

```
MainActivity.kt   (~1.300 linhas)  telas, navegação, player
HomeScreen.kt     (~550 linhas)    tela inicial
AppRepository.kt  (~190 linhas)    catálogo iptv-org, cache, filtros
```

**Dependências:** `androidx.core-ktx`, `activity-ktx`, `recyclerview`. Nada mais. Superfície mínima.

**Serviço externo único:** API pública do iptv-org (`https://iptv-org.github.io/api`). Não há backend próprio, banco de dados, autenticação nem sessão.

**Ponto único de falha:** o iptv-org. Se sair do ar, o catálogo não carrega. Há cache em `filesDir` que mitiga após a primeira carga.

---

## 3. Fluxo de telas

```
  [Inicialização 2,6s] → [Início] → [Catálogo] → [Player]
                            ↓  ↑         ↓
                       [Ajustes]      (Back)
                            ↓
                        [Saída]
```

Todas as seis telas carregam a mascote e o crédito `venure.com.br`.

---

## 4. Segurança

| Item | Situação |
|---|---|
| Credenciais no código | nenhuma |
| Logs | zero chamadas |
| WebView / deep links | nenhum |
| Componentes exportados | apenas a tela principal |
| Transporte | HTTPS obrigatório por código |
| Armazenamento | cache privado em `filesDir` |
| Dados pessoais | nenhum coletado |

Não há vetor de injeção, não há backend a proteger, não há sessão a sequestrar. **Para LGPD, não há dado pessoal tratado.**

Não testado: validação de certificado contra MITM e varredura de CVE nas bibliotecas.

---

## 5. Decisão de produto registrada

O código descarta deliberadamente todo stream `http://`. Medição: **3.773 de 19.266 streams do catálogo (19%)** são HTTP e nunca chegam à tela. O ganho é só tráfego criptografado; o custo é um quinto dos canais. É uma escolha legítima e está documentada aqui para que seja consciente.

---

## 6. Pendências conhecidas

| Prioridade | Pendência |
|---|---|
| Alta, se houver travamento | P-08: 19 alocações dentro de `onDraw` |
| Alta, antes de distribuir | Assinatura de release (hoje é APK debug) |
| Média | Testar o player ao vivo |
| Média | Comportamento sem internet |
| Média | Validar em televisor físico |
| Informativa | Responsabilidade legal pela redistribuição de canais |

---

## 7. Critérios de aprovação (seção 14 da auditoria solicitada)

| Critério | Situação |
|---|---|
| Sem vulnerabilidade crítica ou alta em aberto | ATENDIDO |
| Fluxos principais funcionando | ATENDIDO (exceto player, não testado) |
| Navegação por controle remoto consistente | ATENDIDO no que foi percorrido |
| Sem falha grave de layout | ATENDIDO |
| Estabilidade | PARCIAL — sem teste de uso prolongado |
| Desempenho | NÃO MEDIDO |
| Compatibilidade com dispositivos-alvo | NÃO VALIDADO em TV física |
| Privacidade documentada | ATENDIDO |
| Testes de regressão | PARCIAL |
| Problemas conhecidos documentados | ATENDIDO |
| Versão de distribuição assinada | PARCIAL — assinatura de debug |

**Quatro critérios não estão plenamente atendidos.** Por isso o veredito da seção 1 limita o uso a doméstico.

---

## 8. Instalação

Arquivo: `outputs\MenininhaTV-v1.0.apk` (4,9 MB)

1. Copie o APK para um pendrive.
2. Conecte o pendrive na TV.
3. Abra o gerenciador de arquivos da TV e selecione o APK.
4. Autorize a instalação de fontes desconhecidas, se pedido.
5. Para a TV abrir nele: aperte o botão Home e escolha **Menininha TV** como tela inicial.

O passo 5 só funciona porque o `category.HOME` foi adicionado (problema P-01). Alguns fabricantes restringem a troca de launcher — se a sua TV não oferecer a escolha, o app continua funcionando como aplicativo normal.

---

*Auditoria conduzida sem presumir aprovação. Itens não testados estão marcados como não testados.*
