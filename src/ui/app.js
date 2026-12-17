import {
  CONSTANTES_ARCA,
  calcularFlutuabilidade,
  calcularNivelVedacaoEfetiva,
  gerarBoletimFinal,
} from "../engine/fisicaArca.js";
import {
  MAPA,
  ROCHAS,
  criarEstadoInicial,
  iniciarConstrucao,
  atualizarFase1,
  iniciarDiluvio,
  largarCarga,
  refazerObra,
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
  btnRefazer: document.getElementById("btnRefazer"),
  btnDiluvio: document.getElementById("btnDiluvio"),
  btnReset: document.getElementById("btnReset"),
  mTempo: document.getElementById("mTempo"),
  mEtapas: document.getElementById("mEtapas"),
  mBetumeInt: document.getElementById("mBetumeInt"),
  mBetumeExt: document.getElementById("mBetumeExt"),
  mCarga: document.getElementById("mCarga"),
  mPesoVel: document.getElementById("mPesoVel"),
  mEmpuxo: document.getElementById("mEmpuxo"),
  mAguaInc: document.getElementById("mAguaInc"),
  inComp: document.getElementById("inComp"),
  inLarg: document.getElementById("inLarg"),
  inAlt: document.getElementById("inAlt"),
  inPavimentos: document.getElementById("inPavimentos"),
  inAbertura: document.getElementById("inAbertura"),
  inPorta: document.getElementById("inPorta"),
  inCamadaBetume: document.getElementById("inCamadaBetume"),
  verdictText: document.getElementById("verdictText"),
  boletimList: document.getElementById("boletimList"),
};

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
    // Ignora bloqueio de audio
  }
}

const input = { up: false, down: false, left: false, right: false };

function lerConfigUI() {
  return {
    comprimento: els.inComp.value,
    largura: els.inLarg.value,
    altura: els.inAlt.value,
    pavimentos: els.inPavimentos.value,
    abertura: els.inAbertura.value,
    porta: els.inPorta.value,
    camadaBetumeAlvo: els.inCamadaBetume.value,
  };
}

let estado = criarEstadoInicial(lerConfigUI());

function sincronizarConfig() {
  if (estado.status === "PREPARACAO" || estado.status === "CONSTRUCAO") {
    Object.assign(estado.arca, lerConfigUI());
  }
}

[
  els.inComp,
  els.inLarg,
  els.inAlt,
  els.inPavimentos,
  els.inAbertura,
  els.inPorta,
  els.inCamadaBetume,
].forEach((el) => {
  el.addEventListener("input", sincronizarConfig);
  el.addEventListener("change", sincronizarConfig);
});

els.btnStart.addEventListener("click", () => {
  iniciarConstrucao(estado);
  els.briefingOverlay.classList.add("hidden");
  els.verdictText.textContent =
    "Obra iniciada. Sem cola: escolha o bosque certo, sele por dentro e por fora e preencha o projeto segundo Genesis 6:14-16.";
});

els.btnSom.addEventListener("click", () => {
  somAtivo = !somAtivo;
  els.btnSom.textContent = somAtivo ? "Som: ON" : "Som: OFF";
});

els.btnLargar.addEventListener("click", () => largarCarga(estado));
els.btnRefazer.addEventListener("click", () => {
  refazerObra(estado);
  els.verdictText.textContent =
    "Obra desmontada para correcao (-25s no cronometro). Recomece a entrega com o material correto.";
});
els.btnDiluvio.addEventListener("click", () => {
  els.briefingOverlay.classList.add("hidden");
  sincronizarConfig();
  iniciarDiluvio(estado);
});
els.btnReset.addEventListener("click", () => {
  [els.inComp, els.inLarg, els.inAlt, els.inPavimentos, els.inAbertura].forEach((i) => (i.value = ""));
  els.inPorta.value = "";
  estado = criarEstadoInicial(lerConfigUI());
  els.briefingOverlay.classList.remove("hidden");
  els.boletimList.innerHTML = "";
  els.verdictText.textContent =
    "Aceite o chamado, colete a madeira correta e preencha o projeto segundo Genesis 6:14-16.";
});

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

function desenharArvore(x, y, corCopa) {
  ctx.fillStyle = "#5c3a21";
  ctx.fillRect(x - 2.5, y + 2, 5, 11);
  ctx.fillStyle = corCopa;
  ctx.beginPath();
  ctx.moveTo(x, y - 18);
  ctx.lineTo(x - 11, y + 5);
  ctx.lineTo(x + 11, y + 5);
  ctx.closePath();
  ctx.fill();
}

function desenharConstrucao(agoraSec) {
  const gradSolo = ctx.createLinearGradient(0, 0, MAPA.largura, MAPA.altura);
  gradSolo.addColorStop(0, "#8d7b56");
  gradSolo.addColorStop(0.55, "#b39567");
  gradSolo.addColorStop(1, "#9a7d52");
  ctx.fillStyle = gradSolo;
  ctx.fillRect(0, 0, MAPA.largura, MAPA.altura);

  // Trilhas naturais
  ctx.strokeStyle = "rgba(218, 193, 148, 0.55)";
  ctx.lineWidth = 32;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(155, 145);
  ctx.quadraticCurveTo(360, 185, 575, 225);
  ctx.moveTo(155, 365);
  ctx.quadraticCurveTo(360, 305, 575, 240);
  ctx.stroke();
  ctx.lineWidth = 1;

  // 3 Bosques (sem cola)
  for (const b of MAPA.bosques) {
    ctx.fillStyle = "rgba(42, 65, 32, 0.45)";
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    desenharArvore(b.x + 28, b.y + 42, b.cor);
    desenharArvore(b.x + 62, b.y + 46, b.cor);
    desenharArvore(b.x + 132, b.y + 44, b.cor);

    ctx.fillStyle = "#fef9c3";
    ctx.font = "bold 11px system-ui";
    ctx.fillText(b.nome.toUpperCase(), b.x + 12, b.y + 18);
  }

  // Poco natural de Betume
  ctx.fillStyle = "#3f3328";
  ctx.beginPath();
  ctx.ellipse(104, 372, 72, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#171412";
  ctx.beginPath();
  ctx.ellipse(104, 372, 58, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 4; i++) {
    const bx = 76 + i * 18;
    const by = 365 + (i % 2) * 14;
    const r = 3 + Math.abs(Math.sin(agoraSec * 2 + i)) * 3;
    ctx.strokeStyle = "rgba(217, 119, 6, 0.55)";
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#fde68a";
  ctx.font = "bold 11px system-ui";
  ctx.fillText("POCO DE BETUME", 52, 326);

  // Canteiro da Arca
  ctx.fillStyle = "rgba(82, 57, 36, 0.35)";
  ctx.beginPath();
  ctx.roundRect(MAPA.canteiro.x, MAPA.canteiro.y, MAPA.canteiro.w, MAPA.canteiro.h, 12);
  ctx.fill();

  const x0 = MAPA.canteiro.x + 20;
  const y0 = MAPA.canteiro.y + 52;
  const wArca = 180;
  const hArca = 112;
  const etapas = estado.arca.etapasConcluidas;

  ctx.strokeStyle = "rgba(254, 243, 199, 0.65)";
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(x0, y0, wArca, hArca);
  ctx.setLineDash([]);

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

  if (etapas > 10) {
    const progCasco = (etapas - 10) / 10;
    ctx.fillStyle = "#a16207";
    ctx.fillRect(x0 + 4, y0 + 6, (wArca - 8) * progCasco, hArca - 12);
  }

  const vedacao = calcularNivelVedacaoEfetiva(estado.arca);
  if (vedacao > 0) {
    ctx.fillStyle = `rgba(24, 18, 14, ${vedacao * 0.52})`;
    ctx.fillRect(x0 + 4, y0 + 6, wArca - 8, hArca - 12);
  }

  ctx.fillStyle = "#fef3c7";
  ctx.font = "bold 12px system-ui";
  ctx.fillText(`CANTEIRO DA ARCA (${etapas}/20)`, MAPA.canteiro.x + 22, MAPA.canteiro.y + 30);
  ctx.font = "11px system-ui";
  ctx.fillText(
    `Int: ${Math.round(estado.arca.betumeInterno * 100)}% • Ext: ${Math.round(estado.arca.betumeExterno * 100)}%`,
    MAPA.canteiro.x + 22,
    MAPA.canteiro.y + 188
  );

  // Rochas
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

  if (estado.destinoToque) {
    ctx.strokeStyle = "rgba(254, 243, 199, 0.7)";
    ctx.beginPath();
    ctx.arc(estado.destinoToque.x, estado.destinoToque.y, 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Nefilim (anel discreto no solo, sem laser)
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

    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(n.x, n.y + 18, 17, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#573b26";
    ctx.beginPath();
    ctx.roundRect(n.x - 13, n.y - 8, 26, 24, 7);
    ctx.fill();

    ctx.fillStyle = "#c68b59";
    ctx.beginPath();
    ctx.arc(n.x, n.y - 14, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#291d16";
    ctx.fillRect(n.x - 6, n.y - 11, 12, 6);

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

  // Noe
  const j = estado.jogador;
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.ellipse(j.x, j.y + 13, 11, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = j.escondido ? "#cbd5e1" : "#e7dec8";
  ctx.beginPath();
  ctx.roundRect(j.x - 8, j.y - 4, 16, 16, 5);
  ctx.fill();
  ctx.fillStyle = "#78350f";
  ctx.fillRect(j.x - 8, j.y + 4, 16, 3);

  ctx.fillStyle = "#d6a47c";
  ctx.beginPath();
  ctx.arc(j.x, j.y - 10, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d1d5db";
  ctx.fillRect(j.x - 4.5, j.y - 7, 9, 4.5);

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

  const progressoClima = 1 - estado.tempoRestante / CONSTANTES_ARCA.TEMPO_INICIAL;
  if (progressoClima > 0.35) {
    ctx.fillStyle = `rgba(15, 23, 42, ${Math.min(0.42, (progressoClima - 0.35) * 0.65)})`;
    ctx.fillRect(0, 0, MAPA.largura, MAPA.altura);
  }
}

function desenharDiluvio() {
  const t = estado.diluvio.tempoDecorrido;
  const relampago = Math.sin(t * 9) > 0.97 ? 0.25 : 0;

  ctx.fillStyle = relampago > 0 ? "#1e3a5f" : "#0b192c";
  ctx.fillRect(0, 0, MAPA.largura, MAPA.altura);

  ctx.strokeStyle = "rgba(186, 230, 253, 0.38)";
  for (let i = 0; i < 80; i++) {
    const rx = (i * 73 + t * 280) % MAPA.largura;
    const ry = (i * 41 + t * 460) % MAPA.altura;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 7, ry + 18);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(3, 105, 161, 0.55)";
  ctx.beginPath();
  ctx.moveTo(0, MAPA.altura);
  for (let x = 0; x <= MAPA.largura; x += 20) {
    ctx.lineTo(x, 255 + Math.sin(x * 0.018 - t * 2.4) * 12);
  }
  ctx.lineTo(MAPA.largura, MAPA.altura);
  ctx.closePath();
  ctx.fill();

  const vedacao = calcularNivelVedacaoEfetiva(estado.arca);
  const arcaY = 236 + Math.sin(t * 2.5) * 10 + estado.arca.aguaInfiltrada * 95;

  ctx.save();
  ctx.translate(400, arcaY);
  ctx.rotate((estado.arca.inclinacao * Math.PI) / 180);

  ctx.fillStyle = vedacao >= 0.7 ? "#57361d" : "#92400e";
  ctx.fillRect(-138, -32, 276, 68);
  ctx.fillStyle = "#78350f";
  ctx.fillRect(-118, -56, 236, 26);

  if (estado.arca.aguaInfiltrada > 0.02) {
    const hAgua = Math.min(64, estado.arca.aguaInfiltrada * 85);
    ctx.fillStyle = "rgba(56, 189, 248, 0.55)";
    ctx.fillRect(-134, 34 - hAgua, 268, hAgua);
  }

  const qtdFuros = Math.max(0, Math.round((1 - vedacao) * 6));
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
    `JULGAMENTO DO DILUVIO • ${Math.min(t, CONSTANTES_ARCA.DURACAO_DILUVIO).toFixed(1)}s / ${CONSTANTES_ARCA.DURACAO_DILUVIO}s`,
    22,
    34
  );
}

function atualizarHUD() {
  const flut = calcularFlutuabilidade(estado.arca);

  els.mTempo.textContent = `${estado.tempoRestante.toFixed(1)} s`;
  els.mEtapas.textContent = `${estado.arca.etapasConcluidas} / ${CONSTANTES_ARCA.TOTAL_ETAPAS}`;
  els.mBetumeInt.textContent = `${Math.round(estado.arca.betumeInterno * 100)}%`;
  els.mBetumeExt.textContent = `${Math.round(estado.arca.betumeExterno * 100)}%`;

  const partesCarga = [];
  if (estado.jogador.qtdMadeira > 0) partesCarga.push(`${estado.jogador.qtdMadeira} ${estado.jogador.tipoMadeiraCarregada}`);
  if (estado.jogador.qtdBetume > 0) partesCarga.push(`${estado.jogador.qtdBetume} betume`);
  els.mCarga.textContent = partesCarga.length ? partesCarga.join(" + ") : "Vazio";

  els.mPesoVel.textContent = `${estado.jogador.pesoTotal} kg • ${Math.round(estado.jogador.velocidadeAtual)}`;
  els.mEmpuxo.textContent = `${flut.empuxoMaximo.toFixed(0)} / ${flut.massaTotal.toFixed(0)}`;
  els.mAguaInc.textContent = `${(estado.arca.aguaInfiltrada * 100).toFixed(1)}% • ${estado.arca.inclinacao.toFixed(1)}°`;

  els.statusBadge.className = "status-badge";
  if (estado.status === "PREPARACAO") {
    els.statusBadge.textContent = "CHAMADO";
  } else if (estado.status === "CONSTRUCAO") {
    els.statusBadge.textContent = "CONSTRUÇÃO";
    els.statusBadge.classList.add("construcao");
  } else if (estado.status === "DILUVIO") {
    els.statusBadge.textContent = "DILÚVIO";
    els.statusBadge.classList.add("diluvio");
  } else if (estado.avaliacao) {
    els.statusBadge.textContent = estado.avaliacao.vitoria ? "OBEDIÊNCIA" : "GAME OVER";
    els.statusBadge.classList.add(estado.avaliacao.vitoria ? "vitoria" : "derrota");
    els.verdictText.textContent = estado.avaliacao.mensagem;

    const itens = gerarBoletimFinal(estado);
    els.boletimList.innerHTML = itens
      .map(
        (item) =>
          `<li class="${item.ok ? "ok" : "fail"}"><span>${item.ok ? "✅" : "❌"} ${item.label}</span><strong>${item.detalhe}</strong></li>`
      )
      .join("");
  }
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
