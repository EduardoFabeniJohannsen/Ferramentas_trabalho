// ======================================
// AGENDA - TROCA DE CONTRATO: O FRETE NA LISTA E NO ZAP
// ======================================
// Só textos do frete da troca de contrato (as partes e quem paga cada uma vêm de agenda-troca-contrato-frete.js). No Zap, com algum cliente pagando, o fim sai em dois blocos separados por "=====", um por contrato (a coleta primeiro): o frete com quem paga ("FRETE DA COLETA POR NOSSA CONTA"), o CARD logo embaixo se a parte é nossa, a referência do contrato e, se a parte é do cliente, o financeiro dele; sem uma das partes, o 📋 avisa. Só nós pagando, o Zap sai com um frete só, o total, como sempre. Na coluna "Frete por conta de", a parte de cada um. Carregar depois de agenda-troca-contrato-frete.js.

// coluna "Frete por conta de": "Coleta R$ 200,00 (cliente de antes) + entrega
// R$ 150,00 (nossa conta)"; só nós pagando ou outro tipo, vazio (vale o de sempre)
function textoContaFreteTroca(item){

    if(!freteSeparadoTroca(item)) return "";

    const partes = partesFreteTroca(item);

    const contas = contasFreteTroca(item);

    return `Coleta R$ ${formatarMoedaBR(partes.coleta)} (${NOMES_CONTA_TROCA.coleta[contas.coleta]}) + ` +
        `entrega R$ ${formatarMoedaBR(partes.entrega)} (${NOMES_CONTA_TROCA.entrega[contas.entrega]})`;
}


// Zap com as duas partes: sem uma delas não dá para cobrar cada um
function erroFreteTrocaZap(item){

    if(!freteSeparadoTroca(item)) return "";

    const partes = partesFreteTroca(item);

    if(!(partes.coleta > 0)) return "Informe o frete da coleta";

    if(!(partes.entrega > 0)) return "Informe o frete da entrega";

    return "";
}


// o que separa os dois contratos no Zap
const SEPARADOR_TROCA_ZAP = "===============";

// o fim do Zap com algum cliente pagando: um bloco para cada contrato (a coleta
// primeiro), separados por "=====". Cada bloco: o frete com quem paga, o CARD
// logo embaixo se a parte é nossa, a referência do contrato e, se a parte é do
// cliente, os contatos do financeiro dele. Só nós pagando ou outro tipo, null
function blocosFreteTrocaZap(item){

    if(!freteSeparadoTroca(item)) return null;

    const partes = partesFreteTroca(item);

    const contas = contasFreteTroca(item);

    // a da coleta e a da entrega (agenda-entrega-coleta.js)
    const [referenciaColeta, referenciaEntrega] = referenciasZap(item);

    const bloco = (parte, valor, conta, referencia, emails) => [
        `* FRETE DA ${parte.toUpperCase()} POR ${conta === "cliente" ? "CONTA DO CLIENTE" : "NOSSA CONTA"} - R$ ${formatarMoedaBR(valor)}`,
        ...(conta === "nossa" ? [`* CARD:${item.card || ""}`.trimEnd()] : []),
        `* ${referencia || ""}`.trimEnd(),
        ...(conta === "cliente" ? ["* Contatos: ⤵️", `📍Financeiro da ${parte}:`, ...(emails ? [emails] : [])] : [])
    ];

    return [
        ...bloco("coleta", partes.coleta, contas.coleta, referenciaColeta, item.emailsColeta),
        SEPARADOR_TROCA_ZAP,
        ...bloco("entrega", partes.entrega, contas.entrega, referenciaEntrega, item.emails)
    ];
}
