// ======================================
// O QUE FICA NO APARELHO E O QUE O SAIR APAGA
// ======================================
// O banco do aparelho (IndexedDB "agendaOffline"; sem ele, o localStorage), onde a agenda guarda as cópias para usar sem internet e a fila do que foi feito sem internet (agenda-offline-dados.js e agenda-offline-fila.js), e a Minhas entregas, as dela (motorista-copia.js), e a limpeza do Sair em qualquer página (fazerLogout, auth-guard.js): a fila de quem sai (antes, com alteração que ainda não subiu, pergunta: confirmarFilaAoSair), as cópias da agenda e da Minhas entregas de todos os logins deste aparelho e, do localStorage, o que veio do banco e o que foi digitado e não salvo (DADOS_APAGADOS_AO_SAIR; com rascunho, a pergunta do Sair avisa: avisoRascunhosAoSair); e o 🔔 aviso de aparelho novo do Admin sai deste navegador (a inscrição do sw-admin.js: tirarAvisosAdminAoSair). Ficam as escolhas de tela, a chave do aparelho (supabase-config.js) e a assinatura e as fotos do motorista que ainda não subiram (sobem no próximo login dele: motorista-pendentes.js e motorista-fotos-salvas.js). Carrega antes do auth-guard.js.
//
// A fila dos outros logins fica: é o que eles fizeram sem internet e ainda não subiu (sobe quando
// eles entrarem de novo neste aparelho). As cópias, não: voltam na próxima carga com internet.

const BANCO_LOCAL_NOME = "agendaOffline";

const BANCO_LOCAL_TABELA = "dados";

// o começo da chave das cópias: copia-<nome>:<usuário> (agenda-offline-dados.js e motorista-copia.js)
const PREFIXO_COPIA_APARELHO = "copia-";

// as chaves do localStorage que o Sair apaga, com o nome da constante do arquivo que usa (o
// teste-sair-limpa.js confere): o que veio do banco e o que foi digitado e não salvo. Cópia nova
// de dado do banco no navegador entra aqui
const DADOS_APAGADOS_AO_SAIR = [
    // o perfil do login (CHAVE_PERFIL_CACHE, auth-guard.js)
    "authPerfil",
    // as tabelas de preços e de fretes (CHAVE_CACHE_TABELA_PRECOS e _FRETES, propostas-tabelas-precos.js)
    "cacheTabelaPrecos",
    "cacheTabelaFretes",
    // as regras comerciais das Propostas e da WEG (CHAVE_COPIA_REGRAS_COMERCIAIS, regras-comerciais.js)
    "cacheRegrasComerciais",
    // onde fica o local de cada cliente no 🗺️ Mapa (CHAVE_MAPA_LOCAIS, mapa-locais.js)
    "agendaMapaLocais",
    // o que foi digitado e não salvo: na agenda (CHAVE_AGENDA_RASCUNHOS, agenda-config.js), na
    // proposta (CHAVE_CACHE_PROPOSTA, fila-propostas.js) e na WEG (CHAVE_CACHE_WEG, weg-cache.js)
    "agendaRascunhos",
    "propostaCache",
    "wegCache"
];

// dos de cima, os rascunhos: a pergunta do Sair avisa que eles saem
const RASCUNHOS_APAGADOS_AO_SAIR = ["agendaRascunhos", "propostaCache", "wegCache"];

// o navegador que não responde ao tirar a inscrição do aviso do admin não segura o Sair
const ESPERA_TIRAR_AVISOS_MS = 2000;

let promessaBancoLocal = null;

// true depois que o Sair começou a limpar: a carga que chegar depois (já estava a caminho) não
// guarda a cópia de novo (guardarCopiaOffline, agenda-offline-dados.js)
let aparelhoLimpo = false;


// ======================================
// GUARDAR E LER NO APARELHO
// ======================================

// null = sem IndexedDB (aí vai pelo localStorage)
function abrirBancoLocal(){

    if(!promessaBancoLocal){

        promessaBancoLocal = new Promise(resolve => {

            try{

                const pedido = indexedDB.open(BANCO_LOCAL_NOME, 1);

                pedido.onupgradeneeded = () =>
                    pedido.result.createObjectStore(BANCO_LOCAL_TABELA);

                pedido.onsuccess = () => {

                    // outra aba atualizou o banco: solta esta conexão
                    pedido.result.onversionchange = () => pedido.result.close();

                    resolve(pedido.result);
                };

                pedido.onerror = () => resolve(null);

                pedido.onblocked = () => resolve(null);

            }catch(erro){

                resolve(null);
            }
        });
    }

    return promessaBancoLocal;
}


async function lerNoAparelho(chave){

    const banco = await abrirBancoLocal();

    if(!banco){

        try{

            return JSON.parse(localStorage.getItem(`${BANCO_LOCAL_NOME}:${chave}`) || "null");

        }catch(erro){

            return null;
        }
    }

    return new Promise(resolve => {

        try{

            const pedido =
                banco
                    .transaction(BANCO_LOCAL_TABELA)
                    .objectStore(BANCO_LOCAL_TABELA)
                    .get(chave);

            pedido.onsuccess = () => resolve(pedido.result ?? null);

            pedido.onerror = () => resolve(null);

        }catch(erro){

            resolve(null);
        }
    });
}


// o que muda o banco do aparelho, numa transação: true = ficou gravado
function mudarBancoLocal(banco, mudar){

    return new Promise(resolve => {

        try{

            const transacao = banco.transaction(BANCO_LOCAL_TABELA, "readwrite");

            mudar(transacao.objectStore(BANCO_LOCAL_TABELA));

            transacao.oncomplete = () => resolve(true);

            transacao.onerror = () => resolve(false);

            transacao.onabort = () => resolve(false);

        }catch(erro){

            resolve(false);
        }
    });
}


// valor null apaga. true = ficou gravado
async function gravarNoAparelho(chave, valor){

    const banco = await abrirBancoLocal();

    if(!banco){

        try{

            if(valor === null){

                localStorage.removeItem(`${BANCO_LOCAL_NOME}:${chave}`);

            }else{

                localStorage.setItem(`${BANCO_LOCAL_NOME}:${chave}`, JSON.stringify(valor));
            }

            return true;

        }catch(erro){

            return false;
        }
    }

    return mudarBancoLocal(banco, tabela => (valor === null ? tabela.delete(chave) : tabela.put(valor, chave)));
}


// apaga tudo o que começa com o prefixo (no IndexedDB, o intervalo de chaves de uma vez)
async function apagarNoAparelhoPorPrefixo(prefixo){

    const banco = await abrirBancoLocal();

    if(!banco){

        try{

            Object.keys(localStorage)
                .filter(chave => chave.startsWith(`${BANCO_LOCAL_NOME}:${prefixo}`))
                .forEach(chave => localStorage.removeItem(chave));

            return true;

        }catch(erro){

            return false;
        }
    }

    // "\uffff" vem depois de qualquer letra: o intervalo pega todas as chaves com o prefixo
    return mudarBancoLocal(banco, tabela => tabela.delete(IDBKeyRange.bound(prefixo, `${prefixo}\uffff`)));
}


// a fila do que foi feito sem internet de um login (agenda-offline-fila.js)
function chaveFilaDoUsuario(usuario){

    return `fila:${usuario}`;
}


// ======================================
// O SAIR
// ======================================

// o que o Sair junta à pergunta: há rascunho, e ele sai do aparelho
function avisoRascunhosAoSair(){

    const temRascunho = RASCUNHOS_APAGADOS_AO_SAIR.some(chave => {

        try{

            const salvo = localStorage.getItem(chave);

            return !!salvo && salvo !== "{}" && salvo !== "null";

        }catch(erro){

            return false;
        }
    });

    return temRascunho ? "O que foi digitado e não salvo (na agenda ou nas propostas) sai deste aparelho." : "";
}


// com alteração da agenda feita sem internet que ainda não subiu, pergunta de novo: se sair, ela
// se perde. false = não sai
async function confirmarFilaAoSair(usuario){

    if(!usuario) return true;

    const fila = await lerNoAparelho(chaveFilaDoUsuario(usuario));

    const quantas = Array.isArray(fila?.itens) ? fila.itens.length : 0;

    return !quantas || confirm(`Tem ${quantas} alteração(ões) da agenda feita(s) sem internet que ainda não subiram. Se sair agora, elas se perdem.\n\nSair mesmo assim?`);
}


// o 🔔 aviso de aparelho novo do Admin (admin-avisos.js) sai deste navegador: quem entrar depois
// nele não recebe. Só a inscrição do sw-admin.js (a do escopo admin.html; a do motorista fica). O
// banco apaga a inscrição no próximo aviso (o serviço de notificações diz que ela não existe mais)
async function tirarAvisosAdminAoSair(){

    try{

        const registro = await navigator.serviceWorker?.getRegistration("admin.html");

        if(!registro?.scope?.endsWith("/admin.html")) return;

        const inscricao = await registro.pushManager?.getSubscription();

        if(inscricao) await Promise.race([inscricao.unsubscribe(), new Promise(pronto => setTimeout(pronto, ESPERA_TIRAR_AVISOS_MS))]);

    }catch(erro){

        console.warn("[aparelho] Não deu para tirar o aviso do admin deste navegador:", erro?.message || erro);
    }
}


// o próximo login neste aparelho não vê nada de quem saiu
async function limparAparelhoAoSair(usuario){

    aparelhoLimpo = true;

    if(usuario) await gravarNoAparelho(chaveFilaDoUsuario(usuario), null);

    await apagarNoAparelhoPorPrefixo(PREFIXO_COPIA_APARELHO);

    await tirarAvisosAdminAoSair();

    DADOS_APAGADOS_AO_SAIR.forEach(chave => {

        try{

            localStorage.removeItem(chave);

        }catch(erro){

            console.warn(`[aparelho] Não deu para apagar ${chave}:`, erro?.message || erro);
        }
    });
}
