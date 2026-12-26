// ======================================
// ADMIN - ARMAZENAMENTO (TRÁFEGO DE SAÍDA)
// ======================================
// O tráfego de saída (egress) do ciclo de cobrança, pela Edge Function uso-projeto (só o admin): ela pergunta à API de gerenciamento do Supabase com o token do segredo TOKEN_GESTAO, que nunca vem para o navegador, e devolve o plano, o ciclo, o total sem e com cache e a parte de cada serviço. Aqui saem a previsão para o fim do ciclo e o nome de cada serviço.
//
// Sem a função publicada (ou sem o token), a aba explica o que falta e não registra erro: é o
// esperado até a função ser criada. O mesmo enquanto o Supabase não liberar as rotas de uso da
// API para a conta (ainda são Alpha: código indisponivel). O código da função fica fora do
// repositório.

const FUNCAO_USO_PROJETO = "uso-projeto";

const NOMES_SERVICO_EGRESS = {
    rest: "Banco (API REST)",
    storage: "Arquivos (Storage)",
    auth: "Login (Auth)",
    realtime: "Tempo real (Realtime)",
    functions: "Edge Functions",
    supavisor: "Conexão direta (Supavisor)",
    graphql: "GraphQL",
    log_drain: "Envio de logs (Log drain)"
};

// o que falta, pelo código da resposta (os da função e os daqui)
const AVISOS_EGRESS = {
    sem_funcao: "O tráfego de saída precisa da função uso-projeto no Supabase (o passo a passo está no começo do código dela).",
    sem_token: "Falta o token da API de gerenciamento do Supabase: guarde no segredo TOKEN_GESTAO das Edge Functions.",
    token_invalido: "O Supabase recusou o token do segredo TOKEN_GESTAO: gere outro e troque o segredo.",
    sem_permissao: "O token do segredo TOKEN_GESTAO não pode ler o uso: marque só leitura em Usage analytics e Organization Billing And Invoices.",
    // as rotas de uso da API ainda são Alpha: o Supabase libera conta por conta
    indisponivel: "O Supabase ainda não liberou o tráfego de saída pela API para esta conta (o recurso ainda está em teste). Por enquanto, veja em Usage, no painel do Supabase; quando liberar, aparece aqui sozinho.",
    muitas_consultas: "A API do Supabase pediu para esperar: tente de novo daqui a alguns minutos.",
    sem_admin: "Só o admin vê o tráfego de saída.",
    vazio: "A função uso-projeto não devolveu os números do tráfego.",
    falha_api: "Não foi possível ler o tráfego de saída agora (a API do Supabase não respondeu)."
};

// a última leitura boa (uma leitura que falha não apaga a anterior)
let egressProjeto = null;

let carregandoEgress = true;

let avisoEgress = "";


const dataOuNadaEgress = (valor) => typeof valor === "string" && !Number.isNaN(Date.parse(valor)) ? valor : "";


// a resposta da função no formato da tela
function egressDaResposta(dados){

    const inicioCiclo = dataOuNadaEgress(dados.ciclo?.inicio);

    const fimCiclo = dataOuNadaEgress(dados.ciclo?.fim);

    return {
        plano: dados.plano?.id ? { id: String(dados.plano.id), nome: String(dados.plano.nome || dados.plano.id) } : null,
        ciclo: inicioCiclo && fimCiclo ? { inicio: inicioCiclo, fim: fimCiclo } : null,
        inicio: dataOuNadaEgress(dados.inicio),
        fim: dataOuNadaEgress(dados.fim),
        semCache: numeroArmazenamento(dados.semCache),
        comCache: numeroArmazenamento(dados.comCache),
        limiteSemCache: numeroArmazenamento(dados.limites?.semCache) || null,
        limiteComCache: numeroArmazenamento(dados.limites?.comCache) || null,
        porServico: listaArmazenamento(dados.porServico)
            .map(item => ({ servico: String(item?.servico || ""), bytes: numeroArmazenamento(item?.bytes) }))
            .filter(item => item.bytes > 0)
            .sort((a, b) => b.bytes - a.bytes)
    };
}


// { dados } ou { codigo } do que deu errado. Antes de a função existir, o Supabase responde 404
// (ou o navegador barra a chamada): é o esperado, sem registrar erro
function resultadoEgress(resposta){

    const erro = resposta.error;

    if(erro){

        const status = erro.context?.status;

        if(status === 404 || erro.name === "FunctionsFetchError") return { codigo: "sem_funcao" };

        if(status === 403) return { codigo: "sem_admin" };

        console.error("[admin] Falha ao ler o tráfego de saída:", erro);

        return { codigo: "falha_api" };
    }

    const dados = resposta.data;

    if(!dados || typeof dados !== "object" || Array.isArray(dados)) return { codigo: "vazio" };

    if(dados.ok !== true) return { codigo: AVISOS_EGRESS[dados.codigo] ? dados.codigo : "falha_api" };

    return { dados: egressDaResposta(dados) };
}


async function carregarEgress(){

    carregandoEgress = true;

    desenharArmazenamento();

    let resposta;

    try{

        resposta = await supabaseClient.functions.invoke(FUNCAO_USO_PROJETO, { body: {} });

    }catch(erro){

        resposta = { error: erro };
    }

    const { codigo, dados } = resultadoEgress(resposta || {});

    if(dados) egressProjeto = dados;

    avisoEgress = codigo ? AVISOS_EGRESS[codigo] : "";

    carregandoEgress = false;

    desenharArmazenamento();
}


function limiteEgress(){

    return egressProjeto?.limiteSemCache || limitesDoPlano().egress;
}


function limiteEgressCache(){

    return egressProjeto?.limiteComCache || limitesDoPlano().egressCache;
}


// no ritmo do ciclo até agora, com quanto (sem cache) o ciclo fecha. null sem o ciclo ou com
// menos de um dia de ciclo (a conta ainda não diz nada)
function previsaoEgress(egress = egressProjeto){

    if(!egress?.ciclo) return null;

    const inicio = Date.parse(egress.ciclo.inicio);

    const fim = Date.parse(egress.ciclo.fim);

    const ate = Math.min(Date.parse(egress.fim) || Date.now(), fim);

    const passou = ate - inicio;

    if(!(fim > inicio) || !(passou >= 86400000)) return null;

    return egress.semCache / passou * (fim - inicio);
}


function nomeServicoEgress(servico){

    return NOMES_SERVICO_EGRESS[servico] || servico || "Outro";
}
