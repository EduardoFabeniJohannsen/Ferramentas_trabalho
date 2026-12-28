// ======================================
// PROPOSTAS ZAP COPIADAS - DADOS
// ======================================
// Carrega cada "Copiar Proposta Zap" dos últimos 90 dias (até 500; propostas-registro.js grava e só
// o admin lê, pelo RLS), a contagem ("3 de 40" filtrando) e o aviso de lista vazia. A tabela mostra
// as 20 mais recentes e o "+ Mostrar mais" vai de 20 em 20 (ou todas); os filtros, a pesquisa e o
// desconto médio continuam usando todas as carregadas.
//
// Carrega cada "Copiar Proposta Zap" dos últimos 90 dias (até 500; propostas-registro.js grava; lê o admin e quem tem o acesso "propostas-copiadas", pela policy com tem_acesso), a contagem ("3 de 40" filtrando) e o aviso de lista vazia.
// Os filtros ficam em copiadas-filtros.js, as linhas em copiadas-linhas.js e o
// desconto médio por usuário em copiadas-descontos.js. As funções terminam em
// "Admin" porque a seção ficava na página Admin.

const TABELA_PROPOSTAS_ADMIN = "propostas_copiadas";

const DIAS_PROPOSTAS_ADMIN = configuracao("DIAS_PROPOSTAS_ADMIN");

const LIMITE_PROPOSTAS_ADMIN = configuracao("LIMITE_PROPOSTAS_ADMIN");

// a tabela mostra de 20 em 20 (com todas, a página ficava enorme)
const PASSO_PROPOSTAS_ADMIN = 20;

let mostrarPropostasAdmin = PASSO_PROPOSTAS_ADMIN;

// as visíveis da última vez: mudaram (filtro, pesquisa, Atualizar), volta para as 20
let chaveVisiveisPropostas = "";

let propostasAdmin = [];

let carregandoPropostasAdmin = true;

let falhaPropostasAdmin = "";


async function carregarPropostasAdmin(){

    carregandoPropostasAdmin = true;

    falhaPropostasAdmin = "";

    desenharPropostasAdmin();

    const limite =
        new Date(Date.now() - DIAS_PROPOSTAS_ADMIN * 86400000).toISOString();

    try{

        const { data, error } =
            await supabaseClient
                .from(TABELA_PROPOSTAS_ADMIN)
                .select("id, criado_em, usuario_email, cliente, cidade, valor_total, aparelho, dados, texto")
                .gte("criado_em", limite)
                .order("criado_em", { ascending: false })
                .limit(LIMITE_PROPOSTAS_ADMIN);

        if(error) throw error;

        propostasAdmin = data || [];

    }catch(erro){

        console.error("[admin] Falha ao carregar as propostas:", erro);

        propostasAdmin = [];

        falhaPropostasAdmin =
            (erro?.code === "42P01" || erro?.code === "PGRST205")
                ? "A tabela de propostas ainda não existe: rode o SQL no Supabase."
                : "Não foi possível carregar as propostas (verifique a conexão).";
    }

    carregandoPropostasAdmin = false;

    // opções dos filtros (copiadas-filtros.js) vêm do que carregou
    desenharFiltrosPropostas();

    desenharPropostasAdmin();
}


function textoVazioPropostas(){

    if(carregandoPropostasAdmin) return "Carregando...";

    if(falhaPropostasAdmin) return falhaPropostasAdmin;

    return propostasAdmin.length
        ? "Nenhuma proposta com esses filtros"
        : `Nenhuma Proposta Zap copiada nos últimos ${DIAS_PROPOSTAS_ADMIN} dias`;
}


// data-clique do "+ Mostrar mais" e do "Mostrar todas"
function mostrarMaisPropostas(){

    mostrarPropostasAdmin += PASSO_PROPOSTAS_ADMIN;

    desenharPropostasAdmin();
}


function mostrarTodasPropostas(){

    mostrarPropostasAdmin = Infinity;

    desenharPropostasAdmin();
}


// embaixo da tabela: quantas estão na tela e os botões (some quando já são todas)
function desenharMaisPropostas(mostradas, total){

    const faltam = total - mostradas;

    $("maisPropostas").hidden = faltam <= 0;

    $("textoMaisPropostas").innerText =
        `Mostrando as ${mostradas} mais recentes de ${total} (os filtros e a pesquisa procuram em todas)`;

    $("btnMaisPropostas").innerText = `+ Mostrar mais ${Math.min(PASSO_PROPOSTAS_ADMIN, faltam)}`;

    $("btnTodasPropostas").innerText = `Mostrar todas (${total})`;

    // faltando 20 ou menos, o "+ Mostrar mais" já traz todas
    $("btnTodasPropostas").hidden = faltam <= PASSO_PROPOSTAS_ADMIN;
}


function desenharPropostasAdmin(){

    const visiveis = propostasVisiveis();

    const chave = visiveis.map(proposta => proposta.id).join(",");

    if(chave !== chaveVisiveisPropostas){

        chaveVisiveisPropostas = chave;

        mostrarPropostasAdmin = PASSO_PROPOSTAS_ADMIN;
    }

    const mostradas = visiveis.slice(0, mostrarPropostasAdmin);

    const corpo = $("corpoPropostas");

    corpo.innerHTML = "";

    mostradas.forEach(proposta => corpo.appendChild(criarLinhaProposta(proposta)));

    desenharMaisPropostas(mostradas.length, visiveis.length);

    if(!visiveis.length){

        const linha = criar("tr");

        const celula = criar("td", "erros-vazio", textoVazioPropostas());

        celula.colSpan = 7;

        linha.appendChild(celula);

        corpo.appendChild(linha);
    }

    desenharDescontosPorUsuario(visiveis);

    // título da coluna em destaque quando ela filtra (copiadas-filtro-colunas.js)
    atualizarCabecalhoFiltros();

    const filtrando = filtrandoPropostas();

    $("btnLimparFiltrosPropostas").style.display = filtrando ? "" : "none";

    const noLimite = propostasAdmin.length >= LIMITE_PROPOSTAS_ADMIN;

    const quantas =
        filtrando
            ? `${visiveis.length} de ${propostasAdmin.length} proposta(s)`
            : `${visiveis.length} proposta(s)`;

    $("contagemPropostas").innerText =
        propostasAdmin.length
            ? `${quantas}${noLimite ? ` (só as ${LIMITE_PROPOSTAS_ADMIN} mais recentes)` : ""}`
            : "";
}
