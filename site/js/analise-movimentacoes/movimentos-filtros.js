// ======================================
// ANÁLISE DE MOVIMENTAÇÕES - FILTROS
// ======================================
// A barra de cima: o período (De/Até e os atalhos de analise-comum.js: este mês, mês passado, 30 e
// 90 dias, este ano), a busca do cliente (com os clientes do período na lista) e "Só concluídos".
// Trocar o período busca de novo no banco; o resto só refaz as contas. Os grupos do ⚙️ Filtros
// ficam no movimentos-painel.js.

const ATALHO_PADRAO_MOVIMENTOS = "30";


function periodoMovimentos(){

    return { de: $("movimentosDe").value, ate: $("movimentosAte").value };
}


// tudo o que filtra (movimentosDoFiltro, em movimentos-calculo.js)
function filtroMovimentos(){

    return {
        ...periodoMovimentos(),
        soConcluidos: $("movimentosConcluidos").checked,
        cliente: $("movimentosCliente").value,
        marcados: filtrosMovimentos
    };
}


function escolherPeriodoMovimentos(atalho){

    const { de, ate } = periodoDoAtalho(String(atalho));

    $("movimentosDe").value = de;

    $("movimentosAte").value = ate;

    trocarPeriodoMovimentos();
}


// data-mudanca das datas e dos atalhos
function trocarPeriodoMovimentos(){

    const { de, ate } = periodoMovimentos();

    marcarAtalhosPeriodo("escolherPeriodoMovimentos", de, ate);

    carregarAnaliseMovimentos();
}


// data-entrada da busca do cliente: as máquinas já estão na página, só refaz as contas
function pesquisarClienteMovimentos(){

    desenharAnaliseMovimentos();
}


// a lista da busca: os clientes do período, um nome por cliente (o primeiro jeito escrito, como na
// tabela por cliente), em ordem
function atualizarSugestoesClientes(){

    const nomes = new Map();

    movimentosAnalise.forEach(movimento => {

        const chave = chaveEmpresa(movimento.cliente);

        if(movimento.cliente !== SEM_CLIENTE_MOVIMENTOS && !nomes.has(chave)) nomes.set(chave, movimento.cliente);
    });

    const ordenados = [...nomes.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));

    $("clientesMovimentos").replaceChildren(...ordenados.map(nome => new Option(nome, nome)));
}


function prepararFiltrosMovimentos(){

    const { de, ate } = periodoDoAtalho(ATALHO_PADRAO_MOVIMENTOS);

    $("movimentosDe").value = de;

    $("movimentosAte").value = ate;

    marcarAtalhosPeriodo("escolherPeriodoMovimentos", de, ate);
}
