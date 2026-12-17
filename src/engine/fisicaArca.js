// Motor fisico e de validacao biblica (Genesis 6:14-16) — puro, sem DOM.

export const CONSTANTES_ARCA = Object.freeze({
  COMPRIMENTO_EXATO: 300,
  LARGURA_EXATA: 50,
  ALTURA_EXATA: 30,
  PAVIMENTOS_EXATOS: 3,
  ABERTURA_EXATA: 1,
  PORTA_EXATA: "lateral",
  TOTAL_ETAPAS: 20,
  TEMPO_INICIAL: 420.0,
  PENALIDADE_RETRABALHO: 25.0,
  DURACAO_DILUVIO: 12.0,
  PESO_MADEIRA_KG: 12,
  PESO_BETUME_KG: 8,
  VELOCIDADE_BASE: 185,
  VELOCIDADE_MINIMA: 75,
});

export const MATERIAIS = Object.freeze({
  gofer: { nome: "Gofer", resistencia: 1.0, valido: true },
  cedro: { nome: "Cedro", resistencia: 0.65, valido: false },
  pinho: { nome: "Pinho", resistencia: 0.45, valido: false },
});

export function calcularPesoEVelocidade(qtdMadeira, qtdBetume) {
  const pesoTotal =
    qtdMadeira * CONSTANTES_ARCA.PESO_MADEIRA_KG +
    qtdBetume * CONSTANTES_ARCA.PESO_BETUME_KG;
  const velocidadeAtual = Math.max(
    CONSTANTES_ARCA.VELOCIDADE_MINIMA,
    CONSTANTES_ARCA.VELOCIDADE_BASE - pesoTotal * 0.9
  );
  return { pesoTotal, velocidadeAtual };
}

export function avaliarConstrucao(arca) {
  const dimensoesValidas =
    Number(arca.comprimento) === CONSTANTES_ARCA.COMPRIMENTO_EXATO &&
    Number(arca.largura) === CONSTANTES_ARCA.LARGURA_EXATA &&
    Number(arca.altura) === CONSTANTES_ARCA.ALTURA_EXATA;

  const pavimentosValidos = Number(arca.pavimentos) === CONSTANTES_ARCA.PAVIMENTOS_EXATOS;
  const aberturaValida = Number(arca.abertura) === CONSTANTES_ARCA.ABERTURA_EXATA;
  const portaValida = arca.porta === CONSTANTES_ARCA.PORTA_EXATA;
  const obraConcluida = arca.etapasConcluidas >= CONSTANTES_ARCA.TOTAL_ETAPAS;

  const apenasGofer =
    arca.madeirasUsadas.length > 0 &&
    arca.madeirasUsadas.every((m) => MATERIAIS[m] && MATERIAIS[m].valido);

  const vedacaoInternaOk = arca.betumeInterno >= 0.7;
  const vedacaoExternaOk = arca.betumeExterno >= 0.7;

  return {
    dimensoesValidas,
    pavimentosValidos,
    aberturaValida,
    portaValida,
    obraConcluida,
    apenasGofer,
    vedacaoInternaOk,
    vedacaoExternaOk,
  };
}

export function calcularNivelVedacaoEfetiva(arca) {
  // Exige betume por dentro E por fora (Gn 6:14)
  const menorCamada = Math.min(arca.betumeInterno, arca.betumeExterno);
  const mediaCamadas = (arca.betumeInterno + arca.betumeExterno) / 2;
  return menorCamada * 0.65 + mediaCamadas * 0.35;
}

export function calcularInfiltracao(arca, intensidadeDiluvio, dt) {
  const vedacao = calcularNivelVedacaoEfetiva(arca);
  const falhaVedacao = Math.max(0, 1 - vedacao);
  return falhaVedacao * intensidadeDiluvio * 0.16 * dt;
}

export function calcularFlutuabilidade(arca) {
  const comp = Math.max(10, Number(arca.comprimento) || 10);
  const larg = Math.max(5, Number(arca.largura) || 5);
  const alt = Math.max(5, Number(arca.altura) || 5);
  const volume = comp * larg * alt;

  const empuxoMaximo = volume * 0.0012;
  const fracObra = arca.etapasConcluidas / CONSTANTES_ARCA.TOTAL_ETAPAS;
  const massaEstrutura = volume * 0.00052 * (0.4 + 0.6 * fracObra);
  const massaAgua = arca.aguaInfiltrada * empuxoMaximo * 0.95;
  const massaTotal = massaEstrutura + massaAgua;
  const margemFlutuacao = empuxoMaximo - massaTotal;

  return {
    empuxoMaximo,
    massaTotal,
    margemFlutuacao,
    afundou: margemFlutuacao <= 0 || arca.aguaInfiltrada >= 0.7,
  };
}

export function calcularEstabilidade(arca, tempoDiluvio) {
  const larg = Math.max(1, Number(arca.largura) || 1);
  const alt = Math.max(1, Number(arca.altura) || 1);
  const razaoLargAlt = larg / alt;
  const desvioProporcao = Math.abs(razaoLargAlt - 50 / 30);
  const penalidadePavimentos = Number(arca.pavimentos) === CONSTANTES_ARCA.PAVIMENTOS_EXATOS ? 0 : 12;
  const amplitudeOnda = 6 + desvioProporcao * 18 + arca.aguaInfiltrada * 28 + penalidadePavimentos;
  const inclinacao = Math.sin(tempoDiluvio * 2.6) * amplitudeOnda;

  return { inclinacao, emborcou: Math.abs(inclinacao) >= 36 };
}

export function gerarBoletimFinal(estado) {
  const b = avaliarConstrucao(estado.arca);
  const flut = calcularFlutuabilidade(estado.arca);
  const est = calcularEstabilidade(estado.arca, estado.diluvio.tempoDecorrido);

  return [
    { label: "Madeira utilizada (Gn 6:14)", ok: b.apenasGofer, detalhe: b.apenasGofer ? "Conforme" : "Incorreta" },
    {
      label: "Betume interno e externo (Gn 6:14)",
      ok: b.vedacaoInternaOk && b.vedacaoExternaOk,
      detalhe: `Int ${Math.round(estado.arca.betumeInterno * 100)}% / Ext ${Math.round(estado.arca.betumeExterno * 100)}%`,
    },
    { label: "Dimensoes em covados (Gn 6:15)", ok: b.dimensoesValidas, detalhe: b.dimensoesValidas ? "Exatas" : "Fora da medida" },
    {
      label: "Estrutura, pavimentos e porta (Gn 6:16)",
      ok: b.obraConcluida && b.pavimentosValidos && b.portaValida && b.aberturaValida,
      detalhe: b.obraConcluida && b.pavimentosValidos && b.portaValida && b.aberturaValida ? "Conforme" : "Incompleto/Erro",
    },
    {
      label: "Flutuabilidade e estabilidade",
      ok: !flut.afundou && !est.emborcou,
      detalhe: !flut.afundou && !est.emborcou ? "Estavel" : "Colapso/Naufragio",
    },
  ];
}

export function avaliarFaseArca(estado) {
  const prefixoDerrota = "Voce nao obedeceu a Palavra do Senhor.";

  if (!estado.jogador.vivo) {
    return {
      codigo: "DERROTA_NEFILIM",
      vitoria: false,
      mensagem: "Game Over: Noe foi interceptado pelos Nefilim durante a coleta na regiao hostil.",
    };
  }

  const b = avaliarConstrucao(estado.arca);
  const flut = calcularFlutuabilidade(estado.arca);
  const est = calcularEstabilidade(estado.arca, estado.diluvio.tempoDecorrido);

  if (!b.obraConcluida) {
    return {
      codigo: "DERROTA_TEMPO",
      vitoria: false,
      mensagem: `${prefixoDerrota} O Diluvio chegou com a Arca inacabada (${estado.arca.etapasConcluidas}/20 etapas).`,
    };
  }

  if (!b.apenasGofer) {
    return {
      codigo: "DERROTA_MADEIRA",
      vitoria: false,
      mensagem: `${prefixoDerrota} A madeira utilizada nao resistiu a pressao hidrostática do Diluvio. Consulte Genesis 6:14.`,
    };
  }

  if (!b.dimensoesValidas) {
    return {
      codigo: "DERROTA_DIMENSOES",
      vitoria: false,
      mensagem: `${prefixoDerrota} As medidas em covados estao incorretas e comprometeram a engenharia da Arca. Consulte Genesis 6:15.`,
    };
  }

  if (!b.pavimentosValidos || !b.portaValida || !b.aberturaValida) {
    return {
      codigo: "DERROTA_ARQUITETURA",
      vitoria: false,
      mensagem: `${prefixoDerrota} Pavimentos, posicao da porta ou abertura superior em desacordo com o projeto divino. Consulte Genesis 6:16.`,
    };
  }

  if (!b.vedacaoInternaOk || !b.vedacaoExternaOk || flut.afundou) {
    return {
      codigo: "DERROTA_BETUME",
      vitoria: false,
      mensagem: `${prefixoDerrota} A vedacao com betume por dentro e por fora foi insuficiente e a Arca afundou. Consulte Genesis 6:14.`,
    };
  }

  if (est.emborcou) {
    return {
      codigo: "DERROTA_ESTABILIDADE",
      vitoria: false,
      mensagem: `${prefixoDerrota} A Arca perdeu estabilidade no Diluvio e emborcou.`,
    };
  }

  return {
    codigo: "FASE_VITORIA",
    vitoria: true,
    mensagem: "FASE_VITORIA! Noe obedeceu fielmente a Palavra do Senhor (Genesis 6:14-16) e a Arca superou o Diluvio!",
  };
}
