// ======================================
// AGENDA - TRANSFERÊNCIA ENTRE OBRAS (E TROCA DE CONTRATO): OS DOIS CONTATOS
// ======================================
// A máquina vai de uma obra do cliente para outra (ou, na troca de contrato, do cliente de antes
// para o novo): local de coleta (origem) e local de entrega (destino), cada um com o seu contato
// (temDoisLocaisCliente, em `agendamento-comum.js`). O "contato" de sempre é o do local de entrega;
// o do local de coleta fica na coluna contato_origem (contatoOrigem). Só vai no salvar nesses dois
// tipos (ou se o agendamento já teve), então a agenda funciona antes do SQL dela. Na tabela (coluna
// Contato) e no Zap saem os dois contatos com o nome do local. As sugestões dos locais do cliente
// ficam em agenda-clientes-locais.js. O 🏗️ da linha (entrega e transferência entre obras) abre uma
// transferência nova já preenchida: o local de entrega, com o contato, vira o local de coleta (a
// obra onde a máquina está); o novo local de entrega, a data, o motorista e o frete ficam em
// branco. O ↩️ da transferência cria a coleta na obra para onde a máquina foi, de volta para a W
// Rental e com o frete em branco (agenda-coleta.js). Carregar antes de agenda-init.js.

// salvar: fora da transferência e da troca de contrato o contato da coleta não
// vale (e, vazio e sem ter tido antes, nem vai para o banco)
function conferirContatoColeta(dados, anterior){

    if(temDoisLocaisCliente(dados) && dados.contatoOrigem) return;

    if(anterior?.contatoOrigem){

        dados.contatoOrigem = "";

    }else{

        delete dados.contatoOrigem;
    }
}


// coluna Contato: "Coleta: Ana 47 9999 · Entrega: Bia 47 8888" na transferência
// e na troca de contrato (só o que tiver); nos outros tipos, o contato de sempre
function textoContatoCelula(item){

    if(!temDoisLocaisCliente(item)) return item.contato;

    return [
        item.contatoOrigem ? `Coleta: ${item.contatoOrigem}` : "",
        item.contato ? `Entrega: ${item.contato}` : ""
    ]
        .filter(Boolean)
        .join(" · ");
}


// linhas de contato do Zap. vazio = o que vai quando o contato não foi
// preenchido ("abaixo ⤵️" quando o cliente paga, senão nada). Na manutenção
// terceirizada o contato é o da oficina, na ida e na volta (agenda-manutencao.js)
function linhasContatoZap(item, vazio){

    const texto = (valor) => `${String(valor || "").trim() || vazio}`;

    if(item.tipo === TIPO_MANUTENCAO_TERCEIRIZADA) return [`Contato na oficina: ${texto(item.contato)}`.trimEnd()];

    if(!temDoisLocaisCliente(item)){

        return [`Contato de quem vai receber: ${texto(item.contato)}`.trimEnd()];
    }

    return [
        `Contato no local de coleta: ${texto(item.contatoOrigem)}`.trimEnd(),
        `Contato no local de entrega: ${texto(item.contato)}`.trimEnd()
    ];
}


// ======================================
// NOVA TRANSFERÊNCIA A PARTIR DE UMA ENTREGA OU TRANSFERÊNCIA
// ======================================
// O 🏗️ da linha: a máquina está na obra onde foi entregue e vai para outra obra
// do mesmo cliente. O local de entrega (com o contato) vira o local de coleta;
// o novo local de entrega, o contato dele, a data, o motorista e o frete
// ficam em branco. Máquina, cliente, contrato e faturamento são copiados; depois,
// a proposta, a ficha e o BID seguem os da entrega (agenda-transferencia-contrato.js).
// Quem tem o 🏗️: TIPOS_GERAM_TRANSFERENCIA (agendamento-comum.js).


function valoresTransferenciaDaObra(item){

    return {
        data: "",
        horario: HORARIO_PADRAO,
        tipo: TIPO_TRANSFERENCIA_OBRAS,
        status: STATUS_PADRAO,
        plataforma: item.plataforma,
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
        contatoOrigem: item.contato,
        destinoNome: "",
        destinoEndereco: "",
        linkDestino: "",
        contato: "",
        frete: "",
        freteConta: item.freteConta,
        freteNossa: "",
        obsExpedicao: "",
        obsEntrega: "",
        referencia: item.referencia,
        card: "",
        emails: item.emails,
        cnpjFaturamento: item.cnpjFaturamento,
        // virando troca de contrato, este é o cliente de antes (agenda-troca-contrato.js)
        maquinaNoCliente: true
    };
}


// abre o formulário de novo agendamento já preenchido como transferência entre
// obras. Nada é salvo até clicar em Salvar.
function criarTransferenciaDaObra(item){

    if(!TIPOS_GERAM_TRANSFERENCIA.includes(item.tipo)) return;

    // já tem um rascunho de agendamento novo: não apaga sem perguntar
    if(
        lerRascunhos().novo &&
        !confirm("Existe um rascunho de novo agendamento. Substituir por esta transferência?")
    ){
        return;
    }

    removerRascunho("novo");

    const deOnde = item.tipo === TIPO_ENTREGA ? "entrega" : "transferência";

    abrirModalAgenda(
        null,
        valoresTransferenciaDaObra(item),
        `🏗️ Transferência entre obras criada a partir da ${deOnde} de ${item.plataforma}: a coleta é na obra onde a máquina está. Informe o local de entrega, a data, o horário e o motorista.`
    );
}


// ======================================
// COLETA A PARTIR DE UMA TRANSFERÊNCIA
// ======================================
// O ↩️ da linha (agenda-coleta.js): a coleta é na obra para onde a máquina foi
// (o local de entrega, com o contato, como na entrega) e volta para a W Rental,
// não para a obra de antes. O frete fica em branco: o da transferência é o de
// uma obra para a outra. Nos outros tipos não muda nada.
function valoresColetaDaTransferencia(item){

    if(item?.tipo !== TIPO_TRANSFERENCIA_OBRAS) return {};

    return { destinoNome: "", destinoEndereco: "", linkDestino: "", frete: "", freteNossa: "" };
}
