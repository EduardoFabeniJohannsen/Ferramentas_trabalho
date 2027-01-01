// ======================================
// VIAGENS DA TRANSPORTADORA - FILTROS
// ======================================
// O ⚙️ Filtros da barra, como o da agenda: abre um painel com as caixinhas de cada grupo (o tipo
// de viagem, o motorista, de quem é o frete, o 💳 card, a 🧾 cobrança e o 📝 canhoto assinado; os grupos e as
// regras estão em viagens-calculo.js), cada opção com quantas viagens tem (contando os filtros dos
// outros grupos) e o "(Selecionar tudo)" de cada grupo. Tudo marcado = o grupo não filtra. O botão
// diz quantos grupos estão filtrando e a linha embaixo, o quê, com o × Limpar filtros. A lista, o
// resumo e o 📥 Excel seguem os filtros. O grupo do card só aparece com o SQL do card rodado.
//
// Não fica salvo: abrir a página mostra todas as viagens. Clicar fora do painel fecha.


// { tipo, motorista, conta, card, cobranca, canhoto }: null (ou sem a chave) = todas; Set = só as opções marcadas
let filtrosViagens = {};


function contextoFiltrosViagens(){

    return { marcados: filtrosViagens, fotos: fotosViagens, hoje: dataISO(0), cobranca: ocsViagens };
}


// o card só tem filtro com o SQL do card rodado (a viagem vem com a chave card), e a cobrança, depois
// de as OCs chegarem
function gruposFiltroVisiveis(viagens){

    return GRUPOS_FILTRO_VIAGENS.filter(grupo => grupo.id === "card" ? viagens.some(cardNaViagem) : grupo.id !== "cobranca" || !!ocsViagens);
}


function opcoesDoGrupoViagens(grupo, viagens){

    return opcoesFiltroViagens(grupo, viagens, dadosViagens?.motoristas, filtrosViagens[grupo.id]);
}


// o que está filtrando: ["motorista: Pedro Souza", "card: Sem card"]
function filtrosAtivosViagens(viagens){

    return gruposFiltroVisiveis(viagens)
        .filter(grupo => filtrosViagens[grupo.id])
        .map(grupo => textoFiltroViagens(grupo, filtrosViagens[grupo.id], opcoesDoGrupoViagens(grupo, viagens)));
}


// [caixinha] texto (quantas)
function caixinhaFiltroViagens(texto, quantas, marcado, aoMudar, classe = ""){

    const rotulo = criar("label", `opcao-filtro-viagens ${classe}`.trim());

    const caixa = criar("input");

    caixa.type = "checkbox";

    caixa.checked = marcado;

    caixa.addEventListener("change", () => aoMudar(caixa.checked));

    rotulo.appendChild(caixa);

    rotulo.appendChild(criar("span", "", texto));

    if(quantas !== null) rotulo.appendChild(criar("span", "quantas-filtro-viagens", `(${quantas})`));

    return rotulo;
}


function mudarFiltroViagens(grupoId, valor){

    if(valor) filtrosViagens[grupoId] = valor;

    else delete filtrosViagens[grupoId];

    desenharViagens();
}


function grupoFiltroViagens(grupo, viagens, contexto){

    const opcoes = opcoesDoGrupoViagens(grupo, viagens);

    const valores = opcoes.map(([valor]) => valor);

    const contagem = contagemFiltroViagens(viagens, grupo.id, contexto);

    const marcados = filtrosViagens[grupo.id];

    const caixa = criar("fieldset", "grupo-filtro-viagens");

    caixa.dataset.grupo = grupo.id;

    caixa.appendChild(criar("legend", "", grupo.titulo));

    const todos = caixinhaFiltroViagens(
        "(Selecionar tudo)",
        null,
        !marcados,
        (marcado) => mudarFiltroViagens(grupo.id, marcado ? null : new Set()),
        "opcao-todas-viagens"
    );

    // meio-termo: umas marcadas e outras não
    todos.querySelector("input").indeterminate = !!marcados && valores.some(valor => marcados.has(valor));

    caixa.appendChild(todos);

    opcoes.forEach(([valor, rotulo]) => {

        caixa.appendChild(
            caixinhaFiltroViagens(
                rotulo,
                contagem[valor] || 0,
                !marcados || marcados.has(valor),
                (marcado) => mudarFiltroViagens(grupo.id, marcarOpcaoFiltroViagens(marcados, valor, marcado, valores)),
                valor ? "" : "opcao-sem-motorista-viagens"
            )
        );
    });

    return caixa;
}


function desenharPainelFiltrosViagens(viagens){

    const painel = $("painelFiltrosViagens");

    const rolagem = painel.scrollTop;

    const contexto = contextoFiltrosViagens();

    painel.replaceChildren(...gruposFiltroVisiveis(viagens).map(grupo => grupoFiltroViagens(grupo, viagens, contexto)));

    painel.scrollTop = rolagem;
}


// o botão, a linha do que está filtrando e o painel (aberto, as contagens acompanham)
function atualizarFiltrosViagens(viagens){

    const ativos = filtrosAtivosViagens(viagens);

    const botao = $("btnFiltrosViagens");

    botao.innerText = ativos.length ? `⚙️ Filtros (${ativos.length}) ▾` : "⚙️ Filtros ▾";

    botao.classList.toggle("filtrando", ativos.length > 0);

    $("viagensFiltrando").hidden = !ativos.length;

    $("textoFiltrandoViagens").innerText = ativos.length ? `Filtrando: ${ativos.join(" · ")}` : "";

    if(!$("painelFiltrosViagens").hidden) desenharPainelFiltrosViagens(viagens);
}


function alternarFiltrosViagens(){

    const painel = $("painelFiltrosViagens");

    painel.hidden = !painel.hidden;

    $("btnFiltrosViagens").setAttribute("aria-expanded", String(!painel.hidden));

    if(!painel.hidden) desenharPainelFiltrosViagens(dadosViagens?.viagens || []);
}


function fecharFiltrosViagens(){

    $("painelFiltrosViagens").hidden = true;

    $("btnFiltrosViagens").setAttribute("aria-expanded", "false");
}


function limparFiltrosViagens(){

    filtrosViagens = {};

    desenharViagens();
}


// clicar fora do botão e do painel fecha (o clique que redesenhou o painel já saiu da página)
document.addEventListener("click", (evento) => {

    if(!evento.target.isConnected) return;

    if(!evento.target.closest("#btnFiltrosViagens, #painelFiltrosViagens")) fecharFiltrosViagens();
});
