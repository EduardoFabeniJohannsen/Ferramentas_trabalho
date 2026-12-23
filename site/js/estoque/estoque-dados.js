// ======================================
// ESTOQUE - SUPABASE E FILIAL
// ======================================
// Carregar o resumo publicado e trocar de filial (a caixa Filial do topo). "Todas as filiais" lê o
// estoque de cada filial que a pessoa vê e junta tudo (estoque-filiais.js), com a hora em que cada
// uma foi publicada.

// ======================================
// CARREGAR RESUMO PUBLICADO (Supabase)
// ======================================

async function carregarResumoPublicado(silencioso){

    const filial = filialAtual;

    if(filial === FILIAL_TODAS) return carregarTodasFiliais(silencioso);

    const { data, error } =
        await supabaseClient
            .from("resumo_estoque")
            .select("dados, atualizado_em, atualizado_por")
            .eq("id", FILIAIS[filial].id)
            .maybeSingle();

    // trocou de filial enquanto carregava: descarta esta resposta
    if(filial !== filialAtual) return;

    if(error) return avisarFalhaCarregar(error, silencioso);

    resumoPublicado = data;

    // a ficha do patrimônio procura também nas outras filiais (a desta guardada para quando trocar)
    estoqueDasFiliais[filial] = data?.dados || null;

    // não troca a tela se tem uma prévia aberta
    if(!previaAtual) mostrarPublicado();
}


function avisarFalhaCarregar(error, silencioso){

    console.error("[estoque] Falha ao carregar:", error);

    if(silencioso) return;

    $("estoqueAtualizado").innerText =
        "Não foi possível carregar o resumo (verifique conexão/login).";

    mostrarToast("Falha ao carregar o resumo", true);
}


// "Todas as filiais": a linha de cada filial que a pessoa vê, juntas. resumoPublicado.porFilial
// guarda as linhas (a hora de cada uma)
async function carregarTodasFiliais(silencioso){

    const { data, error } =
        await supabaseClient
            .from("resumo_estoque")
            .select("id, dados, atualizado_em, atualizado_por")
            .in("id", filiaisVisiveis().map(chave => FILIAIS[chave].id));

    if(filialAtual !== FILIAL_TODAS) return;

    if(error) return avisarFalhaCarregar(error, silencioso);

    const linhas =
        (data || [])
            .map(linha => ({ ...linha, filial: filialDoId(linha.id) }))
            .filter(linha => linha.filial && linha.dados)
            .sort((a, b) => FILIAIS[a.filial].id - FILIAIS[b.filial].id);

    linhas.forEach(linha => { estoqueDasFiliais[linha.filial] = linha.dados; });

    resumoPublicado = linhas.length
        ? {
            dados: juntarFiliais(linhas.map(linha => [linha.filial, linha.dados])),
            atualizado_em: linhas.map(linha => linha.atualizado_em).sort().pop(),
            atualizado_por: "",
            porFilial: linhas
        }
        : null;

    if(!previaAtual) mostrarPublicado();
}


// ======================================
// FILIAL (a caixa Filial do topo)
// ======================================

function atualizarFilialNaTela(){

    $("escolhaFilial").value = filialAtual;

    $("tituloEstoque").innerText =
        `Estoque de plataformas - ${nomeFilial(filialAtual)}`;
}


// muda a filial da tela, sem carregar (a prévia da planilha com todas as filiais usa)
function mudarFilialAtual(chave){

    filialAtual = chave;

    gravarLocal(CHAVE_FILIAL_ESTOQUE, chave);

    resumoPublicado = null;

    // a filial de cada máquina só existe em "Todas as filiais"
    limparFiltroEstoque("filial");

    atualizarFilialNaTela();
}


function trocarFilial(chave){

    if((!FILIAIS[chave] && chave !== FILIAL_TODAS) || chave === filialAtual) return atualizarFilialNaTela();

    // prévia aberta é da filial atual: não deixa misturar
    if(previaAtual){

        atualizarFilialNaTela();

        return mostrarToast(
            "Publique ou cancele a prévia antes de trocar de filial",
            true
        );
    }

    mudarFilialAtual(chave);

    $("estoqueAtualizado").innerText = "Carregando...";

    $("resumoEstoque").innerHTML = "";

    mostrarAvisosEstoque([]);

    carregarResumoPublicado(false);
}
