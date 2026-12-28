// ======================================
// FILA DE PROPOSTAS (GERAR NO ZOHO) - O QUE AS DUAS PÁGINAS USAM
// ======================================
// Usado pela tela de propostas (Minhas mandadas) e pela fila (gerar-propostas.html): quem está logado
// (loginFila), há quanto tempo ("há 25 min", "há 1 h 20 min"), a cor da espera (amarela depois de 30
// min, vermelha depois de 2 h), os tempos que se atualizam sozinhos a cada minuto e o 📄 Abrir na
// tela de propostas (põe a tela guardada no 📤 Mandar para gerar no lugar da que está preenchida,
// perguntando antes, e abre a propostas.html). A chave da tela guardada no navegador
// (CHAVE_CACHE_PROPOSTA) fica aqui porque as duas páginas gravam nela, e os nomes dos textos da
// proposta (TEXTOS_FILA) porque a fila mostra e as Minhas mandadas dizem quais foram corrigidos.
//
// O canal de avisos e a tabela ficam no helpers.js (o menu de todas as páginas
// conta as pendentes).

// a tela da proposta guardada no navegador (propostas-cache.js)
const CHAVE_CACHE_PROPOSTA = "propostaCache";

// os textos de cada proposta, na ordem do Zoho: [chave em textos, rótulo]
const TEXTOS_FILA = [
    ["oportunidade", "Oportunidade ZOHO"],
    ["propostaZoho", "Proposta ZOHO"],
    ["frete", "Frete"],
    ["faturamento", "Faturamento"],
    ["zap", "Proposta Zap"]
];

const ESPERA_ATENCAO_MIN = configuracao("ESPERA_ATENCAO_MIN");

const ESPERA_ATRASADA_MIN = configuracao("ESPERA_ATRASADA_MIN");

const RELOGIO_TEMPOS_MS = 60 * 1000;

// quem está logado: o ✋ "Você está gerando" e as Minhas mandadas
const loginFila = { id: "", email: "" };


async function carregarLoginFila(){

    try{

        const { data } = await supabaseClient.auth.getSession();

        loginFila.id = data?.session?.user?.id || "";

        loginFila.email = data?.session?.user?.email || "";

    }catch(erro){

        console.warn("[fila] Sem o login:", erro?.message || erro);
    }
}


// 40 min, 1 h 20 min, 2 dias
function textoDuracao(ms){

    const minutos = Math.max(0, Math.floor(ms / 60000));

    if(minutos < 1) return "menos de 1 min";

    if(minutos < 60) return `${minutos} min`;

    const horas = Math.floor(minutos / 60);

    if(horas < 24) return minutos % 60 ? `${horas} h ${minutos % 60} min` : `${horas} h`;

    const dias = Math.floor(horas / 24);

    return dias === 1 ? "1 dia" : `${dias} dias`;
}


const minutosDesde = (iso) => (Date.now() - new Date(iso).getTime()) / 60000;


// "há 25 min" ("agora" no primeiro minuto)
function tempoDesde(iso){

    const minutos = minutosDesde(iso);

    if(!Number.isFinite(minutos)) return "";

    return minutos < 1 ? "agora" : `há ${textoDuracao(minutos * 60000)}`;
}


// o texto e a cor de um tempo da tela (elementoTempo)
function atualizarElementoTempo(elemento){

    elemento.textContent = `${elemento.dataset.antes || ""}${tempoDesde(elemento.dataset.desde)}`;

    if(!elemento.dataset.espera) return;

    const minutos = minutosDesde(elemento.dataset.desde);

    elemento.classList.toggle("espera-atrasada", minutos >= ESPERA_ATRASADA_MIN);

    elemento.classList.toggle("espera-atencao", minutos >= ESPERA_ATENCAO_MIN && minutos < ESPERA_ATRASADA_MIN);
}


// "⏳ há 25 min": antes = o que vem antes do tempo; espera = muda de cor com o tempo
function elementoTempo(tag, classe, iso, antes = "", espera = false){

    const elemento = criar(tag, classe);

    elemento.dataset.desde = iso || "";

    elemento.dataset.antes = antes;

    if(espera) elemento.dataset.espera = "1";

    atualizarElementoTempo(elemento);

    return elemento;
}


function atualizarTemposNaTela(){

    document.querySelectorAll("[data-desde]").forEach(atualizarElementoTempo);
}


// a cada minuto, sem redesenhar (o que está sendo digitado fica)
function iniciarRelogioTempos(){

    setInterval(atualizarTemposNaTela, RELOGIO_TEMPOS_MS);
}


// tela preenchida = tem cliente ou algum equipamento
function telaPreenchida(tela){

    return !!tela && (!!tela.nomeCliente || (tela.equipamentos || []).some(item => item.modelo));
}


// 📄 Abrir: a tela que foi mandada (dados.tela) volta para a tela de propostas
function abrirPropostaNaTela(proposta){

    const tela = proposta?.dados?.tela;

    if(!tela){

        mostrarToast("Essa proposta foi mandada antes de dar para abrir: monte de novo na tela de propostas", true);

        return false;
    }

    const atual = lerLocalJSON(CHAVE_CACHE_PROPOSTA);

    const outra =
        telaPreenchida(atual) &&
        JSON.stringify(atual) !== JSON.stringify(tela);

    const quem = atual?.nomeCliente ? `a proposta de ${atual.nomeCliente}` : "outra proposta";

    if(outra && !confirm(`A tela de propostas está com ${quem}. Trocar pela de ${proposta.cliente}?`)) return false;

    gravarLocalJSON(CHAVE_CACHE_PROPOSTA, tela);

    window.location.href = "propostas.html";

    return true;
}
