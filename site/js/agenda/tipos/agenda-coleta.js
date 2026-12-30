// ======================================
// AGENDA - COLETA A PARTIR DE ENTREGA E DUPLICAR
// ======================================
// Cria uma coleta já preenchida a partir de uma entrega (ou troca técnica, entrega/coleta, troca
// de contrato ou transferência entre obras: a máquina que ficou no cliente; na troca de contrato e
// na transferência a coleta volta para a W Rental, não para o cliente ou a obra de antes) e duplica
// um agendamento para outro dia. Duplicar um frete frustrado abre a entrega remarcada (tipo
// Entrega, frete em branco: o do frustrado é ida + volta). A coleta leva o contrato BID e a ficha
// de locação (o mesmo contrato).

// ======================================
// COLETA A PARTIR DE UMA ENTREGA
// ======================================
// A coleta volta pelo mesmo caminho: o local da entrega vira a retirada e
// o que era a saída (W Rental) vira o local de entrega. Na troca de contrato e
// na transferência entre obras a saída era um local do cliente: a coleta volta
// para a W Rental (agenda-troca-contrato.js e agenda-transferencia-obras.js).
// Data e motorista ficam em branco (são novos); o resto é copiado.

// "entrega" (também a entrega/coleta), "troca técnica", "troca de contrato" ou
// "transferência entre obras"
function nomeTipoDaColeta(item){

    return item.tipo === TIPO_ENTREGA || item.tipo === TIPO_ENTREGA_COLETA
        ? "entrega"
        : rotuloTipo(item.tipo).toLowerCase();
}


function valoresColetaDaEntrega(item){

    return {
        data: "",
        horario: HORARIO_PADRAO,
        tipo: TIPO_COLETA,
        status: STATUS_PADRAO,
        plataforma: item.plataforma,
        plataformaRecolha: "",
        transportadora: item.transportadora,
        motorista: "",
        cliente: item.cliente,
        proposta: item.proposta,
        periodo: item.periodo,
        // o mesmo contrato: o contrato BID e a ficha de locação (agenda-ficha-locacao.js)
        contratoBid: item.contratoBid,
        fichaLocacao: item.fichaLocacao,
        vendedor: item.vendedor,
        origemNome: item.destinoNome,
        origemEndereco: item.destinoEndereco,
        linkOrigem: item.linkDestino,
        destinoNome: item.origemNome,
        destinoEndereco: item.origemEndereco,
        linkDestino: item.linkOrigem,
        frete: item.frete,
        freteConta: item.freteConta,
        freteNossa: item.freteNossa,
        obsExpedicao: "",
        obsEntrega: item.obsEntrega,
        referencia: item.referencia,
        contato: item.contato,
        card: "",
        emails: item.emails,
        cnpjFaturamento: item.cnpjFaturamento,
        // virando troca de contrato, este é o cliente de antes (agenda-troca-contrato.js)
        maquinaNoCliente: true,
        // volta para a W Rental: na troca de contrato com o frete da entrega
        // (agenda-troca-contrato.js), na transferência com o frete em branco
        // (agenda-transferencia-obras.js)
        ...valoresColetaDaTroca(item),
        ...valoresColetaDaTransferencia(item)
    };
}


// abre o formulário de novo agendamento já preenchido como coleta (da entrega,
// da troca técnica, da entrega/coleta, da troca de contrato ou da transferência
// entre obras: a máquina que ficou no cliente; a que voltou não entra). Nada é
// salvo até clicar em Salvar.
function copiarEntregaParaColeta(item){

    if(!TIPOS_GERAM_COLETA.includes(item.tipo)) return;

    // já tem um rascunho de agendamento novo: não apaga sem perguntar
    if(
        lerRascunhos().novo &&
        !confirm("Existe um rascunho de novo agendamento. Substituir por esta coleta?")
    ){
        return;
    }

    removerRascunho("novo");

    const valores = valoresColetaDaEntrega(item);

    // sem frete (o da transferência é de uma obra para a outra): pede junto
    const falta = valores.frete ? "a data, o horário e o motorista" : "a data, o horário, o motorista e o frete";

    abrirModalAgenda(
        null,
        valores,
        `📋 Coleta criada a partir da ${nomeTipoDaColeta(item)} de ${item.plataforma}. Informe ${falta}.`
    );
}


// ======================================
// DUPLICAR (MESMA DEMANDA EM OUTRO DIA)
// ======================================
// Copia tudo, menos a data (fica em branco pra escolher), o status (volta ao
// padrão), o card, as NFs, o início da cobrança e o pedido de compra (são de cada agendamento; o PDF do
// pedido não pode ser de dois). Forma de pagamento e prazos vão junto.
// Frete frustrado: a cópia é a entrega remarcada (tipo Entrega) e o frete fica
// em branco (o do frustrado é ida + volta).

function valoresDuplicados(item){

    const valores = {};

    CAMPOS_AGENDA.forEach(([campo]) => {

        valores[campo] = item[campo] ?? "";
    });

    return {
        ...valores,
        data: "",
        // o carregamento é do dia novo também (o horário fica)
        dataCarregamento: "",
        status: STATUS_PADRAO,
        card: "",
        // as NFs e o início da cobrança são de cada agendamento (agenda-nf-cobranca.js)
        nfRemessa: "",
        nfRetorno: "",
        dataCobranca: "",
        formaPagamento: item.formaPagamento || "",
        prazosPagamento: [...(item.prazosPagamento || [])],
        ...(item.tipo === TIPO_FRETE_FRUSTRADO ? { tipo: TIPO_ENTREGA, frete: "", freteNossa: "" } : {})
    };
}


// abre o formulário de novo agendamento já preenchido. Nada é salvo até
// clicar em Salvar.
function duplicarAgendamento(item){

    if(
        lerRascunhos().novo &&
        !confirm("Existe um rascunho de novo agendamento. Substituir por esta cópia?")
    ){
        return;
    }

    removerRascunho("novo");

    const aviso =
        item.tipo === TIPO_FRETE_FRUSTRADO
            ? `📆 Entrega remarcada (do frete frustrado de ${item.cliente || item.plataforma}). Escolha a nova data e informe o frete.`
            : `📆 Cópia do agendamento de ${item.cliente || item.plataforma}. Escolha a nova data.`;

    abrirModalAgenda(null, valoresDuplicados(item), aviso);

    $("agData").focus();
}
