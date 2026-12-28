// ======================================
// AGENDA - MODAL (abrir/fechar/descartar)
// ======================================
// Abrir e fechar o formulário, descartar rascunho, excluir pelo modal. Card por nossa conta e no
// dividido (e na manutenção terceirizada, que tem o frete sempre nosso); e-mails do cliente
// aparecem (faturamento; menos na manutenção, sem proposta), mas só vão no agendamento por conta do
// cliente ou dividido. "Frete por conta de: Cliente e nossa conta" mostra a parte por nossa
// conta (coluna `frete_nossa`) e quanto fica para o cliente.

// valoresIniciais = formulário novo já preenchido (ex: coleta copiada de uma
// entrega); aviso = texto mostrado no topo do formulário.
function abrirModalAgenda(id, valoresIniciais, aviso){

    idEmEdicao = id || null;

    const item =
        id
            ? agendamentos.find(ag => ag.id === id)
            : null;

    // pediu um agendamento que não existe mais: não abre
    if(id && !item){

        idEmEdicao = null;

        return;
    }

    // rascunho guardado de uma edição interrompida (cópia não usa rascunho)
    const rascunho =
        valoresIniciais
            ? undefined
            : lerRascunhos()[chaveRascunho()];

    // de onde vêm os valores: rascunho, senão o agendamento salvo,
    // senão os valores iniciais da cópia
    const origem =
        rascunho
            ? rascunho.campos
            : (item || valoresIniciais || null);

    // valor antigo fora do padrão (ex: período "6 meses") copiado ou aberto
    // sem mexer continua podendo ser salvo
    const base = item || valoresIniciais;

    valoresOriginais = {
        horario: base ? (base.horario || "") : "",
        periodo: base ? (base.periodo || "") : ""
    };

    clearTimeout(timerRascunho);

    formularioAlterado = false;

    // transportadora e motorista: só os cadastrados na transportadora
    garantirOpcaoTransportadora(origem ? origem.transportadora : "");

    garantirOpcaoVendedor(origem ? origem.vendedor : "");

    atualizarOpcoesMotorista(
        origem ? origem.transportadora : "",
        origem ? origem.motorista : ""
    );

    $("tituloModalAgenda").innerText =
        item ? "Editar agendamento" : "Novo agendamento";

    // lista (outros contratos) vai em JSON; caixa de marcar, marcada ou não (agenda-form-campos.js)
    CAMPOS_AGENDA.forEach(([campo, idCampo]) => {

        preencherCampoAgenda(idCampo, origem ? origem[campo] : "");
    });

    // troca de contrato: o Frete vira o da entrega (agenda-troca-contrato.js)
    separarFreteTrocaNoFormulario(origem, rascunho);

    if(!origem){

        // data pode ser apagada depois, se ainda não está definida
        $("agData").value = dataISO(0);

        $("agHorario").value = HORARIO_PADRAO;

        $("agTipo").value = TIPOS[0];

        $("agStatus").value = STATUS_PADRAO;

        $("agTransportadora").value = "";
    }

    // uma linha por equipamento (vem do campo escondido agPlataforma)
    desenharPlataformas();

    // outros contratos da coleta (vem do campo escondido agOutrosContratos)
    desenharOutrosContratos();

    // agendamento novo começa por conta do cliente (a maioria). Os salvos sem
    // valor já chegam como nossa conta (doBanco, agenda-banco.js)
    if(!$("agFreteConta").value){

        $("agFreteConta").value = "cliente";
    }

    // faturamento (pagamento e pedido de compra): do agendamento ou do
    // rascunho. Vem de agenda-pagamento.js (cópia de coleta não leva nada)
    preencherFaturamento(item || valoresIniciais, rascunho);

    atualizarCamposConta();

    atualizarCamposTipo();

    // ficha de locação: no contrato BID, a dica do que vai no Zap (agenda-ficha-locacao.js)
    atualizarCamposFicha();

    // transferência entre obras sem a proposta ou a ficha: vêm as do agendamento anterior da
    // máquina no cliente (agenda-transferencia-contrato.js)
    completarContratoNoFormulario();

    // aberto pelo ↩️ ou pelo 🏗️: virando troca de contrato, este é o cliente de
    // antes (agenda-troca-contrato.js)
    guardarContratoDeAntes(valoresIniciais);

    // carrega em outro dia: marcado se já tem carregamento (agenda-carregamento.js)
    prepararCamposCarregamento();

    atualizarSugestoesPeriodo();

    // clientes e locais dos agendamentos anteriores (agenda-clientes.js)
    prepararSugestoesClientes();

    atualizarAvisoPatrimonio();

    // o veículo do motorista carrega as máquinas? (agenda-carga-veiculo.js)
    atualizarCargaVeiculo();

    // etapas recolhidas como o usuário deixou
    aplicarEtapasSalvas();

    // os campos que o usuário escolheu ver, na ordem dele (agenda-form-campos-painel.js)
    prepararCamposFormulario();

    atualizarBotoesModal(!!item, !!rascunho);

    // o frete frustrado que o motorista registrou (agenda-frustrado-motorista.js)
    atualizarAvisoFrustrado(item);

    if(aviso){

        $("avisoRascunho").innerText = aviso;

        $("avisoRascunho").style.display = "";
    }

    $("modalAgenda").classList.add("aberto");

    // formulário comprido: sempre abre mostrando o topo
    const caixa = $("modalAgenda").querySelector(".modal-agenda");

    if(caixa) caixa.scrollTop = 0;

    $("listaPlataformas").querySelector(".ag-plataforma-item").focus();
}


// por nossa conta aparece o Card. Os e-mails aparecem sempre (servem
// pro faturamento da locação), mas só vão no agendamento por conta do cliente.
// Dividido (cliente e nossa conta): aparecem o Card e a parte por nossa conta.
// Troca de contrato: o Card também se pagamos a coleta (agenda-troca-contrato-frete.js)
function atualizarCamposConta(){

    // frete sempre nosso (manutenção terceirizada): o "por conta de" some e vale
    // Nossa conta (agenda-manutencao.js)
    const conta =
        freteNossoNoFormulario() ? "nossa" : $("agFreteConta").value;

    $("blocoCard").style.display =
        conta === "cliente" && !coletaPorNossaContaNoFormulario() ? "none" : "";

    $("blocoFreteNossa").style.display =
        conta === "dividido" ? "" : "none";

    atualizarTextoFreteCliente();
}


// embaixo da parte por nossa conta: quanto fica para o cliente
function atualizarTextoFreteCliente(){

    const partes = partesFrete({
        freteConta: $("agFreteConta").value,
        frete: $("agFrete").value,
        freteNossa: $("agFreteNossa").value
    });

    const texto = $("textoFreteCliente");

    if(!partes || !$("agFreteNossa").value.trim()){

        texto.innerText = "";

        return;
    }

    texto.innerText =
        freteDivididoValido(partes)
            ? `O cliente paga R$ ${formatarMoedaBR(partes.cliente)}`
            : "Precisa ser maior que zero e menor que o frete";
}


// fecha guardando onde parou (clique fora, Esc e ×)
function fecharModalAgenda(){

    clearTimeout(timerRascunho);

    if(formularioAlterado) salvarRascunho();

    encerrarModalAgenda();
}


// fecha de vez, sem guardar nada (depois de salvar, descartar ou excluir)
function encerrarModalAgenda(){

    clearTimeout(timerRascunho);

    formularioAlterado = false;

    $("modalAgenda").classList.remove("aberto");

    idEmEdicao = null;
}


// botão do formulário: novo = descartar rascunho;
// editando = descartar as alterações (o agendamento salvo continua)
function descartarRascunho(){

    const editando = !!idEmEdicao;

    const temAlgo =
        formularioAlterado ||
        !!lerRascunhos()[chaveRascunho()];

    // só pergunta se tem algo a perder
    if(
        temAlgo &&
        !confirm(
            editando
                ? "Descartar as alterações não salvas deste agendamento?"
                : "Descartar este rascunho?"
        )
    ){
        return;
    }

    removerRascunho(chaveRascunho());

    encerrarModalAgenda();

    if(temAlgo){

        mostrarToast(
            editando
                ? "Alterações descartadas"
                : "Rascunho descartado"
        );
    }
}


// botão do formulário (só ao editar): exclui o agendamento aberto
async function excluirAgendamentoAberto(){

    const id = idEmEdicao;

    if(!id) return;

    const excluiu = await excluirAgendamento(id);

    if(excluiu) encerrarModalAgenda();
}


document.addEventListener("keydown", (evento) => {

    if(evento.key === "Escape"){

        // o 📜 Histórico fica por cima do formulário: o Esc fecha só ele
        if(historicoAberto()){

            fecharHistorico();

            return;
        }

        fecharModalAgenda();

        // datas, status, tipos e motoristas
        fecharListasFiltro();

        fecharPainelColunas();

        fecharPainelBotoes();

        fecharPainelFiltros();

        fecharLixeira();

        fecharEstoqueAgenda();

        fecharMapaAgenda();

        fecharDemandaAgenda();

        fecharRenovacaoAgenda();

        fecharEmailColetaAgenda();

        fecharConfirmacaoAgenda();

        // agenda-fotos.js: só se estiver aberta (fechar atualiza o número do 📷 da linha)
        if(itemFotosAgenda) fecharFotosAgenda();

        fecharMenuEmails();

        // a telinha do ☰ da linha (agenda-botoes-jeito.js)
        fecharAcoesLinha();
    }
});
