// ======================================
// HISTÓRICO DE USO - O QUE CADA LOGIN FAZ
// ======================================
// Em toda página menos o login, logo depois de presenca.js: soma o tempo usando a página (aba à vista e mexendo nos últimos 2 min, a mesma regra do "parado" da presença) e os botões clicados, e manda pela função `registrar_uso_site` (tabela uso_site, que o admin vê no Histórico de uso, admin-uso.js). Uma linha por página aberta, atualizada a cada minuto e ao sair da aba; página aberta sem uso nem clique não vai. Sem a função no banco (SQL não rodado), sem login ou sem internet, não registra e não atrapalha.
//
// Clique: só o que tem data-clique (o nome da função e o texto do botão, nunca o
// data-arg) e o data-mudanca (caixas e filtros, com o título da caixa). Digitar
// (data-entrada) não conta, e botão sem data-clique também não.
//
// O envio é um fetch direto, com keepalive: o do supabase-js espera a sessão sem
// pressa e se perde quando a pessoa troca de página. Por isso o token fica
// guardado (renovado a cada envio). Nada aqui passa por console.error: viraria um
// erro no "Erros do sistema" do admin.

const FUNCAO_USO_SITE = "registrar_uso_site";

// de quanto em quanto soma o tempo e de quanto em quanto manda
const PASSO_USO_MS = 5000;

const ENVIO_USO_MS = 60000;

// computador dormindo ou aba congelada: um passo não conta mais que isso
const PASSO_MAXIMO_USO_MS = 2 * PASSO_USO_MS;

// por página aberta: botões diferentes (o resto não entra) e o tamanho do texto
const LIMITE_BOTOES_USO = 80;

const TAMANHO_ROTULO_USO = 40;

const visitaUso = {
    id: novoIdUso(),
    pagina: "",
    abertaEm: new Date().toISOString(),
    msAtivo: 0,
    // "função|texto" -> { funcao, rotulo, vezes }
    botoes: new Map()
};

let ultimoPassoUso = Date.now();

// o estado no passo anterior: o tempo desde então conta se era "usando"
let estadoPassoUso = "";

let tokenUso = "";

let usoMudou = false;

// a função não existe no banco ou recusou: para de mandar nesta página
let usoDesligado = false;


// uuid v4 (o crypto.randomUUID só existe em https)
function novoIdUso(){

    const bytes = new Uint8Array(16);

    crypto.getRandomValues(bytes);

    bytes[6] = (bytes[6] & 0x0f) | 0x40;

    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");

    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}


function estadoUso(){

    try{

        return calcularEstadoPresenca();

    }catch(erro){

        return document.hidden ? "oculto" : "usando";
    }
}


function passoUso(){

    const agora = Date.now();

    const passou = Math.min(agora - ultimoPassoUso, PASSO_MAXIMO_USO_MS);

    if(passou > 0 && estadoPassoUso === "usando"){

        visitaUso.msAtivo += passou;

        usoMudou = true;
    }

    ultimoPassoUso = agora;

    estadoPassoUso = estadoUso();
}


// ======================================
// BOTÕES
// ======================================

function textoCurtoUso(texto){

    return String(texto || "").replace(/\s+/g, " ").trim().slice(0, TAMANHO_ROTULO_USO);
}


// botão: o texto dele; caixa (data-mudanca): o título, o rótulo ou o id
function rotuloDoElementoUso(elemento, atributo){

    const opcoes =
        atributo === "data-clique"
            ? [elemento.textContent, elemento.getAttribute("aria-label"), elemento.title]
            : [elemento.title, elemento.labels?.[0]?.textContent, elemento.placeholder, elemento.id];

    return opcoes.map(textoCurtoUso).find(Boolean) || "";
}


function anotarBotaoUso(elemento, atributo){

    const funcao = textoCurtoUso(elemento.getAttribute(atributo));

    if(!funcao) return;

    const rotulo = rotuloDoElementoUso(elemento, atributo);

    const chave = `${funcao}|${rotulo}`;

    const item = visitaUso.botoes.get(chave);

    if(!item && visitaUso.botoes.size >= LIMITE_BOTOES_USO) return;

    visitaUso.botoes.set(chave, { funcao, rotulo, vezes: (item?.vezes || 0) + 1 });

    usoMudou = true;
}


// ======================================
// ENVIO
// ======================================

async function renovarTokenUso(){

    try{

        const { data } = await supabaseClient.auth.getSession();

        tokenUso = data?.session?.access_token || "";

    }catch(erro){

        tokenUso = "";
    }
}


function textoAparelhoUso(){

    try{

        return textoAparelhoOnline(aparelhoPresenca || {});

    }catch(erro){

        return "";
    }
}


function corpoUso(){

    return {
        p_id: visitaUso.id,
        p_pagina: visitaUso.pagina,
        p_aberta_em: visitaUso.abertaEm,
        p_segundos_ativo: Math.round(visitaUso.msAtivo / 1000),
        p_cliques: [...visitaUso.botoes.values()],
        p_aparelho: textoAparelhoUso(),
        p_versao: typeof VERSAO_SISTEMA === "string" ? VERSAO_SISTEMA : ""
    };
}


// 401 (token vencido), 5xx e sem internet: tenta no próximo envio. Outro
// recusado (404: SQL não rodado): para de mandar nesta página
function respostaUso(resposta){

    if(resposta.ok) return;

    if(resposta.status === 401 || resposta.status >= 500){

        usoMudou = true;

        return;
    }

    usoDesligado = true;
}


// sem nada novo, sem token ou sem uso nenhum (aba aberta e esquecida): não manda
function enviarUso(){

    if(usoDesligado || !usoMudou || !tokenUso || !visitaUso.pagina) return;

    if(visitaUso.msAtivo < 1000 && !visitaUso.botoes.size) return;

    usoMudou = false;

    const cabecalhos = {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${tokenUso}`,
        "Content-Type": "application/json"
    };

    if(typeof CHAVE_DISPOSITIVO === "string") cabecalhos["x-dispositivo"] = CHAVE_DISPOSITIVO;

    try{

        fetch(`${SUPABASE_URL}/rest/v1/rpc/${FUNCAO_USO_SITE}`, {
            method: "POST",
            headers: cabecalhos,
            body: JSON.stringify(corpoUso()),
            keepalive: true
        })
            .then(respostaUso)
            .catch(() => { usoMudou = true; });

    }catch(erro){

        usoMudou = true;
    }
}


async function envioPeriodicoUso(){

    passoUso();

    await renovarTokenUso();

    enviarUso();
}


// saindo da aba ou da página: o que tiver de novo vai agora
function despedidaUso(){

    passoUso();

    enviarUso();
}


(function iniciarUso(){

    try{

        visitaUso.pagina = recursoDaPagina(nomeArquivoAtual()) || "index";

    }catch(erro){

        return;
    }

    estadoPassoUso = estadoUso();

    // na captura: conta mesmo se a página parar o clique depois
    document.addEventListener("click", (evento) => {

        const alvo = evento.target;

        const botao = alvo instanceof Element ? alvo.closest("[data-clique]") : null;

        if(botao && !botao.disabled) anotarBotaoUso(botao, "data-clique");

    }, { capture: true, passive: true });

    document.addEventListener("change", (evento) => {

        const alvo = evento.target;

        if(alvo instanceof Element && alvo.hasAttribute("data-mudanca")) anotarBotaoUso(alvo, "data-mudanca");

    }, { capture: true, passive: true });

    document.addEventListener("visibilitychange", () => {

        if(document.hidden) despedidaUso();

        else passoUso();
    });

    window.addEventListener("pagehide", despedidaUso);

    setInterval(passoUso, PASSO_USO_MS);

    setInterval(envioPeriodicoUso, ENVIO_USO_MS);

    renovarTokenUso();
})();
