// ======================================
// MINHAS ENTREGAS - AVISOS DOS SERVIÇOS
// ======================================
// O 🔔 Ligar os avisos, em cima da lista: com ele, o celular avisa (notificação, mesmo com a tela
// apagada e o site fechado) quando cai um serviço novo para o motorista do login e quando um serviço
// dele muda (o dia, o horário, o carregamento, um local, a máquina ou a observação), é cancelado ou
// passa para outro motorista. O celular pergunta
// se pode só no toque; ligado, o aviso some e, a cada abertura, o celular é guardado de novo sem
// perguntar (o login pode ter mudado nele; a inscrição de outra chave é refeita). O aviso é curto,
// como o da localização: a frase e o Ligar do lado; bloqueado, o Tentar de novo e o Como liberar ›,
// com os passos só do celular dele (iPhone ou Android). No iPhone só funciona com o site na Tela de
// Início (iOS 16.4 ou mais novo): no Safari, o aviso diz para pôr, com os passos no Como pôr ›.
// Só o login de motorista vê (o admin não). Carregar antes de motorista-init.js.
//
// Quem avisa é o banco: o agendamento de hoje em diante que ganha um motorista (o gatilho
// avisar_motorista_servico_novo) e o que muda, é cancelado ou sai do motorista (o gatilho
// avisar_motorista_servico_mudou, que diz o antes; não avisa o contato, os valores, o que o próprio
// motorista fez nem o serviço que já passou ou foi concluído) chamam a Edge Function avisar-motorista,
// que manda para os celulares guardados pela ligar_avisos_motorista (tabela avisos_motorista; o SQL e
// a função ficam fora do repositório). Os avisos do mesmo serviço trocam um pelo outro no celular. O
// sw-avisos.js, na raiz do site e só para a motorista.html, mostra a notificação e abre a página no
// toque (e guarda a cópia da página para abrir sem internet). Sem o SQL, o toque avisa que ainda não
// dá e nada quebra.


// a chave pública dos avisos (VAPID); a privada fica só nos segredos da Edge Function
const CHAVE_PUBLICA_AVISOS = "BJ3Qiv8LAT8ZK05q4GVW4lBKERSkeeqXaBM4u1JKP3QKPP_AevBDVM0yRCwU_ogRQz354q9VJi1l1iuxBhlkEs8";

const FUNCAO_LIGAR_AVISOS = "ligar_avisos_motorista";

// o service worker da Minhas entregas, só para ela: os avisos e a cópia para abrir sem internet
// (registrado a cada abertura: motorista-copia.js; o sw.js da agenda fica com o resto do site)
const SW_AVISOS = "sw-avisos.js";

const ESCOPO_AVISOS = "motorista.html";


// o celular recebe os avisos (guardado no banco)
let avisosLigados = false;

// o 🔔 Ligar foi tocado e ainda não terminou
let ligandoAvisos = false;


// o navegador sabe receber avisos (no iPhone, só o site aberto pela Tela de Início)
function avisosNoNavegador(){

    return !!window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}


function iphoneSemTelaDeInicio(){

    return /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone;
}


// o login é de um motorista (o admin, mesmo no "Ver como", não recebe)
function avisosParaEsteLogin(){

    return !adminNaPaginaMotorista && !!dadosMotorista?.motorista;
}


// o que o aviso mostra: "" (nada), "ligar", "ligando", "bloqueado" ou "iphone" (pôr na Tela de Início)
function situacaoAvisosServico(){

    if(!avisosParaEsteLogin()) return "";

    if(!avisosNoNavegador()) return iphoneSemTelaDeInicio() ? "iphone" : "";

    if(avisosLigados) return "";

    if(ligandoAvisos) return "ligando";

    return Notification.permission === "denied" ? "bloqueado" : "ligar";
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


// o sw-avisos.js registrado e já ativo (o celular só inscreve com ele ativo)
async function registroAvisos(){

    const registro = await navigator.serviceWorker.register(SW_AVISOS, { scope: ESCOPO_AVISOS });

    const instalando = registro.installing || registro.waiting;

    if(registro.active || !instalando) return registro;

    await new Promise((pronto, falhou) => {

        instalando.addEventListener("statechange", () => {

            if(instalando.state === "activated") pronto();

            if(instalando.state === "redundant") falhou(new Error("o sw-avisos.js não instalou"));
        });
    });

    return registro;
}


// pede a permissão (só no toque: perguntar), inscreve o celular e guarda no banco. Devolve "ligado",
// "negado", "sem-motorista" (o login não está ligado a um motorista), "sem-sql", "fora-do-ar" (sem
// internet: o celular fica inscrito e a próxima abertura guarda) ou "recusado" (outro erro do
// banco). Falha do navegador (registrar, inscrever): erro
async function guardarCelularAvisos(perguntar){

    const permissao = perguntar ? await Notification.requestPermission() : Notification.permission;

    if(permissao !== "granted") return "negado";

    const registro = await registroAvisos();

    let inscricao = await registro.pushManager.getSubscription();

    // feita com outra chave (as chaves dos avisos trocaram): não recebe mais; sai e inscreve de novo
    if(inscricao && !mesmaChaveAvisos(inscricao)){

        await inscricao.unsubscribe();

        inscricao = null;
    }

    inscricao = inscricao ||
        await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytesDaChaveAvisos(CHAVE_PUBLICA_AVISOS) });

    const { endpoint, keys } = inscricao.toJSON();

    try{

        const { data, error } =
            await consultarBanco(() =>
                supabaseClient.rpc(FUNCAO_LIGAR_AVISOS, { p_endpoint: endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth }));

        if(!error) return data === false ? "sem-motorista" : "ligado";

        if(faltaFuncaoMotorista(error)) return "sem-sql";

        if(erroDeRede(error)) return "fora-do-ar";

        console.warn("[avisos] O banco recusou:", error);

        return "recusado";

    }catch(erro){

        console.warn("[avisos] Não deu para guardar o celular:", erro);

        return "fora-do-ar";
    }
}


// ao abrir (depois da 1ª carga): já ligado antes, guarda de novo, sem perguntar
async function prepararAvisosMotorista(){

    if(avisosParaEsteLogin() && avisosNoNavegador() && Notification.permission === "granted"){

        try{

            avisosLigados = ["ligado", "fora-do-ar"].includes(await guardarCelularAvisos(false));

        }catch(erro){

            // o celular não inscreveu sem o toque: o 🔔 Ligar aparece
            console.warn("[avisos] Não deu para inscrever o celular:", erro);
        }
    }

    desenharAvisosServico();
}


const TEXTOS_LIGAR_AVISOS = {
    "sem-motorista": "Este login não está ligado a um motorista: fale com o escritório",
    "sem-sql": "Os avisos ainda não estão prontos no sistema: fale com o escritório",
    "fora-do-ar": "Não deu para ligar os avisos: confira a internet e tente de novo",
    "recusado": "O sistema recusou os avisos: fale com o escritório"
};


// tocou no 🔔 Ligar (ou no Tentar de novo): o celular pergunta se pode
async function ligarAvisosMotorista(){

    if(ligandoAvisos) return;

    ligandoAvisos = true;

    desenharAvisosServico();

    try{

        const resultado = await guardarCelularAvisos(true);

        avisosLigados = resultado === "ligado";

        if(avisosLigados) mostrarToast("🔔 Avisos ligados: o celular avisa do serviço novo, do que mudar e do cancelado");

        if(TEXTOS_LIGAR_AVISOS[resultado]) mostrarToast(TEXTOS_LIGAR_AVISOS[resultado], true);

    }catch(erro){

        console.warn("[avisos] Não deu para ligar os avisos:", erro);

        mostrarToast("Não deu para ligar os avisos neste celular: tente de novo", true);

    }finally{

        ligandoAvisos = false;

        desenharAvisosServico();
    }
}


// como liberar em cada celular (a permissão negada não volta a perguntar sozinha)
const COMO_LIBERAR_AVISOS = [
    ["iPhone", "Ajustes › Notificações › Entregas › Permitir Notificações."],
    ["Android", "no Chrome, toque no cadeado (à esquerda do endereço) › Permissões › Notificações › Permitir."]
];


function desenharAvisosServico(){

    const aviso = $("avisoServicos");

    if(!aviso) return;

    const situacao = situacaoAvisosServico();

    aviso.hidden = !situacao;

    aviso.dataset.situacao = situacao;

    if(!situacao) return aviso.replaceChildren();

    // curto, como o da localização (avisoComoLiberar, motorista-localizacao.js): os passos no "Como pôr ›"
    if(situacao === "iphone"){

        return aviso.replaceChildren(...avisoComoLiberar("tela-de-inicio", "🔔 Para o celular avisar dos serviços novos e das mudanças, ponha o site na Tela de Início.", [
            ["", "No Safari, toque em Compartilhar (o quadrado com a seta ⬆️) › Adicionar à Tela de Início. Depois, abra pelo ícone novo e entre com o seu usuário."]
        ], null, "Como pôr"));
    }

    if(situacao === "ligando"){

        return aviso.replaceChildren(criar("p", "", "🔔 Ligando os avisos... Se o celular perguntar, toque em Permitir."));
    }

    const botao = criar("button", "btn-ligar-avisos", situacao === "ligar" ? "Ligar" : "🔄 Tentar de novo");

    botao.type = "button";

    if(situacao === "ligar") botao.setAttribute("aria-label", "Ligar os avisos");

    botao.addEventListener("click", () => ligarAvisosMotorista());

    if(situacao === "ligar"){

        return aviso.replaceChildren(linhaAvisoMotorista("🔔 Ligue os avisos de serviço novo e de mudança: chegam mesmo com a tela apagada.", botao));
    }

    aviso.replaceChildren(...avisoComoLiberar("avisos", "🔔 Os avisos estão bloqueados: o celular não avisa dos serviços novos nem das mudanças.", COMO_LIBERAR_AVISOS, botao));
}
