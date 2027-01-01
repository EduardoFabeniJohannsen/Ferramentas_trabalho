// ======================================
// ANÁLISE DE MOVIMENTAÇÕES - ORDEM DAS TABELAS
// ======================================
// A tabela por modelo e a por cliente ordenam pela coluna: clicar no título (Modelo/Cliente,
// Saídas, Retornos, Saldo ou Total) ordena por ela (número do maior para o menor, nome de A a Z) e
// clicar de novo inverte; a seta mostra a coluna e o sentido. Começa pelo Total, do maior. No
// empate, fica a ordem de mais movimento; a linha "sem" (sem máquina, sem cliente) fica sempre no
// fim. Não fica salvo: abrir a página volta ao Total.

const ORDEM_PADRAO_MOVIMENTOS = { coluna: "total", desc: true };

// por onde cada coluna ordena (o nome é texto, o resto é número)
const CHAVES_ORDEM_MOVIMENTOS = {
    nome: item => item.nome,
    saidas: item => item.saidas,
    retornos: item => item.retornos,
    saldo: item => item.saldo,
    total: item => item.total
};

// a ordem de cada tabela: { modelos: { coluna, desc }, clientes: { coluna, desc } }
let ordemMovimentos = { modelos: { ...ORDEM_PADRAO_MOVIMENTOS }, clientes: { ...ORDEM_PADRAO_MOVIMENTOS } };


// itens na ordem de mais movimento (porGrupoMovimentos): o empate continua nela
function ordenarGrupoMovimentos(itens, ordem, nomeSem){

    const chave = CHAVES_ORDEM_MOVIMENTOS[ordem.coluna] || CHAVES_ORDEM_MOVIMENTOS.total;

    return itens
        .map((item, posicao) => ({ item, posicao, valor: chave(item) }))
        .sort((a, b) => {

            const sem = (a.item.nome === nomeSem) - (b.item.nome === nomeSem);

            if(sem) return sem;

            const diferenca = typeof a.valor === "number"
                ? a.valor - b.valor
                : a.valor.localeCompare(b.valor, "pt-BR", { numeric: true, sensitivity: "base" });

            return (ordem.desc ? -diferenca : diferenca) || a.posicao - b.posicao;
        })
        .map(par => par.item);
}


// data-clique do título: "modelos:saidas". A mesma coluna inverte; outra começa do maior número
// (ou do nome de A a Z)
function ordenarMovimentos(alvo){

    const [tabela, coluna] = String(alvo).split(":");

    const atual = ordemMovimentos[tabela];

    if(!atual || !CHAVES_ORDEM_MOVIMENTOS[coluna]) return;

    ordemMovimentos[tabela] = { coluna, desc: atual.coluna === coluna ? !atual.desc : coluna !== "nome" };

    const lista = movimentosDaTela();

    if(tabela === "modelos") desenharModelosMovimentos(lista);

    else desenharClientesMovimentos(lista);
}


// a seta e o aria-sort dos títulos da tabela ("modelos" ou "clientes")
function marcarOrdemMovimentos(tabela){

    const ordem = ordemMovimentos[tabela];

    document.querySelectorAll(`[data-clique="ordenarMovimentos"][data-arg^="${tabela}:"]`).forEach(botao => {

        const ativa = botao.dataset.arg === `${tabela}:${ordem.coluna}`;

        botao.classList.toggle("ativa", ativa);

        botao.title = ativa ? "Clique para inverter a ordem" : `Ordenar por ${botao.dataset.nome}`;

        botao.querySelector(".seta-ordem").textContent = ativa ? (ordem.desc ? "▼" : "▲") : "↕";

        botao.closest("th").setAttribute("aria-sort", ativa ? (ordem.desc ? "descending" : "ascending") : "none");
    });
}
