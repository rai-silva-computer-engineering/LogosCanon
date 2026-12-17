import {
  CONSTANTES_ARCA,
  calcularFlutuabilidade,
  gerarBoletimEngenharia,
} from "../engine/fisicaArca.js";
import {
  MAPA,
  ROCHAS,
  criarEstadoInicial,
  iniciarConstrucao,
  atualizarFase1,
  iniciarDiluvio,
  completarObraParaTeste,
  largarCarga,
  definirDestinoToque,
} from "../game/fase1Arca.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const els = {
  statusBadge: document.getElementById("statusBadge"),
  briefingOverlay: document.getElementById("briefingOverlay"),
  btnStart: document.getElementById("btnStart"),
  btnSom: document.getElementById("btnSom"),
  btnLargar: document.getElementById("btnLargar"),
  btnDiluvio: document.getElementById("btnDiluvio"),
  btnAutoBuild: document.getElementById("btnAutoBuild"),
  btnReset: document.getElementById("btnReset"),
  mTempo: document.getElementById("mTempo"),
  mEtapas: document.getElementById("mEtapas"),
  mBetume: document.getElementById("mBetume"),
  mCarga: document.getElementById("mCarga"),
  mPesoVel: document.getElementById("mPesoVel"),
  mEmpuxo: document.getElementById("mEmpuxo"),
  mInfiltracao: document.getElementById("mInfiltracao"),
  mInclinacao: document.getElementById("mInclinacao"),
  inComp: document.getElementById("inComp"),
  inLarg: document.getElementById("inLarg"),
  inAlt: document.getElementById("inAlt"),
  inMadeira: document.getElementById("inMadeira"),
  verdictText: document.getElementById("verdictText"),
  boletimList: document.getElementById("boletimList"),
};

// Audio procedural leve (Web Audio API)
let somAtivo = true;
let audioCtx = null;

function tocarSom(tipo) {
  if (!somAtivo) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    const agora = audioCtx.currentTime;

    if (tipo === "coleta") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(260, agora);
      osc.frequency.exponentialRampToValueAtTime(420, agora + 0.08);
      gain.gain.setValueAtTime(0.08, agora);
      gain.gain.exponentialRampToValueAtTime(0.001, agora + 0.1);
      osc.start(agora);
      osc.stop(agora + 0.1);
    } else if (tipo === "entrega") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(440, agora);
      osc.frequency.exponentialRampToValueAtTime(660, agora + 0.14);
      gain.gain.setValueAtTime(0.09, agora);
      gain.gain.exponentialRampToValueAtTime(0.001, agora + 0.16);
      osc.start(agora);
      osc.stop(agora + 0.16);
    } else if (tipo === "alerta") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(160, agora);
      osc.frequency.linearRampToValueAtTime(120, agora + 0.18);
      gain.gain.setValueAtTime(0.07, agora);
      gain.gain.exponentialRampToValueAtTime(0.001, agora + 0.2);
      osc.start(agora);
      osc.stop(agora + 0.2);
    } else if (tipo === "trovao" || tipo === "derrota") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(95, agora);
      osc.frequency.exponentialRampToValueAtTime(42, agora + 0.45);
      gain.gain.setValueAtTime(0.11, agora);
      gain.gain.exponentialRampToValueAtTime(0.001, agora + 0.48);
      osc.start(agora);
      osc.stop(agora + 0.48);
    } else if (tipo === "vitoria") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523, agora);
      osc.frequency.setValueAtTime(659, agora + 0.12);
      osc.frequency.setValueAtTime(784, agora + 0.24);
      gain.gain.setValueAtTime(0.1, agora);
      gain.gain.exponentialRampToValueAtTime(0.001, agora + 0.45);
      osc.start(agora);
      osc.stop(agora + 0.45);
    }
  } catch {
    // Ignora bloqueio de audio do navegador
  }
}

const input = { up: false, down: false, left: false, right: false };

function lerConfigUI() {
  return {
    comprimento: Number(els.inComp.value),
    largura: Number(els.inLarg.value),
    altura: Number(els.inAlt.value),
    tipoMadeira: els.inMadeira.value,
  };
}

let estado = criarEstadoInicial(lerConfigUI());

function sincronizarConfig() {
  if (estado.status === "PREPARACAO" || estado.status === "CONSTRUCAO") {
    const cfg = lerConfigUI();
    estado.arca.comprimento = cfg.comprimento;
    estado.arca.largura = cfg.largura;
    estado.arca.altura = cfg.altura;
    estado.arca.tipoMadeira = cfg.tipoMadeira;
  }
}

[els.inComp, els.inLarg, els.inAlt, els.inMadeira].forEach((el) => {
  el.addEventListener("change", sincronizarConfig);
});

els.btnStart.addEventListener("click", () => {
  iniciarConstrucao(estado);
  els.briefingOverlay.classList.add("hidden");
  els.verdictText.textContent = "Obra em andamento. Colete Madeira de Gofer e Betume para vedar a Arca.";
});

els.btnSom.addEventListener("click", () => {
  somAtivo = !somAtivo;
  els.btnSom.textContent = somAtivo ? "Som: ON" : "Som: OFF";
});

els.btnLargar.addEventListener("click", () => largarCarga(estado));
els.btnDiluvio.addEventListener("click", () => {
  els.briefingOverlay.classList.add("hidden");
  iniciarDiluvio(estado);
});
els.btnAutoBuild.addEventListener("click", () => {
  els.briefingOverlay.classList.add("hidden");
  completarObraParaTeste(estado);
});
els.btnReset.addEventListener("click", () => {
  estado = criarEstadoInicial(lerConfigUI());
  els.briefingOverlay.classList.remove("hidden");
  els.verdictText.textContent = "Simulacao reiniciada. Revise os parametros e inicie a construcao.";
});

// Toque / clique direto no Canvas para mover Noe
canvas.addEventListener("pointerdown", (e) => {
  if (estado.status !== "CONSTRUCAO") return;
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * MAPA.largura;
  const y = ((e.clientY - rect.top) / rect.height) * MAPA.altura;
  definirDestinoToque(estado, x, y);
});

const keyMap = {
  ArrowUp: "up", w: "up", W: "up",
  ArrowDown: "down", s: "down", S: "down",
  ArrowLeft: "left", a: "left", A: "left",
  ArrowRight: "right", d: "right", D: "right",
};

window.addEventListener("keydown", (e) => {
  if (keyMap[e.key]) {
    e.preventDefault();
    input[keyMap[e.key]] = true;
  }
});

window.addEventListener("keyup", (e) => {
  if (keyMap[e.key]) input[keyMap[e.key]] = false;
});

document.querySelectorAll(".pad-btn").forEach((btn) => {
  const dir = btn.dataset.dir;
  const start = (e) => { e.preventDefault(); input[dir] = true; };
  const stop = (e) => { e.preventDefault(); input[dir] = false; };
  btn.addEventListener("pointerdown", start);
  btn.addEventListener("pointerup", stop);
  btn.addEventListener("pointerleave", stop);
  btn.addEventListener("pointercancel", stop);
});

function desenharArvoreCipreste(x, y, escala = 1) {
  ctx.fillStyle = "rgba(0,0,0,0.2)";
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 14 * escala, 13 * escala, 5 * escala, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#5c3a21";
  ctx.fillRect(x - 3 * escala, y + 2 * escala, 6 * escala, 13 * escala);

  ctx.fillStyle = "#2d5a27";
  ctx.beginPath();
  ctx.moveTo(x, y - 24 * escala);
  ctx.lineTo(x - 14 * escala, y + 6 * escala);
  ctx.lineTo(x + 14 * escala, y + 6 * escala);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#3f7a37";
  ctx.beginPath();
  ctx.moveTo(x, y - 24 * escala);
  ctx.lineTo(x - 8 * escala, y + 4 * escala);
  ctx.lineTo(x + 5 * escala, y + 4 * escala);
  ctx.closePath();
  ctx.fill();
}

function desenharConstrucao(agoraSec) {
  // Solo natural pre-diluviano (terra ocre e colinas suaves)
  const gradSolo = ctx.createLinearGradient(0, 0, MAPA.largura, MAPA.altura);
  gradSolo.addColorStop(0, "#8d7b56");
  gradSolo.addColorStop(0.55, "#b39567");
  gradSolo.addColorStop(1, "#9a7d52");
  ctx.fillStyle = gradSolo;
  ctx.fillRect(0, 0, MAPA.largura, MAPA.altura);

  // Trilhas batidas ligando Floresta, Betume e Canteiro
  ctx.strokeStyle = "rgba(218, 193, 148, 0.55)";
  ctx.lineWidth = 34;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(150, 125);
  ctx.quadraticCurveTo(360, 175, 575, 225);
  ctx.moveTo(150, 345);
  ctx.quadraticCurveTo(360, 290, 575, 235);
  ctx.stroke();
  ctx.lineWidth = 1;

  // Area da Floresta de Gofer
  ctx.fillStyle = "rgba(42, 75, 39, 0.45)";
  ctx.beginPath();
  ctx.roundRect(MAPA.floresta.x, MAPA.floresta.y, MAPA.floresta.w, MAPA.floresta.h, 14);
  ctx.fill();

  const arvores = [
    [55, 72, 1.05], [98, 66, 1.15], [148, 76, 1.0],
    [62, 122, 1.1], [116, 118, 1.0], [164, 134, 0.95], [82, 160, 0.9],
  ];
  for (const [ax, ay, sc] of arvores) desenharArvoreCipreste(ax, ay, sc);

  ctx.fillStyle = "#fef9c3";
  ctx.font = "bold 12px system-ui";
  ctx.fillText(`FLORESTA (${estado.arca.tipoMadeira.toUpperCase()})`, MAPA.floresta.x + 12, MAPA.floresta.y + 18);

  // Poco natural de Betume
  ctx.fillStyle = "#3f3328";
  ctx.beginPath();
  ctx.ellipse(112, 352, 76, 56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#171412";
  ctx.beginPath();
  ctx.ellipse(112, 352, 62, 43, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bolhas sutis no betume
  for (let i = 0; i < 4; i++) {
    const bx = 82 + i * 20;
    const by = 342 + (i % 2) * 18;
    const r = 3 + Math.abs(Math.sin(agoraSec * 2 + i)) * 3.5;
    ctx.strokeStyle = "rgba(217, 119, 6, 0.55)";
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#fde68a";
  ctx.font = "bold 12px system-ui";
  ctx.fillText("POCO DE BETUME", 56, 294);

  // Canteiro da Arca (evolucao por etapas + vedacao de betume)
  ctx.fillStyle = "rgba(82, 57, 36, 0.35)";
  ctx.beginPath();
  ctx.roundRect(MAPA.canteiro.x, MAPA.canteiro.y, MAPA.canteiro.w, MAPA.canteiro.h, 12);
  ctx.fill();

  const x0 = MAPA.canteiro.x + 22;
  const y0 = MAPA.canteiro.y + 52;
  const wArca = 180;
  const hArca = 112;
  const etapas = estado.arca.etapasConcluidas;

  // Estacas e marcacao no solo (sempre visivel)
  ctx.strokeStyle = "rgba(254, 243, 199, 0.65)";
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(x0, y0, wArca, hArca);
  ctx.setLineDash([]);

  // Quilha e costelas (etapas 1 a 10)
  if (etapas > 0) {
    const costelas = Math.min(10, etapas);
    ctx.fillStyle = "#78350f";
    ctx.fillRect(x0 + 6, y0 + hArca / 2 - 4, wArca - 12, 8);
    for (let i = 0; i < costelas; i++) {
      const cx = x0 + 12 + i * ((wArca - 24) / 9);
      ctx.fillStyle = "#92400e";
      ctx.fillRect(cx - 3, y0 + 6, 6, hArca - 12);
    }
  }

  // Casco de madeira fechando (etapas 11 a 20)
  if (etapas > 10) {
    const progCasco = (etapas - 10) / 10;
    ctx.fillStyle = "#a16207";
    ctx.fillRect(x0 + 4, y0 + 6, (wArca - 8) * progCasco, hArca - 12);
    ctx.strokeStyle = "#451a03";
    for (let p = 1; p <= 5; p++) {
      const py = y0 + 6 + ((hArca - 12) / 6) * p;
      ctx.beginPath();
      ctx.moveTo(x0 + 4, py);
      ctx.lineTo(x0 + 4 + (wArca - 8) * progCasco, py);
      ctx.stroke();
    }
  }

  // Cobertura de betume (escurece/impermeabiliza visualmente o casco)
  if (estado.arca.nivelBetume > 0) {
    ctx.fillStyle = `rgba(24, 18, 14, ${estado.arca.nivelBetume * 0.52})`;
    ctx.fillRect(x0 + 4, y0 + 6, wArca - 8, hArca - 12);
  }

  ctx.fillStyle = "#fef3c7";
  ctx.font = "bold 13px system-ui";
  ctx.fillText(`CANTEIRO DA ARCA (${etapas}/20)`, MAPA.canteiro.x + 24, MAPA.canteiro.y + 30);
  ctx.font = "11px system-ui";
  ctx.fillText(`Betume: ${Math.round(estado.arca.nivelBetume * 100)}%`, MAPA.canteiro.x + 24, MAPA.canteiro.y + 188);

  // Rochas de cobertura
  for (const r of ROCHAS) {
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath();
    ctx.ellipse(r.x + 4, r.y + r.raio * 0.65, r.raio * 1.05, r.raio * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#6b635b";
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.raio, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#877d73";
    ctx.beginPath();
    ctx.arc(r.x - 5, r.y - 5, r.raio * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // Marcador discreto do destino de toque
  if (estado.destinoToque) {
    ctx.strokeStyle = "rgba(254, 243, 199, 0.7)";
    ctx.beginPath();
    ctx.arc(estado.destinoToque.x, estado.destinoToque.y, 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Nefilim (humanos gigantes rusticos com anel discreto no solo — sem laser)
  for (const n of estado.nefilins) {
    ctx.beginPath();
    ctx.arc(n.x, n.y + 6, n.raioPercepcao, 0, Math.PI * 2);
    ctx.strokeStyle =
      n.estadoIA === "PERSEGUICAO"
        ? "rgba(220, 38, 38, 0.48)"
        : n.estadoIA === "ALERTA"
        ? "rgba(245, 158, 11, 0.42)"
        : "rgba(68, 52, 38, 0.28)";
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Sombra no chao
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(n.x, n.y + 18, 17, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Corpo rustico (couro/pele)
    ctx.fillStyle = "#573b26";
    ctx.beginPath();
    ctx.roundRect(n.x - 13, n.y - 8, 26, 24, 7);
    ctx.fill();

    // Cabeca e barba escura
    ctx.fillStyle = "#c68b59";
    ctx.beginPath();
    ctx.arc(n.x, n.y - 14, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#291d16";
    ctx.fillRect(n.x - 6, n.y - 11, 12, 6);

    // Clava rustica de madeira
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(n.x + 12, n.y + 2);
    ctx.lineTo(n.x + 22, n.y + 14);
    ctx.stroke();
    ctx.lineWidth = 1;

    if (n.estadoIA !== "PATRULHA") {
      ctx.fillStyle = n.estadoIA === "PERSEGUICAO" ? "#ef4444" : "#fbbf24";
      ctx.font = "bold 16px system-ui";
      ctx.fillText(n.estadoIA === "PERSEGUICAO" ? "!" : "?", n.x - 4, n.y - 28);
    }
  }

  // Noe (tunica clara, barba grisalha, carga visivel)
  const j = estado.jogador;
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.ellipse(j.x, j.y + 13, 11, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = j.escondido ? "#cbd5e1" : "#e7dec8";
  ctx.beginPath();
  ctx.roundRect(j.x - 8, j.y - 4, 16, 16, 5);
  ctx.fill();

  // Cinto de couro
  ctx.fillStyle = "#78350f";
  ctx.fillRect(j.x - 8, j.y + 4, 16, 3);

  // Cabeca e barba grisalha
  ctx.fillStyle = "#d6a47c";
  ctx.beginPath();
  ctx.arc(j.x, j.y - 10, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d1d5db";
  ctx.fillRect(j.x - 4.5, j.y - 7, 9, 4.5);

  // Carga visual: toras de madeira / cantaro de betume
  if (j.qtdMadeira > 0) {
    ctx.fillStyle = "#7c2d12";
    ctx.fillRect(j.x - 13, j.y - 3, 26, 5);
  }
  if (j.qtdBetume > 0) {
    ctx.fillStyle = "#1c1917";
    ctx.beginPath();
    ctx.arc(j.x + j.olhandoPara * 10, j.y + 5, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clima escurecendo conforme o tempo cai
  const progressoClima = 1 - estado.tempoRestante / CONSTANTES_ARCA.TEMPO_INICIAL;
  if (progressoClima > 0.35) {
    const op = Math.min(0.42, (progressoClima - 0.35) * 0.65);
    ctx.fillStyle = `rgba(15, 23, 42, ${op})`;
    ctx.fillRect(0, 0, MAPA.largura, MAPA.altura);
  }
}

function desenharDiluvio() {
  const t = estado.diluvio.tempoDecorrido;
  const relampago = Math.sin(t * 9) > 0.97 ? 0.25 : 0;

  ctx.fillStyle = relampago > 0 ? "#1e3a5f" : "#0b192c";
  ctx.fillRect(0, 0, MAPA.largura, MAPA.altura);

  // Chuva inclinada
  ctx.strokeStyle = "rgba(186, 230, 253, 0.38)";
  for (let i = 0; i < 80; i++) {
    const rx = (i * 73 + t * 280) % MAPA.largura;
    const ry = (i * 41 + t * 460) % MAPA.altura;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 7, ry + 18);
    ctx.stroke();
  }

  // Onda traseira
  ctx.fillStyle = "rgba(3, 105, 161, 0.55)";
  ctx.beginPath();
  ctx.moveTo(0, MAPA.altura);
  for (let x = 0; x <= MAPA.largura; x += 20) {
    ctx.lineTo(x, 255 + Math.sin(x * 0.018 - t * 2.4) * 12);
  }
  ctx.lineTo(MAPA.largura, MAPA.altura);
  ctx.closePath();
  ctx.fill();

  // Arca em perfil
  const afundamentoPx = estado.arca.aguaInfiltrada * 95;
  const arcaY = 236 + Math.sin(t * 2.5) * 10 + afundamentoPx;

  ctx.save();
  ctx.translate(400, arcaY);
  ctx.rotate((estado.arca.inclinacao * Math.PI) / 180);

  // Casco
  ctx.fillStyle = estado.arca.nivelBetume >= 0.7 ? "#57361d" : "#92400e";
  ctx.fillRect(-138, -32, 276, 68);
  ctx.fillStyle = "#78350f";
  ctx.fillRect(-118, -56, 236, 26);

  // Nivel de agua infiltrada dentro do casco
  if (estado.arca.aguaInfiltrada > 0.02) {
    const hAgua = Math.min(64, estado.arca.aguaInfiltrada * 85);
    ctx.fillStyle = "rgba(56, 189, 248, 0.55)";
    ctx.fillRect(-134, 34 - hAgua, 268, hAgua);
  }

  // Leak points piscando quando falta betume
  const qtdFuros = Math.max(0, Math.round((1 - estado.arca.nivelBetume) * 6));
  for (let i = 0; i < qtdFuros; i++) {
    const lx = -105 + i * 42;
    const pulso = 4 + Math.abs(Math.sin(t * 8 + i)) * 4;
    ctx.fillStyle = "rgba(56, 189, 248, 0.85)";
    ctx.beginPath();
    ctx.arc(lx, 18, pulso, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = "#fde68a";
  ctx.strokeRect(-138, -32, 276, 68);
  ctx.restore();

  // Onda frontal
  ctx.fillStyle = "rgba(2, 132, 199, 0.72)";
  ctx.beginPath();
  ctx.moveTo(0, MAPA.altura);
  for (let x = 0; x <= MAPA.largura; x += 20) {
    ctx.lineTo(x, 272 + Math.sin(x * 0.022 + t * 3.6) * 14);
  }
  ctx.lineTo(MAPA.largura, MAPA.altura);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#e0f2fe";
  ctx.font = "bold 15px system-ui";
  ctx.fillText(
    `TESTE DO DILUVIO • ${Math.min(t, CONSTANTES_ARCA.DURACAO_DILUVIO).toFixed(1)}s / ${CONSTANTES_ARCA.DURACAO_DILUVIO}s`,
    22,
    34
  );
}

function atualizarHUD() {
  const flut = calcularFlutuabilidade(estado.arca);

  els.mTempo.textContent = `${estado.tempoRestante.toFixed(1)} s`;
  els.mEtapas.textContent = `${estado.arca.etapasConcluidas} / ${CONSTANTES_ARCA.TOTAL_ETAPAS}`;
  els.mBetume.textContent = `${Math.round(estado.arca.nivelBetume * 100)}%`;
  els.mCarga.textContent = `${estado.jogador.qtdMadeira} / ${estado.jogador.qtdBetume}`;
  els.mPesoVel.textContent = `${estado.jogador.pesoTotal} kg • ${Math.round(estado.jogador.velocidadeAtual)}`;
  els.mEmpuxo.textContent = `${flut.empuxoMaximo.toFixed(0)} / ${flut.massaTotal.toFixed(0)}`;
  els.mInfiltracao.textContent = `${(estado.arca.aguaInfiltrada * 100).toFixed(1)}%`;
  els.mInclinacao.textContent = `${estado.arca.inclinacao.toFixed(1)}°`;

  els.statusBadge.className = "status-badge";
  if (estado.status === "PREPARACAO") {
    els.statusBadge.textContent = "PREPARAÇÃO";
  } else if (estado.status === "CONSTRUCAO") {
    els.statusBadge.textContent = "CONSTRUÇÃO";
    els.statusBadge.classList.add("construcao");
  } else if (estado.status === "DILUVIO") {
    els.statusBadge.textContent = "DILÚVIO EM CURSO";
    els.statusBadge.classList.add("diluvio");
  } else if (estado.avaliacao) {
    els.statusBadge.textContent = estado.avaliacao.vitoria ? "VITÓRIA" : "FALHA";
    els.statusBadge.classList.add(estado.avaliacao.vitoria ? "vitoria" : "derrota");
    els.verdictText.textContent = estado.avaliacao.mensagem;
  }

  // Atualiza Boletim Tecnico
  const itens = gerarBoletimEngenharia(estado);
  els.boletimList.innerHTML = itens
    .map(
      (item) =>
        `<li class="${item.ok ? "ok" : "fail"}"><span>${item.ok ? "✅" : "❌"} ${item.label}</span><strong>${item.detalhe}</strong></li>`
    )
    .join("");
}

let ultimoFrame = performance.now();
function loop(agora) {
  const dt = Math.min(0.05, (agora - ultimoFrame) / 1000);
  ultimoFrame = agora;

  atualizarFase1(estado, input, dt);
  if (estado.eventoSom) tocarSom(estado.eventoSom);

  if (estado.status === "PREPARACAO" || estado.status === "CONSTRUCAO") {
    desenharConstrucao(agora / 1000);
  } else {
    desenharDiluvio();
  }
  atualizarHUD();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
