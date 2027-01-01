// ======================================
// ANÁLISE DE MOVIMENTAÇÕES - DADOS
// ======================================
// Busca os agendamentos com data no período (buscarAgendamentosDoPeriodo, em analise-comum.js) e
// transforma cada um nas máquinas que ele movimenta: uma linha por modelo, com a quantidade ("2x
// WTE12" conta 2) e o sentido. Entrega sai, coleta volta, troca técnica e entrega/coleta saem uma e
// volta a outra; transferências, manutenção terceirizada e frete frustrado ficam à parte. Cancelado
// não entra. Cada linha leva também o que os filtros usam: a família e o motor do modelo
// (familiaDoModelo), o vendedor e a cidade do cliente (cidadeDoCliente). Abre para o admin e para
// quem tem o acesso "analise-movimentacoes" (página Admin).

const COLUNAS_ANALISE_MOVIMENTOS =
    "id, data, tipo, status, plataforma, plataforma_recolha, cliente, vendedor, origem_endereco, destino_endereco, destino_nome";

// o que cada tipo movimenta (MOVIMENTOS_DO_TIPO: [coluna da máquina, sentido])
// vem do cadastro dos tipos (agendamento-comum.js). "transferencia",
// "manutencao" e "frustrado" não mudam o que está nos clientes: aparecem só no resumo

// agendamento sem nada na coluna da máquina: conta 1, sem modelo
const SEM_MAQUINA_MOVIMENTOS = "Sem máquina informada";

const SEM_CLIENTE_MOVIMENTOS = "(Sem cliente)";

// uma linha por modelo movimentado (não por agendamento)
let movimentosAnalise = [];

let carregandoMovimentos = true;

let falhaMovimentos = "";

// trocou o período no meio de uma busca: só a mais nova desenha
let buscaMovimentosAtual = 0;


// a máquina de um agendamento, com a família e o motor do modelo ("" fora do padrão)
function maquinaMovimento(base, sentido, modelo, quantidade){

    return { ...base, sentido, modelo, quantidade, ...familiaDoModelo(modelo) };
}


// agendamento do banco -> [{ id, data, tipo, status, cliente, vendedor, cidade, sentido, modelo,
// familia, motor, quantidade }]. Sem vendedor ou sem cidade no endereço: ""
function movimentosDaLinha(linha){

    if(linha.status === "Cancelado") return [];

    const base = {
        id: linha.id,
        data: linha.data || "",
        tipo: linha.tipo || "",
        status: linha.status || "",
        cliente: String(linha.cliente || "").trim() || SEM_CLIENTE_MOVIMENTOS,
        vendedor: String(linha.vendedor || "").trim(),
        cidade: cidadeDoCliente(linha)
    };

    return (MOVIMENTOS_DO_TIPO[linha.tipo] || []).flatMap(([coluna, sentido]) => {

        const partes = separarPlataformas(linha[coluna]);

        if(!partes.length) return [maquinaMovimento(base, sentido, SEM_MAQUINA_MOVIMENTOS, 1)];

        return partes.map(parte =>
            maquinaMovimento(base, sentido, modeloDaPlataforma(parte.patrimonio) || SEM_MAQUINA_MOVIMENTOS, parte.quantidade)
        );
    });
}


async function carregarAnaliseMovimentos(){

    const busca = ++buscaMovimentosAtual;

    const { de, ate } = periodoMovimentos();

    carregandoMovimentos = true;

    falhaMovimentos = "";

    desenharAnaliseMovimentos();

    if(!de || !ate || de > ate){

        movimentosAnalise = [];

        carregandoMovimentos = false;

        falhaMovimentos = "Escolha um período: a data inicial não pode passar da final.";

        desenharAnaliseMovimentos();

        return;
    }

    try{

        const linhas = await buscarAgendamentosDoPeriodo(de, ate, COLUNAS_ANALISE_MOVIMENTOS);

        if(busca !== buscaMovimentosAtual) return;

        movimentosAnalise = linhas.flatMap(movimentosDaLinha);

    }catch(erro){

        if(busca !== buscaMovimentosAtual) return;

        console.error("[analise-movimentacoes] Falha ao carregar os agendamentos:", erro);

        movimentosAnalise = [];

        falhaMovimentos = "Não foi possível carregar os agendamentos (verifique a conexão).";
    }

    carregandoMovimentos = false;

    atualizarSugestoesClientes();

    desenharAnaliseMovimentos();
}
