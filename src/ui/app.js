import { VISUAL_ASSETS } from "../assets/visualAssets.js";
import {
  CONSTANTES_ARCA,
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
  mapaVale: carregarImagem(VISUAL_ASSETS.mapaVale),
  noe: carregarImagem(VISUAL_ASSETS.noe),
  noeWalk: carregarImagem(VISUAL_ASSETS.noeWalk),
  nefilim: carregarImagem(VISUAL_ASSETS.nefilim),
  nefilimWalk: carregarImagem(VISUAL_ASSETS.nefilimWalk),
  arcaCanteiro: carregarImagem(VISUAL_ASSETS.arcaCanteiro),
  arcaDiluvio: carregarImagem(VISUAL_ASSETS.arcaDiluvio),
};

const els = {
  gameShell: document.getElementById("gameShell"),
  hudTempo: document.getElementById("hudTempo"),
  hudArca: document.getElementById("hudArca"),
  hudBetume: document.getElementById("hudBetume"),
  hudCargaWrap: document.getElementById("hudCargaWrap"),
  hudCarga: document.getElementById("hudCarga"),
  btnProjeto: document.getElementById("btnProjeto"),
  btnSom: document.getElementById("btnSom"),
  btnFullscreen: document.getElementById("btnFullscreen"),
  btnLargar: document.getElementById("btnLargar"),
  titleOverlay: document.getElementById("titleOverlay"),
  btnJogar: document.getElementById("btnJogar"),
  btnTutorial: document.getElementById("btnTutorial"),
  tutorialBox: document.getElementById("tutorialBox"),
  projetoModal: document.getElementById("projetoModal"),
  btnFecharProjeto: document.getElementById("btnFecharProjeto"),
  btnRefazer: document.getElementById("btnRefazer"),
  btnDiluvio: document.getElementById("btnDiluvio"),
  inComp: document.getElementById("inComp"),
  inLarg: document.getElementById("inLarg"),
  inAlt: document.getElementById("inAlt"),
  inPavimentos: document.getElementById("inPavimentos"),
  inAbertura: document.getElementById("inAbertura"),
  inPorta: document.getElementById("inPorta"),
  inCamadaBetume: document.getElementById("inCamadaBetume"),
  endOverlay: document.getElementById("endOverlay"),
  endTag: document.getElementById("endTag"),
  endTitle: document.getElementById("endTitle"),
  endMsg: document.getElementById("endMsg"),
  boletimList: document.getElementById("boletimList"),
  btnRetry: document.getElementById("btnRetry"),
};

// Trilha sonora ambiente dinamica + efeitos (Web Audio API)
let somAtivo = true;
let audioCtx = null;
let musicaTimer = null;
let passoTimer = 0;
let notaIdx = 0;

// Escala oriental antiga (Re menor harmonico / Hijaz suave)
const ESCALA_CALMA = [293.66, 311.13, 369.99, 392.0, 440.0, 392.0, 369.99, 311.13];
const ESCALA_TENSA = [146.83, 155.56, 146.83, 130.81, 146.83, 174.61, 155.56, 146.83];

function garantirAudio() {
  if (!somAtivo) return null;
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

function iniciarTrilha() {
  if (musicaTimer) return;
  musicaTimer = setInterval(() => {
    if (!somAtivo || estado.status === "PREPARACAO") return;
    const ac = garantirAudio();
    if (!ac) return;

    const perseguindo = estado.nefilins.some((n) => n.estadoIA === "PERSEGUICAO");
    const noDiluvio = estado.status === "DILUVIO";
    const escala = perseguindo || noDiluvio ? ESCALA_TENSA : ESCALA_CALMA;
    const freq = escala[notaIdx % escala.length];
    notaIdx += 1;

    const agora = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = perseguindo || noDiluvio ? "sawtooth" : "triangle";
    osc.frequency.setValueAtTime(freq, agora);

    const filtro = ac.createBiquadFilter();
    filtro.type = "lowpass";
    filtro.frequency.setValueAtTime(perseguindo ? 520 : 950, agora);

    osc.connect(filtro);
    filtro.connect(gain);
    gain.connect(ac.destination);

    const vol = perseguindo ? 0.045 : 0.032;
    gain.gain.setValueAtTime(0.001, agora);
    gain.gain.linearRampToValueAtTime(vol, agora + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0008, agora + 0.42);
    osc.start(agora);
    osc.stop(agora + 0.45);
  }, 460);
}

function tocarSom(tipo) {
  if (!somAtivo) return;
  const ac = garantirAudio();
  if (!ac) return;
  const agora = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.connect(gain);
  gain.connect(ac.destination);

  if (tipo === "passo") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(115, agora);
    osc.frequency.exponentialRampToValueAtTime(55, agora + 0.05);
    gain.gain.setValueAtTime(0.04, agora);
    gain.gain.exponentialRampToValueAtTime(0.001, agora + 0.06);
    osc.start(agora);
    osc.stop(agora + 0.06);
  } else if (tipo === "coleta") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(280, agora);
    osc.frequency.exponentialRampToValueAtTime(440, agora + 0.08);
    gain.gain.setValueAtTime(0.09, agora);
    gain.gain.exponentialRampToValueAtTime(0.001, agora + 0.1);
    osc.start(agora);
    osc.stop(agora + 0.1);
  } else if (tipo === "entrega") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(440, agora);
    osc.frequency.exponentialRampToValueAtTime(660, agora + 0.14);
    gain.gain.setValueAtTime(0.1, agora);
    gain.gain.exponentialRampToValueAtTime(0.001, agora + 0.16);
    osc.start(agora);
    osc.stop(agora + 0.16);
  } else if (tipo === "alerta") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(160, agora);
    osc.frequency.linearRampToValueAtTime(110, agora + 0.18);
    gain.gain.setValueAtTime(0.08, agora);
    gain.gain.exponentialRampToValueAtTime(0.001, agora + 0.2);
    osc.start(agora);
    osc.stop(agora + 0.2);
  } else if (tipo === "trovao" || tipo === "derrota") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(92, agora);
    osc.frequency.exponentialRampToValueAtTime(38, agora + 0.45);
    gain.gain.setValueAtTime(0.12, agora);
    gain.gain.exponentialRampToValueAtTime(0.001, agora + 0.48);
    osc.start(agora);
    osc.stop(agora + 0.48);
  } else if (tipo === "vitoria") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(523, agora);
    osc.frequency.setValueAtTime(659, agora + 0.12);
    osc.frequency.setValueAtTime(784, agora + 0.24);
    gain.gain.setValueAtTime(0.11, agora);
    gain.gain.exponentialRampToValueAtTime(0.001, agora + 0.45);
    osc.start(agora);
    osc.stop(agora + 0.45);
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
let fimExibido = false;

function sincronizarConfig() {
  if (estado.status === "PREPARACAO" || estado.status === "CONSTRUCAO") {
    Object.assign(estado.arca, lerConfigUI());
  }
}

function reiniciarRapido() {
  estado = criarEstadoInicial(lerConfigUI());
  iniciarConstrucao(estado);
  fimExibido = false;
  els.endOverlay.classList.add("hidden");
  els.projetoModal.classList.add("hidden");
  els.titleOverlay.classList.add("hidden");
  iniciarTrilha();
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

els.btnJogar.addEventListener("click", () => {
  garantirAudio();
  iniciarTrilha();
  iniciarConstrucao(estado);
  els.titleOverlay.classList.add("hidden");
});

els.btnTutorial.addEventListener("click", () => {
  els.tutorialBox.classList.toggle("hidden");
});

els.btnProjeto.addEventListener("click", () => {
  if (estado.status === "CONSTRUCAO") {
    els.projetoModal.classList.toggle("hidden");
  }
});

els.btnFecharProjeto.addEventListener("click", () => {
  els.projetoModal.classList.add("hidden");
});

els.btnSom.addEventListener("click", () => {
  somAtivo = !somAtivo;
  els.btnSom.textContent = somAtivo ? "🔊" : "🔇";
});

els.btnFullscreen.addEventListener("click", () => {
  if (!document.fullscreenElement) {
    els.gameShell.requestFullscreen?.();
  } else {
    document.exitFullscreen?.();
  }
});

els.btnLargar.addEventListener("click", () => largarCarga(estado));

els.btnRefazer.addEventListener("click", () => {
  refazerObra(estado);
  els.projetoModal.classList.add("hidden");
});

els.btnDiluvio.addEventListener("click", () => {
  sincronizarConfig();
  els.projetoModal.classList.add("hidden");
  iniciarDiluvio(estado);
});

els.btnRetry.addEventListener("click", reiniciarRapido);

// Toque / clique direto no mapa para caminhar
canvas.addEventListener("pointerdown", (e) => {
  if (estado.status !== "CONSTRUCAO" || !els.projetoModal.classList.contains("hidden")) return;
  const rect = canvas.getBoundingClientRect();
  // Ajusta para object-fit: contain
  const scale = Math.min(rect.width / MAPA.largura, rect.height / MAPA.altura);
  const drawW = MAPA.largura * scale;
  const drawH = MAPA.altura * scale;
  const offsetX = (rect.width - drawW) / 2;
  const offsetY = (rect.height - drawH) / 2;
  const x = (e.clientX - rect.left - offsetX) / scale;
  const y = (e.clientY - rect.top - offsetY) / scale;
  if (x >= 0 && x <= MAPA.largura && y >= 0 && y <= MAPA.altura) {
    definirDestinoToque(estado, x, y);
  }
});

const keyMap = {
  ArrowUp: "up", w: "up", W: "up",
  ArrowDown: "down", s: "down", S: "down",
  ArrowLeft: "left", a: "left", A: "left",
  ArrowRight: "right", d: "right", D: "right",
};

window.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;

  if (keyMap[e.key]) {
    e.preventDefault();
    input[keyMap[e.key]] = true;
  } else if ((e.key === "e" || e.key === "E") && estado.status === "CONSTRUCAO") {
    els.projetoModal.classList.toggle("hidden");
  } else if ((e.key === "q" || e.key === "Q") && estado.status === "CONSTRUCAO") {
    largarCarga(estado);
  } else if (e.key === " " && estado.status === "AVALIACAO_FINAL") {
    e.preventDefault();
    reiniciarRapido();
  }
});

window.addEventListener("keyup", (e) => {
  if (keyMap[e.key]) input[keyMap[e.key]] = false;
});

function desenharBalaoDiscreto(texto, x, y) {
  ctx.font = "bold 11px system-ui";
  const w = ctx.measureText(texto).width + 14;
  ctx.fillStyle = "rgba(18, 14, 11, 0.85)";
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y, w, 21, 6);
  ctx.fill();
  ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
  ctx.stroke();
  ctx.fillStyle = "#fef3c7";
  ctx.fillText(texto, x - w / 2 + 7, y + 14);
}

function bosqueProximo(px, py) {
  for (const b of MAPA.bosques) {
    if (px >= b.x - 14 && px <= b.x + b.w + 14 && py >= b.y - 14 && py <= b.y + b.h + 14) {
      return b;
    }
  }
  return null;
}

function desenharConstrucao(agoraSec) {
  if (SPRITES.mapaVale.pronta) {
    ctx.drawImage(SPRITES.mapaVale, 0, 0, MAPA.largura, MAPA.altura);
  } else {
    ctx.fillStyle = "#a3875c";
    ctx.fillRect(0, 0, MAPA.largura, MAPA.altura);
  }

  // Arca real no canteiro (revelando conforme as 20 etapas)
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

  // Marcador discreto de clique no chao
  if (estado.destinoToque) {
    ctx.strokeStyle = "rgba(254, 243, 199, 0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(estado.destinoToque.x, estado.destinoToque.y, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  // Nefilim caminhando em 4 frames reais
  const frameNef = Math.floor(agoraSec * 5.5) % 4;
  for (const n of estado.nefilins) {
    // Anel discreto no solo (sem laser)
    ctx.beginPath();
    ctx.arc(n.x, n.y + 20, n.raioPercepcao, 0, Math.PI * 2);
    ctx.strokeStyle =
      n.estadoIA === "PERSEGUICAO"
        ? "rgba(220, 38, 38, 0.45)"
        : n.estadoIA === "ALERTA"
        ? "rgba(245, 158, 11, 0.4)"
        : "rgba(41, 29, 20, 0.22)";
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.beginPath();
    ctx.ellipse(n.x, n.y + 26, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    if (SPRITES.nefilimWalk.pronta) {
      const fw = SPRITES.nefilimWalk.width / 4;
      const fh = SPRITES.nefilimWalk.height;
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.scale(n.olhandoPara, 1);
      ctx.drawImage(SPRITES.nefilimWalk, frameNef * fw, 0, fw, fh, -60, -90, 120, 120);
      ctx.restore();
    }

    if (n.estadoIA !== "PATRULHA") {
      ctx.fillStyle = n.estadoIA === "PERSEGUICAO" ? "#ef4444" : "#fbbf24";
      ctx.font = "bold 22px system-ui";
      ctx.fillText(n.estadoIA === "PERSEGUICAO" ? "!" : "?", n.x - 5, n.y - 94);
    }
  }

  // Noe caminhando em 4 frames reais (ou parado com sprite idle)
  const j = estado.jogador;
  ctx.fillStyle = "rgba(0, 0, 0, 0.26)";
  ctx.beginPath();
  ctx.ellipse(j.x, j.y + 22, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(j.x, j.y);
  ctx.scale(j.olhandoPara, 1);
  if (j.escondido) ctx.globalAlpha = 0.72;

  if (j.emMovimento && SPRITES.noeWalk.pronta) {
    const frameNoe = Math.floor(agoraSec * 8.5) % 4;
    const fw = SPRITES.noeWalk.width / 4;
    const fh = SPRITES.noeWalk.height;
    ctx.drawImage(SPRITES.noeWalk, frameNoe * fw, 0, fw, fh, -44, -72, 88, 100);
  } else if (SPRITES.noe.pronta) {
    ctx.drawImage(SPRITES.noe, -46, -68, 92, 92);
  }
  ctx.restore();

  // Descoberta natural: so mostra o tipo da madeira quando Noe chega perto das arvores
  const bAtual = bosqueProximo(j.x, j.y);
  if (bAtual && estado.status === "CONSTRUCAO") {
    desenharBalaoDiscreto(`Madeira: ${bAtual.id.toUpperCase()}`, j.x, j.y - 88);
  } else if (j.qtdMadeira > 0 || j.qtdBetume > 0) {
    const label = j.qtdMadeira > 0 ? `${j.qtdMadeira}x ${j.tipoMadeiraCarregada}` : `${j.qtdBetume}x betume`;
    desenharBalaoDiscreto(label, j.x, j.y - 88);
  }

  // Clima escurecendo conforme o tempo cai
  const progressoClima = 1 - estado.tempoRestante / CONSTANTES_ARCA.TEMPO_INICIAL;
  if (progressoClima > 0.35) {
    ctx.fillStyle = `rgba(15, 23, 42, ${Math.min(0.4, (progressoClima - 0.35) * 0.65)})`;
    ctx.fillRect(0, 0, MAPA.largura, MAPA.altura);
  }
}

function desenharDiluvio() {
  const t = estado.diluvio.tempoDecorrido;
  const relampago = Math.sin(t * 9) > 0.97 ? 0.25 : 0;

  const gradCeu = ctx.createLinearGradient(0, 0, 0, MAPA.altura);
  gradCeu.addColorStop(0, relampago > 0 ? "#244369" : "#0a1626");
  gradCeu.addColorStop(1, "#16304c");
  ctx.fillStyle = gradCeu;
  ctx.fillRect(0, 0, MAPA.largura, MAPA.altura);

  ctx.strokeStyle = "rgba(186, 230, 253, 0.38)";
  for (let i = 0; i < 85; i++) {
    const rx = (i * 73 + t * 290) % MAPA.largura;
    const ry = (i * 41 + t * 470) % MAPA.altura;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 7, ry + 18);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(3, 105, 161, 0.58)";
  ctx.beginPath();
  ctx.moveTo(0, MAPA.altura);
  for (let x = 0; x <= MAPA.largura; x += 20) {
    ctx.lineTo(x, 265 + Math.sin(x * 0.018 - t * 2.4) * 12);
  }
  ctx.lineTo(MAPA.largura, MAPA.altura);
  ctx.closePath();
  ctx.fill();

  const vedacao = calcularNivelVedacaoEfetiva(estado.arca);
  const arcaY = 232 + Math.sin(t * 2.5) * 10 + estado.arca.aguaInfiltrada * 95;

  ctx.save();
  ctx.translate(400, arcaY);
  ctx.rotate((estado.arca.inclinacao * Math.PI) / 180);

  if (SPRITES.arcaDiluvio.pronta) {
    ctx.drawImage(SPRITES.arcaDiluvio, -185, -104, 370, 208);
  }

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

  ctx.fillStyle = "rgba(2, 132, 199, 0.74)";
  ctx.beginPath();
  ctx.moveTo(0, MAPA.altura);
  for (let x = 0; x <= MAPA.largura; x += 20) {
    ctx.lineTo(x, 284 + Math.sin(x * 0.022 + t * 3.6) * 14);
  }
  ctx.lineTo(MAPA.largura, MAPA.altura);
  ctx.closePath();
  ctx.fill();
}

function atualizarHUD(dt) {
  els.hudTempo.textContent = `${Math.ceil(estado.tempoRestante)}s`;
  els.hudArca.textContent = `${estado.arca.etapasConcluidas}/20`;
  els.hudBetume.textContent = `${Math.round(estado.arca.betumeInterno * 100)}% / ${Math.round(
    estado.arca.betumeExterno * 100
  )}%`;

  const carregando = estado.jogador.qtdMadeira > 0 || estado.jogador.qtdBetume > 0;
  els.hudCargaWrap.classList.toggle("hidden", !carregando);
  els.btnLargar.classList.toggle("hidden", !carregando || estado.status !== "CONSTRUCAO");
  if (carregando) {
    els.hudCarga.textContent =
      estado.jogador.qtdMadeira > 0
        ? `${estado.jogador.qtdMadeira}x ${estado.jogador.tipoMadeiraCarregada}`
        : `${estado.jogador.qtdBetume}x betume`;
  }

  const prontoParaProjetar =
    estado.arca.etapasConcluidas >= CONSTANTES_ARCA.TOTAL_ETAPAS &&
    estado.arca.betumeInterno >= 0.7 &&
    estado.arca.betumeExterno >= 0.7;
  els.btnProjeto.classList.toggle("pulse", prontoParaProjetar);

  // Som suave de passos ao caminhar
  if (estado.status === "CONSTRUCAO" && estado.jogador.emMovimento) {
    passoTimer -= dt;
    if (passoTimer <= 0) {
      tocarSom("passo");
      passoTimer = 0.28;
    }
  }

  if (estado.status === "AVALIACAO_FINAL" && estado.avaliacao && !fimExibido) {
    fimExibido = true;
    els.projetoModal.classList.add("hidden");
    els.endTag.textContent = estado.avaliacao.vitoria ? "OBEDIÊNCIA COMPLETA" : "GAME OVER";
    els.endTitle.textContent = estado.avaliacao.vitoria ? "A Arca Superou o Dilúvio!" : "Você Morreu";
    els.endMsg.textContent = estado.avaliacao.mensagem;

    const itens = gerarBoletimFinal(estado);
    els.boletimList.innerHTML = itens
      .map(
        (item) =>
          `<li class="${item.ok ? "ok" : "fail"}"><span>${item.ok ? "✅" : "❌"} ${item.label}</span><strong>${item.detalhe}</strong></li>`
      )
      .join("");
    els.endOverlay.classList.remove("hidden");
  }
}

let ultimoFrame = performance.now();
function loop(agora) {
  const dt = Math.min(0.05, (agora - ultimoFrame) / 1000);
  ultimoFrame = agora;

  const modalAberto = !els.projetoModal.classList.contains("hidden");
  if (!modalAberto) {
    atualizarFase1(estado, input, dt);
  }
  if (estado.eventoSom) tocarSom(estado.eventoSom);

  if (estado.status === "PREPARACAO" || estado.status === "CONSTRUCAO") {
    desenharConstrucao(agora / 1000);
  } else {
    desenharDiluvio();
  }
  atualizarHUD(dt);

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
