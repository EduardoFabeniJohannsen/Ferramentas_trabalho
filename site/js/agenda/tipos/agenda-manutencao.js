// ======================================
// AGENDA - MANUTENÇÃO TERCEIRIZADA
// ======================================
// Tipo "Manutenção terceirizada": a máquina vai para uma oficina de fora consertar, ou volta dela.
// O "Cliente" vira a Oficina. Não tem proposta: somem proposta, período, vendedor, ficha, BID e os
// e-mails do faturamento, o salvar limpa o que ficou neles e a referência do Zap é só o nome. O
// frete é sempre por nossa conta: some o "por conta de", aparece o Card e o salvar grava Nossa
// conta. Ida: a retirada vazia é a W Rental, como na entrega (entra na expedição). Volta: a oficina
// na retirada e a entrega vazia, que vira "W Rental" ao salvar (fica só no Transportador); o ↩️ da
// ida abre a volta já preenchida. Carregar antes de agenda-modal.js e agenda-init.js.
//
// O que some e o frete travado saem das marcas semProposta e freteNosso do cadastro dos tipos
// (agendamento-comum.js): outro tipo com a mesma marca ganha o mesmo formulário. Os nomes da
// oficina, a dica e a volta são só da manutenção. Trocar de tipo e voltar não perde o que foi
// digitado nos campos escondidos (só não vão no salvar). No Zap o contato sai como "Contato na
// oficina" (linhasContatoZap, agenda-transferencia-obras.js); no mapa e na Análise de fretes, a
// volta (entrega na W Rental) usa a retirada, a oficina.

// o tipo do formulário não tem o "por conta de": o frete é nosso (atualizarCamposConta,
// em agenda-modal.js, mostra o Card e esconde a parte do cliente)
function freteNossoNoFormulario(){

    return TIPOS_FRETE_NOSSO.includes($("agTipo").value);
}


// ======================================
// FORMULÁRIO
// ======================================

// chamado por atualizarCamposTipo (agenda-form-campos.js), depois dos nomes
// dos outros tipos. As classes do modal escondem os campos (regras em
// agenda-tabela.css)
function atualizarCamposManutencao(tipo){

    const modal = $("modalAgenda");

    modal.classList.toggle("form-sem-proposta", TIPOS_SEM_PROPOSTA.includes(tipo));

    modal.classList.toggle("form-frete-nosso", TIPOS_FRETE_NOSSO.includes(tipo));

    atualizarCamposConta();

    const manutencao = tipo === TIPO_MANUTENCAO_TERCEIRIZADA;

    $("dicaManutencao").hidden = !manutencao;

    $("agCliente").placeholder = manutencao ? "Nome da oficina" : "Nome do cliente";

    if(!manutencao) return;

    $("rotuloCliente").innerText = "Oficina (quem faz a manutenção)";

    $("rotuloFrete").innerText = "Frete (R$), por nossa conta";

    $("textoTituloRetirada").innerText = "📍 Retirada (vazio = W Rental: a ida para a oficina)";

    $("tituloEntregaLocal").innerText = "📍 Entrega (vazio = W Rental: a volta da oficina)";

    $("rotuloContato").innerText = "Contato na oficina";
}


// ======================================
// SALVAR
// ======================================

// tem algo escrito no lado ("origem" ou "destino")
function ladoPreenchido(dados, lado){

    const link = lado === "origem" ? dados.linkOrigem : dados.linkDestino;

    return [dados[`${lado}Nome`], dados[`${lado}Endereco`], link]
        .some(valor => String(valor || "").trim() !== "");
}


// a volta da oficina: a retirada é a oficina (não a W Rental) e a entrega ficou vazia
function voltaDaOficina(dados){

    return (
        ladoPreenchido(dados, "origem") &&
        !ehLocalWR(dados.origemNome) &&
        !ladoPreenchido(dados, "destino")
    );
}


// chamado por salvarAgendamento (agenda-salvar.js), antes de conferir o
// cliente e o frete: o frete nosso, nada do contrato e, na manutenção, a
// oficina e a volta para a W Rental. "" = tudo certo
function conferirManutencao(dados){

    if(TIPOS_FRETE_NOSSO.includes(dados.tipo)){

        dados.freteConta = "nossa";

        dados.freteNossa = "";
    }

    // a ficha e o BID vazios nem vão para o banco se não tinham nada antes
    // (conferirFichaLocacao, agenda-ficha-locacao.js)
    if(TIPOS_SEM_PROPOSTA.includes(dados.tipo)){

        ["proposta", "periodo", "vendedor", "fichaLocacao", "emails"].forEach(campo => { dados[campo] = ""; });

        dados.contratoBid = false;
    }

    if(dados.tipo !== TIPO_MANUTENCAO_TERCEIRIZADA) return "";

    if(!dados.cliente) return "Informe a oficina";

    if(voltaDaOficina(dados)) dados.destinoNome = LOCAL_PADRAO;

    return "";
}


// ======================================
// A VOLTA DA OFICINA (↩️ DA IDA)
// ======================================

// a ida: a entrega não é a W Rental (é a oficina)
function idaParaOficina(item){

    return item?.tipo === TIPO_MANUTENCAO_TERCEIRIZADA && !ehLocalWR(item.destinoNome);
}


// o ↩️ da ida (agenda-linhas.js): abre a volta já preenchida, da oficina para a
// W Rental, com a mesma máquina, oficina, transportadora e frete. Data,
// motorista, card e carregamento ficam em branco. Nada é salvo até clicar em Salvar
function criarVoltaDaOficina(item){

    if(
        lerRascunhos().novo &&
        !confirm("Existe um rascunho de novo agendamento. Substituir pela volta da oficina?")
    ){
        return;
    }

    removerRascunho("novo");

    abrirModalAgenda(
        null,
        {
            // tudo do formulário, sem data, status, card e carregamento (agenda-coleta.js)
            ...valoresDuplicados(item),
            horario: HORARIO_PADRAO,
            horarioCarregamento: "",
            motorista: "",
            obsExpedicao: "",
            origemNome: item.destinoNome,
            origemEndereco: item.destinoEndereco,
            linkOrigem: item.linkDestino,
            destinoNome: LOCAL_PADRAO,
            destinoEndereco: "",
            linkDestino: ""
        },
        `↩️ Volta da oficina criada a partir da ida de ${item.plataforma}. Informe a data, o horário e o motorista.`
    );
}
