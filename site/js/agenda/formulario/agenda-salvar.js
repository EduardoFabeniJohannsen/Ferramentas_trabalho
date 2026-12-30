// ======================================
// AGENDA - SALVAR E EXCLUIR
// ======================================
// salvarAgendamento() (os filtros de status e datas ficam como estavam; se o salvo ficou escondido,
// o aviso diz por quê), concluirAgendamento() (botão ✅: marca Concluído e sai da expedição, sem
// excluir) e excluirAgendamento() (manda para a lixeira; o PDF do pedido fica até apagar de vez).
// Sem internet: fica no aparelho e o aviso diz (textoSalvoOffline); anexar ou apagar o PDF do
// pedido só com internet. Contato no local de coleta: só na transferência entre obras
// (conferirContatoColeta). A ficha de locação e o contrato BID: conferirFichaLocacao. A
// transferência entre obras segue o contrato da entrega: o que falta vem dela e, mudando na
// entrega, as transferências seguintes mudam junto (agenda-transferencia-contrato.js). Manutenção
// terceirizada: frete nosso, sem os campos do contrato e a volta da oficina vai para a W Rental
// (conferirManutencao). O CNPJ do cliente para faturar: conferirCnpjFaturamento.

async function salvarAgendamento(){

    if(salvandoAgendamento) return;

    const dados = {};

    // contato e obs. para a entrega guardam as quebras de linha (CAMPOS_VARIAS_LINHAS);
    // caixa de marcar (o Contrato BID) vale true/false
    CAMPOS_AGENDA.forEach(([campo, idCampo]) => {

        const valor = valorCampoAgenda(idCampo);

        dados[campo] =
            typeof valor === "boolean"
                ? valor
                : CAMPOS_VARIAS_LINHAS.includes(campo)
                    ? textoVariasLinhas(valor)
                    : valor
                        .trim()
                        .replace(/\s+/g, " ");
    });

    // plataforma e horário sempre em maiúsculas (como na planilha); no
    // patrimônio a letra O depois dos números fica minúscula
    dados.plataforma = plataformasFormatadas(dados.plataforma);

    dados.plataformaRecolha = patrimonioFormatado(dados.plataformaRecolha);

    dados.horario = dados.horario.toUpperCase();

    // data e transportadora são opcionais: máquina pode entrar na
    // agenda antes de ter data e transportador definidos
    if(!dados.plataforma){

        return avisoFormulario("Informe a plataforma", "demanda", "plataforma");
    }

    // entre unidades: o cliente é a unidade de destino (agenda-unidades.js)
    if(dados.tipo === TIPO_TRANSFERENCIA_UNIDADES && erroTransferenciaUnidades()){

        return avisoFormulario(erroTransferenciaUnidades(), "local", "unidades");
    }

    // manutenção terceirizada: a oficina, o frete nosso, nada do contrato e a
    // volta para a W Rental (agenda-manutencao.js)
    const erroManutencao = conferirManutencao(dados);

    if(erroManutencao) return avisoFormulario(erroManutencao, "demanda");

    if(!dados.cliente){

        return avisoFormulario("Informe o cliente", "demanda", "cliente");
    }

    if(
        dados.frete &&
        !Number.isFinite(brToNumber(dados.frete))
    ){
        return avisoFormulario("Frete inválido", "local", "frete");
    }

    // frete dividido entre o cliente e nossa conta (agenda-utils.js)
    if(dados.freteConta === "dividido"){

        if(!(brToNumber(dados.frete) > 0)){

            return avisoFormulario("Informe o frete", "local", "frete");
        }

        if(!freteDivididoValido(partesFrete(dados))){

            return avisoFormulario("A parte por nossa conta precisa ser maior que zero e menor que o frete", "local", "frete");
        }

    }else{

        dados.freteNossa = "";
    }

    // troca técnica e entrega/coleta precisam da máquina que volta; nos outros tipos não vale
    if(TIPOS_COM_RECOLHA.includes(dados.tipo)){

        if(!dados.plataformaRecolha){

            return avisoFormulario(
                dados.tipo === TIPO_ENTREGA_COLETA ? "Informe a máquina de coleta" : "Informe a máquina de recolha da troca",
                "demanda",
                "recolha"
            );
        }

    }else{

        dados.plataformaRecolha = "";
    }

    // horário: 08:00, CONFIRMAR ou IMEDIATO (valor antigo, sem mexer, passa)
    if(
        !horarioValido(dados.horario) &&
        dados.horario !== valoresOriginais.horario
    ){
        return avisoFormulario(
            "Horário inválido (use 08:00, CONFIRMAR ou IMEDIATO)",
            "demanda",
            "horario"
        );
    }

    // carrega em outro dia (agenda-carregamento.js)
    const erroCarregamento =
        conferirCarregamento(
            dados,
            idEmEdicao ? agendamentos.find(ag => ag.id === idEmEdicao) : null
        );

    if(erroCarregamento) return avisoFormulario(erroCarregamento, "demanda", "carregamento");

    // período: 16 dias, 3 períodos ou Anual (valor antigo, sem mexer, passa)
    const periodo = normalizarPeriodo(dados.periodo);

    if(periodo.erro){

        if(dados.periodo !== valoresOriginais.periodo){

            return avisoFormulario(periodo.erro, "demanda", "periodo");
        }

    }else{

        dados.periodo = periodo.valor;
    }

    // entrega/coleta: a referência da coleta (agenda-entrega-coleta.js)
    conferirReferenciaColeta(dados, idEmEdicao ? agendamentos.find(ag => ag.id === idEmEdicao) : null);

    // transferência entre obras: o contato no local de coleta (agenda-transferencia-obras.js)
    conferirContatoColeta(dados, idEmEdicao ? agendamentos.find(ag => ag.id === idEmEdicao) : null);

    // transferência entre obras: a proposta e a ficha que faltam vêm do agendamento anterior da
    // máquina no cliente, o mesmo contrato (agenda-transferencia-contrato.js)
    const contratoCompletado = completarContratoAoSalvar(dados, idEmEdicao);

    // a ficha de locação e o contrato BID (agenda-ficha-locacao.js)
    conferirFichaLocacao(dados, idEmEdicao ? agendamentos.find(ag => ag.id === idEmEdicao) : null);

    // as NFs e o início da cobrança (agenda-nf-cobranca.js)
    const erroNfCobranca = conferirNfCobranca(dados, idEmEdicao ? agendamentos.find(ag => ag.id === idEmEdicao) : null);

    if(erroNfCobranca) return avisoFormulario(erroNfCobranca, "demanda");

    // troca de contrato: o frete da coleta soma no total (agenda-troca-contrato.js)
    const erroFreteTroca = conferirFreteTroca(dados, idEmEdicao ? agendamentos.find(ag => ag.id === idEmEdicao) : null);

    if(erroFreteTroca) return avisoFormulario(erroFreteTroca, "local", "frete");

    // o CNPJ (ou CPF) do cliente para faturar, no item dos e-mails do ⚙️ Campos (agenda-cnpj.js)
    const erroCnpj = conferirCnpjFaturamento(dados, idEmEdicao ? agendamentos.find(ag => ag.id === idEmEdicao) : null);

    if(erroCnpj) return avisoFormulario(erroCnpj, "local", "emails");

    // outros contratos: só na coleta (agenda-contratos.js)
    const contratos = conferirOutrosContratos(dados);

    if(contratos.erro) return avisoFormulario(contratos.erro, "demanda", "outrosContratos");

    dados.outrosContratos = contratos.lista;

    // sem nenhum (e sem ter tido antes) não vai para o banco: salvar continua
    // funcionando mesmo antes do SQL da coluna outros_contratos
    const tinhaContratos =
        idEmEdicao &&
        listaOutrosContratos(agendamentos.find(ag => ag.id === idEmEdicao)?.outrosContratos).length > 0;

    if(!dados.outrosContratos.length && !tinhaContratos) delete dados.outrosContratos;

    // faturamento: pagamento e pedido de compra (só entregas)
    const faturamento = coletarFaturamento(dados.tipo);

    if(faturamento.cancelado) return;

    if(faturamento.erro){

        return avisoFormulario(faturamento.erro, "faturamento", "faturamento");
    }

    Object.assign(dados, faturamento.dados);

    // sem internet o PDF do pedido não sobe (o Storage precisa de conexão)
    if(navigator.onLine === false && (pendenciaPdf.enviar || pendenciaPdf.apagar)){

        return avisoFormulario(
            "Sem internet: o PDF do pedido só pode ser anexado ou apagado com internet. Desfaça a mudança do PDF para salvar neste aparelho",
            "faturamento",
            "faturamento"
        );
    }

    const id = idEmEdicao;

    // a proposta, a ficha e o BID de antes: as transferências seguintes que estavam com eles mudam junto
    const contratoAntes = contratoDoAgendamento(id ? agendamentos.find(ag => ag.id === id) : null);

    // daqui em diante o clique duplo não grava duas vezes: a conferência das locadas pergunta ao banco
    salvandoAgendamento = true;

    // patrimônio já em outra demanda ou locado até depois da saída (agenda-conflitos.js)
    if(!(await confirmarConflitos(dados, id))){

        salvandoAgendamento = false;

        return;
    }

    let salvo = null;

    try{

        if(id){

            const atualizado =
                await atualizarAgendamento(id, dados);

            const item =
                agendamentos.find(ag => ag.id === id);

            if(item){

                Object.assign(item, atualizado);

                salvo = item;

            }else{

                agendamentos.push(atualizado);

                salvo = atualizado;
            }

        }else{

            salvo = await inserirAgendamento(dados);

            agendamentos.push(salvo);
        }

    }catch(erro){

        console.error("[agenda] Falha ao salvar:", detalhesErro(erro));

        salvandoAgendamento = false;

        // o formulário continua aberto pra não perder o que foi digitado
        return mostrarToast(mensagemErroSalvar(erro), true);
    }

    // PDF do pedido de compra: envia/apaga depois de gravar (o caminho usa o id)
    const pdf = await sincronizarPdfPedido(salvo);

    if(pdf.erro){

        salvandoAgendamento = false;

        // o agendamento já foi gravado: o formulário passa a editar ele,
        // pra anexar o PDF de novo sem criar outro
        if(!id){

            removerRascunho("novo");

            idEmEdicao = salvo.id;

            $("tituloModalAgenda").innerText = "Editar agendamento";

            atualizarBotoesModal(true, false);
        }

        renderizarAgenda();

        return avisoFormulario(pdf.erro, "faturamento", "faturamento");
    }

    salvandoAgendamento = false;

    // salvou: o rascunho não serve mais
    removerRascunho(id ? `edit:${id}` : "novo");

    // os filtros ficam como o usuário deixou (status e datas desmarcados
    // continuam desmarcados); se o salvo ficou escondido, o aviso diz por quê
    encerrarModalAgenda();

    renderizarAgenda();

    // o contrato segue para as transferências entre obras seguintes (agenda-transferencia-contrato.js)
    const contratoLevado = await levarContratoAdiante(salvo, contratoAntes);

    if(contratoLevado) renderizarAgenda();

    // sem internet: ficou na fila do aparelho (agenda-offline-tela.js)
    mostrarToast("Agendamento salvo" + textoSalvoOffline(salvo) + avisoSalvoEscondido(salvo) + contratoCompletado + contratoLevado);
}


// salvou e o agendamento não aparece com os filtros atuais: diz o motivo,
// pra ninguém achar que ele sumiu ("" = aparece)
function avisoSalvoEscondido(item){

    const aparece = (lista) => lista.some(ag => ag.id === item.id);

    if(aparece(filtrarAgendamentos())) return "";

    if(aparece(filtrarAgendamentos("status"))){

        return ` (escondido: status "${item.status}" desmarcado no filtro)`;
    }

    if(aparece(filtrarAgendamentos("data"))){

        return " (escondido: a data dele está desmarcada no filtro)";
    }

    if(aparece(filtrarAgendamentos("tipo"))){

        return ` (escondido: tipo "${rotuloTipo(item.tipo)}" desmarcado no filtro)`;
    }

    if(aparece(filtrarAgendamentos("motorista"))){

        return ` (escondido: motorista "${rotuloMotoristaFiltro(nomeMotoristaFiltro(item))}" desmarcado no filtro)`;
    }

    if(!buscandoAgenda() && !visivelNoModo(item)){

        if(modoVisualizacao === "expedicao" && TIPOS_EXPEDICAO.includes(item.tipo) && !saiDeItajai(item)){

            return " (não sai da W Rental Itajaí: aparece só no modo Transportador)";
        }

        return modoVisualizacao === "expedicao"
            ? " (não aparece no modo Expedição)"
            : " (sem data: não aparece no modo Transportador)";
    }

    return " (não aparece com os filtros atuais)";
}


// Botão ✅ da linha (só na expedição): marca como Concluído em vez de excluir.
// Na expedição o concluído sai da lista (STATUS_OCULTOS_EXPEDICAO), mas
// continua no histórico, na pesquisa e no modo transportador.
async function concluirAgendamento(item){

    const nome =
        [item.plataforma, item.cliente].filter(Boolean).join(" — ") || "este agendamento";

    if(!confirm(`Marcar ${nome} como concluído?\n\nEle sai da expedição, mas não é excluído.`)) return false;

    try{

        const atualizado =
            await atualizarAgendamento(item.id, { status: STATUS_CONCLUIDO });

        Object.assign(item, atualizado);

    }catch(erro){

        console.error("[agenda] Falha ao marcar como concluído:", detalhesErro(erro));

        mostrarToast("Erro ao marcar como concluído", true);

        return false;
    }

    renderizarAgenda();

    mostrarToast("Agendamento concluído" + textoSalvoOffline(item));

    return true;
}


// devolve true se o agendamento saiu da lista
async function excluirAgendamento(id){

    const item =
        agendamentos.find(ag => ag.id === id);

    if(!item) return false;

    if(!confirm(`Excluir ${item.plataforma} — ${item.cliente}?\n\nEle vai para a lixeira (só o admin pode restaurar ou apagar de vez).`)) return false;

    let excluiu = false;

    try{

        // vai para a lixeira (agenda-lixeira.js); apagar de vez é só do admin
        excluiu = await moverParaLixeiraBanco(id);

    }catch(erro){

        console.error("[agenda] Falha ao excluir:", detalhesErro(erro));

        mostrarToast("Erro ao excluir o agendamento", true);

        return false;
    }

    agendamentos =
        agendamentos.filter(ag => ag.id !== id);

    // o rascunho sai; o PDF do pedido fica até o admin apagar de vez
    removerRascunho(`edit:${id}`);

    renderizarAgenda();

    // sem internet: a exclusão ficou na fila do aparelho (agenda-offline-fila.js)
    const naFila =
        filaOffline.itens.some(entrada => entrada.acao === "lixeira" && entrada.id === (filaOffline.ids[id] ?? id));

    mostrarToast(
        naFila
            ? "Excluído neste aparelho: vai para a lixeira quando a internet voltar"
            : excluiu
                ? "Agendamento movido para a lixeira"
                : "Esse agendamento já tinha sido excluído"
    );

    return true;
}
