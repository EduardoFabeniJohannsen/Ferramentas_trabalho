// ======================================
// AGENDA - SEM INTERNET: O QUE FICA NO CELULAR
// ======================================
// Guarda no próprio aparelho (no banco do aparelho, dados-no-aparelho.js) a última carga boa da agenda, dos motoristas, das transportadoras, dos clientes e do 📇 cadastro dos clientes, uma cópia por usuário (o Sair, em qualquer página, apaga todas). Sem internet (ou sem resposta do servidor em TEMPO_LIMITE_CARGA_MS, banco.js) a agenda mostra essa cópia (lerComCopia: lê do banco, guarda a cópia e, sem rede, devolve a guardada). Também registra o sw.js (a página abre sem internet). A fila do que foi feito sem internet fica em agenda-offline-fila.js; o tempo limite das consultas (comTempoLimite) e se um erro foi falta de rede (erroDeRede), no banco.js. Carregar antes de agenda-init.js.

const TEMPO_LIMITE_GRAVAR_MS = configuracao("TEMPO_LIMITE_GRAVAR_MS");

// hora (ms) da cópia que está na tela (0 = a lista veio do servidor)
let agendaDaCopiaEm = 0;


// ======================================
// CÓPIA DA ÚLTIMA CARGA (por usuário)
// ======================================
// nome: "agenda", "motoristas", "transportadoras", "clientes" ou "cadastro-clientes" (o 📇
// cadastro, agenda-clientes-cadastro.js); valor = as linhas do jeito que o banco devolveu. O Sair
// apaga toda chave que começa com PREFIXO_COPIA_APARELHO (dados-no-aparelho.js): cópia nova não
// precisa entrar em lista nenhuma

function chaveCopiaOffline(nome){

    return `${PREFIXO_COPIA_APARELHO}${nome}:${usuarioAgenda}`;
}


// depois do Sair (aparelhoLimpo, dados-no-aparelho.js), não guarda mais
function guardarCopiaOffline(nome, valor){

    if(!usuarioAgenda || aparelhoLimpo) return Promise.resolve(false);

    return gravarNoAparelho(chaveCopiaOffline(nome), { em: Date.now(), valor: valor });
}


// { em, valor } ou null
async function lerCopiaOffline(nome){

    if(!usuarioAgenda) return null;

    const copia = await lerNoAparelho(chaveCopiaOffline(nome));

    return (copia && Array.isArray(copia.valor)) ? copia : null;
}


// lê do banco e guarda a cópia (nome); sem internet ou sem resposta (erroDeRede), a cópia guardada.
// ler() devolve a promessa das linhas e joga o erro. { linhas, copiaEm: 0 } do banco ou { linhas,
// copiaEm: a hora da cópia }; outro erro, ou sem cópia, é jogado (throw)
async function lerComCopia(nome, ler){

    try{

        const linhas = await ler();

        guardarCopiaOffline(nome, linhas);

        return { linhas, copiaEm: 0 };

    }catch(erro){

        const copia = erroDeRede(erro) ? await lerCopiaOffline(nome) : null;

        if(!copia) throw erro;

        return { linhas: copia.valor, copiaEm: copia.em };
    }
}


// código único do agendamento criado neste aparelho (vai na coluna id_local):
// mandar de novo não grava duas vezes
function novoIdLocal(){

    try{

        if(crypto.randomUUID) return crypto.randomUUID();

        return Array.from(crypto.getRandomValues(new Uint8Array(16)))
            .map(byte => byte.toString(16).padStart(2, "0"))
            .join("");

    }catch(erro){

        return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
    }
}


// ======================================
// LOGIN SALVO E SERVICE WORKER
// ======================================

// sem internet o login vencido não renova e o getSession volta vazio: o id
// continua no login guardado pelo Supabase ("sb-...-auth-token")
function usuarioDoLoginSalvo(){

    try{

        const chave =
            Object.keys(localStorage).find(nome =>
                nome.startsWith("sb-") && nome.endsWith("-auth-token")
            );

        if(!chave) return "";

        return JSON.parse(localStorage.getItem(chave) || "null")?.user?.id || "";

    }catch(erro){

        return "";
    }
}


// a página passa a abrir sem internet (sw.js). Só em https (ou no próprio computador)
function registrarSiteOffline(){

    try{

        if(!window.isSecureContext || !("serviceWorker" in navigator)) return;

        navigator.serviceWorker
            .register("sw.js")
            .catch(erro => console.warn("[offline] Não deu para preparar o site sem internet:", erro?.message || erro));

        // pede para o navegador não apagar a cópia quando faltar espaço
        navigator.storage?.persist?.().catch(() => {});

    }catch(erro){

        console.warn("[offline] Não deu para preparar o site sem internet:", erro?.message || erro);
    }
}
