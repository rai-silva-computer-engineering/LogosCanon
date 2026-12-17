# Logos Canon — Especificação de Requisitos e Escopo

**Versão:** 1.0  
**Status:** Oficial (Baseline Greenfield)  
**Projeto:** Logos Canon  
**Repositório:** `rai-silva-computer-engineering/LogosCanon`  
**Autor:** Raí Da Cruz Silva

## 1. Visão Geral do Produto

O **Logos Canon** é um jogo de engenharia, sobrevivência e obediência bíblica dividido em fases temáticas. O progresso do jogador depende simultaneamente da fidelidade às instruções bíblicas e do cumprimento rigoroso das leis físicas simuladas pelo motor do jogo.

### 1.1 Escopo Macro das Fases

| Fase | Título | Pilares de Simulação Física | Status |
| :--- | :--- | :--- | :--- |
| **Fase 1** | **A Arca de Noé (O Desafio de Gôfer)** | Dimensões estruturais em côvados, seleção de material, impermeabilização (betume), empuxo/flutuabilidade, estabilidade e resistência ao Dilúvio. | **Em desenvolvimento (MVP)** |
| **Fase 2** | **Davi e Golias** | Física balística, força centrífuga da funda, trajetória parabólica e impacto cinético. | Backlog |
| **Fase 3** | **As Muralhas de Jericó** | Física acústica, frequência natural e ressonância estrutural. | Backlog |

## 2. Escopo do MVP — Fase 1 (A Arca de Noé)

O MVP contempla um simulador jogável em navegador (hospedado na Vercel) que permite executar simulações práticas completas da Fase 1, preservando a correspondência matemática com o núcleo original em linguagem C.

## 3. Requisitos Funcionais (RF)

- **RF-01 — Gestão de Tempo da Construção:** O sistema deve controlar o tempo restante até o início do Dilúvio (`420.0` unidades de tempo no protótipo base), encerrando a etapa de construção ao zerar o cronômetro ou quando o jogador acionar manualmente o teste do Dilúvio.
- **RF-02 — Controle do Jogador e Carga:** O sistema deve gerenciar o inventário carregado por Noé (`qtd_madeira`, `qtd_betume`), calcular o `peso_total` e ajustar dinamicamente a `velocidade_atual` conforme o peso transportado.
- **RF-03 — Ameaça dos Nefilim e Rotas:** O sistema deve simular a patrulha/presença dos Nefilim no mapa e permitir que o jogador escolha rotas de coleta e retorno ao canteiro evitando colisões letais (`vivo = false`).
- **RF-04 — Seleção e Coleta de Materiais:** O sistema deve diferenciar a **madeira de Gôfer** de madeiras impróprias e exigir coleta de **betume** para vedação das juntas da estrutura.
- **RF-05 — Construção da Arca em Côvados:** O sistema deve permitir construir a Arca em etapas (20 etapas estruturais) validando rigorosamente as dimensões exatas especificadas: **300 côvados de comprimento × 50 côvados de largura × 30 côvados de altura**.
- **RF-06 — Impermeabilização (Selamento com Betume):** O sistema deve rastrear o percentual de selamento da Arca; áreas ou juntas sem betume devem gerar pontos de infiltração (*leak points*) durante o Dilúvio.
- **RF-07 — Simulação Física do Dilúvio:** Ao iniciar o Dilúvio, o motor deve calcular em tempo real:
  - **Flutuabilidade (Empuxo):** relação entre massa total da Arca, água infiltrada e volume deslocado.
  - **Estabilidade:** centro de massa dinâmico e inclinação estrutural frente às ondas.
  - **Integridade do Material:** penalidade ou colapso imediato caso tenha sido usada madeira diferente de Gôfer.
- **RF-08 — Avaliação e Veredito Final:** O sistema deve classificar o resultado da simulação com diagnósticos claros (ex.: `FASE_VITORIA`, `DERROTA_NAUFRAGIO`, `DERROTA_COLAPSO_ESTRUTURAL`, `DERROTA_NEFILIM`, `DERROTA_DIMENSOES_INVALIDAS`), exibindo o motivo técnico da aprovação ou falha.
- **RF-09 — Telemetria e Reinício de Simulação:** A interface deve exibir em tempo real os indicadores físicos (côvados, progresso da obra, betume, peso, empuxo, infiltração, estabilidade) e permitir reiniciar simulações com diferentes parâmetros para testes práticos.

## 4. Regras de Negócio (RN) — Fase 1

- **RN-01 (Medidas Exatas):** A aprovação estrutural exige `comprimento == 300`, `largura == 50` e `altura == 30` côvados. Desvios comprometem estabilidade ou reprovam o julgamento.
- **RN-02 (Obrigatoriedade da Madeira de Gôfer):** Apenas madeira de Gôfer suporta a pressão hidrostática do Dilúvio; outros tipos resultam em falha estrutural na simulação.
- **RN-03 (Vedação com Betume):** A taxa de infiltração de água é inversamente proporcional à cobertura de betume aplicada interna e externamente.
- **RN-04 (Relação Peso × Velocidade):** Quanto maior a carga transportada pelo jogador, menor sua velocidade de deslocamento, criando risco tático frente aos Nefilim.
- **RN-05 (Condição de Vitória):** A Fase 1 só retorna `FASE_VITORIA` quando a obra está concluída, com medidas válidas, madeira de Gôfer, vedação suficiente para impedir afundamento e estabilidade mantida durante todo o ciclo do Dilúvio.
- **RN-06 (Fidelidade ao Núcleo C):** Todas as constantes e fórmulas implementadas na camada web devem refletir os contratos definidos nos módulos em C preservados em `legacy-c/`.

## 5. Requisitos Não Funcionais (RNF)

- **RNF-01 — Execução Web Zero-Instalação:** O protótipo deve rodar diretamente em navegadores modernos (desktop e mobile) via deploy contínuo na Vercel conectado à branch `main` do GitHub.
- **RNF-02 — Arquitetura Modular:** Separação estrita entre motor físico (`src/engine`), entidades (`src/entities`), orquestração de jogo (`src/game`) e renderização/interface (`src/ui`).
- **RNF-03 — Padronização de Identificadores:** Todos os nomes de pastas, arquivos, módulos, funções e variáveis devem evitar acentos, cedilha e espaços.
- **RNF-04 — Determinismo e Testabilidade:** As funções de física em `src/engine/` devem ser puras (sem dependência do DOM ou Canvas), permitindo testes unitários e simulações reproduzíveis.
- **RNF-05 — Desempenho:** O loop de simulação e renderização em Canvas 2D deve operar de forma fluida (alvo de 60 FPS em navegadores padrão).
- **RNF-06 — Rastreabilidade:** Toda documentação oficial fica versionada em `docs/` e os protótipos originais em C ficam preservados em `legacy-c/`.
