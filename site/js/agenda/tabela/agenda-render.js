// ======================================
// AGENDA - DESENHO DA LISTA
// ======================================
// Chips de transportadora, select de ordem, controles do modo e renderizarAgenda().

// ======================================
// DESENHAR
// ======================================

function desenharChips(){

    const area = $("chipsTransportadora");

    area.innerHTML = "";

    const base =
        filtrarAgendamentos("transportadora");

    const opcoes = [
        { valor: "", rotulo: "Todas" },
        ...TRANSPORTADORAS.map(nome => ({ valor: nome, rotulo: nome })),
        { valor: SEM_TRANSPORTADORA, rotulo: "Sem transportadora" }
    ];

    opcoes.forEach(opcao => {

        const quantidade =
            base.filter(item => {

                if(opcao.valor === "") return true;

                if(opcao.valor === SEM_TRANSPORTADORA){

                    return !item.transportadora;
                }

                return item.transportadora === opcao.valor;

            }).length;

        const botao =
            criar(
                "button",
                "chip" + (filtroTransportadora === opcao.valor ? " ativo" : ""),
                `${opcao.rotulo} (${quantidade})`
            );

        botao.type = "button";

        botao.addEventListener(
            "click",
            () => {

                filtroTransportadora = opcao.valor;

                renderizarAgenda();
            }
        );

        area.appendChild(botao);
    });
}


function atualizarSelectOrdem(){

    const select = $("ordemAgenda");

    const expedicao =
        modoVisualizacao === "expedicao";

    select.innerHTML = "";

    ORDENS.forEach(ordem => {

        // entregas/coletas primeiro não faz sentido na expedição
        if(ordem.soTransportador && expedicao) return;

        const opcao = criar("option", "", ordem.rotulo);

        opcao.value = ordem.valor;

        select.appendChild(opcao);
    });

    select.value = ordemEfetiva();
}


function definirOrdem(valor){

    ordemAgenda = valor;

    gravarLocal(CHAVE_AGENDA_ORDEM, ordemAgenda);

    renderizarAgenda();
}


function atualizarControlesModo(){

    const expedicao =
        modoVisualizacao === "expedicao";

    $("btnModoExpedicao").classList.toggle("ativo", expedicao);

    $("btnModoTransportador").classList.toggle("ativo", !expedicao);

    // na expedição só tem entrega, então o filtro de tipo some
    $("filtroTipos").style.display =
        expedicao ? "none" : "";

    if(expedicao) fecharPainelTipos();

    atualizarSelectOrdem();

    // "· Ordenado por ..." e o ↺ Ordem normal (agenda-ordem-colunas.js)
    atualizarAvisoOrdemColuna();

    atualizarBotaoColunas();

    atualizarBotaoBotoesLinha();

    // só aparece quando a ordem, a largura ou as colunas ligadas saíram do padrão
    atualizarBotaoColunasPadrao();

    $("dicaModo").innerText =
        expedicao
            ? "Só o que sai da W Rental Itajaí e ainda não saiu: entregas, trocas e transferências entre unidades (a que vem de outra unidade ou de uma obra fica só no Transportador). Inclui as sem data (preparar). Escolha as informações em ⚙️ Filtros. Arraste os títulos das colunas para mudar a ordem e a borda deles para mudar a largura."
            : "Informação completa. Só o que já tem data definida. Clique no título de uma coluna para ordenar por ela (de novo inverte). Arraste os títulos para mudar a ordem das colunas e a borda deles para mudar a largura.";
}


function renderizarAgenda(){

    atualizarControlesModo();

    desenharChips();

    atualizarBotaoDatas();

    atualizarBotaoStatus();

    atualizarBotaoTipos();

    atualizarBotaoMotoristas();

    atualizarBotaoFiltros();

    // o 🗂️ Administrativo aberto acompanha o que muda (agenda-administrativo.js)
    redesenharAdministrativoAberto();

    const lista = $("listaAgenda");

    lista.innerHTML = "";

    lista.className = "lista-" + modoVisualizacao;

    // ordem normal e, por cima, a coluna clicada (agenda-ordem-colunas.js)
    const filtrados =
        ordenarPorColuna(ordenarAgendamentos(filtrarAgendamentos()));

    // ordenado por outra coluna, os dias se misturam: sem o cabeçalho de cada dia
    const porDia = agrupaPorDia();

    $("contagemAgenda").innerText =
        `${filtrados.length} agendamento(s)`;

    if(!filtrados.length){

        lista.appendChild(
            criar(
                "div",
                "agenda-vazia",
                carregandoAgenda
                    ? "Carregando..."
                    : (erroAgenda || "Nenhum agendamento encontrado")
            )
        );

        return;
    }

    const tabela = criar("table", "ag-tabela");

    tabela.appendChild(criarCabecalhoAgenda());

    const corpo = criar("tbody");

    // +1 = coluna dos botões
    const totalColunas = colunasAtuais().length + 1;

    let dataAtual = null;

    filtrados.forEach(item => {

        // expedição: o dia do carregamento, se carrega antes (agenda-carregamento.js)
        const dia = dataDaTela(item);

        const corDoItem = corDoDia(dia);

        if(porDia && dia !== dataAtual){

            dataAtual = dia;

            const linhaDia = criar("tr", "ag-dia");

            // cor do dia: o cabeçalho, a borda e o fundo dos itens usam ela
            linhaDia.style.setProperty("--cor-dia", corDoItem);

            const cabecalhoDia =
                criar(
                    "th",
                    "",
                    dia
                        ? tituloDoDia(dia)
                        : "📌 Sem data definida — iniciar preparativos"
                );

            cabecalhoDia.colSpan = totalColunas;

            linhaDia.appendChild(cabecalhoDia);

            corpo.appendChild(linhaDia);
        }

        const linha = criarItemAgenda(item);

        linha.style.setProperty("--cor-dia", corDoItem);

        corpo.appendChild(linha);
    });

    tabela.appendChild(corpo);

    lista.appendChild(tabela);

    // largura das colunas escolhida pelo usuário (agenda-larguras.js). Depois
    // de entrar na página, porque mede os botões da linha.
    aplicarLarguras(tabela);
}
