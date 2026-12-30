// ======================================
// AGENDA - DEMANDA (botão 📦 Demanda)
// ======================================
// Janela com o total de máquinas de cada modelo que saem para os clientes num período (não é por entrega), para saber quantas comprar. Período em De/Até com atalhos (esta semana, próxima, este mês, próximo; abre na próxima semana), na agenda toda, sem os filtros da lista. O estoque é só o de Itajaí (marcando, soma Joinville); o "sem patrimônio" sai da tabela e do 📋 Copiar desmarcando (fica guardado). Avisos (entrega sem data, período antes dos dias carregados, estoque fora do ar e a máquina que sai mas está locada e só volta depois da saída, que abre o agendamento), a data de publicação do estoque, o 📋 Copiar para o Zap e o 🙈 Ocultar filtros (só a tabela, para o print). A tabela fica em agenda-demanda-tabela.js e as contas em agenda-demanda-calculo.js. Carregar depois deles e de agenda-estoque-dados.js.
//
// As locadas vêm da função estoque_previsao_retorno (carregarPrevisaoRetorno, agenda-estoque-situacoes.js),
// junto do estoque; sem ela no banco, a janela avisa que não conferiu e o resto funciona.

// as filiais do último estoque publicado; null = carregando
let estoqueDaDemanda = null;

let falhaEstoqueDemanda = "";

// { maquinas: locadasDoEstoque, erro: "" | "falta" | "falhou" }; null = carregando
let locadasDaDemanda = null;

// conta as aberturas: o estoque que chega de uma abertura antiga é ignorado
let aberturaDemanda = 0;

// modelos com os agendamentos à vista
const modelosAbertosDemanda = new Set();

// o estoque que entra na conta: o de Itajaí; o de Joinville só com o "Somar Joinville no
// estoque" marcado (as outras filiais não entram)
const FILIAL_PADRAO_DEMANDA = 1;

const FILIAL_JOINVILLE_DEMANDA = 2;

// desmarcado: sem a coluna Sem patrimônio e sem o "(1 sem patrimônio)" no 📋 Copiar
const CHAVE_SEM_PATRIMONIO_DEMANDA = "demandaSemPatrimonio";

$("demandaSemPatrimonio").checked = lerLocal(CHAVE_SEM_PATRIMONIO_DEMANDA) !== "0";


function filiaisDaDemanda(){

    return (estoqueDaDemanda || []).filter(filial =>
        Number(filial.filial_id) === FILIAL_PADRAO_DEMANDA || (Number(filial.filial_id) === FILIAL_JOINVILLE_DEMANDA && $("demandaJoinville").checked)
    );
}


function mostrarSemPatrimonioDemanda(){

    return $("demandaSemPatrimonio").checked;
}


// data-mudanca do "Mostrar sem patrimônio": a escolha fica guardada
function mudarSemPatrimonioDemanda(){

    if(mostrarSemPatrimonioDemanda()) removerLocal(CHAVE_SEM_PATRIMONIO_DEMANDA);

    else gravarLocal(CHAVE_SEM_PATRIMONIO_DEMANDA, "0");

    desenharDemandaAgenda();
}


// 🙈 Ocultar filtros: fica só o título, o período e a tabela (para o print)
function mostrarFiltrosDemanda(mostrar){

    $("modalDemanda").classList.toggle("so-tabela", !mostrar);

    const botao = $("btnFiltrosDemanda");

    botao.textContent = mostrar ? "🙈 Ocultar filtros" : "⚙️ Mostrar filtros";

    botao.title = mostrar
        ? "Deixa só a tabela, para bater o print"
        : "Volta o período, as opções e o 📋 Copiar";

    botao.setAttribute("aria-pressed", String(!mostrar));
}


function alternarFiltrosDemanda(){

    mostrarFiltrosDemanda($("modalDemanda").classList.contains("so-tabela"));
}


function abrirDemandaAgenda(){

    $("modalDemanda").classList.add("aberto");

    // abre sempre com os filtros à vista
    mostrarFiltrosDemanda(true);

    // da segunda vez, continua no período escolhido
    if(!$("demandaDe").value || !$("demandaAte").value){

        const { de, ate } = periodoDemanda("proxima-semana");

        $("demandaDe").value = de;

        $("demandaAte").value = ate;
    }

    desenharDemandaAgenda();

    carregarEstoqueDemanda();
}


function fecharDemandaAgenda(){

    $("modalDemanda").classList.remove("aberto");
}


async function carregarEstoqueDemanda(){

    const abertura = ++aberturaDemanda;

    estoqueDaDemanda = null;

    falhaEstoqueDemanda = "";

    locadasDaDemanda = null;

    // junto do estoque; essa nunca dá erro
    const previsao = carregarPrevisaoRetorno();

    try{

        const filiais = await carregarEstoqueDisponivel();

        if(abertura !== aberturaDemanda) return;

        estoqueDaDemanda = filiais;

    }catch(erro){

        if(abertura !== aberturaDemanda) return;

        console.error("[agenda] Demanda: falha ao consultar o estoque:", detalhesErro(erro));

        estoqueDaDemanda = [];

        falhaEstoqueDemanda =
            erro?.code === "PGRST202"
                ? "O estoque não aparece: falta criar a função estoque_disponiveis no Supabase."
                : "Não foi possível consultar o estoque (confira a conexão).";
    }

    const { filiais, erro } = await previsao;

    if(abertura !== aberturaDemanda) return;

    locadasDaDemanda = { maquinas: locadasDoEstoque(filiais), erro };

    desenharDemandaAgenda();
}


// data-clique dos atalhos
function escolherPeriodoDemanda(atalho){

    const { de, ate } = periodoDemanda(String(atalho));

    $("demandaDe").value = de;

    $("demandaAte").value = ate;

    desenharDemandaAgenda();
}


// o atalho que bate com as datas fica marcado
function marcarAtalhoDemanda(de, ate){

    document.querySelectorAll("#modalDemanda [data-clique='escolherPeriodoDemanda']").forEach(botao => {

        const periodo = periodoDemanda(String(botao.dataset.arg));

        botao.classList.toggle("ativo", periodo.de === de && periodo.ate === ate);
    });
}


function avisosDemanda(demanda, de, ate){

    const avisos = [];

    // a agenda só carrega os últimos DIAS_PASSADOS_AGENDA dias (agenda-banco.js)
    const inicioAgenda = dataISO(-DIAS_PASSADOS_AGENDA);

    if(de < inicioAgenda){

        avisos.push(`A agenda só tem os agendamentos a partir de ${dataBR(inicioAgenda)}: antes disso a conta fica incompleta.`);
    }

    if(demanda.semData){

        avisos.push(`${demanda.semData} entrega(s) sem data não entram na conta.`);
    }

    if(falhaEstoqueDemanda) avisos.push(falhaEstoqueDemanda);

    // com o estoque fora do ar, o aviso dele já basta
    else if(locadasDaDemanda?.erro === "falta"){

        avisos.push("As máquinas locadas não são conferidas: falta criar a função estoque_previsao_retorno no Supabase.");

    }else if(locadasDaDemanda?.erro === "falhou"){

        avisos.push("Não foi possível conferir as máquinas locadas (a previsão de retorno). Feche e abra a janela para tentar de novo.");
    }

    return avisos;
}


// a máquina que sai mas está locada e só volta depois: tocar abre o agendamento (para trocar a máquina)
function avisoLocadaDemanda(locada){

    const aviso = criar("button", "aviso-demanda aviso-locada-demanda", "⚠️ " + textoLocadaDemanda(locada));

    aviso.type = "button";

    aviso.title = "Abrir o agendamento (para trocar a máquina)";

    aviso.addEventListener("click", () => {

        fecharDemandaAgenda();

        abrirModalAgenda(locada.item.id);
    });

    return aviso;
}


// a data de publicação de cada filial (destaque se antiga, como na 🔍)
function desenharDataEstoqueDemanda(){

    const area = $("estoqueDataDemanda");

    area.innerHTML = "";

    filiaisDaDemanda().forEach(filial => {

        const linha = criar("div", "estoque-filial demanda-estoque-data");

        const data = criarDataEstoque(filial.atualizado_em);

        data.prepend(`${NOMES_FILIAIS_ESTOQUE[filial.filial_id] || "Filial " + filial.filial_id}: `);

        linha.appendChild(data);

        area.appendChild(linha);
    });
}


function desenharDemandaAgenda(){

    const de = $("demandaDe").value;

    const ate = $("demandaAte").value;

    const area = $("tabelaDemanda");

    const avisos = $("avisosDemanda");

    area.innerHTML = "";

    avisos.innerHTML = "";

    marcarAtalhoDemanda(de, ate);

    desenharDataEstoqueDemanda();

    if(!de || !ate || de > ate){

        $("resumoDemanda").textContent = "";

        area.appendChild(criar("p", "agenda-vazia", "Escolha o período: a data inicial não pode passar da final."));

        return;
    }

    const demanda = demandaPorModelo(agendamentos, de, ate, locadasDaDemanda?.maquinas);

    avisosDemanda(demanda, de, ate).forEach(texto => avisos.appendChild(criar("p", "aviso-demanda", "⚠️ " + texto)));

    demanda.locadas.forEach(locada => avisos.appendChild(avisoLocadaDemanda(locada)));

    // o período primeiro: no print (sem os filtros) é ele que diz de quando é
    $("resumoDemanda").textContent =
        `${dataBR(de)} a ${dataBR(ate)} · ` +
        `${pluralDemanda(demanda.total.saem, "máquina sai", "máquinas saem")} em ${pluralDemanda(demanda.total.entregas, "entrega", "entregas")}`;

    if(!demanda.modelos.length){

        area.appendChild(criar("p", "agenda-vazia", "Nenhuma entrega, troca técnica ou coleta no período."));

        return;
    }

    area.appendChild(tabelaDemanda(demanda, { semPatrimonio: mostrarSemPatrimonioDemanda() }));
}


function copiarDemandaAgenda(){

    const de = $("demandaDe").value;

    const ate = $("demandaAte").value;

    if(!de || !ate || de > ate) return mostrarToast("Escolha o período antes de copiar", true);

    copiar(
        textoDemanda(demandaPorModelo(agendamentos, de, ate), de, ate, { semPatrimonio: mostrarSemPatrimonioDemanda() }),
        "Demanda copiada"
    );
}
