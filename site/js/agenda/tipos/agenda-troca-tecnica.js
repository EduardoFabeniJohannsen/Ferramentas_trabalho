// ======================================
// AGENDA - TROCA TÉCNICA A PARTIR DE UMA ENTREGA
// ======================================
// O 🔁 da linha abre uma troca técnica nova já preenchida, a partir da entrega (ou troca técnica, entrega/coleta, troca de contrato ou transferência entre obras: a máquina que ficou no cliente, TIPOS_GERAM_TROCA_TECNICA): essa máquina vira a que volta (com defeito), no mesmo local, contrato e contato; a máquina que vai, a data, o horário, o motorista e o frete ficam em branco (o último frete do local aparece embaixo do Frete, agenda-frete-local.js). Nada é salvo até clicar em Salvar.
//
// A saída fica vazia: é a W Rental (o pátio da troca técnica). O frete não vem da entrega (a
// troca é outra viagem) e o "por conta de" começa em Nossa conta, não no da entrega: o defeito
// costuma ser nosso (quando é do cliente, o usuário troca).


function valoresTrocaTecnicaDaEntrega(item){

    return {
        data: "",
        horario: HORARIO_PADRAO,
        tipo: TIPO_TROCA_TECNICA,
        status: STATUS_PADRAO,
        plataforma: "",
        plataformaRecolha: item.plataforma,
        transportadora: item.transportadora,
        motorista: "",
        cliente: item.cliente,
        proposta: item.proposta,
        periodo: item.periodo,
        // o mesmo contrato: o contrato BID e a ficha de locação (agenda-ficha-locacao.js)
        contratoBid: item.contratoBid,
        fichaLocacao: item.fichaLocacao,
        vendedor: item.vendedor,
        origemNome: "",
        origemEndereco: "",
        linkOrigem: "",
        // onde a máquina está: o local de entrega (na transferência e na troca de contrato, o novo)
        destinoNome: item.destinoNome,
        destinoEndereco: item.destinoEndereco,
        linkDestino: item.linkDestino,
        contato: item.contato,
        frete: "",
        freteConta: "nossa",
        freteNossa: "",
        obsExpedicao: "",
        obsEntrega: item.obsEntrega,
        referencia: item.referencia,
        card: "",
        emails: item.emails,
        cnpjFaturamento: item.cnpjFaturamento
    };
}


// abre o formulário de novo agendamento já preenchido como troca técnica (o
// formulário abre com o cursor na máquina, a que vai)
function criarTrocaTecnicaDaEntrega(item){

    if(!TIPOS_GERAM_TROCA_TECNICA.includes(item.tipo)) return;

    // já tem um rascunho de agendamento novo: não apaga sem perguntar
    if(
        lerRascunhos().novo &&
        !confirm("Existe um rascunho de novo agendamento. Substituir por esta troca técnica?")
    ){
        return;
    }

    removerRascunho("novo");

    abrirModalAgenda(
        null,
        valoresTrocaTecnicaDaEntrega(item),
        `🔁 Troca técnica criada a partir da ${nomeTipoDaColeta(item)} de ${item.plataforma}: volta a máquina que está no cliente (se ele tem mais de uma, deixe só a que volta). Informe a máquina que vai, a data, o horário, o motorista e o frete.`
    );
}
