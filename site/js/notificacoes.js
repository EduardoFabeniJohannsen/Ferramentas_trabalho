// ======================================
// 🔔 NOTIFICAÇÕES (BARRA DO MENU)
// ======================================
// O 🔔 no canto da barra do menu, com quantas notificações estão abertas, nas páginas do escritório,
// para quem tem a agenda (até confirmar o acesso, e antes do SQL da tabela notificacoes, nem
// aparece). Tocar abre o painel ao lado da barra (no celular, embaixo dela): cada notificação diz o
// que aconteceu e tem o botão do que fazer. Uma tabela só para todos os tipos (tipo, agendamento e
// dados): quem cria e quem resolve são as funções do banco, e a resolvida sai para todos. O 1º tipo,
// 📦 Entrega pronta para ser confirmada (e a 📸 coleta e a 🔄 troca): o motorista concluiu o serviço
// (concluir_servico_motorista) e ela sai quando o 🗂️ Administrativo marca a confirmação; o ✉️ Abrir
// confirmação abre o email na agenda (nas outras páginas, vai para a agenda com ele aberto). O 💲
// Tabela de fretes atualizada, só para o admin (tem os valores): a transportadora mudou a tabela dela
// na Viagens (salvar_fretes_transportadora junta as mudanças seguidas numa só), com cada valor de
// antes e de agora no Ver as mudanças, e o ✓ Ciente tira (resolver_notificacao_fretes). Lê de novo no
// aviso da agenda (o de outra tela, a volta do canal e o que esta página manda: ouvirAgendaMudou,
// helpers.js), ao abrir o painel e ao voltar para a aba. Carregar depois de menu.js.
//
// Tipo novo: um item em NOTIFICACOES_INFO (o título, as linhas, os detalhes, se ainda vale e o botão)
// e, no banco, quem cria, quem vê e quem resolve (SQL fora do repositório).


const TABELA_NOTIFICACOES = "notificacoes";

// o serviço pronto para confirmar (o agendamento-comum.js, com o STATUS_CONCLUIDO, não vem em toda
// página)
const STATUS_PRONTO_CONFIRMAR = "Concluído";

// junta os avisos seguidos numa leitura só
const ATRASO_NOTIFICACOES_MS = 800;

// o que a confirmação pronta diz, pelo email que ela abre (dados.qual, do banco)
const TITULOS_CONFIRMACAO_PRONTA = {
    entrega: "📦 Entrega pronta para ser confirmada",
    coleta: "📸 Coleta pronta para ser confirmada",
    troca: "🔄 Troca pronta para ser confirmada"
};

// o valor da tabela de fretes como a Propostas mostra (o vazio é o que não tinha ou saiu)
const NAO_CARREGA_NOTIFICACAO = "NÃO CARREGA";

// cada tipo: o título e as linhas do cartão, os detalhes (a lista do Ver, se tem), se ainda vale (o
// agendamento pode ter mudado depois: o que não vale não aparece nem conta) e o botão (o texto e o
// que faz)
const NOTIFICACOES_INFO = {
    confirmacao_pronta: {
        titulo: (notificacao) => TITULOS_CONFIRMACAO_PRONTA[notificacao.dados?.qual] || TITULOS_CONFIRMACAO_PRONTA.entrega,
        linhas: (notificacao) => [
            [notificacao.agendamento?.plataforma, notificacao.agendamento?.cliente].filter(Boolean).join(" · "),
            `✅ Concluído${notificacao.dados?.por ? ` por ${notificacao.dados.por}` : ""} em ${dataHoraBR(notificacao.criada_em)}`
        ],
        vale: (notificacao) => !!notificacao.agendamento && !notificacao.agendamento.excluido_em && notificacao.agendamento.status === STATUS_PRONTO_CONFIRMAR,
        botao: "✉️ Abrir confirmação",
        abrir: (notificacao) => abrirConfirmacaoNotificacao(notificacao)
    },
    fretes_atualizados: {
        titulo: () => "💲 Tabela de fretes atualizada",
        linhas: (notificacao) => [
            `${notificacao.dados.transportadora || "Transportadora"} · ${quantasMudancasNotificacao(notificacao.dados.mudancas.length)}`,
            `✏️ ${notificacao.dados.por ? `Por ${String(notificacao.dados.por).split("@")[0]} em` : "Em"} ${dataHoraBR(notificacao.criada_em)}`
        ],
        detalhes: (notificacao) => notificacao.dados.mudancas.map(mudanca =>
            `${mudanca.modelo} · ${mudanca.cidade}: ${textoValorFreteNotificacao(mudanca.antes)} → ${textoValorFreteNotificacao(mudanca.depois)}`),
        vale: (notificacao) => Array.isArray(notificacao.dados?.mudancas) && notificacao.dados.mudancas.length > 0,
        botao: "✓ Ciente",
        abrir: (notificacao) => cienteFretesNotificacao(notificacao)
    }
};

// as que aparecem (abertas e valendo), da mais nova para a mais antiga
let notificacoes = [];

// a leitura mais nova (a de antes que chega depois não vale)
let leituraNotificacoes = 0;

let ultimaLeituraNotificacoes = 0;

let timerNotificacoes = null;

// chegou aviso com a aba escondida: lê na volta
let notificacoesNaVolta = false;

// o 🔔 e o painel (criados só para quem pode ver)
let sinoNotificacoes = null;

let painelNotificacoes = null;


// as abertas, com o agendamento de cada uma (o que não vale mais fica de fora)
async function lerNotificacoes(){

    const linhas = await lerTodasAsLinhas(() => supabaseClient
        .from(TABELA_NOTIFICACOES)
        .select("id, tipo, agendamento_id, dados, criada_em, agendamento:agendamentos(id, plataforma, cliente, status, excluido_em)")
        .is("resolvida_em", null)
        .order("id", { ascending: false }));

    return linhas.filter(notificacao => NOTIFICACOES_INFO[notificacao.tipo]?.vale(notificacao));
}


async function atualizarNotificacoes(){

    const esta = ++leituraNotificacoes;

    try{

        const lidas = await lerNotificacoes();

        if(esta !== leituraNotificacoes) return;

        notificacoes = lidas;

        ultimaLeituraNotificacoes = Date.now();

        desenharNotificacoes();

    }catch(erro){

        if(esta !== leituraNotificacoes) return;

        // antes do SQL o 🔔 nem aparece; sem internet, fica o que estava (o próximo aviso lê de novo)
        if(!faltaTabelaNoBanco(erro, TABELA_NOTIFICACOES)) console.warn("[notificações] Não deu para ler:", erro);
    }
}


// os avisos seguidos viram uma leitura só; com a aba escondida, fica para a volta
function agendarNotificacoes(){

    if(document.hidden){

        notificacoesNaVolta = true;

        return;
    }

    clearTimeout(timerNotificacoes);

    timerNotificacoes = setTimeout(atualizarNotificacoes, ATRASO_NOTIFICACOES_MS);
}


function desenharNotificacoes(){

    const quantas = notificacoes.length;

    sinoNotificacoes.style.display = "";

    sinoNotificacoes.classList.toggle("tem-notificacoes", quantas > 0);

    sinoNotificacoes.querySelector(".contagem-sino").textContent = quantas ? String(quantas) : "";

    sinoNotificacoes.title = quantas ? `Notificações: ${quantas} ${quantas === 1 ? "aberta" : "abertas"}` : "Notificações: nenhuma agora";

    sinoNotificacoes.setAttribute("aria-label", sinoNotificacoes.title);

    if(!painelNotificacoes.hidden) desenharPainelNotificacoes();
}


function cartaoNotificacao(notificacao){

    const info = NOTIFICACOES_INFO[notificacao.tipo];

    const cartao = criar("article", "notificacao");

    cartao.dataset.id = notificacao.id;

    cartao.dataset.tipo = notificacao.tipo;

    cartao.appendChild(criar("p", "titulo-notificacao", info.titulo(notificacao)));

    info.linhas(notificacao).filter(Boolean).forEach(linha => cartao.appendChild(criar("p", "linha-notificacao", linha)));

    const detalhes = info.detalhes ? info.detalhes(notificacao) : [];

    if(detalhes.length){

        const caixa = criar("details", "detalhes-notificacao");

        caixa.appendChild(criar("summary", "", detalhes.length === 1 ? "Ver a mudança" : `Ver as ${detalhes.length} mudanças`));

        const lista = criar("ul");

        detalhes.forEach(texto => lista.appendChild(criar("li", "", texto)));

        caixa.appendChild(lista);

        cartao.appendChild(caixa);
    }

    const botao = criar("button", "acao-notificacao", info.botao);

    botao.type = "button";

    botao.addEventListener("click", () => info.abrir(notificacao));

    cartao.appendChild(botao);

    return cartao;
}


function desenharPainelNotificacoes(){

    const lista = painelNotificacoes.querySelector(".lista-notificacoes");

    // o Ver aberto continua aberto quando a lista é lida de novo
    const abertos = new Set([...lista.querySelectorAll("details[open]")].map(caixa => caixa.closest(".notificacao")?.dataset.id));

    lista.replaceChildren(
        ...(notificacoes.length ? notificacoes.map(cartaoNotificacao) : [criar("p", "notificacoes-vazio", "Nenhuma notificação agora ✅")])
    );

    lista.querySelectorAll(".notificacao").forEach(cartao => {

        const caixa = cartao.querySelector("details");

        if(caixa && abertos.has(cartao.dataset.id)) caixa.open = true;
    });
}


function abrirNotificacoes(){

    painelNotificacoes.hidden = false;

    sinoNotificacoes.setAttribute("aria-expanded", "true");

    desenharPainelNotificacoes();

    // e confere de novo (pode ter mudado sem aviso)
    atualizarNotificacoes();
}


function fecharNotificacoes(){

    if(!painelNotificacoes || painelNotificacoes.hidden) return;

    painelNotificacoes.hidden = true;

    sinoNotificacoes.setAttribute("aria-expanded", "false");
}


// ✉️ Abrir confirmação: na agenda, abre o email ali (agenda-email-confirmacao.js); nas outras
// páginas, vai para a agenda, que abre ele ao carregar
function abrirConfirmacaoNotificacao(notificacao){

    const id = Number(notificacao.agendamento_id);

    const qual = notificacao.dados?.qual || "entrega";

    fecharNotificacoes();

    if(typeof abrirConfirmacaoPorId === "function") return abrirConfirmacaoPorId(id, qual);

    window.location.href = `agenda.html?${new URLSearchParams({ confirmar: id, qual })}`;
}


function quantasMudancasNotificacao(quantas){

    return quantas === 1 ? "1 valor mudou" : `${quantas} valores mudaram`;
}


function textoValorFreteNotificacao(valor){

    if(valor === null || valor === undefined || valor === "") return "sem valor";

    return valor === NAO_CARREGA_NOTIFICACAO ? valor : `R$ ${valor}`;
}


// ✓ Ciente na 💲 Tabela de fretes atualizada: sai para todos (só o admin a vê e marca)
async function cienteFretesNotificacao(notificacao){

    try{

        const { error } = await consultarBanco(() => supabaseClient.rpc("resolver_notificacao_fretes", { p_id: notificacao.id }));

        if(error) throw error;

    }catch(erro){

        console.warn("[notificações] Não deu para marcar a tabela de fretes como vista:", erro);

        mostrarToast("Não deu para marcar como visto: confira a internet e tente de novo", true);

        return;
    }

    notificacoes = notificacoes.filter(outra => outra.id !== notificacao.id);

    desenharNotificacoes();
}


// o 🔔 no canto da barra (depois do « Esconder, no computador, e do ☰ Menu, no celular: menu.js) e o
// painel, escondidos até a 1ª leitura dar certo
function criarSinoNotificacoes(topbar){

    sinoNotificacoes = criar("button", "sino-notificacoes");

    sinoNotificacoes.type = "button";

    sinoNotificacoes.style.display = "none";

    sinoNotificacoes.setAttribute("aria-expanded", "false");

    sinoNotificacoes.setAttribute("aria-controls", "painelNotificacoes");

    sinoNotificacoes.append(criar("span", "icone-sino", "🔔"), criar("span", "contagem-sino", ""));

    sinoNotificacoes.addEventListener("click", () => painelNotificacoes.hidden ? abrirNotificacoes() : fecharNotificacoes());

    const antes = topbar.querySelector(".btn-esconder-barra") || topbar.querySelector(".btn-menu-celular");

    if(antes) antes.after(sinoNotificacoes);

    else topbar.prepend(sinoNotificacoes);

    painelNotificacoes = criar("aside", "painel-notificacoes");

    painelNotificacoes.id = "painelNotificacoes";

    painelNotificacoes.hidden = true;

    painelNotificacoes.setAttribute("aria-label", "Notificações");

    const topo = criar("div", "topo-notificacoes");

    const fechar = criar("button", "fechar-notificacoes", "✕");

    fechar.type = "button";

    fechar.setAttribute("aria-label", "Fechar as notificações");

    fechar.addEventListener("click", fecharNotificacoes);

    topo.append(criar("h2", "", "🔔 Notificações"), fechar);

    painelNotificacoes.append(topo, criar("div", "lista-notificacoes"));

    document.body.appendChild(painelNotificacoes);

    // tocar fora ou Esc fecha (o que o clique redesenhou já saiu da página: não dá para saber onde estava)
    document.addEventListener("click", evento => {

        if(!evento.target.isConnected || painelNotificacoes.contains(evento.target) || sinoNotificacoes.contains(evento.target)) return;

        fecharNotificacoes();
    });

    document.addEventListener("keydown", evento => {

        if(evento.key === "Escape") fecharNotificacoes();
    });
}


(function iniciarNotificacoes(){

    const topbar = document.querySelector(".topbar");

    if(!topbar) return;

    carregarPerfil().then(() => {

        if(!temAcesso("agenda")) return;

        criarSinoNotificacoes(topbar);

        atualizarNotificacoes();

        // o aviso de outra tela, a volta do canal e o que esta página grava (o Administrativo marcou)
        ouvirAgendaMudou(agendarNotificacoes, { daqui: true });

        // voltou para a aba: com aviso perdido no meio ou com a leitura velha
        document.addEventListener("visibilitychange", () => {

            if(document.hidden) return;

            const velha = Date.now() - ultimaLeituraNotificacoes > configuracao("INTERVALO_VOLTA_ABA_MS");

            if(!notificacoesNaVolta && !velha) return;

            notificacoesNaVolta = false;

            atualizarNotificacoes();
        });
    });
})();
