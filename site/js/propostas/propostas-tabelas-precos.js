// ======================================
// PROPOSTAS - TABELA DE PREÇOS
// ======================================
// Cópia offline (localStorage, de preços e de fretes) e carregamento de tabela_precos (inteira, de 1000
// em 1000: lerTodasAsLinhas, helpers.js).

// ======================================
// CÓPIA OFFLINE DAS TABELAS
// ======================================
// Depois que as tabelas carregam 1x do Supabase, uma cópia
// fica salva no navegador (localStorage). Se a internet cair
// (ou o Supabase não responder), o sistema usa essa cópia.

const CHAVE_CACHE_TABELA_PRECOS = "cacheTabelaPrecos";

const CHAVE_CACHE_TABELA_FRETES = "cacheTabelaFretes";

// Data/hora (ISO) da cópia que está sendo usada.
// Vazio = dados atuais, direto do Supabase.
let tabelaPrecosSalvaEm = "";

let tabelaFretesSalvaEm = "";


function salvarCopiaTabela(chave, linhas){

    gravarLocalJSON(chave, {
        salvoEm: new Date().toISOString(),
        linhas: linhas
    });
}


function lerCopiaTabela(chave){

    const copia = lerLocalJSON(chave);

    if(
        !copia ||
        !Array.isArray(copia.linhas) ||
        !copia.linhas.length
    ){

        return null;
    }

    return copia;
}


// ======================================
// CARREGAR TABELA DE PREÇOS
// ======================================

function processarLinhasPrecos(linhas){

    tabelaPrecos = {};

    linhas.forEach(linha => {

        const modelo =
            normalizarModelo(linha.modelo);

        if (!modelo) return;

        if (!tabelaPrecos[modelo]) {
            tabelaPrecos[modelo] = {};
        }

        const valor = Number(linha.valor);

        if (!isNaN(valor)) {
            tabelaPrecos[modelo][linha.dias] = valor;
        }
    });
}


async function carregarTabela() {

    erroTabelaPrecos = "";

    tabelaPrecosSalvaEm = "";

    try {

        // modelo × prazo: passando de 1000 linhas, o Supabase entrega só as primeiras numa consulta
        const data =
            await lerTodasAsLinhas(() =>
                supabaseClient
                    .from("tabela_precos")
                    .select("modelo, dias, valor")
                    .order("id"));

        processarLinhasPrecos(data);

        const totalModelos =
            Object.keys(tabelaPrecos).length;

        // Sem erro mas sem nenhuma linha: quase sempre é
        // login/permissão (RLS) bloqueando, ou tabela vazia.
        if (!totalModelos) {

            erroTabelaPrecos =
                "Tabela de preços vazia (verifique login/permissões)";

            console.warn(
                "[tabela_precos] Nenhuma linha retornada"
            );

        }else{

            // deu certo: atualiza a cópia offline
            salvarCopiaTabela(
                CHAVE_CACHE_TABELA_PRECOS,
                data
            );

            console.log(
                `[tabela_precos] ${data.length} linhas, ${totalModelos} modelos carregados`
            );
        }

    } catch (erro) {

        console.error(
            "[tabela_precos] Falha ao carregar:",
            {
                mensagem: erro?.message,
                codigo: erro?.code,
                detalhes: erro?.details,
                dica: erro?.hint
            }
        );

        // sem internet/servidor: tenta a cópia salva no navegador
        const copia =
            lerCopiaTabela(CHAVE_CACHE_TABELA_PRECOS);

        if (copia) {

            processarLinhasPrecos(copia.linhas);

            tabelaPrecosSalvaEm = copia.salvoEm;

            console.warn(
                `[tabela_precos] Usando cópia salva em ${copia.salvoEm}`
            );

        }else{

            tabelaPrecos = {};

            erroTabelaPrecos =
                "Tabela de preços não carregada (verifique conexão/login)";
        }
    }

    preencherListaEquipamentos();
}
