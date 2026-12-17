import {
  CONSTANTES_ARCA,
  calcularPesoEVelocidade,
  calcularInfiltracao,
  calcularFlutuabilidade,
  calcularEstabilidade,
  avaliarFaseArca,
} from "../engine/fisicaArca.js";

export const MAPA = Object.freeze({
  largura: 800,
  altura: 460,
  floresta: { x: 40, y: 50, w: 150, h: 120 },
  betume: { x: 40, y: 290, w: 150, h: 120 },
  canteiro: { x: 560, y: 140, w: 200, h: 180 },
});

export function criarEstadoInicial(config = {}) {
  const { pesoTotal, velocidadeAtual } = calcularPesoEVelocidade(0, 0);

  return {
    status: "CONSTRUCAO", // CONSTRUCAO | DILUVIO | AVALIACAO_FINAL
    tempoRestante: CONSTANTES_ARCA.TEMPO_INICIAL,
    cooldownColeta: 0,
    jogador: {
      x: 520,
      y: 230,
      raio: 14,
      qtdMadeira: 0,
      qtdBetume: 0,
      pesoTotal,
      velocidadeAtual,
      vivo: true,
    },
    nefilins: [
      { x: 320, y: 90, vx: 0, vy: 95, minY: 60, maxY: 400, raio: 18 },
      { x: 440, y: 370, vx: 0, vy: -115, minY: 60, maxY: 400, raio: 18 },
    ],
    arca: {
      comprimento: Number(config.comprimento ?? CONSTANTES_ARCA.COMPRIMENTO_EXATO),
      largura: Number(config.largura ?? CONSTANTES_ARCA.LARGURA_EXATA),
      altura: Number(config.altura ?? CONSTANTES_ARCA.ALTURA_EXATA),
      tipoMadeira: config.tipoMadeira ?? "gofer",
      etapasConcluidas: 0,
      nivelBetume: 0,
      aguaInfiltrada: 0,
      inclinacao: 0,
    },
    diluvio: {
      ativo: false,
      intensidade: 1.0,
      tempoDecorrido: 0,
    },
    avaliacao: null,
  };
}

function dentroDoRetangulo(px, py, rect) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

export function iniciarDiluvio(estado) {
  if (estado.status !== "CONSTRUCAO") return;
  estado.status = "DILUVIO";
  estado.diluvio.ativo = true;
  estado.diluvio.tempoDecorrido = 0;
}

export function completarObraParaTeste(estado) {
  if (estado.status !== "CONSTRUCAO") return;
  estado.arca.etapasConcluidas = CONSTANTES_ARCA.TOTAL_ETAPAS;
  estado.arca.nivelBetume = 0.9;
}

export function atualizarFase1(estado, input, dt) {
  if (estado.status === "AVALIACAO_FINAL") return;

  if (estado.status === "CONSTRUCAO") {
    estado.tempoRestante = Math.max(0, estado.tempoRestante - dt);
    if (estado.tempoRestante <= 0) {
      iniciarDiluvio(estado);
      return;
    }

    // Movimento do jogador
    let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (dx !== 0 && dy !== 0) {
      dx *= 0.7071;
      dy *= 0.7071;
    }

    estado.jogador.x = Math.max(
      20,
      Math.min(MAPA.largura - 20, estado.jogador.x + dx * estado.jogador.velocidadeAtual * dt)
    );
    estado.jogador.y = Math.max(
      20,
      Math.min(MAPA.altura - 20, estado.jogador.y + dy * estado.jogador.velocidadeAtual * dt)
    );

    // Patrulha dos Nefilim e colisao
    for (const n of estado.nefilins) {
      n.y += n.vy * dt;
      if (n.y <= n.minY || n.y >= n.maxY) {
        n.vy *= -1;
      }
      const dist = Math.hypot(estado.jogador.x - n.x, estado.jogador.y - n.y);
      if (dist < estado.jogador.raio + n.raio) {
        estado.jogador.vivo = false;
        estado.status = "AVALIACAO_FINAL";
        estado.avaliacao = avaliarFaseArca(estado);
        return;
      }
    }

    // Coleta e entrega com cooldown curto
    estado.cooldownColeta = Math.max(0, estado.cooldownColeta - dt);
    if (estado.cooldownColeta <= 0) {
      if (dentroDoRetangulo(estado.jogador.x, estado.jogador.y, MAPA.floresta) && estado.jogador.qtdMadeira < 5) {
        estado.jogador.qtdMadeira += 1;
        estado.cooldownColeta = 0.35;
      } else if (dentroDoRetangulo(estado.jogador.x, estado.jogador.y, MAPA.betume) && estado.jogador.qtdBetume < 5) {
        estado.jogador.qtdBetume += 1;
        estado.cooldownColeta = 0.35;
      } else if (dentroDoRetangulo(estado.jogador.x, estado.jogador.y, MAPA.canteiro)) {
        if (estado.jogador.qtdMadeira > 0) {
          estado.arca.etapasConcluidas = Math.min(
            CONSTANTES_ARCA.TOTAL_ETAPAS,
            estado.arca.etapasConcluidas + estado.jogador.qtdMadeira
          );
          estado.jogador.qtdMadeira = 0;
        }
        if (estado.jogador.qtdBetume > 0) {
          estado.arca.nivelBetume = Math.min(1, estado.arca.nivelBetume + estado.jogador.qtdBetume * 0.1);
          estado.jogador.qtdBetume = 0;
        }
      }

      const pv = calcularPesoEVelocidade(estado.jogador.qtdMadeira, estado.jogador.qtdBetume);
      estado.jogador.pesoTotal = pv.pesoTotal;
      estado.jogador.velocidadeAtual = pv.velocidadeAtual;
    }
    return;
  }

  // Fase de simulacao do Diluvio
  if (estado.status === "DILUVIO") {
    estado.diluvio.tempoDecorrido += dt;
    const infiltracao = calcularInfiltracao(estado.arca, estado.diluvio.intensidade, dt);
    estado.arca.aguaInfiltrada = Math.min(1, estado.arca.aguaInfiltrada + infiltracao);

    const flut = calcularFlutuabilidade(estado.arca);
    const est = calcularEstabilidade(estado.arca, estado.diluvio.tempoDecorrido);
    estado.arca.inclinacao = est.inclinacao;

    const falhaImediata =
      estado.arca.tipoMadeira !== "gofer" && estado.diluvio.tempoDecorrido > 2.5;

    if (flut.afundou || est.emborcou || falhaImediata || estado.diluvio.tempoDecorrido >= CONSTANTES_ARCA.DURACAO_DILUVIO) {
      estado.status = "AVALIACAO_FINAL";
      estado.avaliacao = avaliarFaseArca(estado);
    }
  }
}
