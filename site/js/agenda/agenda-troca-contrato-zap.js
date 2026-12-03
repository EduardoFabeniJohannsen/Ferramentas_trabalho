// ======================================
// AGENDA - TROCA DE CONTRATO: O FRETE NA LISTA E NO ZAP
// ======================================
// Só textos do frete da troca de contrato (as partes e quem paga cada uma vêm de agenda-troca-contrato-frete.js). No Zap, com algum cliente pagando, saem as duas partes com quem paga ("FRETE DA COLETA POR CONTA DO CLIENTE", "FRETE DA ENTREGA POR NOSSA CONTA"), o CARD se pagamos alguma (agenda-zap.js) e o financeiro só de quem paga; sem uma das partes, o 📋 avisa. Só nós pagando, o Zap sai com um frete só, o total, como sempre. Na coluna "Frete por conta de", a parte de cada um. Carregar depois de agenda-troca-contrato-frete.js.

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


// as linhas do frete no Zap: uma para cada parte, com quem paga (na ordem das
// referências: a coleta primeiro); só nós pagando ou outro tipo, null
function linhasFreteTrocaZap(item){

    if(!freteSeparadoTroca(item)) return null;

    const partes = partesFreteTroca(item);

    const contas = contasFreteTroca(item);

    const quem = (conta) => conta === "cliente" ? "CONTA DO CLIENTE" : "NOSSA CONTA";

    return [
        `* FRETE DA COLETA POR ${quem(contas.coleta)} - R$ ${formatarMoedaBR(partes.coleta)}`,
        `* FRETE DA ENTREGA POR ${quem(contas.entrega)} - R$ ${formatarMoedaBR(partes.entrega)}`
    ];
}


// o financeiro no fim do Zap (por conta do cliente): na troca, o de cada
// cliente que paga uma parte
function linhasFinanceiroZap(item){

    if(!freteSeparadoTroca(item)){

        return ["📍Financeiro:", ...(item.emails ? [item.emails] : [])];
    }

    const contas = contasFreteTroca(item);

    return [
        ...(contas.coleta === "cliente" ? ["📍Financeiro da coleta:", ...(item.emailsColeta ? [item.emailsColeta] : [])] : []),
        ...(contas.entrega === "cliente" ? ["📍Financeiro da entrega:", ...(item.emails ? [item.emails] : [])] : [])
    ];
}
