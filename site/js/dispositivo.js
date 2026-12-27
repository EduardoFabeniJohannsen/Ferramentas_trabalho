// ======================================
// TRAVA DE APARELHOS
// ======================================
// Trava de aparelhos, em toda página menos o login (antes do auth-guard, que já pede a situação do
// aparelho junto com o perfil e chama `conferirDispositivo()` depois de liberar a página). Pergunta
// ao banco (`registrar_dispositivo`, com a chave do supabase-config.js, "Computador · Windows ·
// Chrome" e a cidade pelo IP, `cidadeDoIP` do presenca.js, esperando no máximo 2 s; o IP o banco
// grava sozinho) se o aparelho está liberado: pendente = a página fica escondida e aparece só
// "Aguardando liberação", o código do aparelho e o Sair (não pede nada à pessoa), conferindo de
// novo a cada 15 s; bloqueado = sai do login. Página aberta confere a cada 10 min com a aba à
// vista e ao voltar para ela (se a última conferência foi há 2 min ou mais). Liberado: mostra
// "Aparelho A3F9C2" ao lado da versão (6 letras do sha256 da chave, o mesmo código da lista do
// admin; só em https). Sem a função no banco ou sem internet a página abre
// normal (quem bloqueia os dados é o banco); já na tela de espera, sem internet continua esperando.
// Sem internet nem pergunta ao banco e, sem resposta em 8 s, conta como sem rede (a página não fica
// escondida esperando o login vencido renovar). O aparelho liberado fica lembrado neste navegador,
// por login (`aparelhoLiberado:<usuário>`, 30 dias, renovados a cada resposta liberado): a página
// aparece assim que os scripts dela rodam, sem esperar a cidade nem o banco, e a resposta chega por
// trás (pendente recarrega e cai no aviso; bloqueado sai do login).

const ESPERA_CONFERIR_PENDENTE_MS = 15000;

// com a página aberta e à vista: o admin pode desconectar a qualquer momento (quem segura os dados
// é o banco; aqui é a tela sair). Era de 2 em 2 min, também com a aba escondida: as abas abertas o
// dia todo faziam quase todas as chamadas ao banco (umas 3.500 num dia útil)
const INTERVALO_CONFERIR_DISPOSITIVO_MS = 10 * 60 * 1000;

// ao voltar para a aba, só confere se a última foi há mais que isso (trocar de aba toda hora não
// vira uma chamada a cada troca)
const ESPERA_CONFERIR_AO_VOLTAR_MS = 2 * 60 * 1000;

// de quanto em quanto vê se já está na hora de conferir
const PASSO_CONFERIR_DISPOSITIVO_MS = 60 * 1000;

const TIPOS_DISPOSITIVO = { celular: "Celular", tablet: "Tablet", computador: "Computador" };

let conferenciaDispositivoLigada = false;


// os scripts da página terminaram de carregar (o presenca.js vem depois deste).
// Os scripts são defer: enquanto rodam, o readyState já é "interactive"; quem
// diz que todos rodaram é o DOMContentLoaded (dispara depois do último).
let scriptsDaPaginaProntos = document.readyState === "complete";

document.addEventListener("DOMContentLoaded", () => { scriptsDaPaginaProntos = true; }, { once: true });

function esperarScriptsDaPagina(){

    if(scriptsDaPaginaProntos || document.readyState === "complete") return Promise.resolve();

    return new Promise(pronto =>
        document.addEventListener("DOMContentLoaded", pronto, { once: true })
    );
}


// "Computador · Windows · Chrome" (descreverAparelho vem do presenca.js; a
// página de login não tem: vai o texto do navegador)
function descricaoDoDispositivo(){

    if(typeof descreverAparelho !== "function"){

        return String(navigator.userAgent || "").slice(0, 120);
    }

    const info = descreverAparelho(navigator.userAgent || "", "", navigator.maxTouchPoints || 0);

    return [TIPOS_DISPOSITIVO[info.tipo] || info.tipo, info.aparelho, info.navegador]
        .filter(Boolean)
        .join(" · ");
}


// a cidade só espera um pouco: sem resposta, o aparelho vai sem ela
const ESPERA_CIDADE_DISPOSITIVO_MS = 2000;


// "Itajaí/Santa Catarina" pelo IP (cidadeDoIP do presenca.js, guardada por 6 h).
// O admin vê antes de liberar; o IP o banco grava sozinho.
async function cidadeDoDispositivo(){

    if(typeof cidadeDoIP !== "function") return "";

    try{

        const cidade =
            await Promise.race([
                cidadeDoIP(),
                new Promise(pronto => setTimeout(() => pronto(""), ESPERA_CIDADE_DISPOSITIVO_MS))
            ]);

        return String(cidade || "");

    }catch(erro){

        return "";
    }
}


// servidor sem responder (sinal fraco): depois disso conta como sem rede
const ESPERA_RESPOSTA_DISPOSITIVO_MS = 8000;


// 'liberado', 'pendente', 'bloqueado' ou 'erro' (função não existe, sem rede).
// Quem chama decide o que fazer com 'erro': ao abrir a página, segue normal;
// na tela de espera, continua esperando. Sem internet nem pergunta: com o login
// vencido, o supabase-js ficaria até 30 s tentando renovar e a página escondida.
async function situacaoDoDispositivo(){

    try{

        await esperarScriptsDaPagina();

        if(navigator.onLine === false) return "erro";

        const cidade = await cidadeDoDispositivo();

        const { data, error } =
            await Promise.race([
                supabaseClient.rpc("registrar_dispositivo", {
                    p_chave: CHAVE_DISPOSITIVO,
                    p_aparelho: descricaoDoDispositivo(),
                    p_cidade: cidade
                }),
                new Promise(pronto =>
                    setTimeout(
                        () => pronto({ data: null, error: { message: "sem resposta do servidor" } }),
                        ESPERA_RESPOSTA_DISPOSITIVO_MS
                    )
                )
            ]);

        if(error){

            console.warn("[aparelho] Não deu para conferir o aparelho:", error.message || error);

            return "erro";
        }

        return ["pendente", "bloqueado"].includes(data) ? data : "liberado";

    }catch(erro){

        console.warn("[aparelho] Não deu para conferir o aparelho:", erro);

        return "erro";
    }
}


async function sairPorAparelhoBloqueado(){

    await sairDoSistema(
        "Este aparelho foi desconectado pelo administrador. Fale com ele para liberar de novo."
    );
}


// ======================================
// APARELHO JÁ LIBERADO (lembrado)
// ======================================
// A resposta do banco só sai depois de os scripts da página rodarem, da cidade (até 2 s) e da
// chamada (até 8 s). O aparelho que a última resposta liberou fica lembrado, pelo login e pela
// chave: a página não espera, e a resposta de agora decide por trás. Os dados quem protege é o
// banco (tem_acesso), não esta tela. Carrega antes do helpers.js: o localStorage vai direto.

const CHAVE_APARELHO_LIBERADO = "aparelhoLiberado";

// tanto tempo sem uma resposta liberado (sem abrir o site): volta a esperar a conferência
const VALIDADE_APARELHO_LIBERADO_MS = 30 * 24 * 60 * 60 * 1000;


// o login desta página (lerSessao e usuarioSalvoNoAparelho são do auth-guard.js)
async function usuarioDoAparelho(){

    try{

        const { data } = await lerSessao();

        return data?.session?.user?.id || usuarioSalvoNoAparelho()?.id || "";

    }catch(erro){

        return "";
    }
}


function aparelhoLembradoLiberado(usuario){

    try{

        const salvo =
            usuario && JSON.parse(localStorage.getItem(`${CHAVE_APARELHO_LIBERADO}:${usuario}`) || "null");

        return (
            !!salvo &&
            salvo.chave === CHAVE_DISPOSITIVO &&
            Date.now() - salvo.em < VALIDADE_APARELHO_LIBERADO_MS
        );

    }catch(erro){

        return false;
    }
}


// liberado lembra (ou renova); pendente e bloqueado esquecem; 'erro' (sem resposta) deixa como está
function lembrarSituacaoDoAparelho(usuario, situacao){

    if(!usuario) return;

    try{

        const chave = `${CHAVE_APARELHO_LIBERADO}:${usuario}`;

        if(situacao === "liberado"){

            localStorage.setItem(chave, JSON.stringify({ chave: CHAVE_DISPOSITIVO, em: Date.now() }));

        }else if(situacao === "pendente" || situacao === "bloqueado"){

            localStorage.removeItem(chave);
        }

    }catch(erro){}
}


// ======================================
// CÓDIGO DO APARELHO
// ======================================
// 6 letras do sha256 da chave: o mesmo que o admin vê na lista de aparelhos
// (o banco guarda esse sha256). Mesmo login em dois PCs da mesma rede: o
// admin pergunta "qual código aparece aí?" e sabe qual linha é qual.
// O código não abre nada: a chave em si nunca aparece.

async function codigoDoDispositivo(){

    try{

        // crypto.subtle só existe em https (o site publicado sempre é)
        if(!window.crypto?.subtle) return "";

        const resumo =
            await crypto.subtle.digest("SHA-256", new TextEncoder().encode(CHAVE_DISPOSITIVO));

        return Array.from(new Uint8Array(resumo), byte => byte.toString(16).padStart(2, "0"))
            .join("")
            .slice(0, 6)
            .toUpperCase();

    }catch(erro){

        return "";
    }
}


// no topo, ao lado da versão: "Aparelho A3F9C2"
async function mostrarCodigoNaTopbar(){

    const versao = document.querySelector(".topbar .versao");

    if(!versao || document.querySelector(".codigo-aparelho")) return;

    const codigo = await codigoDoDispositivo();

    if(!codigo) return;

    const marca = document.createElement("span");

    marca.className = "codigo-aparelho";

    marca.title = "Código deste aparelho (o admin vê o mesmo na lista de aparelhos)";

    marca.textContent = `Aparelho ${codigo}`;

    versao.insertAdjacentElement("afterend", marca);
}


// ======================================
// AVISO: AGUARDANDO LIBERAÇÃO
// ======================================
// Só o aviso, o código do aparelho (para o admin saber qual é) e o "Sair"
// (para entrar com outro login). Não pede nada à pessoa.

async function mostrarAvisoPendente(){

    if(document.getElementById("avisoDispositivo")) return;

    const fundo = document.createElement("div");

    fundo.id = "avisoDispositivo";

    fundo.className = "aviso-dispositivo";

    const card = document.createElement("div");

    card.className = "aviso-dispositivo-card";

    const titulo = document.createElement("h2");

    titulo.textContent = "🔒 Aguardando liberação";

    const sair = document.createElement("button");

    sair.type = "button";

    sair.className = "btn-sair-dispositivo";

    sair.textContent = "Sair";

    sair.addEventListener("click", fazerLogout);

    card.appendChild(titulo);

    const codigo = await codigoDoDispositivo();

    if(codigo){

        const linhaCodigo = document.createElement("p");

        linhaCodigo.className = "aviso-dispositivo-codigo";

        linhaCodigo.textContent = `Código deste aparelho: ${codigo}`;

        card.appendChild(linhaCodigo);
    }

    card.appendChild(sair);

    fundo.appendChild(card);

    document.body.appendChild(fundo);

    // a página continua escondida embaixo; quando o admin liberar, ela abre sozinha.
    // 'erro' (internet caiu) não abre: continua esperando a próxima conferência
    setInterval(async () => {

        const situacao = await situacaoDoDispositivo();

        if(situacao === "liberado") window.location.reload();

        if(situacao === "bloqueado") sairPorAparelhoBloqueado();

    }, ESPERA_CONFERIR_PENDENTE_MS);
}


// ======================================
// CONFERIR (chamado pelo auth-guard)
// ======================================

// true = pode mostrar a página. situacaoJaPedida: o auth-guard já pediu a
// situação ao banco junto com o perfil (a página abre mais rápido).
// 'erro' segue normal: quem protege os dados é o banco. Aparelho lembrado
// como liberado: mostra quando os scripts da página rodarem (já com o tema e o
// "Carregando..."), e a resposta do banco chega por trás
async function conferirDispositivo(situacaoJaPedida){

    const pedido = situacaoJaPedida || situacaoDoDispositivo();

    const usuario = await usuarioDoAparelho();

    if(aparelhoLembradoLiberado(usuario)){

        pedido.then(situacao => seguirSituacaoDoAparelho(usuario, situacao));

        await esperarScriptsDaPagina();

        ligarConferenciaDispositivo(usuario);

        mostrarCodigoNaTopbar();

        return true;
    }

    const situacao = await pedido;

    lembrarSituacaoDoAparelho(usuario, situacao);

    if(situacao === "liberado" || situacao === "erro"){

        ligarConferenciaDispositivo(usuario);

        mostrarCodigoNaTopbar();

        return true;
    }

    if(situacao === "bloqueado"){

        await sairPorAparelhoBloqueado();

        return false;
    }

    mostrarAvisoPendente();

    return false;
}


// com a página já à vista: bloqueado sai do login; pendente (o admin voltou o
// aparelho para pendente) recarrega e cai no aviso
function seguirSituacaoDoAparelho(usuario, situacao){

    lembrarSituacaoDoAparelho(usuario, situacao);

    if(situacao === "bloqueado") return sairPorAparelhoBloqueado();

    if(situacao === "pendente") window.location.reload();
}


// página aberta: confere de INTERVALO em INTERVALO com a aba à vista e ao voltar para ela (a
// abertura da página acabou de conferir)
function ligarConferenciaDispositivo(usuario){

    if(conferenciaDispositivoLigada) return;

    conferenciaDispositivoLigada = true;

    let ultimaConferencia = Date.now();

    const conferir = async () => {

        ultimaConferencia = Date.now();

        seguirSituacaoDoAparelho(usuario, await situacaoDoDispositivo());
    };

    const passou = (ms) => Date.now() - ultimaConferencia >= ms;

    // aba escondida não confere: confere ao voltar
    setInterval(() => {

        if(!document.hidden && passou(INTERVALO_CONFERIR_DISPOSITIVO_MS)) conferir();

    }, PASSO_CONFERIR_DISPOSITIVO_MS);

    document.addEventListener("visibilitychange", () => {

        if(document.visibilityState === "visible" && passou(ESPERA_CONFERIR_AO_VOLTAR_MS)) conferir();
    });
}
