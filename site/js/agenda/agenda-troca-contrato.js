// ======================================
// AGENDA - TROCA DE CONTRATO
// ======================================
// A máquina sai do cliente de antes direto para o cliente novo, sem passar pela W Rental. Junta a entrega/coleta e a transferência entre obras: dois contratos (a Referência da coleta é a do contrato que termina; Cliente, proposta, período, a Referência de sempre e o faturamento são do contrato novo) e dois locais de cliente (local de coleta e local de entrega, cada um com o seu contato). Fica só no Transportador (não sai da W Rental), não entra na 📦 Demanda e, nas movimentações, conta com as transferências (fora do saldo); reserva a máquina no estoque e o ↩️ cria a coleta dela no cliente novo, de volta para a W Rental. Aqui ficam os nomes dos campos do formulário nesse tipo e o aviso do que é de cada contrato. Carregar antes de agenda-init.js.

function ehTrocaContrato(item){

    return item?.tipo === TIPO_TROCA_CONTRATO;
}


// os nomes que só a troca de contrato muda (chamado por atualizarCamposTipo,
// em agenda-form-campos.js, depois dos nomes da transferência e da entrega/coleta)
function atualizarCamposTrocaContrato(tipo){

    const troca = tipo === TIPO_TROCA_CONTRATO;

    $("dicaTrocaContrato").style.display = troca ? "" : "none";

    $("rotuloCliente").innerText = troca ? "Cliente novo (recebe a máquina)" : "Cliente";

    $("rotuloReferenciaRecolha").innerText =
        troca
            ? "Referência da coleta (contrato que termina) — mensagem do Zap (digitada à mão)"
            : "Referência da coleta — mensagem do Zap (digitada à mão)";

    if(!troca) return;

    $("rotuloReferencia").innerText = "Referência da entrega (contrato novo) — mensagem do Zap (digitada à mão)";

    $("textoTituloRetirada").innerText = "📍 Local de coleta (cliente de antes)";

    $("tituloEntregaLocal").innerText = "📍 Local de entrega (cliente novo)";
}


// o ↩️ (agenda-coleta.js): a coleta volta para a W Rental, não para o cliente de
// antes (na entrega e na troca técnica a saída já era a W Rental)
function destinoColetaDaTroca(item){

    if(!ehTrocaContrato(item)){

        return { destinoNome: item.origemNome, destinoEndereco: item.origemEndereco, linkDestino: item.linkOrigem };
    }

    return { destinoNome: "", destinoEndereco: "", linkDestino: "" };
}
