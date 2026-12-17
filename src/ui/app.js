import {
  CONSTANTES_ARCA,
  calcularFlutuabilidade,
  calcularNivelVedacaoEfetiva,
  gerarBoletimFinal,
} from "../engine/fisicaArca.js";
import {
  MAPA,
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

// Carregamento das 5 artes reais da pasta assets/
function carregarImagem(src) {
  const img = new Image();
  img.pronta = false;
  img.onload = () => {
    img.pronta = true;
  };
  img.src = src;
  return img;
}

const SPRITES = {
  mapaVale: carregarImagem("./assets/mapa-vale.jpg"),
  noe: carregarImagem("./assets/noe.png"),
  nefilim: carregarImagem("./assets/nefilim.png"),
  arcaCanteiro: carregarImagem("./assets/arca-canteiro.png"),
  arcaDiluvio: carregarImagem("./assets/arca-diluvio.png"),
};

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
    "Etapa 1 (Coleta): escolha o bosque certo, traga madeira e betume ao canteiro e depois preencha o projeto segundo Genesis 6:14-16.";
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
  const start = (e) => {
    e.preventDefault();
    btn.setPointerCapture?.(e.pointerId);
    input[dir] = true;
  };
  const stop = (e) => {
    e.preventDefault();
    input[dir] = false;
  };
  btn.addEventListener("pointerdown", start);
  btn.addEventListener("pointerup", stop);
  btn.addEventListener("pointercancel", stop);
});

function desenharEtiquetaMapa(texto, x, y) {
  ctx.font = "bold 11px system-ui";
  const w = ctx.measureText(texto).width + 14;
  ctx.fillStyle = "rgba(24, 18, 14, 0.78)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, 20, 6);
  ctx.fill();
  ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
  ctx.stroke();
  ctx.fillStyle = "#fef3c7";
  ctx.fillText(texto, x + 7, y + 14);
}

function desenharHUDCanvas() {
  const etapaConcluida = estado.arca.etapasConcluidas >= CONSTANTES_ARCA.TOTAL_ETAPAS;
  const betumeOk = estado.arca.betumeInterno >= 0.7 && estado.arca.betumeExterno >= 0.7;

  // Barra compacta no topo do Canvas
  ctx.fillStyle = "rgba(20, 16, 13, 0.76)";
  ctx.fillRect(0, 0, MAPA.largura, 32);
  ctx.fillStyle = "#fef3c7";
  ctx.font = "bold 12px system-ui";
  ctx.fillText(
    `Tempo: ${estado.tempoRestante.toFixed(0)}s   |   Arca: ${estado.arca.etapasConcluidas}/20   |   Betume Int: ${Math.round(
      estado.arca.betumeInterno * 100
    )}% • Ext: ${Math.round(estado.arca.betumeExterno * 100)}%`,
    14,
    20
  );

  // Aviso claro de transicao de etapa quando o material for reunido
  if (estado.status === "CONSTRUCAO" && etapaConcluida && betumeOk) {
    ctx.fillStyle = "rgba(21, 128, 61, 0.92)";
    ctx.beginPath();
    ctx.roundRect(140, 40, 520, 30, 8);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12px system-ui";
    ctx.fillText(
      "Material completo! Preencha o Projeto da Arca ao lado e clique em Enfrentar Diluvio ->",
      158,
      59
    );
  }
}

function desenharConstrucao(agoraSec) {
  // Fundo real ilustrado do vale (assets/mapa-vale.jpg)
  if (SPRITES.mapaVale.pronta) {
    ctx.drawImage(SPRITES.mapaVale, 0, 0, MAPA.largura, MAPA.altura);
  } else {
    ctx.fillStyle = "#a3875c";
    ctx.fillRect(0, 0, MAPA.largura, MAPA.altura);
  }

  // Etiquetas discretas dos 3 bosques e poco de betume
  for (const b of MAPA.bosques) {
    desenharEtiquetaMapa(b.nome.toUpperCase(), b.x + 6, b.y + 6);
  }
  desenharEtiquetaMapa("POCO DE BETUME", MAPA.betume.x + 48, MAPA.betume.y + 4);

  // Arca real no canteiro (assets/arca-canteiro.png) revelando conforme as 20 etapas
  const etapas = estado.arca.etapasConcluidas;
  const cx = MAPA.canteiro.x + 28;
  const cy = MAPA.canteiro.y + 18;
  const cw = 252;
  const ch = 188;

  if (etapas > 0 && SPRITES.arcaCanteiro.pronta) {
    const frac = Math.min(1, etapas / CONSTANTES_ARCA.TOTAL_ETAPAS);
    const clipH = ch * frac;
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, cy + (ch - clipH), cw, clipH);
    ctx.clip();
    ctx.drawImage(SPRITES.arcaCanteiro, cx, cy, cw, ch);

    const vedacao = calcularNivelVedacaoEfetiva(estado.arca);
    if (vedacao > 0.05) {
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = `rgba(20, 14, 10, ${vedacao * 0.28})`;
      ctx.fillRect(cx, cy, cw, ch);
    }
    ctx.restore();
  }
  desenharEtiquetaMapa(`CANTEIRO (${etapas}/20)`, MAPA.canteiro.x + 76, MAPA.canteiro.y + 194);

  // Marcador de destino do clique/toque
  if (estado.destinoToque) {
    ctx.strokeStyle = "rgba(254, 243, 199, 0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(estado.destinoToque.x, estado.destinoToque.y, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  // Nefilim (sprite real assets/nefilim.png + anel discreto no solo)
  for (const n of estado.nefilins) {
    ctx.beginPath();
    ctx.arc(n.x, n.y + 18, n.raioPercepcao, 0, Math.PI * 2);
    ctx.strokeStyle =
      n.estadoIA === "PERSEGUICAO"
        ? "rgba(220, 38, 38, 0.55)"
        : n.estadoIA === "ALERTA"
        ? "rgba(245, 158, 11, 0.5)"
        : "rgba(41, 29, 20, 0.32)";
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.beginPath();
    ctx.ellipse(n.x, n.y + 24, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    const passoN = Math.sin(agoraSec * 6 + n.baseX) * 2.5;
    if (SPRITES.nefilim.pronta) {
      ctx.save();
      ctx.translate(n.x, n.y - 8 + passoN);
      ctx.scale(n.olhandoPara, 1);
      ctx.drawImage(SPRITES.nefilim, -40, -42, 80, 80);
      ctx.restore();
    } else {
      ctx.fillStyle = "#573b26";
      ctx.beginPath();
      ctx.arc(n.x, n.y, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    if (n.estadoIA !== "PATRULHA") {
      ctx.fillStyle = n.estadoIA === "PERSEGUICAO" ? "#ef4444" : "#fbbf24";
      ctx.font = "bold 20px system-ui";
      ctx.fillText(n.estadoIA === "PERSEGUICAO" ? "!" : "?", n.x - 5, n.y - 46);
    }
  }

  // Noe (sprite real assets/noe.png)
  const j = estado.jogador;
  const passoJ = j.emMovimento ? Math.sin(agoraSec * 12) * 2.8 : 0;

  ctx.fillStyle = "rgba(0, 0, 0, 0.26)";
  ctx.beginPath();
  ctx.ellipse(j.x, j.y + 18, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (SPRITES.noe.pronta) {
    ctx.save();
    ctx.translate(j.x, j.y - 6 + passoJ);
    ctx.scale(j.olhandoPara, 1);
    if (j.escondido) ctx.globalAlpha = 0.72;
    ctx.drawImage(SPRITES.noe, -28, -30, 56, 56);
    ctx.restore();
  } else {
    ctx.fillStyle = "#e7dec8";
    ctx.beginPath();
    ctx.arc(j.x, j.y, 13, 0, Math.PI * 2);
    ctx.fill();
  }

  // Badge compacto de carga acima de Noe
  if (j.qtdMadeira > 0 || j.qtdBetume > 0) {
    const label = j.qtdMadeira > 0 ? `${j.qtdMadeira}x ${j.tipoMadeiraCarregada}` : `${j.qtdBetume}x betume`;
    desenharEtiquetaMapa(label, j.x - 32, j.y - 54);
  }

  // Clima escurecendo conforme o tempo cai
  const progressoClima = 1 - estado.tempoRestante / CONSTANTES_ARCA.TEMPO_INICIAL;
  if (progressoClima > 0.35) {
    ctx.fillStyle = `rgba(15, 23, 42, ${Math.min(0.4, (progressoClima - 0.35) * 0.65)})`;
    ctx.fillRect(0, 0, MAPA.largura, MAPA.altura);
  }

  desenharHUDCanvas();
}

function desenharDiluvio() {
  const t = estado.diluvio.tempoDecorrido;
  const relampago = Math.sin(t * 9) > 0.97 ? 0.25 : 0;

  const gradCeu = ctx.createLinearGradient(0, 0, 0, MAPA.altura);
  gradCeu.addColorStop(0, relampago > 0 ? "#244369" : "#0a1626");
  gradCeu.addColorStop(1, "#16304c");
  ctx.fillStyle = gradCeu;
  ctx.fillRect(0, 0, MAPA.largura, MAPA.altura);

  // Chuva inclinada
  ctx.strokeStyle = "rgba(186, 230, 253, 0.38)";
  for (let i = 0; i < 85; i++) {
    const rx = (i * 73 + t * 290) % MAPA.largura;
    const ry = (i * 41 + t * 470) % MAPA.altura;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 7, ry + 18);
    ctx.stroke();
  }

  // Onda traseira
  ctx.fillStyle = "rgba(3, 105, 161, 0.58)";
  ctx.beginPath();
  ctx.moveTo(0, MAPA.altura);
  for (let x = 0; x <= MAPA.largura; x += 20) {
    ctx.lineTo(x, 265 + Math.sin(x * 0.018 - t * 2.4) * 12);
  }
  ctx.lineTo(MAPA.largura, MAPA.altura);
  ctx.closePath();
  ctx.fill();

  // Arca real em perfil (assets/arca-diluvio.png)
  const vedacao = calcularNivelVedacaoEfetiva(estado.arca);
  const arcaY = 232 + Math.sin(t * 2.5) * 10 + estado.arca.aguaInfiltrada * 95;

  ctx.save();
  ctx.translate(400, arcaY);
  ctx.rotate((estado.arca.inclinacao * Math.PI) / 180);

  if (SPRITES.arcaDiluvio.pronta) {
    ctx.drawImage(SPRITES.arcaDiluvio, -185, -104, 370, 208);
  } else {
    ctx.fillStyle = "#57361d";
    ctx.fillRect(-140, -35, 280, 70);
  }

  // Pontos de infiltracao (leak points) pulsando se faltar betume
  const qtdFuros = Math.max(0, Math.round((1 - vedacao) * 6));
  for (let i = 0; i < qtdFuros; i++) {
    const lx = -115 + i * 46;
    const pulso = 4 + Math.abs(Math.sin(t * 8 + i)) * 4;
    ctx.fillStyle = "rgba(56, 189, 248, 0.85)";
    ctx.beginPath();
    ctx.arc(lx, 36, pulso, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Onda frontal
  ctx.fillStyle = "rgba(2, 132, 199, 0.74)";
  ctx.beginPath();
  ctx.moveTo(0, MAPA.altura);
  for (let x = 0; x <= MAPA.largura; x += 20) {
    ctx.lineTo(x, 284 + Math.sin(x * 0.022 + t * 3.6) * 14);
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
