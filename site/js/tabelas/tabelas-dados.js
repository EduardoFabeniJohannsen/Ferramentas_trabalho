// ======================================
// TABELAS - DADOS
// ======================================
// tratarValor() e carregarLinhasTabela().

// ======================================
// TRATAR VALOR DIGITADO
// ======================================
// Devolve { valor } pronto pro banco ou { erro }.

function tratarValor(tabela, campo, texto){

    const coluna =
        TABELAS[tabela].colunas.find(
            item => item.campo === campo
        );

    let valor =
        String(texto ?? "")
            .trim()
            .replace(/\s+/g, " ");

    // modelo e cidade sempre em maiúsculas (como o sistema lê)
    if(campo === "modelo" || campo === "cidade"){

        valor = valor.toUpperCase();
    }

    if(!valor){

        if(coluna.obrigatorio){

            return { erro: `${campo} é obrigatório` };
        }

        return { valor: null };
    }

    if(coluna.tipo === "numeric"){

        const numero = brToNumber(valor);

        if(!Number.isFinite(numero)){

            return { erro: "Valor inválido" };
        }

        return { valor: numero };
    }

    if(
        tabela === "tabela_precos" &&
        campo === "dias" &&
        !DIAS_VALIDOS_TABELA.includes(valor)
    ){

        return {
            erro: `Dias inválido (use: ${DIAS_VALIDOS_TABELA.join(", ")})`
        };
    }

    return { valor: valor };
}


// ======================================
// CARREGAR LINHAS
// ======================================
// De 1000 em 1000 (lerTodasAsLinhas, banco.js), todas as páginas da mesma tabela.

async function carregarLinhasTabela(){

    $("contagemTabela").innerText = "Carregando...";

    const tabela = tabelaAtual;

    try{

        linhasAtuais =
            await lerTodasAsLinhas(() => supabaseClient.from(tabela).select("*").order("id"));

    }catch(erro){

        console.error("[tabelas] Falha ao carregar:", erro);

        linhasAtuais = [];

        mostrarToast("Falha ao carregar a tabela", true);
    }

    desenharTabela();
}
