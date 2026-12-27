// ======================================
// BANCO: LER DO SUPABASE
// ======================================
// O jeito comum de ler do Supabase, em toda página menos o login: tempo limite em cada consulta
// (comTempoLimite: sem resposta em TEMPO_LIMITE_CARGA_MS vira erro de rede, em vez de esperar para
// sempre), nova tentativa quando a falha é passageira (consultarBanco: mais duas, depois de 1 s e de
// 3 s; erro do banco, como permissão ou coluna que falta, não tenta de novo) e a tabela inteira de
// 1000 em 1000 (lerTodasAsLinhas). erroDeRede diz se a falha foi falta de internet. Carregar logo
// depois do helpers.js.
//
// Sem internet (navigator.onLine false) nem tenta: o login vencido ficaria até 30 s tentando
// renovar (supabase-js) antes de falhar. A agenda lê sem tentar de novo (tentar: false): sem
// resposta, ela mostra logo a cópia do aparelho, e a recarga ao vivo tenta depois.

// sinal fraco: depois disso a consulta vira erro de rede (ela continua, mas a tela não espera)
const TEMPO_LIMITE_CARGA_MS = 20000;

// falha passageira: espera e tenta de novo, uma vez para cada espera
const ESPERAS_TENTAR_DE_NOVO_MS = [1000, 3000];

// o Supabase devolve no máximo 1000 linhas por consulta (o resto some sem erro)
const LINHAS_POR_PAGINA = 1000;

// trava contra laço sem fim
const LIMITE_LINHAS_PADRAO = 100000;

// o servidor do Supabase fora do ar por um instante (Bad Gateway, Service Unavailable, Gateway
// Timeout): passageira, como a falta de rede
const STATUS_TENTAR_DE_NOVO = [502, 503, 504];


// a falha foi falta de internet (ou servidor sem responder)? Aí vale a cópia e a
// fila; outros erros (permissão, banco desatualizado) aparecem como sempre
function erroDeRede(erro){

    if(navigator.onLine === false) return true;

    if(erro?.semResposta) return true;

    const texto = String(erro?.message || erro || "");

    // o supabase-js devolve "TypeError: Failed to fetch" (Safari: "Load failed")
    return /failed to fetch|networkerror|network request|load failed|fetch failed|^(typeerror|aborterror|fetcherror):/i.test(texto);
}


// a consulta, ou o erro "sem resposta" depois de ms. Sem internet nem tenta: o
// login vencido ficaria até 30 s tentando renovar (supabase-js) antes de falhar
function comTempoLimite(consulta, ms){

    if(navigator.onLine === false){

        return Promise.reject(Object.assign(new Error("Sem internet"), { semResposta: true }));
    }

    const original = Promise.resolve(consulta);

    // perdeu a corrida: o resultado (ou erro) tardio não vira erro solto
    original.catch(() => {});

    let timer = null;

    const limite =
        new Promise((resolve, rejeitar) => {

            timer = setTimeout(
                () => rejeitar(Object.assign(new Error("Sem resposta do servidor"), { semResposta: true })),
                ms
            );
        });

    return Promise.race([original, limite])
        .finally(() => clearTimeout(timer));
}


function esperarParaTentarDeNovo(ms){

    return new Promise(resolve => setTimeout(resolve, ms));
}


// { data, error } com falha de rede ou o servidor fora do ar por um instante
function respostaPassageira(resposta){

    return !!resposta?.error && (erroDeRede(resposta.error) || STATUS_TENTAR_DE_NOVO.includes(resposta.status));
}


// a consulta que criarConsulta() monta (de novo a cada tentativa), com o tempo limite
// (opcoes.tempoLimite; padrão TEMPO_LIMITE_CARGA_MS). Falha passageira: tenta de novo depois de
// cada espera de ESPERAS_TENTAR_DE_NOVO_MS (opcoes.tentar false: uma vez só). Devolve o
// { data, error } do supabase-js; sem resposta na última vez, o erro é jogado (throw)
async function consultarBanco(criarConsulta, opcoes = {}){

    const esperas = opcoes.tentar === false ? [] : ESPERAS_TENTAR_DE_NOVO_MS;

    for(let vez = 0; ; vez++){

        const resultado =
            await comTempoLimite(criarConsulta(), opcoes.tempoLimite || TEMPO_LIMITE_CARGA_MS)
                .then(resposta => ({ resposta }), erro => ({ erro }));

        const passageira =
            resultado.erro ? erroDeRede(resultado.erro) : respostaPassageira(resultado.resposta);

        if(!passageira || vez >= esperas.length || navigator.onLine === false){

            if(resultado.erro) throw resultado.erro;

            return resultado.resposta;
        }

        await esperarParaTentarDeNovo(esperas[vez]);
    }
}


// a tabela inteira, de 1000 em 1000. criarConsulta() monta a consulta de novo a cada página (from,
// select, filtros e uma ordem sem empate, como o id: sem ela uma linha pode repetir ou faltar entre
// as páginas). Cada página com o tempo limite e as novas tentativas de consultarBanco (opcoes.tentar
// e opcoes.tempoLimite); opcoes.limite: o máximo de linhas (padrão LIMITE_LINHAS_PADRAO; a última
// página pede só o que falta para ele)
async function lerTodasAsLinhas(criarConsulta, opcoes = {}){

    const limite = opcoes.limite || LIMITE_LINHAS_PADRAO;

    let linhas = [];

    for(let inicio = 0; inicio < limite; inicio += LINHAS_POR_PAGINA){

        const fim = Math.min(inicio + LINHAS_POR_PAGINA, limite);

        const { data, error } =
            await consultarBanco(() => criarConsulta().range(inicio, fim - 1), opcoes);

        if(error) throw error;

        linhas = linhas.concat(data || []);

        if((data || []).length < fim - inicio) break;
    }

    return linhas;
}
