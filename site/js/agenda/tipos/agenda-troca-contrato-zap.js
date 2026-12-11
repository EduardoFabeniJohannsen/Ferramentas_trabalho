// ======================================
// AGENDA - TROCA DE CONTRATO: O FRETE NA LISTA E NO ZAP
// ======================================
// Só textos do frete da troca de contrato (as partes e quem paga cada uma vêm de agenda-troca-contrato-frete.js). No Zap, com algum cliente pagando, o fim sai em dois blocos separados por "=====", um por contrato (a coleta primeiro): o frete com quem paga ("FRETE DA COLETA POR NOSSA CONTA"), o CARD logo embaixo se a parte é nossa, a referência do contrato e, se a parte é do cliente, o financeiro dele. Uma parte zerada (só um cliente paga) não sai: fica só o bloco de quem paga, sem o "=====" (com a coleta zerada, a referência da coleta nem é pedida). Só nós pagando, o Zap sai com um frete só, o total, como sempre. Na coluna "Frete por conta de", a parte de cada um (a zerada não aparece). Carregar depois de agenda-troca-contrato-frete.js.

// coluna "Frete por conta de": "Coleta R$ 200,00 (cliente de antes) + entrega
// R$ 150,00 (nossa conta)"; a parte zerada não aparece. Só nós pagando ou
// outro tipo, vazio (vale o de sempre)
function textoContaFreteTroca(item){

    if(!freteSeparadoTroca(item)) return "";

    const partes = partesFreteTroca(item);

    const contas = contasFreteTroca(item);

    const texto =
        ["coleta", "entrega"]
            .filter(parte => partes[parte] > 0)
            .map(parte => `${parte} R$ ${formatarMoedaBR(partes[parte])} (${NOMES_CONTA_TROCA[parte][contas[parte]]})`)
            .join(" + ");

    return texto.charAt(0).toUpperCase() + texto.slice(1);
}


// o bloco da coleta não sai no Zap: algum cliente paga e o frete da coleta
// ficou zerado (aí a referência da coleta não é pedida: erroColetaZap, em
// agenda-entrega-coleta.js)
function coletaForaDoZapTroca(item){

    return freteSeparadoTroca(item) && !(partesFreteTroca(item).coleta > 0);
}


// o que separa os dois contratos no Zap
const SEPARADOR_TROCA_ZAP = "===============";

// o fim do Zap com algum cliente pagando: um bloco para cada contrato com
// frete (a coleta primeiro), separados por "=====". Cada bloco: o frete com
// quem paga, o CARD logo embaixo se a parte é nossa, a referência do contrato
// e, se a parte é do cliente, os contatos do financeiro dele. Parte zerada (só
// um cliente paga): sem o bloco dela. Só nós pagando ou outro tipo, null
function blocosFreteTrocaZap(item){

    if(!freteSeparadoTroca(item)) return null;

    const partes = partesFreteTroca(item);

    const contas = contasFreteTroca(item);

    // a da coleta e a da entrega (agenda-entrega-coleta.js)
    const [referenciaColeta, referenciaEntrega] = referenciasZap(item);

    const bloco = (parte, referencia, emails) => [
        `* FRETE DA ${parte.toUpperCase()} POR ${contas[parte] === "cliente" ? "CONTA DO CLIENTE" : "NOSSA CONTA"} - R$ ${formatarMoedaBR(partes[parte])}`,
        ...(contas[parte] === "nossa" ? [`* CARD:${item.card || ""}`.trimEnd()] : []),
        `* ${referencia || ""}`.trimEnd(),
        ...(contas[parte] === "cliente" ? ["* Contatos: ⤵️", `📍Financeiro da ${parte}:`, ...(emails ? [emails] : [])] : [])
    ];

    const blocos =
        [
            partes.coleta > 0 ? bloco("coleta", referenciaColeta, item.emailsColeta) : null,
            partes.entrega > 0 ? bloco("entrega", referenciaEntrega, item.emails) : null
        ].filter(Boolean);

    if(!blocos.length) return null;

    return blocos.flatMap((linhas, indice) => indice ? [SEPARADOR_TROCA_ZAP, ...linhas] : linhas);
}
