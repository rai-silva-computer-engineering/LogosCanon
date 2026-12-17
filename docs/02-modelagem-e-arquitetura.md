# Logos Canon — Modelagem de Software e Arquitetura

**Versão:** 1.0  
**Status:** Oficial (Baseline Greenfield)  
**Projeto:** Logos Canon  
**Repositório:** `rai-silva-computer-engineering/LogosCanon`  
**Autor:** Raí Da Cruz Silva

## 1. Estilo Arquitetural

O **Logos Canon** adota uma **Arquitetura em Camadas com Domínio Isolado**, inspirada em boas práticas de Modelagem de Software e Métodos e Técnicas de Engenharia de Software:

1. **Camada de Motor Físico (`src/engine/`):** Regras matemáticas e físicas puras (independentes de tela ou entrada do usuário). Espelha diretamente os módulos originalmente modelados em C (`materiais`, `construcao`, `impermeabilizacao`, `flutuabilidade`, `estabilidade`, `diluvio`, `avaliacao`).
2. **Camada de Entidades (`src/entities/`):** Representação de estado e comportamento de `Jogador`, `Nefilim` e `Arca`.
3. **Camada de Orquestração de Jogo (`src/game/`):** Loop principal da fase (`fase1Arca.js`), controle de tempo, colisões, transições de estado e integração entre entidades e motor físico.
4. **Camada de Apresentação e Entrada (`src/ui/`):** Renderização em Canvas 2D (`renderer.js`), painel de telemetria física e captura de comandos (`controls.js`).

> **Regra de Dependência:** `ui` → `game` → `entities` / `engine`. A camada `engine` nunca importa módulos de `ui` ou do navegador (`window`, `document`).

## 2. Estrutura Oficial de Diretórios

```text
LogosCanon/
├── index.html                        # Ponto de entrada web (deploy automático na Vercel)
├── styles.css                        # Estilização do simulador e HUD de telemetria
├── manifest.json                     # Configuração PWA (instalação em tela cheia no celular)
├── README.md                         # Visão geral do projeto e acesso ao protótipo
├── docs/
│   ├── 01-requisitos-e-escopo.md     # Requisitos (RF, RNF, RN) e escopo das fases
│   ├── 02-modelagem-e-arquitetura.md # Arquitetura, modelo de domínio e estados
│   └── GDD.md                        # Game Design Document (visão criativa)
├── src/
│   ├── engine/
│   │   └── fisicaArca.js             # Motor físico puro (materiais, construção, betume, empuxo, estabilidade e avaliação)
│   ├── game/
│   │   └── fase1Arca.js              # Entidades, mapa, rotas dos Nefilim e loop de simulação da Fase 1
│   └── ui/
│       └── app.js                    # Renderização Canvas 2D, controles teclado/touch e painel de telemetria
└── legacy-c/                         # Preservação histórica dos arquivos bloco-01 a bloco-27 em C
