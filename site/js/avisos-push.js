// ======================================
// AVISOS NO NAVEGADOR (COMUM)
// ======================================
// O que os dois 🔔 avisos do site usam para o navegador receber a notificação mesmo com o site
// fechado: o da Minhas entregas (o serviço novo do motorista: motorista-avisos.js, com o
// sw-avisos.js) e o do Admin (o aparelho novo aguardando liberação: admin-avisos.js, com o
// sw-admin.js). Diz se o navegador sabe receber (no iPhone, só o site aberto pela Tela de Início),
// registra o service worker de cada página (cada um só para a página dele, o escopo) e espera ele
// ativar, e inscreve o navegador com a chave pública dos avisos (VAPID; a privada fica só nos
// segredos da Edge Function avisar-motorista): a inscrição feita com outra chave sai e é refeita.
// Carregar antes de motorista-avisos.js e de admin-avisos.js.


// a chave pública dos avisos (VAPID); a privada fica só nos segredos da Edge Function
const CHAVE_PUBLICA_AVISOS = "BJ3Qiv8LAT8ZK05q4GVW4lBKERSkeeqXaBM4u1JKP3QKPP_AevBDVM0yRCwU_ogRQz354q9VJi1l1iuxBhlkEs8";


// o navegador sabe receber avisos (no iPhone, só o site aberto pela Tela de Início)
function avisosNoNavegador(){

    return !!window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}


function iphoneSemTelaDeInicio(){

    return /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone;
}


// "BJ3Q..." (base64url) -> os bytes da chave
function bytesDaChaveAvisos(chave){

    const base = chave.replace(/-/g, "+").replace(/_/g, "/");

    return Uint8Array.from(atob(base + "===".slice((base.length + 3) % 4)), letra => letra.charCodeAt(0));
}


// a inscrição é da chave de agora (o navegador que não diz a chave conta como sim)
function mesmaChaveAvisos(inscricao){

    const chave = inscricao.options?.applicationServerKey;

    if(!chave) return true;

    const atual = new Uint8Array(chave);

    const esperada = bytesDaChaveAvisos(CHAVE_PUBLICA_AVISOS);

    return atual.length === esperada.length && atual.every((byte, posicao) => byte === esperada[posicao]);
}


// o service worker registrado só para a página (o escopo) e já ativo: o navegador só inscreve com
// ele ativo
async function registroAvisosAtivo(arquivo, escopo){

    const registro = await navigator.serviceWorker.register(arquivo, { scope: escopo });

    const instalando = registro.installing || registro.waiting;

    if(registro.active || !instalando) return registro;

    await new Promise((pronto, falhou) => {

        instalando.addEventListener("statechange", () => {

            if(instalando.state === "activated") pronto();

            if(instalando.state === "redundant") falhou(new Error(`o ${arquivo} não instalou`));
        });
    });

    return registro;
}


// a inscrição do navegador neste service worker, com a chave de agora: a de outra chave (as chaves
// dos avisos trocaram) não recebe mais; sai e inscreve de novo
async function inscricaoAvisos(registro){

    let inscricao = await registro.pushManager.getSubscription();

    if(inscricao && !mesmaChaveAvisos(inscricao)){

        await inscricao.unsubscribe();

        inscricao = null;
    }

    return inscricao ||
        registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytesDaChaveAvisos(CHAVE_PUBLICA_AVISOS) });
}


// a função dos avisos ainda não existe no banco (o SQL não rodou)
function faltaFuncaoAvisos(erro){

    return ["PGRST202", "42883"].includes(erro?.code) || /could not find the function/i.test(String(erro?.message || ""));
}
