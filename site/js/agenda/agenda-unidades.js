// ======================================
// AGENDA - TRANSFERÊNCIA ENTRE UNIDADES
// ======================================
// Tipo "Transferência entre unidades": a máquina vai de uma unidade da W Rental para outra. Aparece na expedição como uma entrega, mas não tem faturamento. No formulário, saída (Itajaí por padrão) e destino viram duas caixas com as unidades; os campos de retirada, entrega e cliente são preenchidos sozinhos com o nome e o endereço da unidade. Carregar depois de js/unidades-wrental.js e antes de agenda-init.js.
// (A transferência entre obras continua com o valor "Transferência" de sempre.)

// A lista das unidades, a de saída padrão, nomeUnidade() e unidadePorCidade()
// ficam em js/unidades-wrental.js (o mapa da Minhas entregas também usa).


// pelo nome salvo no agendamento ("W Rental Joinville", sem ligar pra acento
// e maiúsculas)
function unidadePorNome(nome){

    const chave = semAcentoMinusculo(String(nome || "").trim());

    return UNIDADES_WRENTAL.find(unidade => semAcentoMinusculo(nomeUnidade(unidade)) === chave) || null;
}


function prepararSelectsUnidades(){

    [["agUnidadeSaida", null], ["agUnidadeDestino", "Escolha a unidade"]].forEach(([id, vazio]) => {

        const select = $(id);

        select.innerHTML = "";

        if(vazio){

            const opcao = criar("option", "", vazio);

            opcao.value = "";

            select.appendChild(opcao);
        }

        UNIDADES_WRENTAL.forEach(unidade => {

            const opcao = criar("option", "", `${nomeUnidade(unidade)} (${unidade.uf})`);

            opcao.value = unidade.cidade;

            select.appendChild(opcao);
        });
    });
}


// Copia as unidades escolhidas para os campos que são salvos (retirada,
// entrega e cliente). Sem destino escolhido, entrega e cliente ficam como
// estavam (trocar de tipo e voltar não perde o que foi digitado).
function aplicarUnidades(){

    const saida = unidadePorCidade($("agUnidadeSaida").value);

    // a unidade de saída não pode ser o destino
    Array.from($("agUnidadeDestino").options).forEach(opcao => {

        opcao.disabled = !!opcao.value && opcao.value === saida?.cidade;
    });

    if($("agUnidadeDestino").value === saida?.cidade) $("agUnidadeDestino").value = "";

    const destino = unidadePorCidade($("agUnidadeDestino").value);

    if(saida){

        $("agOrigemNome").value = nomeUnidade(saida);

        $("agOrigemEndereco").value = saida.endereco;

        $("agLinkOrigem").value = "";
    }

    if(destino){

        $("agDestinoNome").value = nomeUnidade(destino);

        $("agDestinoEndereco").value = destino.endereco;

        $("agLinkDestino").value = "";

        $("agCliente").value = nomeUnidade(destino);
    }

    $("enderecosUnidades").innerText =
        [saida && `Saída: ${saida.endereco}`, destino && `Destino: ${destino.endereco}`]
            .filter(Boolean)
            .join("\n");
}


// Tipo trocado ou formulário aberto: com "entre unidades" mostra as duas
// caixas e esconde retirada, entrega, cliente e e-mails (classe no modal,
// regras em agenda-tabela.css). As caixas partem do que está nos campos.
function atualizarBlocoUnidades(){

    const entreUnidades = $("agTipo").value === TIPO_TRANSFERENCIA_UNIDADES;

    $("modalAgenda").classList.toggle("form-entre-unidades", entreUnidades);

    if(!entreUnidades) return;

    const saida =
        unidadePorNome($("agOrigemNome").value) ||
        unidadePorCidade(UNIDADE_SAIDA_PADRAO);

    const destino = unidadePorNome($("agDestinoNome").value);

    $("agUnidadeSaida").value = saida.cidade;

    $("agUnidadeDestino").value = destino ? destino.cidade : "";

    aplicarUnidades();
}


// "" = tudo certo (chamado por salvarAgendamento)
function erroTransferenciaUnidades(){

    if(!$("agUnidadeDestino").value) return "Escolha para qual unidade vai a transferência";

    return "";
}
