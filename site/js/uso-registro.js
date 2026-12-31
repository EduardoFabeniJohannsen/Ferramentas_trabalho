// ======================================
// HISTÓRICO DE USO - O QUE CADA LOGIN FAZ
// ======================================
// Em toda página menos o login, logo depois de presenca.js: soma o tempo usando a página (aba à vista e mexendo nos últimos 2 min, a mesma regra do "parado" da presença) e os botões clicados, e manda pela função `registrar_uso_site` (tabela uso_site, que o admin vê no Histórico de uso, admin-uso.js). Uma linha por página aberta, atualizada a cada minuto e ao sair da aba; página aberta sem uso nem clique não vai. Manda também quanto a página levou para abrir: até aparecer (msPaginaMostrada, do auth-guard.js) e até os dados estarem na tela (marcarPaginaPronta(), que o *-init.js chama depois da 1ª carga). Sem a função no banco (SQL não rodado), sem login ou sem internet, não registra e não atrapalha.
//
// Aparelho: o cabeçalho x-dispositivo (a chave do aparelho, dispositivo.js) vai em todo
// envio que tem a chave, e o banco grava em cada página aberta o código do aparelho (os 6
// primeiros do hash da chave, o mesmo do 📱 Aparelhos): é o filtro de aparelho do Histórico
// de uso. Nada muda no envio: o banco tira o código do cabeçalho.
//
// Tempo para abrir: em ms desde o clique no link (performance.now()). Com a aba
// escondida no meio da abertura (aberta em segundo plano, ou trocou de aba antes de
// carregar), o navegador segura a página e o tempo não vai. Sem o SQL dos tempos
// (tempo-abertura), a função recusa os parâmetros novos: manda de novo sem eles e,
// nesta página, para de mandá-los.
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

// de quanto em quanto soma o tempo
const PASSO_USO_MS = 5000;

const ENVIO_USO_MS = configuracao("ENVIO_USO_MS");

// computador dormindo ou aba congelada: um passo não conta mais que isso
const PASSO_MAXIMO_USO_MS = 2 * PASSO_USO_MS;

const LIMITE_BOTOES_USO = configuracao("LIMITE_BOTOES_USO");

// o tamanho do texto de cada botão
const TAMANHO_ROTULO_USO = 40;

const LIMITE_TEMPO_ABERTURA_MS = configuracao("LIMITE_TEMPO_ABERTURA_MS");

const visitaUso = {
    id: novoIdUso(),
    pagina: "",
    abertaEm: new Date().toISOString(),
    msAtivo: 0,
    // "função|texto" -> { funcao, rotulo, vezes }
    botoes: new Map(),
    // quando os dados ficaram na tela (marcarPaginaPronta), em ms desde o clique no link
    msPronta: 0
};

let ultimoPassoUso = Date.now();

// o estado no passo anterior: o tempo desde então conta se era "usando"
let estadoPassoUso = "";

let tokenUso = "";

let usoMudou = false;

// a função não existe no banco ou recusou: para de mandar nesta página
let usoDesligado = false;

// a função recusou os tempos para abrir (SQL tempo-abertura não rodado): vai sem eles
let temposUsoRecusados = false;

// quando a aba ficou escondida pela 1ª vez (ms desde o clique no link; aberta em
// segundo plano: 0). Tempo para abrir marcado depois disso não vale
let msEscondeuUso = document.hidden ? 0 : null;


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
// TEMPO PARA ABRIR
// ======================================

// os dados na tela: o *-init.js chama depois da 1ª carga (vale a 1ª vez)
function marcarPaginaPronta(){

    if(visitaUso.msPronta) return;

    visitaUso.msPronta = Math.max(1, Math.round(performance.now()));

    usoMudou = true;
}


// o tempo, se a aba ficou à vista até ali; senão null
function tempoAberturaUso(ms){

    if(!(ms > 0) || ms > LIMITE_TEMPO_ABERTURA_MS) return null;

    if(msEscondeuUso !== null && ms >= msEscondeuUso) return null;

    return Math.round(ms);
}


// até aparecer (auth-guard.js) e até os dados: dados que chegaram antes de a página
// aparecer contam junto com ela
function temposAberturaUso(){

    const aparece = typeof msPaginaMostrada === "number" ? msPaginaMostrada : 0;

    const mostrou = tempoAberturaUso(aparece);

    const pronta = tempoAberturaUso(visitaUso.msPronta && Math.max(visitaUso.msPronta, aparece));

    return {
        ...(mostrou === null ? {} : { p_ms_mostrou: mostrou }),
        ...(pronta === null ? {} : { p_ms_pronta: pronta })
    };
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
        p_versao: typeof VERSAO_SISTEMA === "string" ? VERSAO_SISTEMA : "",
        ...(temposUsoRecusados ? {} : temposAberturaUso())
    };
}


// 401 (token vencido), 5xx e sem internet: tenta no próximo envio. Recusou com os
// tempos para abrir (SQL tempo-abertura não rodado): manda de novo sem eles. Outro
// recusado (404: SQL do histórico não rodado): para de mandar nesta página
function respostaUso(resposta, comTempos){

    if(resposta.ok) return;

    if(resposta.status === 401 || resposta.status >= 500){

        usoMudou = true;

        return;
    }

    if(comTempos){

        temposUsoRecusados = true;

        usoMudou = true;

        enviarUso();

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

    const corpo = corpoUso();

    const comTempos = "p_ms_mostrou" in corpo || "p_ms_pronta" in corpo;

    try{

        fetch(`${SUPABASE_URL}/rest/v1/rpc/${FUNCAO_USO_SITE}`, {
            method: "POST",
            headers: cabecalhos,
            body: JSON.stringify(corpo),
            keepalive: true
        })
            .then(resposta => respostaUso(resposta, comTempos))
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

        if(!document.hidden){

            passoUso();

            return;
        }

        if(msEscondeuUso === null) msEscondeuUso = performance.now();

        despedidaUso();
    });

    window.addEventListener("pagehide", despedidaUso);

    setInterval(passoUso, PASSO_USO_MS);

    setInterval(envioPeriodicoUso, ENVIO_USO_MS);

    renovarTokenUso();
})();
