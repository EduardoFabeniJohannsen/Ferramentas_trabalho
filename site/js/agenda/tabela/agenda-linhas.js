// ======================================
// AGENDA - LINHAS
// ======================================
// Cabeçalho da tabela e a linha de cada agendamento, com os botões (✅ concluir, só na expedição; 📋
// Zap, 🧾 faturamento, 💳 pedido de card, ↩️ coleta (ou a volta da oficina), 🏗️ transferência entre obras (da entrega ou da transferência),
// 🔁 troca técnica (da máquina que ficou no cliente), ✉️ emails (um botão só: o menu de agenda-emails.js com os que valem para o tipo), 📷 fotos da entrega, 📆 duplicar, 🔍
// estoque, editar, excluir), arrumados como o usuário escolheu no 🔘 Botões: empilhados, numa fileira
// ou no ☰ que abre os outros (arrumarBotoesLinha, agenda-botoes-linha.js). Feito sem internet e
// ainda não subiu: a marca ⏳ (marcarLinhaOffline, agenda-offline-tela.js).

// linha de títulos das colunas (aparece uma vez, no topo da lista)
function criarCabecalhoAgenda(){

    const cabecalho = criar("thead");

    const linha = criar("tr");

    colunasAtuais().forEach(coluna => {

        linha.appendChild(criarTituloColuna(coluna));
    });

    linha.appendChild(criar("th", "ag-cab-lado"));

    cabecalho.appendChild(linha);

    return cabecalho;
}


function criarItemAgenda(item){

    const linha = criar("tr", "ag-item");

    linha.dataset.tipo = item.tipo;

    linha.dataset.status = item.status;

    // ---------- conteúdo (a parte do print) ----------

    criarCelulasAgenda(item).forEach(celula => {

        linha.appendChild(celula);
    });

    // feito sem internet e ainda não subiu (agenda-offline-tela.js)
    marcarLinhaOffline(linha, item);

    // ---------- controles (fora da área do print) ----------
    // cada usuário escolhe quais aparecem (agenda-botoes-linha.js)

    const lado = criar("td", "ag-lado");

    const botoes = criar("div", "ag-botoes");

    // ✅ marca como concluído (agenda-salvar.js), só na expedição. Já
    // concluído ou cancelado fica invisível, pra manter os botões alinhados.
    if(modoVisualizacao === "expedicao" && botaoLigado("concluir")){

        const botaoConcluir = criar("button", "btn-concluir", "✅");

        botaoConcluir.type = "button";

        if([STATUS_CONCLUIDO, "Cancelado"].includes(item.status)){

            botaoConcluir.style.visibility = "hidden";

            botaoConcluir.tabIndex = -1;

        }else{

            botaoConcluir.title = "Marcar como concluído (sai da expedição sem excluir)";

            botaoConcluir.addEventListener(
                "click",
                () => concluirAgendamento(item)
            );
        }

        porBotaoLinha(botoes, "concluir", botaoConcluir);
    }

    const botaoZap = criar("button", "btn-zap", "📋");

    botaoZap.type = "button";

    botaoZap.title = "Copiar mensagem para o Zap";

    botaoZap.addEventListener(
        "click",
        () => copiarAgendamentoZap(item)
    );

    porBotaoLinha(botoes, "zap", botaoZap);

    // faturamento (forma, prazo e e-mails): só entrega, entrega/coleta e troca de
    // contrato têm. Nos outros tipos fica invisível, pra manter os botões alinhados.
    const botaoFaturamento = criar("button", "btn-faturamento", "🧾");

    botaoFaturamento.type = "button";

    if(TIPOS_CONTRATO_NOVO.includes(item.tipo)){

        botaoFaturamento.title = "Copiar faturamento (pagamento, prazo e e-mails)";

        botaoFaturamento.addEventListener(
            "click",
            () => copiarFaturamento(item)
        );

    }else{

        botaoFaturamento.style.visibility = "hidden";

        botaoFaturamento.tabIndex = -1;
    }

    porBotaoLinha(botoes, "faturamento", botaoFaturamento);

    // 💳 pedido de card (agenda-card.js): só com frete por nossa conta ou
    // dividido; por conta do cliente fica invisível, para alinhar
    const botaoCard = criar("button", "btn-card", "💳");

    botaoCard.type = "button";

    if(precisaCard(item)){

        botaoCard.title = "Copiar o pedido de card (cliente, CRM, ficha de locação e data do frete)";

        botaoCard.addEventListener("click", () => copiarPedidoCard(item));

    }else{

        botaoCard.style.visibility = "hidden";

        botaoCard.tabIndex = -1;
    }

    porBotaoLinha(botoes, "card", botaoCard);

    // entrega, troca técnica, entrega/coleta, troca de contrato e transferência entre obras (da máquina que ficou no cliente):
    // cria uma coleta a partir dela; a ida da manutenção terceirizada, a volta da
    // oficina. Nos outros tipos fica um botão invisível,
    // só pra os botões da direita ficarem alinhados.
    const botaoColeta = criar("button", "btn-coleta", "↩️");

    botaoColeta.type = "button";

    if(TIPOS_GERAM_COLETA.includes(item.tipo)){

        botaoColeta.title = `Criar uma coleta a partir desta ${nomeTipoDaColeta(item)}`;

        botaoColeta.addEventListener(
            "click",
            () => copiarEntregaParaColeta(item)
        );

    }else if(idaParaOficina(item)){

        // agenda-manutencao.js
        botaoColeta.title = "Criar a volta da oficina (para a W Rental)";

        botaoColeta.dataset.nome = "Criar a volta da oficina";

        botaoColeta.addEventListener("click", () => criarVoltaDaOficina(item));

    }else{

        botaoColeta.style.visibility = "hidden";

        botaoColeta.tabIndex = -1;
    }

    porBotaoLinha(botoes, "coleta", botaoColeta);

    // 🏗️ entrega e transferência entre obras: cria uma transferência da obra onde a
    // máquina está para outra (agenda-transferencia-obras.js). Nos outros tipos
    // fica invisível, para alinhar
    const botaoTransferencia = criar("button", "btn-transferencia", "🏗️");

    botaoTransferencia.type = "button";

    if(TIPOS_GERAM_TRANSFERENCIA.includes(item.tipo)){

        botaoTransferencia.title = "Criar uma transferência entre obras a partir desta (a máquina sai da obra onde está)";

        botaoTransferencia.addEventListener("click", () => criarTransferenciaDaObra(item));

    }else{

        botaoTransferencia.style.visibility = "hidden";

        botaoTransferencia.tabIndex = -1;
    }

    porBotaoLinha(botoes, "transferencia", botaoTransferencia);

    // 🔁 a máquina que ficou no cliente deu defeito: cria a troca técnica dela
    // (agenda-troca-tecnica.js). Nos outros tipos fica invisível, para alinhar
    const botaoTroca = criar("button", "btn-troca", "🔁");

    botaoTroca.type = "button";

    if(TIPOS_GERAM_TROCA_TECNICA.includes(item.tipo)){

        botaoTroca.title = `Criar uma troca técnica a partir desta ${nomeTipoDaColeta(item)} (volta a máquina que está no cliente)`;

        botaoTroca.addEventListener("click", () => criarTrocaTecnicaDaEntrega(item));

    }else{

        botaoTroca.style.visibility = "hidden";

        botaoTroca.tabIndex = -1;
    }

    porBotaoLinha(botoes, "troca", botaoTroca);

    // ✉️: um botão só para os emails (agenda-emails.js): abre o menu com os que
    // valem para o tipo (renovação, confirmação de entrega, agendamento e
    // confirmação da coleta); nos tipos sem email fica invisível, para alinhar
    const emails = emailsDoAgendamento(item);

    const botaoEmail = criar("button", "btn-email", "✉️");

    botaoEmail.type = "button";

    if(emails.length){

        botaoEmail.title = `Emails para o Outlook: ${emails.map(email => email.nome).join(", ")}`;

        botaoEmail.setAttribute("aria-haspopup", "menu");

        botaoEmail.addEventListener("click", () => abrirMenuEmails(item, botaoEmail));

    }else{

        botaoEmail.style.visibility = "hidden";

        botaoEmail.tabIndex = -1;
    }

    porBotaoLinha(botoes, "renovacao", botaoEmail);

    // 📷 fotos da entrega (agenda-fotos.js), com o número delas no canto; o
    // agendamento que ainda não subiu (feito sem internet) não tem id: invisível, para alinhar
    const botaoFotos = criar("button", "btn-fotos", "📷");

    botaoFotos.type = "button";

    if(Number(item.id) > 0){

        prepararBotaoFotos(botaoFotos, item);

    }else{

        botaoFotos.style.visibility = "hidden";

        botaoFotos.tabIndex = -1;
    }

    porBotaoLinha(botoes, "fotos", botaoFotos);

    // mesma demanda em outro dia (agenda-coleta.js)
    const botaoDuplicar = criar("button", "btn-duplicar", "📆");

    botaoDuplicar.type = "button";

    botaoDuplicar.title = "Duplicar: o mesmo agendamento em outro dia";

    botaoDuplicar.addEventListener(
        "click",
        () => duplicarAgendamento(item)
    );

    porBotaoLinha(botoes, "duplicar", botaoDuplicar);

    const botaoEstoque = criar("button", "btn-estoque", "🔍");

    botaoEstoque.type = "button";

    botaoEstoque.title = "Ver os patrimônios disponíveis e em manutenção no estoque";

    botaoEstoque.addEventListener(
        "click",
        () => abrirEstoqueAgenda(item)
    );

    porBotaoLinha(botoes, "estoque", botaoEstoque);

    const botaoEditar = criar("button", "", "✏️");

    botaoEditar.type = "button";

    botaoEditar.title = "Editar";

    botaoEditar.addEventListener(
        "click",
        () => abrirModalAgenda(item.id)
    );

    porBotaoLinha(botoes, "editar", botaoEditar);

    const botaoExcluir = criar("button", "btn-secundario btn-excluir-ag", "🗑️");

    botaoExcluir.type = "button";

    botaoExcluir.title = "Excluir";

    botaoExcluir.addEventListener(
        "click",
        () => excluirAgendamento(item.id)
    );

    porBotaoLinha(botoes, "excluir", botaoExcluir);

    lado.append(...arrumarBotoesLinha(botoes));

    linha.appendChild(lado);

    return linha;
}
