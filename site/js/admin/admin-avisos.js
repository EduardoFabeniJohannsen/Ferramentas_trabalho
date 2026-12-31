// ======================================
// ADMIN - AVISO DE APARELHO NOVO
// ======================================
// O 🔔 do 📱 Aparelhos: ligado, este navegador avisa (notificação, mesmo com o site fechado) quando
// um aparelho novo fica aguardando liberação, com o login, o aparelho, a cidade e quantos aguardam ao
// todo; o toque abre o Admin no 📱 Aparelhos. Cada admin liga no navegador dele (o computador ou o
// celular), e o navegador só pergunta se pode no clique. Ligado, a linha diz isso e tem o Desligar;
// bloqueado, diz como liberar; no iPhone, só com o site na Tela de Início. A cada abertura, o
// navegador já inscrito é guardado de novo sem perguntar (o login pode ter mudado nele). O Sair tira
// a inscrição deste navegador (dados-no-aparelho.js): quem entrar depois nele não recebe.
//
// Quem avisa é o banco: o aparelho novo que fica aguardando com a trava ligada (o gatilho
// avisar_admin_aparelho_novo, na tabela dispositivos) chama a Edge Function avisar-motorista, que
// manda para os navegadores guardados pela ligar_avisos_admin (tabela avisos_admin) dos logins que
// ainda são admin. Os avisos trocam um pelo outro (fica o mais novo, com quantos aguardam). O
// sw-admin.js, só para a admin.html, mostra a notificação; com o Admin aberto, o toque traz a aba
// para a frente, e ela abre o 📱 Aparelhos e lê a lista de novo (abrirAvisoAdmin). Sem o SQL, o
// clique avisa que ainda não dá e nada quebra. A chave, o registro e a inscrição são os mesmos dos
// avisos do motorista (avisos-push.js).


const SW_AVISOS_ADMIN = "sw-admin.js";

const ESCOPO_AVISOS_ADMIN = "admin.html";

// este navegador recebe o aviso (guardado no banco)
let avisosAdminLigados = false;

// "ligando" ou "desligando" até o clique terminar; "" parado
let mexendoAvisosAdmin = "";


// o que a linha mostra: "" (nada), "iphone", "ligar", "ligando", "desligando", "ligado" ou "bloqueado"
function situacaoAvisosAdmin(){

    if(!avisosNoNavegador()) return iphoneSemTelaDeInicio() ? "iphone" : "";

    if(mexendoAvisosAdmin) return mexendoAvisosAdmin;

    if(avisosAdminLigados) return "ligado";

    return Notification.permission === "denied" ? "bloqueado" : "ligar";
}


// o sw-admin.js que já existe neste navegador (sem registrar: quem nunca ligou não ganha um). O
// navegador devolve o do escopo mais perto da admin.html: o sw.js da agenda (o site todo) não conta
async function registroAvisosAdminExistente(){

    const registro = await navigator.serviceWorker.getRegistration(ESCOPO_AVISOS_ADMIN);

    return registro?.scope?.endsWith("/" + ESCOPO_AVISOS_ADMIN) ? registro : null;
}


// guarda a inscrição no banco. Devolve "ligado", "sem-sql", "fora-do-ar" (o navegador fica inscrito
// e a próxima abertura guarda) ou "recusado" (outro erro do banco)
async function guardarAvisosAdmin(inscricao){

    const { endpoint, keys } = inscricao.toJSON();

    try{

        const { error } =
            await consultarBanco(() =>
                supabaseClient.rpc("ligar_avisos_admin", { p_endpoint: endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth }));

        if(!error) return "ligado";

        if(faltaFuncaoAvisos(error)) return "sem-sql";

        if(erroDeRede(error)) return "fora-do-ar";

        console.warn("[avisos] O banco recusou:", error);

        return "recusado";

    }catch(erro){

        console.warn("[avisos] Não deu para guardar o navegador:", erro);

        return "fora-do-ar";
    }
}


// ao abrir: o navegador já inscrito (com a chave de agora) é guardado de novo, sem perguntar
async function prepararAvisosAdmin(){

    if(avisosNoNavegador() && Notification.permission === "granted"){

        try{

            const registro = await registroAvisosAdminExistente();

            const inscricao = registro && await registro.pushManager.getSubscription();

            if(inscricao && mesmaChaveAvisos(inscricao)){

                avisosAdminLigados = ["ligado", "fora-do-ar"].includes(await guardarAvisosAdmin(inscricao));
            }

        }catch(erro){

            console.warn("[avisos] Não deu para conferir o aviso deste navegador:", erro);
        }
    }

    desenharAvisosAdmin();
}


const TEXTOS_AVISOS_ADMIN = {
    "sem-sql": "O aviso de aparelho novo ainda não está pronto no banco (falta o SQL)",
    "fora-do-ar": "Não deu para ligar o aviso: confira a internet e tente de novo",
    "recusado": "O banco recusou o aviso: só o login de admin recebe"
};


// o 🔔 Ligar (ou o Tentar de novo): o navegador pergunta se pode, inscreve e guarda no banco
async function ligarAvisosAdmin(){

    if(mexendoAvisosAdmin) return;

    mexendoAvisosAdmin = "ligando";

    desenharAvisosAdmin();

    try{

        if(await Notification.requestPermission() !== "granted") return;

        const registro = await registroAvisosAtivo(SW_AVISOS_ADMIN, ESCOPO_AVISOS_ADMIN);

        const resultado = await guardarAvisosAdmin(await inscricaoAvisos(registro));

        avisosAdminLigados = resultado === "ligado";

        if(avisosAdminLigados) mostrarToast("🔔 Aviso ligado: este navegador avisa quando um aparelho novo ficar aguardando");

        if(TEXTOS_AVISOS_ADMIN[resultado]) mostrarToast(TEXTOS_AVISOS_ADMIN[resultado], true);

    }catch(erro){

        console.warn("[avisos] Não deu para ligar o aviso:", erro);

        mostrarToast("Não deu para ligar o aviso neste navegador: tente de novo", true);

    }finally{

        mexendoAvisosAdmin = "";

        desenharAvisosAdmin();
    }
}


// o 🔕 Desligar: o navegador sai da inscrição e o banco apaga (sem o SQL ou sem internet, sai só do
// navegador: o banco apaga no próximo aviso, que o serviço de notificações recusa)
async function desligarAvisosAdmin(){

    if(mexendoAvisosAdmin) return;

    mexendoAvisosAdmin = "desligando";

    desenharAvisosAdmin();

    try{

        const registro = await registroAvisosAdminExistente();

        const inscricao = registro && await registro.pushManager.getSubscription();

        if(inscricao){

            const { endpoint } = inscricao.toJSON();

            await inscricao.unsubscribe();

            const { error } =
                await consultarBanco(() => supabaseClient.rpc("desligar_avisos_admin", { p_endpoint: endpoint }))
                    .catch(erro => ({ error: erro }));

            if(error) console.warn("[avisos] O banco não apagou o navegador (apaga no próximo aviso):", error);
        }

        avisosAdminLigados = false;

        mostrarToast("🔕 Aviso desligado neste navegador");

    }catch(erro){

        console.warn("[avisos] Não deu para desligar o aviso:", erro);

        mostrarToast("Não deu para desligar o aviso: tente de novo", true);

    }finally{

        mexendoAvisosAdmin = "";

        desenharAvisosAdmin();
    }
}


const FRASES_AVISOS_ADMIN = {
    iphone: "🔔 No iPhone, o aviso de aparelho novo só chega com o site na Tela de Início (no Safari: Compartilhar › Adicionar à Tela de Início).",
    ligar: "🔔 Ligue o aviso de aparelho novo: este navegador avisa quando alguém ficar aguardando liberação, mesmo com o site fechado.",
    ligando: "🔔 Ligando o aviso... Se o navegador perguntar, clique em Permitir.",
    desligando: "🔕 Desligando o aviso...",
    ligado: "🔔 Este navegador avisa quando um aparelho novo fica aguardando liberação.",
    bloqueado: "🔔 As notificações deste site estão bloqueadas neste navegador: libere no cadeado (à esquerda do endereço) › Notificações e clique em Tentar de novo."
};

const BOTOES_AVISOS_ADMIN = {
    ligar: ["Ligar", () => ligarAvisosAdmin()],
    ligado: ["🔕 Desligar", () => desligarAvisosAdmin()],
    bloqueado: ["🔄 Tentar de novo", () => ligarAvisosAdmin()]
};


function desenharAvisosAdmin(){

    const caixa = $("avisosAdmin");

    if(!caixa) return;

    const situacao = situacaoAvisosAdmin();

    caixa.hidden = !situacao;

    caixa.dataset.situacao = situacao;

    if(!situacao) return caixa.replaceChildren();

    const partes = [criar("span", "", FRASES_AVISOS_ADMIN[situacao])];

    if(BOTOES_AVISOS_ADMIN[situacao]){

        const [rotulo, acao] = BOTOES_AVISOS_ADMIN[situacao];

        const botao = criar("button", "btn-avisos-admin", rotulo);

        botao.type = "button";

        botao.addEventListener("click", acao);

        partes.push(botao);
    }

    caixa.replaceChildren(...partes);
}


// o toque na notificação com o Admin já aberto (sw-notificacoes.js): abre a aba do endereço
// (#aparelhos) e, no 📱 Aparelhos, lê a lista de novo
function abrirAvisoAdmin(evento){

    const aba = abaAdminDoEndereco(evento?.data?.aviso);

    if(!aba) return;

    abrirAbaAdmin(aba);

    if(aba === "aparelhos") carregarAparelhos();
}
