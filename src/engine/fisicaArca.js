// Motor fisico puro da Fase 1 (espelhado nos modulos C de Logos Canon)
// Sem dependencia de DOM, navegador ou Canvas.

export const CONSTANTES_ARCA = Object.freeze({
  COMPRIMENTO_EXATO: 300,
  LARGURA_EXATA: 50,
  ALTURA_EXATA: 30,
  TOTAL_ETAPAS: 20,
  TEMPO_INICIAL: 420.0,
  DURACAO_DILUVIO: 12.0,
  PESO_MADEIRA_KG: 12,
  PESO_BETUME_KG: 8,
  VELOCIDADE_BASE: 185,
  VELOCIDADE_MINIMA: 75,
});

export const MATERIAIS = Object.freeze({
  gofer: { nome: "Madeira de Gofer", resistencia: 1.0, valido: true },
  pinho: { nome: "Pinho", resistencia: 0.45, valido: false },
  cedro: { nome: "Cedro", resistencia: 0.65, valido: false },
});

export function calcularPesoEVelocidade(qtdMadeira, qtdBetume) {
  const pesoTotal =
    qtdMadeira * CONSTANTES_ARCA.PESO_MADEIRA_KG +
    qtdBetume * CONSTANTES_ARCA.PESO_BETUME_KG;
  const reducao = pesoTotal * 0.9;
  const velocidadeAtual = Math.max(
    CONSTANTES_ARCA.VELOCIDADE_MINIMA,
    CONSTANTES_ARCA.VELOCIDADE_BASE - reducao
  );
  return { pesoTotal, velocidadeAtual };
}

export function avaliarConstrucao(arca) {
  const dimensoesValidas =
    Number(arca.comprimento) === CONSTANTES_ARCA.COMPRIMENTO_EXATO &&
    Number(arca.largura) === CONSTANTES_ARCA.LARGURA_EXATA &&
    Number(arca.altura) === CONSTANTES_ARCA.ALTURA_EXATA;

  const progresso = Math.min(1, arca.etapasConcluidas / CONSTANTES_ARCA.TOTAL_ETAPAS);
  const material = MATERIAIS[arca.tipoMadeira] || MATERIAIS.pinho;

  return {
    dimensoesValidas,
    obraConcluida: arca.etapasConcluidas >= CONSTANTES_ARCA.TOTAL_ETAPAS,
    progresso,
    materialValido: material.valido,
    resistenciaMaterial: material.resistencia,
  };
}

export function calcularInfiltracao(arca, intensidadeDiluvio, dt) {
  const falhaVedacao = Math.max(0, 1 - arca.nivelBetume);
  const taxaBase = falhaVedacao * intensidadeDiluvio * 0.14;
  return taxaBase * dt;
}

export function calcularFlutuabilidade(arca) {
  const volume = arca.comprimento * arca.largura * arca.altura;
  const empuxoMaximo = volume * 0.0012;
  const massaEstrutura =
    volume * 0.00052 * (0.4 + 0.6 * (arca.etapasConcluidas / CONSTANTES_ARCA.TOTAL_ETAPAS));
  const massaAgua = arca.aguaInfiltrada * empuxoMaximo * 0.95;
  const massaTotal = massaEstrutura + massaAgua;
  const margemFlutuacao = empuxoMaximo - massaTotal;

  return {
    empuxoMaximo,
    massaTotal,
    margemFlutuacao,
    afundou: margemFlutuacao <= 0 || arca.aguaInfiltrada >= 0.72,
  };
}

export function calcularEstabilidade(arca, tempoDiluvio) {
  const razaoLargAlt = arca.largura / Math.max(1, arca.altura);
  const desvioProporcao = Math.abs(razaoLargAlt - 50 / 30);
  const amplitudeOnda = 6 + desvioProporcao * 18 + arca.aguaInfiltrada * 28;
  const inclinacao = Math.sin(tempoDiluvio * 2.6) * amplitudeOnda;
  const emborcou = Math.abs(inclinacao) >= 36;

  return { inclinacao, emborcou };
}

export function gerarBoletimEngenharia(estado) {
  const build = avaliarConstrucao(estado.arca);
  const flut = calcularFlutuabilidade(estado.arca);
  const est = calcularEstabilidade(estado.arca, estado.diluvio.tempoDecorrido);
  const betumePct = Math.round(estado.arca.nivelBetume * 100);

  return [
    {
      label: "Dimensoes (300x50x30)",
      ok: build.dimensoesValidas,
      detalhe: `${estado.arca.comprimento}x${estado.arca.largura}x${estado.arca.altura}`,
    },
    {
      label: "Estrutura (20 etapas)",
      ok: build.obraConcluida,
      detalhe: `${estado.arca.etapasConcluidas}/${CONSTANTES_ARCA.TOTAL_ETAPAS}`,
    },
    {
      label: "Madeira de Gofer",
      ok: build.materialValido,
      detalhe: (MATERIAIS[estado.arca.tipoMadeira] || MATERIAIS.pinho).nome,
    },
    {
      label: "Vedacao com Betume",
      ok: betumePct >= 70 && !flut.afundou,
      detalhe: `${betumePct}% (agua ${(estado.arca.aguaInfiltrada * 100).toFixed(0)}%)`,
    },
    {
      label: "Empuxo e Estabilidade",
      ok: !flut.afundou && !est.emborcou,
      detalhe: `${est.inclinacao.toFixed(1)} deg`,
    },
  ];
}

export function avaliarFaseArca(estado) {
  if (!estado.jogador.vivo) {
    return {
      codigo: "DERROTA_NEFILIM",
      vitoria: false,
      mensagem: "Derrota: Noe foi interceptado por um Nefilim durante a coleta.",
    };
  }

  const build = avaliarConstrucao(estado.arca);
  const flut = calcularFlutuabilidade(estado.arca);
  const est = calcularEstabilidade(estado.arca, estado.diluvio.tempoDecorrido);

  if (!build.obraConcluida) {
    return {
      codigo: "DERROTA_OBRA_INCOMPLETA",
      vitoria: false,
      mensagem: `Derrota: a Arca chegou ao Diluvio incompleta (${estado.arca.etapasConcluidas}/${CONSTANTES_ARCA.TOTAL_ETAPAS} etapas).`,
    };
  }

  if (!build.dimensoesValidas) {
    return {
      codigo: "DERROTA_DIMENSOES_INVALIDAS",
      vitoria: false,
      mensagem: `Derrota: dimensoes fora da instrucao (${estado.arca.comprimento}x${estado.arca.largura}x${estado.arca.altura} covados; exigido: 300x50x30).`,
    };
  }

  if (!build.materialValido) {
    return {
      codigo: "DERROTA_COLAPSO_ESTRUTURAL",
      vitoria: false,
      mensagem: `Derrota: a madeira escolhida (${estado.arca.tipoMadeira}) nao suportou a pressao do Diluvio. Use Madeira de Gofer.`,
    };
  }

  if (flut.afundou) {
    return {
      codigo: "DERROTA_NAUFRAGIO",
      vitoria: false,
      mensagem: `Derrota: infiltracao excessiva (${(estado.arca.aguaInfiltrada * 100).toFixed(1)}%). Aplique mais betume nas juntas.`,
    };
  }

  if (est.emborcou) {
    return {
      codigo: "DERROTA_INSTABILIDADE",
      vitoria: false,
      mensagem: "Derrota: o centro de massa perdeu estabilidade e a Arca emborcou nas ondas.",
    };
  }

  return {
    codigo: "FASE_VITORIA",
    vitoria: true,
    mensagem: "FASE_VITORIA! A Arca (300x50x30 em Madeira de Gofer, bem vedada) resistiu ao Diluvio!",
  };
}
