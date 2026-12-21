// ======================================
// AGENDA - TROCA DE CONTRATO
// ======================================
// A máquina sai do cliente de antes direto para o cliente novo, sem passar pela W Rental. Junta a
// entrega/coleta e a transferência entre obras: dois contratos (a Referência da coleta é a do
// contrato que termina; Cliente, proposta, período, a Referência de sempre e o faturamento são do
// contrato novo) e dois locais de cliente (local de coleta e local de entrega, cada um com o seu
// contato). Fica só no Transportador (não sai da W Rental), não entra na 📦 Demanda e, nas
// movimentações, conta com as transferências (fora do saldo); reserva a máquina no estoque e o ↩️
// cria a coleta dela no cliente novo, de volta para a W Rental. O frete tem duas partes, a da
// coleta e a da entrega, cada uma paga pelo seu cliente ou por nós, e os e-mails de faturamento são
// de cada cliente (agenda-troca-contrato-frete.js). Aqui ficam os nomes dos campos do formulário
// nesse tipo, o aviso do que é de cada contrato e os valores da coleta do ↩️ (com o frete da
// entrega). Aberto pelo ↩️ ou pelo 🏗️ (a máquina está no cliente) e trocado para troca de
// contrato, o cliente de antes sai do contrato novo: cliente, proposta, período, vendedor, ficha,
// BID, referência e e-mails ficam em branco, e a referência, os e-mails e o contato dele vão para o
// lado da coleta; voltando a outro tipo, o que não foi mexido volta como era. O cliente de antes
// (o da 📸 Confirmação de coleta do ✉️) é o do agendamento que deixou a máquina com ele. Carregar
// antes de agenda-init.js.

function ehTrocaContrato(item){

    return item?.tipo === TIPO_TROCA_CONTRATO;
}


// o cliente de antes, que encerrou o contrato (a 📸 Confirmação de coleta do ✉️:
// agenda-email-confirmacao-texto.js): o do último agendamento que deixou a
// máquina num cliente antes deste (a entrega, a transferência ou outra troca,
// entre os que a agenda carregou); sem ele, o nome do local de coleta
function clienteDeAntesTroca(item){

    const maquinas = patrimoniosDoAgendamento(item);

    const anterior = !maquinas.length ? null : agendamentos
        .filter(outro =>
            outro.id !== item.id &&
            outro.status !== "Cancelado" &&
            TIPOS_GERAM_COLETA.includes(outro.tipo) &&
            vemAntesNoContrato(outro, item) &&
            patrimoniosDoAgendamento(outro).some(maquina => maquinas.includes(maquina)))
        .reduce((ultimo, outro) => !ultimo || vemAntesNoContrato(ultimo, outro) ? outro : ultimo, null);

    return String(anterior?.cliente || item.origemNome || "").trim();
}


// ======================================
// FORMULÁRIO
// ======================================

// os nomes e os campos que só a troca de contrato tem (chamado por
// atualizarCamposTipo, em agenda-form-campos.js, depois dos nomes da
// transferência e da entrega/coleta)
function atualizarCamposTrocaContrato(tipo){

    const troca = tipo === TIPO_TROCA_CONTRATO;

    $("dicaTrocaContrato").style.display = troca ? "" : "none";

    document.querySelectorAll(".so-troca-contrato").forEach(campo => {

        campo.style.display = troca ? "" : "none";
    });

    $("rotuloCliente").innerText = troca ? "Cliente novo (recebe a máquina)" : "Cliente";

    $("rotuloFrete").innerText = troca ? "Frete da entrega (R$)" : "Frete (R$)";

    $("rotuloFreteConta").innerText = troca ? "Frete da entrega por conta de" : "Frete por conta de";

    $("rotuloEmails").innerText =
        troca ? "E-mails do cliente novo (faturamento)" : "E-mails do cliente (faturamento)";

    $("rotuloReferenciaRecolha").innerText =
        troca
            ? "Referência da coleta (contrato que termina) — mensagem do Zap (digitada à mão)"
            : "Referência da coleta — mensagem do Zap (digitada à mão)";

    // o "por conta de" é só o da entrega (a coleta tem o seu): o cliente novo ou
    // nós; "dividido" (cliente e nossa conta) não vale
    const conta = $("agFreteConta");

    conta.querySelector('option[value="cliente"]').textContent =
        troca ? "Cliente novo" : "Conta do cliente";

    const dividido = conta.querySelector('option[value="dividido"]');

    dividido.hidden = troca;

    dividido.disabled = troca;

    if(troca && conta.value === "dividido"){

        conta.value = "cliente";

        atualizarCamposConta();
    }

    atualizarTotalFreteTroca();

    if(!troca) return;

    $("rotuloReferencia").innerText = "Referência da entrega (contrato novo) — mensagem do Zap (digitada à mão)";

    $("textoTituloRetirada").innerText = "📍 Local de coleta (cliente de antes)";

    $("tituloEntregaLocal").innerText = "📍 Local de entrega (cliente novo)";
}


// ======================================
// O CLIENTE DE ANTES (ABERTO PELO ↩️ OU PELO 🏗️)
// ======================================
// O ↩️ e o 🏗️ abrem o formulário com o contrato do cliente onde a máquina está
// (maquinaNoCliente). Virando troca de contrato, ele é o cliente de antes: o
// que é do contrato novo e continua como veio fica em branco, e o que é dele
// vai para o lado da coleta (só nos campos vazios). O que a pessoa já tinha
// mudado fica como está.

// os campos do contrato novo que ficam em branco
const CAMPOS_CONTRATO_NOVO_TROCA = [
    ["cliente", "agCliente"], ["proposta", "agProposta"], ["periodo", "agPeriodo"],
    ["vendedor", "agVendedor"], ["fichaLocacao", "agFichaLocacao"], ["contratoBid", "agContratoBid"],
    ["referencia", "agReferencia"], ["emails", "agEmails"]
];

// o formulário como abriu do ↩️ ou do 🏗️ ({ campo: valor }); null = não veio
// da máquina no cliente
let contratoDeAntesTroca = null;

// o que virar troca mudou: { id: [como era, como ficou] }
let mudadosTroca = {};


// abrindo o formulário (agenda-modal.js), depois de preenchido
function guardarContratoDeAntes(valoresIniciais){

    mudadosTroca = {};

    contratoDeAntesTroca =
        valoresIniciais?.maquinaNoCliente
            ? Object.fromEntries(CAMPOS_AGENDA.map(([campo, id]) => [campo, valorCampoAgenda(id)]))
            : null;
}


function mudarCampoTroca(id, valor){

    const antes = valorCampoAgenda(id);

    if(antes === valor) return;

    mudadosTroca[id] = [antes, valor];

    preencherCampoAgenda(id, valor);
}


// a referência do contrato que termina: a digitada, ou CLIENTE_MODELO_PERÍODO -
// Proposta: N (sem proposta, ficha nem referência: nada)
function referenciaDeAntesTroca(deAntes){

    return deAntes.referencia || deAntes.proposta || deAntes.fichaLocacao ? referenciaZap(deAntes) : "";
}


// trocou o tipo (mudouTipoFreteTroca, agenda-troca-contrato-frete.js)
function trocarClienteDeAntes(antes, agora){

    if(antes === TIPO_TROCA_CONTRATO && agora !== TIPO_TROCA_CONTRATO) return voltarClienteDeAntes();

    const deAntes = contratoDeAntesTroca;

    if(agora !== TIPO_TROCA_CONTRATO || antes === TIPO_TROCA_CONTRATO || !deAntes?.cliente) return;

    const comoVeio = (campo, id) => valorCampoAgenda(id) === deAntes[campo];

    const vazio = (id) => !String(valorCampoAgenda(id)).trim();

    // o que é do cliente de antes: o lado da coleta
    if(vazio("agReferenciaRecolha")) mudarCampoTroca("agReferenciaRecolha", referenciaDeAntesTroca(deAntes));

    if(vazio("agEmailsColeta") && comoVeio("emails", "agEmails")) mudarCampoTroca("agEmailsColeta", deAntes.emails);

    if(vazio("agContatoOrigem") && comoVeio("contato", "agContato")){

        mudarCampoTroca("agContatoOrigem", deAntes.contato);

        mudarCampoTroca("agContato", "");
    }

    CAMPOS_CONTRATO_NOVO_TROCA.forEach(([campo, id]) => {

        if(comoVeio(campo, id)) mudarCampoTroca(id, campo === "contratoBid" ? false : "");
    });

    // o cliente novo puxa os locais e o faturamento dele nos campos vazios: já
    // informado, agora; senão, ao ser escolhido (agenda-clientes.js)
    clientePreenchido = "";

    if($("agCliente").value.trim()) aplicarCliente();

    if(mudadosTroca.agCliente){

        mostrarToast(`Troca de contrato: ${deAntes.cliente} é o cliente de antes (a referência dele foi para a da coleta). Informe o cliente novo.`);
    }
}


// deixou de ser troca: o que não foi mexido volta como era
function voltarClienteDeAntes(){

    Object.entries(mudadosTroca).forEach(([id, [comoEra, comoFicou]]) => {

        if(valorCampoAgenda(id) === comoFicou) preencherCampoAgenda(id, comoEra);
    });

    mudadosTroca = {};

    clientePreenchido = chaveEmpresa($("agCliente").value);
}


// o ↩️ (agenda-coleta.js): a coleta volta para a W Rental, não para o cliente de
// antes (na entrega e na troca técnica a saída já era a W Rental), e o frete
// sugerido é o da entrega, com quem pagou ela (entrega zerada e o frete todo da
// coleta: em branco, que a coleta de antes não serve de volta). Nos outros tipos
// não muda nada
function valoresColetaDaTroca(item){

    if(!ehTrocaContrato(item)) return {};

    const partes = partesFreteTroca(item);

    return {
        destinoNome: "",
        destinoEndereco: "",
        linkDestino: "",
        frete: partes.entrega > 0 ? formatarMoedaBR(partes.entrega) : partes.coleta > 0 ? "" : item.frete,
        freteConta: contasFreteTroca(item).entrega,
        freteNossa: ""
    };
}
