// ======================================
// AGENDA - LIXEIRA (só admin)
// ======================================
// Lixeira (só admin): excluir manda o agendamento para a lixeira (`excluido_em`, pela função
// `mover_agendamento_lixeira` do banco; quem não é admin não vê mais). Botão 🗑️ Lixeira
// (`.so-admin`) lista os excluídos para restaurar ou apagar de vez (só admin pelo RLS; apaga junto
// o PDF do pedido). Carregar antes de agenda-init.js. Sem internet (ou sem resposta), mandar para a
// lixeira vai pela fila do aparelho (agenda-offline-fila.js).

// o que está aberto no modal da lixeira
let itensLixeira = [];


// false = já não estava na agenda
async function moverParaLixeiraNoBanco(id){

    const { data, error } =
        await comTempoLimite(
            supabaseClient.rpc("mover_agendamento_lixeira", { p_id: id }),
            TEMPO_LIMITE_GRAVAR_MS
        );

    if(error) throw error;

    return data === true;
}


// manda para a lixeira; false = já não estava na agenda. Sem internet (ou
// criado sem internet e ainda não subiu): vai pela fila (agenda-offline-fila.js)
async function moverParaLixeiraBanco(id){

    const idAtual = filaOffline.ids[id] ?? id;

    if(
        navigator.onLine === false ||
        idSoDoAparelho(idAtual) ||
        temPendenciaOffline(idAtual)
    ){
        return gravarOffline("lixeira", idAtual);
    }

    try{

        const excluiu = await moverParaLixeiraNoBanco(idAtual);

        avisarMudancaNaAgenda();

        return excluiu;

    }catch(erro){

        if(!erroDeRede(erro)) throw erro;

        return gravarOffline("lixeira", idAtual);
    }
}


// de 1000 em 1000 (banco.js): numa consulta só, o Supabase entrega só as primeiras 1000
async function carregarLixeira(){

    const data =
        await lerTodasAsLinhas(() =>
            supabaseClient
                .from(TABELA_AGENDAMENTOS)
                .select("*")
                .not("excluido_em", "is", null)
                .order("excluido_em", { ascending: false })
                .order("id"));

    return data.map(linha => ({
        ...doBanco(linha),
        excluidoEm: linha.excluido_em,
        excluidoPor: linha.excluido_por || ""
    }));
}


// "2026-10-30" -> "30/10/2026"
function dataLixeira(iso){

    return dataBR(iso) || "sem data";
}


function desenharLixeira(){

    const lista = $("listaLixeira");

    lista.innerHTML = "";

    if(!itensLixeira.length){

        lista.appendChild(criar("p", "agenda-vazia", "A lixeira está vazia."));

        return;
    }

    itensLixeira.forEach(item => {

        const linha = criar("div", "item-lixeira");

        const info = criar("div", "item-lixeira-info");

        info.appendChild(
            criar(
                "strong",
                "",
                `${rotuloTipo(item.tipo)} · ${dataLixeira(item.data)} · ${item.plataforma || "sem equipamento"}`
            )
        );

        info.appendChild(
            criar("span", "", item.cliente || item.destinoNome || item.origemNome || "")
        );

        info.appendChild(
            criar(
                "small",
                "",
                `Excluído em ${dataHoraBR(item.excluidoEm)}${item.excluidoPor ? ` por ${item.excluidoPor}` : ""}`
            )
        );

        const botoes = criar("div", "item-lixeira-botoes");

        const restaurar = criar("button", "btn-secundario", "↩️ Restaurar");

        restaurar.type = "button";

        restaurar.addEventListener("click", () => restaurarDaLixeira(item));

        const apagar = criar("button", "btn-perigo", "Apagar de vez");

        apagar.type = "button";

        apagar.addEventListener("click", () => apagarDeVez(item));

        botoes.append(restaurar, apagar);

        linha.append(info, botoes);

        lista.appendChild(linha);
    });
}


async function abrirLixeira(){

    $("modalLixeira").classList.add("aberto");

    $("listaLixeira").innerHTML = "";

    $("listaLixeira").appendChild(criar("p", "agenda-vazia", "Carregando..."));

    try{

        itensLixeira = await carregarLixeira();

    }catch(erro){

        console.error("[agenda] Falha ao abrir a lixeira:", detalhesErro(erro));

        itensLixeira = [];

        mostrarToast("Falha ao carregar a lixeira", true);
    }

    desenharLixeira();
}


function fecharLixeira(){

    $("modalLixeira").classList.remove("aberto");
}


async function restaurarDaLixeira(item){

    try{

        const { data, error } =
            await supabaseClient
                .from(TABELA_AGENDAMENTOS)
                .update({ excluido_em: null, excluido_por: null })
                .eq("id", item.id)
                .select();

        if(error) throw error;

        if(!data.length) throw new Error("Agendamento não encontrado");

    }catch(erro){

        console.error("[agenda] Falha ao restaurar:", detalhesErro(erro));

        mostrarToast("Erro ao restaurar o agendamento", true);

        return;
    }

    avisarMudancaNaAgenda();

    itensLixeira = itensLixeira.filter(ag => ag.id !== item.id);

    desenharLixeira();

    mostrarToast("Agendamento restaurado");

    // volta para a lista (se estiver dentro dos dias que a agenda carrega)
    recarregarAgenda(false);
}


async function apagarDeVez(item){

    if(!confirm(
        `Apagar de vez ${item.plataforma} — ${item.cliente}?\n\nIsso não pode ser desfeito.`
    )) return;

    try{

        await excluirAgendamentoBanco(item.id);

    }catch(erro){

        console.error("[agenda] Falha ao apagar de vez:", detalhesErro(erro));

        mostrarToast("Erro ao apagar o agendamento", true);

        return;
    }

    // sem agendamento, não sobra o PDF do pedido
    await removerPedidoPdfStorage(item.pedidoPdfCaminho);

    itensLixeira = itensLixeira.filter(ag => ag.id !== item.id);

    desenharLixeira();

    mostrarToast("Agendamento apagado do banco");
}
