// ======================================
// ANÁLISE DE MOVIMENTAÇÕES - ⚙️ FILTROS
// ======================================
// O ⚙️ Filtros da barra, como o da Viagens: abre um painel com as caixinhas de cada grupo (tipo de
// máquina, motor, modelo, tipo de agendamento, vendedor e cidade do cliente; os grupos e as regras
// estão em movimentos-calculo.js), cada opção com quantas máquinas tem no período (contando os
// outros filtros) e o "(Selecionar tudo)" de cada grupo. Tudo marcado = o grupo não filtra. O botão
// diz quantos filtros estão valendo (a busca do cliente conta junto) e a linha embaixo, quais, com
// o × Limpar filtros. O resumo, os gráficos e as tabelas seguem os filtros.
//
// Não fica salvo: abrir a página mostra tudo. Clicar fora do painel fecha.


// { familia, motor, modelo, tipo, vendedor, cidade }: null (ou sem a chave) = todas; Set = só as marcadas
let filtrosMovimentos = {};


function opcoesDoGrupoMovimentos(grupo){

    return opcoesFiltroMovimentos(grupo, movimentosAnalise, filtrosMovimentos[grupo.id]);
}


// o que está filtrando: ['cliente: "alfa"', "tipo de máquina: Tesouras", "motor: Elétricas"]
function filtrosAtivosMovimentos(){

    const cliente = $("movimentosCliente").value.trim();

    return [
        ...(cliente ? [`cliente: "${cliente}"`] : []),
        ...GRUPOS_FILTRO_MOVIMENTOS
            .filter(grupo => filtrosMovimentos[grupo.id])
            .map(grupo => textoFiltroMovimentos(grupo, filtrosMovimentos[grupo.id], opcoesDoGrupoMovimentos(grupo)))
    ];
}


// [caixinha] texto (quantas)
function caixinhaFiltroMovimentos(texto, quantas, marcado, aoMudar, classe = ""){

    const rotulo = criar("label", `opcao-filtro-movimentos ${classe}`.trim());

    const caixa = criar("input");

    caixa.type = "checkbox";

    caixa.checked = marcado;

    caixa.addEventListener("change", () => aoMudar(caixa.checked));

    rotulo.append(caixa, criar("span", "", texto));

    if(quantas !== null) rotulo.appendChild(criar("span", "quantas-filtro-movimentos", `(${numeroBR(quantas)})`));

    return rotulo;
}


function mudarFiltroMovimentos(grupoId, valor){

    if(valor) filtrosMovimentos[grupoId] = valor;

    else delete filtrosMovimentos[grupoId];

    desenharAnaliseMovimentos();
}


function grupoFiltroMovimentos(grupo, filtro){

    const opcoes = opcoesDoGrupoMovimentos(grupo);

    const valores = opcoes.map(([valor]) => valor);

    const contagem = contagemFiltroMovimentos(movimentosAnalise, filtro, grupo.id);

    const marcados = filtrosMovimentos[grupo.id];

    const caixa = criar("fieldset", "grupo-filtro-movimentos");

    caixa.dataset.grupo = grupo.id;

    caixa.appendChild(criar("legend", "", grupo.titulo));

    const todos = caixinhaFiltroMovimentos(
        "(Selecionar tudo)",
        null,
        !marcados,
        (marcado) => mudarFiltroMovimentos(grupo.id, marcado ? null : new Set()),
        "opcao-todas-movimentos"
    );

    // meio-termo: umas marcadas e outras não
    todos.querySelector("input").indeterminate = !!marcados && valores.some(valor => marcados.has(valor));

    caixa.appendChild(todos);

    opcoes.forEach(([valor, rotulo]) => {

        caixa.appendChild(
            caixinhaFiltroMovimentos(
                rotulo,
                contagem[valor] || 0,
                !marcados || marcados.has(valor),
                (marcado) => mudarFiltroMovimentos(grupo.id, marcarOpcaoFiltroMovimentos(marcados, valor, marcado, valores)),
                // a vazia (sem vendedor, sem cidade, fora do padrão) em cinza
                rotulo.startsWith("(") ? "opcao-vazia-movimentos" : ""
            )
        );
    });

    return caixa;
}


function desenharPainelFiltrosMovimentos(){

    const painel = $("painelFiltrosMovimentos");

    const rolagem = painel.scrollTop;

    const filtro = filtroMovimentos();

    painel.replaceChildren(...GRUPOS_FILTRO_MOVIMENTOS.map(grupo => grupoFiltroMovimentos(grupo, filtro)));

    painel.scrollTop = rolagem;
}


// o botão, a linha do que está filtrando e o painel (aberto, as contagens acompanham)
function atualizarFiltrosMovimentos(){

    const ativos = filtrosAtivosMovimentos();

    const botao = $("btnFiltrosMovimentos");

    botao.innerText = ativos.length ? `⚙️ Filtros (${ativos.length}) ▾` : "⚙️ Filtros ▾";

    botao.classList.toggle("filtrando", ativos.length > 0);

    $("movimentosFiltrando").hidden = !ativos.length;

    $("textoFiltrandoMovimentos").innerText = ativos.length ? `Filtrando: ${ativos.join(" · ")}` : "";

    if(!$("painelFiltrosMovimentos").hidden) desenharPainelFiltrosMovimentos();
}


function alternarFiltrosMovimentos(){

    const painel = $("painelFiltrosMovimentos");

    painel.hidden = !painel.hidden;

    $("btnFiltrosMovimentos").setAttribute("aria-expanded", String(!painel.hidden));

    if(!painel.hidden) desenharPainelFiltrosMovimentos();
}


function fecharFiltrosMovimentos(){

    $("painelFiltrosMovimentos").hidden = true;

    $("btnFiltrosMovimentos").setAttribute("aria-expanded", "false");
}


// também apaga a busca do cliente
function limparFiltrosMovimentos(){

    filtrosMovimentos = {};

    $("movimentosCliente").value = "";

    desenharAnaliseMovimentos();
}


// clicar fora do botão e do painel fecha (o clique que redesenhou o painel já saiu da página)
document.addEventListener("click", (evento) => {

    if(!evento.target.isConnected) return;

    if(!evento.target.closest("#btnFiltrosMovimentos, #painelFiltrosMovimentos")) fecharFiltrosMovimentos();
});
