// ======================================
// REGRAS COMERCIAIS (banco)
// ======================================
// As regras comerciais vêm do banco (tabela regras_comerciais), não do código: são informação
// comercial e o repositório é público. Nas Propostas, o seguro, a bitributação, a validade da
// proposta, o vencimento do boleto do frete, o prazo de pagamento padrão, os prazos do cliente
// novo e os limites de desconto; na WEG, a bitributação do frete. carregarRegrasComerciais() lê ao
// abrir a página e guarda uma cópia no aparelho, que vale quando o banco não responde (o Sair
// apaga); regraComercial("TAXA_SEGURO") dá o valor e textoRegraComercial("TAXA_SEGURO") o texto
// ("N%", "N dias"). Sem as regras, o que depende delas avisa em vez de sair errado.
//
// Lê quem tem a página Propostas ou a WEG (tem_acesso no banco) e ninguém grava pelo site: a regra
// muda pelo editor de tabelas do Supabase (Table Editor), onde cada linha tem o nome e o porquê.
// Só vale o conjunto inteiro: regra faltando ou com valor fora do formato (REGRAS_COMERCIAIS_INFO)
// conta como sem regras. A cópia do aparelho só entra quando a leitura falha (sem internet, banco
// fora): se o banco respondeu sem as regras (tabela vazia, sem acesso), fica sem.

const TABELA_REGRAS_COMERCIAIS = "regras_comerciais";

const CHAVE_COPIA_REGRAS_COMERCIAIS = "cacheRegrasComerciais";

// a unidade do texto (textoValorConfiguracao, configuracoes.js) e o formato que vale de cada regra
const REGRAS_COMERCIAIS_INFO = {
    TAXA_SEGURO: { unidade: "fração", vale: fracaoRegra },
    ACRESCIMO_BITRIBUTACAO: { unidade: "fração", vale: fracaoRegra },
    DIAS_VALIDADE_PROPOSTA: { unidade: "dias", vale: inteiroRegra },
    DIAS_VENCIMENTO_BOLETO_FRETE: { unidade: "dias", vale: inteiroRegra },
    PRAZO_PAGAMENTO_PADRAO: { unidade: "dias", vale: inteiroRegra },
    // [{ ate, prazo }]: locação de até "ate" dias -> prazo de pagamento de "prazo" dias
    PRAZOS_CLIENTE_NOVO: { vale: faixasPrazoRegra },
    PRAZO_CLIENTE_NOVO_ACIMA: { unidade: "dias", vale: inteiroRegra },
    // [[a partir de quantas máquinas, limite em %]]
    LIMITES_DESCONTO_RESUMO: { vale: limitesDescontoRegra }
};

// { chave: valor }, ou null (não vieram)
let regrasComerciais = null;

// por que não estão: "carregando", "rede" (sem internet e sem cópia) ou "banco" (a tabela não
// existe, não deixou ler, falta regra ou tem valor fora do formato); null = estão
let faltaRegrasComerciais = "carregando";

// data (ISO) da cópia do aparelho em uso; vazio = do banco
let regrasComerciaisSalvasEm = "";


// ======================================
// O FORMATO DE CADA REGRA
// ======================================

// de 0 a 1 (0.5 = 50%)
function fracaoRegra(valor){

    return typeof valor === "number" && valor >= 0 && valor <= 1;
}


// inteiro maior que 0 (dias, máquinas)
function inteiroRegra(valor){

    return Number.isInteger(valor) && valor > 0;
}


// [{ ate, prazo }], com o "ate" subindo
function faixasPrazoRegra(valor){

    return Array.isArray(valor) && valor.length > 0 && valor.every((faixa, posicao) =>
        Boolean(faixa) && inteiroRegra(faixa.ate) && inteiroRegra(faixa.prazo) &&
        (posicao === 0 || faixa.ate > valor[posicao - 1].ate));
}


// [[a partir de quantas máquinas, limite em %]], com as máquinas subindo
function limitesDescontoRegra(valor){

    return Array.isArray(valor) && valor.length > 0 && valor.every((faixa, posicao) =>
        Array.isArray(faixa) && inteiroRegra(faixa[0]) && typeof faixa[1] === "number" && faixa[1] >= 0 && faixa[1] <= 100 &&
        (posicao === 0 || faixa[0] > valor[posicao - 1][0]));
}


// as linhas da tabela ([{ chave, valor }]) viram { chave: valor }, só com o conjunto inteiro
function regrasDasLinhas(linhas){

    if(!Array.isArray(linhas)) return null;

    const porChave = new Map(linhas.filter(linha => linha && typeof linha.chave === "string").map(linha => [linha.chave, linha.valor]));

    const regras = {};

    for(const [chave, info] of Object.entries(REGRAS_COMERCIAIS_INFO)){

        if(!info.vale(porChave.get(chave))) return null;

        regras[chave] = porChave.get(chave);
    }

    return regras;
}


// ======================================
// CARREGAR (banco ou cópia do aparelho)
// ======================================

// Devolve true se as regras estão na página
async function carregarRegrasComerciais(){

    let linhas;

    try{

        const { data, error } = await consultarBanco(() =>
            supabaseClient
                .from(TABELA_REGRAS_COMERCIAIS)
                .select("chave, valor")
        );

        if(error) throw error;

        linhas = data || [];

    }catch(erro){

        console.warn(`[${TABELA_REGRAS_COMERCIAIS}] Não deu para ler as regras comerciais:`, erro);

        const copia = lerLocalJSON(CHAVE_COPIA_REGRAS_COMERCIAIS);

        regrasComerciais = regrasDasLinhas(copia?.linhas);

        regrasComerciaisSalvasEm = regrasComerciais ? String(copia.salvoEm || "") : "";

        faltaRegrasComerciais = regrasComerciais ? null : (erroDeRede(erro) ? "rede" : "banco");

        return !faltaRegrasComerciais;
    }

    regrasComerciais = regrasDasLinhas(linhas);

    regrasComerciaisSalvasEm = "";

    faltaRegrasComerciais = regrasComerciais ? null : "banco";

    if(regrasComerciais){

        gravarLocalJSON(CHAVE_COPIA_REGRAS_COMERCIAIS, { salvoEm: new Date().toISOString(), linhas });

    }else{

        console.warn(`[${TABELA_REGRAS_COMERCIAIS}] Falta regra ou tem valor fora do formato`);
    }

    return !faltaRegrasComerciais;
}


// ======================================
// LER
// ======================================

function regrasComerciaisCarregadas(){

    return Boolean(regrasComerciais);
}


// o valor da regra (null sem as regras)
function regraComercial(chave){

    return regrasComerciais ? regrasComerciais[chave] : null;
}


// o valor em texto, como vai nas mensagens ("N%", "N dias"); "" sem as regras
function textoRegraComercial(chave){

    const valor = regraComercial(chave);

    return valor === null || valor === undefined
        ? ""
        : textoValorConfiguracao(valor, REGRAS_COMERCIAIS_INFO[chave].unidade);
}


// o aviso de quando as regras não estão na página
function avisoSemRegrasComerciais(){

    if(faltaRegrasComerciais === "carregando") return "Carregando as regras comerciais...";

    return faltaRegrasComerciais === "rede"
        ? "⚠️ As regras comerciais (seguro, bitributação, prazos) não carregaram (sem conexão com o banco). Confira a internet e recarregue a página."
        : "⚠️ As regras comerciais (seguro, bitributação, prazos) não estão no banco. Avise o admin.";
}


// os trechos da página que dizem o valor de uma regra (data-regra-comercial="CHAVE")
function mostrarRegrasComerciais(){

    document.querySelectorAll("[data-regra-comercial]").forEach(trecho => {

        trecho.textContent = textoRegraComercial(trecho.dataset.regraComercial) || "…";
    });
}
