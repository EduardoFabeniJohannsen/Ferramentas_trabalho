// ======================================
// AGENDA - TRANSFERÊNCIA ENTRE OBRAS (E TROCA DE CONTRATO): OS DOIS CONTATOS
// ======================================
// A máquina vai de uma obra do cliente para outra (ou, na troca de contrato, do cliente A para o B): local de coleta (origem) e local de entrega (destino), cada um com o seu contato (temDoisLocaisCliente, em agendamento-comum.js). O "contato" de sempre é o do local de entrega; o do local de coleta fica na coluna contato_origem (contatoOrigem). Só vai no salvar nesses tipos (ou se o agendamento já teve), então a agenda funciona antes do SQL dela. Na tabela (coluna Contato) e no Zap saem os dois contatos com o nome do local. As sugestões dos locais do cliente ficam em agenda-clientes-locais.js. Carregar antes de agenda-init.js.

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
// preenchido ("abaixo ⤵️" quando o cliente paga, senão nada)
function linhasContatoZap(item, vazio){

    const texto = (valor) => `${String(valor || "").trim() || vazio}`;

    if(!temDoisLocaisCliente(item)){

        return [`Contato de quem vai receber: ${texto(item.contato)}`.trimEnd()];
    }

    return [
        `Contato no local de coleta: ${texto(item.contatoOrigem)}`.trimEnd(),
        `Contato no local de entrega: ${texto(item.contato)}`.trimEnd()
    ];
}
