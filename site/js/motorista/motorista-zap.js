// ======================================
// MINHAS ENTREGAS - A MENSAGEM DO WHATSAPP
// ======================================
// O 💬 WhatsApp do contato já abre com a mensagem pronta para o cliente: o Bom dia, Boa tarde ou Boa noite (pela hora do toque), quem é o motorista (o primeiro nome) e a transportadora, a serviço da W Rental, o que vai fazer (entregar, coletar, ou entregar uma e coletar a outra na troca) com o patrimônio, e o nome e o endereço do local. Na transferência entre obras e na troca de contrato, cada contato recebe o local dele (a coleta ou a entrega). O motorista ainda pode mudar o texto no WhatsApp antes de mandar.
//
// O link é montado de novo no toque (linkZapMotorista no click), para a saudação ser a da hora
// em que ele chama, não a de quando a lista foi desenhada.


// "Bom dia" / "Boa tarde" / "Boa noite", pela hora do celular
function saudacaoMotorista(agora = new Date()){

    const hora = agora.getHours();

    return hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
}


// "JOÃO DA SILVA" -> "João"
function primeiroNomeMotorista(nome){

    const primeiro = String(nome || "").trim().split(/\s+/)[0];

    return primeiro.charAt(0).toLocaleUpperCase("pt-BR") + primeiro.slice(1).toLocaleLowerCase("pt-BR");
}


// "o equipamento WAE18R001" ou "os equipamentos WAE18R001, WAE18R002" (sem o código, "o equipamento")
function textoEquipamentoZap(plataforma){

    const codigo = String(plataforma || "").trim();

    const quantos = separarPlataformas(codigo).reduce((total, parte) => total + parte.quantidade, 0);

    return quantos > 1 ? `os equipamentos ${codigo}` : `o equipamento${codigo ? ` ${codigo}` : ""}`;
}


// o local do contato: o dele (contato.lado, na transferência entre obras e na troca de contrato)
// ou o do cliente (o lado que não é o pátio: na entrega, o destino; na coleta, a origem)
function ladoDoContatoMotorista(entrega, contato){

    return contato?.lado || (ladoDoPatio(entrega.tipo) === "destino" ? "origem" : "destino");
}


// a mensagem pronta para o contato (agora: a hora da saudação)
function mensagemZapMotorista(entrega, contato, agora = new Date()){

    const lado = ladoDoContatoMotorista(entrega, contato);

    const local = localMotorista(entrega, lado);

    const motorista = dadosMotorista?.motorista || {};

    const nome = primeiroNomeMotorista(motorista.nome);

    const empresa = String(motorista.transportadora || "").trim();

    // na troca técnica e na entrega/coleta, ele leva uma e traz a outra do mesmo local
    const recolha = lado === "destino" && TIPOS_COM_RECOLHA.includes(entrega.tipo) && String(entrega.plataforma_recolha || "").trim();

    const servico = lado === "origem"
        ? `coletar ${textoEquipamentoZap(entrega.plataforma)}`
        : `entregar ${textoEquipamentoZap(entrega.plataforma)}${recolha ? ` e coletar ${textoEquipamentoZap(recolha)}` : ""}`;

    const enderecos = local.nome === LOCAL_W_RENTAL_MOTORISTA ? [] : [local.nome, local.endereco].filter(Boolean);

    const apresentacao = `Sou ${nome ? `o ${nome}` : "o motorista"}${empresa ? ` da empresa ${empresa}` : ""} e estou a serviço da W Rental para ${servico}` +
        (enderecos.length ? " no endereço abaixo" : "");

    return [saudacaoMotorista(agora), "", apresentacao, ...(enderecos.length ? ["", ...enderecos] : [])].join("\n");
}


// o link do WhatsApp do telefone, com a mensagem
function linkZapMotorista(entrega, contato, telefone, agora = new Date()){

    return `https://wa.me/${telefone.zap}?text=${encodeURIComponent(mensagemZapMotorista(entrega, contato, agora))}`;
}
