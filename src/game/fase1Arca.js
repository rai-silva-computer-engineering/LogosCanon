import {
  CONSTANTES_ARCA,
  calcularPesoEVelocidade,
  calcularInfiltracao,
  calcularFlutuabilidade,
  calcularEstabilidade,
  avaliarConstrucao,
  avaliarFaseArca,
} from "../engine/fisicaArca.js";

// Coordenadas alinhadas ao mapa ilustrado assets/mapa-vale.jpg (800x460)
export const MAPA = Object.freeze({
  largura: 800,
  altura: 460,
  bosques: [
    { id: "cedro", nome: "Bosque de Cedro", x: 92, y: 18, w: 195, h: 112 },
    { id: "gofer", nome: "Bosque de Gofer", x: 10, y: 128, w: 168, h: 108 },
    { id: "pinho", nome: "Bosque de Pinho", x: 10, y: 242, w: 145, h: 92 },
  ],
  betume: { x: 68, y: 340, w: 245, h: 105 },
  canteiro: { x: 465, y: 92, w: 308, h: 222 },
});

// Rochas naturais alinhadas ao mapa ilustrado
export const ROCHAS = Object.freeze([
  { x: 375, y: 126, raio: 26 },
  { x: 284, y: 252, raio: 26 },
  { x: 452, y: 318, raio: 25 },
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
      x: 500,
      y: 225,
      raio: 16,
      olhandoPara: -1,
      emMovimento: false,
      qtdMadeira: 0,
      tipoMadeiraCarregada: null,
      qtdBetume: 0,
      pesoTotal,
      velocidadeAtual,
      vivo: true,
      escondido: false,
    },
    nefilins: [
      {
        x: 335,
        y: 88,
        baseX: 335,
        minY: 55,
        maxY: 365,
        vy: 66,
        olhandoPara: 1,
        raio: 22,
        raioPercepcao: 92,
        estadoIA: "PATRULHA",
        timerAlerta: 0,
      },
      {
        x: 418,
        y: 355,
        baseX: 418,
        minY: 75,
        maxY: 385,
        vy: -76,
        olhandoPara: -1,
        raio: 22,
        raioPercepcao: 92,
        estadoIA: "PATRULHA",
        timerAlerta: 0,
      },
    ],
    arca: {
      comprimento: config.comprimento ?? "",
      largura: config.largura ?? "",
      altura: config.altura ?? "",
      pavimentos: config.pavimentos ?? "",
      abertura: config.abertura ?? "",
      porta: config.porta ?? "",
      camadaBetumeAlvo: config.camadaBetumeAlvo ?? "interno",
      madeirasUsadas: [],
      etapasConcluidas: 0,
      betumeInterno: 0,
      betumeExterno: 0,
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

export function largarCarga(estado) {
  if (estado.status !== "CONSTRUCAO") return;
  estado.jogador.qtdMadeira = 0;
  estado.jogador.tipoMadeiraCarregada = null;
  estado.jogador.qtdBetume = 0;
  const pv = calcularPesoEVelocidade(0, 0);
  estado.jogador.pesoTotal = pv.pesoTotal;
  estado.jogador.velocidadeAtual = pv.velocidadeAtual;
}

export function refazerObra(estado) {
  if (estado.status !== "CONSTRUCAO") return;
  estado.tempoRestante = Math.max(0, estado.tempoRestante - CONSTANTES_ARCA.PENALIDADE_RETRABALHO);
  estado.arca.etapasConcluidas = 0;
  estado.arca.madeirasUsadas = [];
  estado.arca.betumeInterno = 0;
  estado.arca.betumeExterno = 0;
  largarCarga(estado);
  estado.eventoSom = "alerta";
}

export function definirDestinoToque(estado, x, y) {
  if (estado.status !== "CONSTRUCAO") return;
  estado.destinoToque = {
    x: Math.max(24, Math.min(MAPA.largura - 24, x)),
    y: Math.max(24, Math.min(MAPA.altura - 24, y)),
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

    estado.jogador.emMovimento = dx !== 0 || dy !== 0;
    if (dx !== 0) estado.jogador.olhandoPara = dx > 0 ? 1 : -1;

    let nx = Math.max(24, Math.min(MAPA.largura - 24, estado.jogador.x + dx * estado.jogador.velocidadeAtual * dt));
    let ny = Math.max(24, Math.min(MAPA.altura - 24, estado.jogador.y + dy * estado.jogador.velocidadeAtual * dt));

    let escondido = false;
    for (const r of ROCHAS) {
      const distR = Math.hypot(nx - r.x, ny - r.y);
      const minDist = r.raio + estado.jogador.raio;
      if (distR < minDist && distR > 0.001) {
        nx = r.x + ((nx - r.x) / distR) * minDist;
        ny = r.y + ((ny - r.y) / distR) * minDist;
      }
      if (distR <= minDist + 18) escondido = true;
    }

    estado.jogador.x = nx;
    estado.jogador.y = ny;
    estado.jogador.escondido = escondido;

    // IA dos Nefilim
    for (const n of estado.nefilins) {
      const dist = Math.hypot(estado.jogador.x - n.x, estado.jogador.y - n.y);
      const raioEfetivo = estado.jogador.escondido ? n.raioPercepcao * 0.45 : n.raioPercepcao;
      const noCanteiro = dentroDoRetangulo(estado.jogador.x, estado.jogador.y, MAPA.canteiro);

      if (dist < raioEfetivo && !noCanteiro) {
        if (n.estadoIA === "PATRULHA") {
          n.estadoIA = "ALERTA";
          n.timerAlerta = 0.5;
          estado.eventoSom = "alerta";
        } else if (n.estadoIA === "ALERTA") {
          n.timerAlerta -= dt;
          if (n.timerAlerta <= 0) n.estadoIA = "PERSEGUICAO";
        }
      } else if (dist > n.raioPercepcao * 1.45 || noCanteiro) {
        n.estadoIA = "PATRULHA";
      }

      if (n.estadoIA === "PERSEGUICAO") {
        const vx = (estado.jogador.x - n.x) / Math.max(1, dist);
        const vy = (estado.jogador.y - n.y) / Math.max(1, dist);
        n.x += vx * 98 * dt;
        n.y += vy * 98 * dt;
        if (vx !== 0) n.olhandoPara = vx > 0 ? 1 : -1;
      } else if (n.estadoIA === "PATRULHA") {
        if (Math.abs(n.x - n.baseX) > 2) {
          const dirX = Math.sign(n.baseX - n.x);
          n.x += dirX * 60 * dt;
          n.olhandoPara = dirX;
        }
        n.y += n.vy * dt;
        if (n.y <= n.minY || n.y >= n.maxY) {
          n.vy *= -1;
          n.y = Math.max(n.minY, Math.min(n.maxY, n.y));
        }
      }

      if (Math.hypot(estado.jogador.x - n.x, estado.jogador.y - n.y) < estado.jogador.raio + n.raio - 6) {
        estado.jogador.vivo = false;
        estado.status = "AVALIACAO_FINAL";
        estado.avaliacao = avaliarFaseArca(estado);
        estado.eventoSom = "derrota";
        return;
      }
    }

    // Coleta nos 3 bosques, poco de betume e entrega no canteiro
    estado.cooldownColeta = Math.max(0, estado.cooldownColeta - dt);
    if (estado.cooldownColeta <= 0) {
      for (const b of MAPA.bosques) {
        if (
          dentroDoRetangulo(estado.jogador.x, estado.jogador.y, b) &&
          estado.jogador.qtdMadeira < 5 &&
          (estado.jogador.tipoMadeiraCarregada === null || estado.jogador.tipoMadeiraCarregada === b.id)
        ) {
          estado.jogador.qtdMadeira += 1;
          estado.jogador.tipoMadeiraCarregada = b.id;
          estado.cooldownColeta = 0.38;
          estado.eventoSom = "coleta";
          break;
        }
      }

      if (dentroDoRetangulo(estado.jogador.x, estado.jogador.y, MAPA.betume) && estado.jogador.qtdBetume < 5) {
        estado.jogador.qtdBetume += 1;
        estado.cooldownColeta = 0.38;
        estado.eventoSom = "coleta";
      } else if (dentroDoRetangulo(estado.jogador.x, estado.jogador.y, MAPA.canteiro)) {
        let entregou = false;
        if (estado.jogador.qtdMadeira > 0 && estado.jogador.tipoMadeiraCarregada) {
          estado.arca.etapasConcluidas = Math.min(
            CONSTANTES_ARCA.TOTAL_ETAPAS,
            estado.arca.etapasConcluidas + estado.jogador.qtdMadeira
          );
          if (!estado.arca.madeirasUsadas.includes(estado.jogador.tipoMadeiraCarregada)) {
            estado.arca.madeirasUsadas.push(estado.jogador.tipoMadeiraCarregada);
          }
          estado.jogador.qtdMadeira = 0;
          estado.jogador.tipoMadeiraCarregada = null;
          entregou = true;
        }

        if (estado.jogador.qtdBetume > 0) {
          const incremento = estado.jogador.qtdBetume * 0.2;
          if (estado.arca.camadaBetumeAlvo === "interno") {
            estado.arca.betumeInterno = Math.min(1, estado.arca.betumeInterno + incremento);
          } else {
            estado.arca.betumeExterno = Math.min(1, estado.arca.betumeExterno + incremento);
          }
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

  // Diluvio
  if (estado.status === "DILUVIO") {
    estado.diluvio.tempoDecorrido += dt;
    const infiltracao = calcularInfiltracao(estado.arca, estado.diluvio.intensidade, dt);
    estado.arca.aguaInfiltrada = Math.min(1, estado.arca.aguaInfiltrada + infiltracao);

    const build = avaliarConstrucao(estado.arca);
    const flut = calcularFlutuabilidade(estado.arca);
    const est = calcularEstabilidade(estado.arca, estado.diluvio.tempoDecorrido);
    estado.arca.inclinacao = est.inclinacao;

    const falhaEstruturalRapida =
      (!build.apenasGofer || !build.obraConcluida || !build.dimensoesValidas) &&
      estado.diluvio.tempoDecorrido > 3.0;

    if (
      flut.afundou ||
      est.emborcou ||
      falhaEstruturalRapida ||
      estado.diluvio.tempoDecorrido >= CONSTANTES_ARCA.DURACAO_DILUVIO
    ) {
      estado.status = "AVALIACAO_FINAL";
      estado.avaliacao = avaliarFaseArca(estado);
      estado.eventoSom = estado.avaliacao.vitoria ? "vitoria" : "derrota";
    }
  }
}
