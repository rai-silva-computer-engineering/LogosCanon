import { CONSTANTES_ARCA, calcularFlutuabilidade } from "../engine/fisicaArca.js";
import {
  MAPA,
  criarEstadoInicial,
  atualizarFase1,
  iniciarDiluvio,
  completarObraParaTeste,
} from "../game/fase1Arca.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const els = {
  statusBadge: document.getElementById("statusBadge"),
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
  btnDiluvio: document.getElementById("btnDiluvio"),
  btnAutoBuild: document.getElementById("btnAutoBuild"),
  btnReset: document.getElementById("btnReset"),
};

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
  if (estado.status === "CONSTRUCAO") {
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

els.btnDiluvio.addEventListener("click", () => iniciarDiluvio(estado));
els.btnAutoBuild.addEventListener("click", () => completarObraParaTeste(estado));
els.btnReset.addEventListener("click", () => {
  estado = criarEstadoInicial(lerConfigUI());
  els.verdictText.textContent =
    "Simulacao reiniciada. Colete madeira de Gofer e betume ou ajuste os parametros para testar o Diluvio.";
});

// Teclado (WASD e Setas)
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

// Controles Touch / Mouse no D-Pad
document.querySelectorAll(".pad-btn").forEach((btn) => {
  const dir = btn.dataset.dir;
  const start = (e) => { e.preventDefault(); input[dir] = true; };
  const stop = (e) => { e.preventDefault(); input[dir] = false; };
  btn.addEventListener("pointerdown", start);
  btn.addEventListener("pointerup", stop);
  btn.addEventListener("pointerleave", stop);
  btn.addEventListener("pointercancel", stop);
});

function desenharConstrucao() {
  ctx.fillStyle = "#162032";
  ctx.fillRect(0, 0, MAPA.largura, MAPA.altura);

  // Floresta
  ctx.fillStyle = "#14532d";
  ctx.fillRect(MAPA.floresta.x, MAPA.floresta.y, MAPA.floresta.w, MAPA.floresta.h);
  ctx.fillStyle = "#bbf7d0";
  ctx.font = "bold 14px system-ui";
  ctx.fillText("FLORESTA", MAPA.floresta.x + 36, MAPA.floresta.y + 58);
  ctx.font = "12px system-ui";
  ctx.fillText(`(${estado.arca.tipoMadeira.toUpperCase()})`, MAPA.floresta.x + 48, MAPA.floresta.y + 78);

  // Poco de Betume
  ctx.fillStyle = "#292524";
  ctx.fillRect(MAPA.betume.x, MAPA.betume.y, MAPA.betume.w, MAPA.betume.h);
  ctx.strokeStyle = "#f59e0b";
  ctx.strokeRect(MAPA.betume.x, MAPA.betume.y, MAPA.betume.w, MAPA.betume.h);
  ctx.fillStyle = "#fde68a";
  ctx.font = "bold 14px system-ui";
  ctx.fillText("BETUME", MAPA.betume.x + 46, MAPA.betume.y + 66);

  // Canteiro da Arca
  ctx.fillStyle = "#3f2e21";
  ctx.fillRect(MAPA.canteiro.x, MAPA.canteiro.y, MAPA.canteiro.w, MAPA.canteiro.h);
  const prog = estado.arca.etapasConcluidas / CONSTANTES_ARCA.TOTAL_ETAPAS;
  ctx.fillStyle = "#b45309";
  ctx.fillRect(MAPA.canteiro.x + 20, MAPA.canteiro.y + 45, 160 * prog, 90);
  ctx.strokeStyle = "#fde68a";
  ctx.strokeRect(MAPA.canteiro.x + 20, MAPA.canteiro.y + 45, 160, 90);
  ctx.fillStyle = "#fef3c7";
  ctx.font = "bold 13px system-ui";
  ctx.fillText(`ARCA (${estado.arca.etapasConcluidas}/20)`, MAPA.canteiro.x + 52, MAPA.canteiro.y + 30);

  // Nefilim
  for (const n of estado.nefilins) {
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.raio + 10, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(239, 68, 68, 0.16)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(n.x, n.y, n.raio, 0, Math.PI * 2);
    ctx.fillStyle = "#ef4444";
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 11px system-ui";
    ctx.fillText("NEF", n.x - 12, n.y + 4);
  }

  // Jogador (Noe)
  ctx.beginPath();
  ctx.arc(estado.jogador.x, estado.jogador.y, estado.jogador.raio, 0, Math.PI * 2);
  ctx.fillStyle = "#38bdf8";
  ctx.fill();
  ctx.fillStyle = "#082f49";
  ctx.font = "bold 11px system-ui";
  ctx.fillText("NOE", estado.jogador.x - 12, estado.jogador.y + 4);
}

function desenharDiluvio() {
  const t = estado.diluvio.tempoDecorrido;
  ctx.fillStyle = "#0b192c";
  ctx.fillRect(0, 0, MAPA.largura, MAPA.altura);

  // Chuva
  ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
  for (let i = 0; i < 65; i++) {
    const rx = ((i * 73 + t * 260) % MAPA.largura);
    const ry = ((i * 41 + t * 420) % MAPA.altura);
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 6, ry + 16);
    ctx.stroke();
  }

  // Arca flutuando
  const afundamentoPx = estado.arca.aguaInfiltrada * 95;
  const arcaY = 235 + Math.sin(t * 2.5) * 10 + afundamentoPx;

  ctx.save();
  ctx.translate(400, arcaY);
  ctx.rotate((estado.arca.inclinacao * Math.PI) / 180);
  ctx.fillStyle = "#92400e";
  ctx.fillRect(-130, -35, 260, 70);
  ctx.fillStyle = "#78350f";
  ctx.fillRect(-110, -58, 220, 25);
  ctx.strokeStyle = "#fde68a";
  ctx.strokeRect(-130, -35, 260, 70);
  ctx.restore();

  // Mar / ondas
  ctx.fillStyle = "rgba(2, 132, 199, 0.72)";
  ctx.beginPath();
  ctx.moveTo(0, MAPA.altura);
  for (let x = 0; x <= MAPA.largura; x += 20) {
    const y = 265 + Math.sin(x * 0.02 + t * 3.5) * 14;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(MAPA.largura, MAPA.altura);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#e0f2fe";
  ctx.font = "bold 16px system-ui";
  ctx.fillText(
    `TESTE DO DILUVIO • ${Math.min(t, CONSTANTES_ARCA.DURACAO_DILUVIO).toFixed(1)}s / ${CONSTANTES_ARCA.DURACAO_DILUVIO}s`,
    24,
    36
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
  if (estado.status === "CONSTRUCAO") {
    els.statusBadge.textContent = "CONSTRUÇÃO";
  } else if (estado.status === "DILUVIO") {
    els.statusBadge.textContent = "DILÚVIO EM CURSO";
    els.statusBadge.classList.add("diluvio");
  } else if (estado.avaliacao) {
    els.statusBadge.textContent = estado.avaliacao.vitoria ? "VITÓRIA" : "FALHA";
    els.statusBadge.classList.add(estado.avaliacao.vitoria ? "vitoria" : "derrota");
    els.verdictText.textContent = estado.avaliacao.mensagem;
  }
}

let ultimoFrame = performance.now();
function loop(agora) {
  const dt = Math.min(0.05, (agora - ultimoFrame) / 1000);
  ultimoFrame = agora;

  atualizarFase1(estado, input, dt);
  if (estado.status === "CONSTRUCAO") {
    desenharConstrucao();
  } else {
    desenharDiluvio();
  }
  atualizarHUD();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
