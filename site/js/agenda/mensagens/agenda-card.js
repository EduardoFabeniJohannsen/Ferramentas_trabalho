// ======================================
// AGENDA - PEDIDO DE CARD
// ======================================
// O 💳 da linha copia o pedido de card, uma linha para cada: Cliente, CRM (a proposta), Ficha de
// Locação e Data do Frete. Só aparece com frete por nossa conta ou dividido (precisaCard: o card
// paga a nossa parte; o "Só sem card" do filtro usa a mesma regra). O que está vazio sai em branco e
// o aviso diz o que faltou; nos tipos sem proposta (manutenção terceirizada) o CRM e a ficha não
// fazem falta. Coleta com mais de um contrato: os clientes e as propostas de todos.
//
// A ficha sai como no campo: o número, ou AGUARDANDO CSC enquanto o contrato
// não migrou (fichaLocacaoNormalizada, agenda-ficha-locacao.js).
// Carregar antes de agenda-init.js.

// por conta do cliente não tem card (no formulário o campo Card some)
function precisaCard(item){

    return item.freteConta !== "cliente";
}


// [rótulo, valor, faz falta se vazio]
function linhasPedidoCard(item){

    const comProposta = !TIPOS_SEM_PROPOSTA.includes(item.tipo);

    const propostas =
        contratosDoAgendamento(item).map(contrato => contrato.proposta).filter(Boolean);

    return [
        ["Cliente", textoClientesAgendamento(item), true],
        ["CRM", [...new Set(propostas)].join(" / "), comProposta],
        ["Ficha de Locação", fichaLocacaoNormalizada(item.fichaLocacao), comProposta],
        ["Data do Frete", dataBR(item.data), true]
    ];
}


// { texto, faltam: rótulos vazios que fazem falta }
function textoPedidoCard(item){

    const linhas = linhasPedidoCard(item);

    return {
        texto: linhas.map(([rotulo, valor]) => `${rotulo}:${valor}`).join("\n"),
        faltam: linhas.filter(([, valor, fazFalta]) => fazFalta && !valor).map(([rotulo]) => rotulo)
    };
}


function copiarPedidoCard(item){

    const { texto, faltam } = textoPedidoCard(item);

    copiar(
        texto,
        faltam.length ? `Pedido de card copiado, sem: ${faltam.join(", ")}` : "Pedido de card copiado"
    );
}
