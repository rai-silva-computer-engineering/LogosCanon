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
  floresta: { x: 26, y: 34, w: 170, h: 150 },
  betume: { x: 30, y: 280, w: 165, h: 140 },
  canteiro: { x: 545, y: 120, w: 225, h: 215 },
});

export const ROCHAS = Object.freeze([
  { x: 265, y: 235, raio: 24 },
  { x: 470, y: 125, raio: 22 },
  { x: 455, y: 350, raio: 24 },
]);

export function criarEstadoInicial(config = {}) {
  const { pesoTotal, velocidadeAtual } = calcularPesoEVelocidade(0, 0);

  return {
    status: "PREPARACAO", // PREPARACAO | CONSTRUCAO | DILUVIO | AVALIACAO_FINAL
    tempoRestante: CONSTANTES_ARCA.TEMPO_INICIAL,
    cooldownColeta: 0,
    eventoSom: null,
    destinoToque: null,
    jogador: {
      x: 505,
      y: 235,
      raio: 13,
      olhandoPara: -1,
      qtdMadeira: 0,
      qtdBetume: 0,
      pesoTotal,
      velocidadeAtual,
      vivo: true,
      escondido: false,
    },
    nefilins: [
      {
        x: 325,
        y: 95,
        baseX: 325,
        minY: 65,
        maxY: 395,
        vy: 76,
        raio: 18,
        raioPercepcao: 92,
        estadoIA: "PATRULHA", // PATRULHA | ALERTA | PERSEGUICAO
        timerAlerta: 0,
      },
      {
        x: 415,
        y: 365,
        baseX: 415,
        minY: 65,
        maxY: 395,
        vy: -88,
        raio: 18,
        raioPercepcao: 92,
        estadoIA: "PATRULHA",
        timerAlerta: 0,
      },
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

export function iniciarConstrucao(estado) {
  if (estado.status === "PREPARACAO") {
    estado.status = "CONSTRUCAO";
  }
}

export function iniciarDiluvio(estado) {
  if (estado.status !== "CONSTRUCAO" && estado.status !== "PREPARACAO") return;
  estado.status = "DILUVIO";
  estado.diluvio.ativo = true;
  estado.diluvio.tempoDecorrido = 0;
  estado.eventoSom = "trovao";
}

export function completarObraParaTeste(estado) {
  if (estado.status === "PREPARACAO") estado.status = "CONSTRUCAO";
  if (estado.status !== "CONSTRUCAO") return;
  estado.arca.etapasConcluidas = CONSTANTES_ARCA.TOTAL_ETAPAS;
  estado.arca.nivelBetume = 0.9;
  estado.eventoSom = "entrega";
}

export function largarCarga(estado) {
  if (estado.status !== "CONSTRUCAO") return;
  estado.jogador.qtdMadeira = 0;
  estado.jogador.qtdBetume = 0;
  const pv = calcularPesoEVelocidade(0, 0);
  estado.jogador.pesoTotal = pv.pesoTotal;
  estado.jogador.velocidadeAtual = pv.velocidadeAtual;
}

export function definirDestinoToque(estado, x, y) {
  if (estado.status !== "CONSTRUCAO") return;
  estado.destinoToque = {
    x: Math.max(20, Math.min(MAPA.largura - 20, x)),
    y: Math.max(20, Math.min(MAPA.altura - 20, y)),
  };
}

export function atualizarFase1(estado, input, dt) {
  estado.eventoSom = null;
  if (estado.status === "PREPARACAO" || estado.status === "AVALIACAO_FINAL") return;

  if (estado.status === "CONSTRUCAO") {
    estado.tempoRestante = Math.max(0, estado.tempoRestante - dt);
    if (estado.tempoRestante <= 0) {
      iniciarDiluvio(estado);
      return;
    }

    // Movimento por teclado/D-pad ou toque direto no mapa
    let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    if (dx !== 0 || dy !== 0) {
      estado.destinoToque = null;
      if (dx !== 0 && dy !== 0) {
        dx *= 0.7071;
        dy *= 0.7071;
      }
    } else if (estado.destinoToque) {
      const vx = estado.destinoToque.x - estado.jogador.x;
      const vy = estado.destinoToque.y - estado.jogador.y;
      const dist = Math.hypot(vx, vy);
      if (dist > 6) {
        dx = vx / dist;
        dy = vy / dist;
      } else {
        estado.destinoToque = null;
      }
    }

    if (dx !== 0) estado.jogador.olhandoPara = dx > 0 ? 1 : -1;

    let nx = Math.max(20, Math.min(MAPA.largura - 20, estado.jogador.x + dx * estado.jogador.velocidadeAtual * dt));
    let ny = Math.max(20, Math.min(MAPA.altura - 20, estado.jogador.y + dy * estado.jogador.velocidadeAtual * dt));

    // Colisao suave com rochas e verificacao de cobertura
    let escondido = false;
    for (const r of ROCHAS) {
      const distR = Math.hypot(nx - r.x, ny - r.y);
      const minDist = r.raio + estado.jogador.raio;
      if (distR < minDist && distR > 0.001) {
        nx = r.x + ((nx - r.x) / distR) * minDist;
        ny = r.y + ((ny - r.y) / distR) * minDist;
      }
      if (distR <= minDist + 16) escondido = true;
    }

    estado.jogador.x = nx;
    estado.jogador.y = ny;
    estado.jogador.escondido = escondido;

    // IA dos Nefilim (PATRULHA -> ALERTA -> PERSEGUICAO)
    for (const n of estado.nefilins) {
      const dist = Math.hypot(estado.jogador.x - n.x, estado.jogador.y - n.y);
      const raioEfetivo = estado.jogador.escondido ? n.raioPercepcao * 0.45 : n.raioPercepcao;

      if (dist < raioEfetivo && !dentroDoRetangulo(estado.jogador.x, estado.jogador.y, MAPA.canteiro)) {
        if (n.estadoIA === "PATRULHA") {
          n.estadoIA = "ALERTA";
          n.timerAlerta = 0.45;
          estado.eventoSom = "alerta";
        } else if (n.estadoIA === "ALERTA") {
          n.timerAlerta -= dt;
          if (n.timerAlerta <= 0) n.estadoIA = "PERSEGUICAO";
        }
      } else if (dist > n.raioPercepcao * 1.45 || dentroDoRetangulo(estado.jogador.x, estado.jogador.y, MAPA.canteiro)) {
        n.estadoIA = "PATRULHA";
      }

      if (n.estadoIA === "PERSEGUICAO") {
        const vx = (estado.jogador.x - n.x) / Math.max(1, dist);
        const vy = (estado.jogador.y - n.y) / Math.max(1, dist);
        n.x += vx * 108 * dt;
        n.y += vy * 108 * dt;
      } else if (n.estadoIA === "PATRULHA") {
        // Retorna suavemente para a trilha base
        if (Math.abs(n.x - n.baseX) > 2) {
          n.x += Math.sign(n.baseX - n.x) * 65 * dt;
        }
        n.y += n.vy * dt;
        if (n.y <= n.minY || n.y >= n.maxY) {
          n.vy *= -1;
          n.y = Math.max(n.minY, Math.min(n.maxY, n.y));
        }
      }

      const distFinal = Math.hypot(estado.jogador.x - n.x, estado.jogador.y - n.y);
      if (distFinal < estado.jogador.raio + n.raio - 2) {
        estado.jogador.vivo = false;
        estado.status = "AVALIACAO_FINAL";
        estado.avaliacao = avaliarFaseArca(estado);
        estado.eventoSom = "derrota";
        return;
      }
    }

    // Coleta e entrega
    estado.cooldownColeta = Math.max(0, estado.cooldownColeta - dt);
    if (estado.cooldownColeta <= 0) {
      if (dentroDoRetangulo(estado.jogador.x, estado.jogador.y, MAPA.floresta) && estado.jogador.qtdMadeira < 5) {
        estado.jogador.qtdMadeira += 1;
        estado.cooldownColeta = 0.38;
        estado.eventoSom = "coleta";
      } else if (dentroDoRetangulo(estado.jogador.x, estado.jogador.y, MAPA.betume) && estado.jogador.qtdBetume < 5) {
        estado.jogador.qtdBetume += 1;
        estado.cooldownColeta = 0.38;
        estado.eventoSom = "coleta";
      } else if (dentroDoRetangulo(estado.jogador.x, estado.jogador.y, MAPA.canteiro)) {
        let entregou = false;
        if (estado.jogador.qtdMadeira > 0) {
          estado.arca.etapasConcluidas = Math.min(
            CONSTANTES_ARCA.TOTAL_ETAPAS,
            estado.arca.etapasConcluidas + estado.jogador.qtdMadeira
          );
          estado.jogador.qtdMadeira = 0;
          entregou = true;
        }
        if (estado.jogador.qtdBetume > 0) {
          estado.arca.nivelBetume = Math.min(1, estado.arca.nivelBetume + estado.jogador.qtdBetume * 0.1);
          estado.jogador.qtdBetume = 0;
          entregou = true;
        }
        if (entregou) estado.eventoSom = "entrega";
      }

      const pv = calcularPesoEVelocidade(estado.jogador.qtdMadeira, estado.jogador.qtdBetume);
      estado.jogador.pesoTotal = pv.pesoTotal;
      estado.jogador.velocidadeAtual = pv.velocidadeAtual;
    }
    return;
  }

  // Simulacao do Diluvio
  if (estado.status === "DILUVIO") {
    estado.diluvio.tempoDecorrido += dt;
    const infiltracao = calcularInfiltracao(estado.arca, estado.diluvio.intensidade, dt);
    estado.arca.aguaInfiltrada = Math.min(1, estado.arca.aguaInfiltrada + infiltracao);

    const flut = calcularFlutuabilidade(estado.arca);
    const est = calcularEstabilidade(estado.arca, estado.diluvio.tempoDecorrido);
    estado.arca.inclinacao = est.inclinacao;

    const falhaImediata =
      estado.arca.tipoMadeira !== "gofer" && estado.diluvio.tempoDecorrido > 2.5;

    if (
      flut.afundou ||
      est.emborcou ||
      falhaImediata ||
      estado.diluvio.tempoDecorrido >= CONSTANTES_ARCA.DURACAO_DILUVIO
    ) {
      estado.status = "AVALIACAO_FINAL";
      estado.avaliacao = avaliarFaseArca(estado);
      estado.eventoSom = estado.avaliacao.vitoria ? "vitoria" : "derrota";
    }
  }
}
