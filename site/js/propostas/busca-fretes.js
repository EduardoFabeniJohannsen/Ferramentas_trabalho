// ======================================
// BUSCA DE FRETES POR TRANSPORTADORA
// ======================================
// TABELAS_FRETES (uma tabela por transportadora) e buscarLinhasFretes() (busca em páginas de 1000
// linhas).

// ======================================
// BUSCAR FRETES (uma tabela por transportadora)
// ======================================
// Junta as linhas das tabelas de frete de cada transportadora
// no formato { transportadora, modelo, cidade, valor }, que é
// o que processarLinhasFretes (propostas-dados.js) espera.
// Se uma tabela falhar, o erro sobe e o carregarFretes usa
// a cópia salva no navegador.
// Pra incluir outra transportadora, é só somar aqui.

const TABELAS_FRETES = {

    Dionizio: "frete_dionizio",

    Magnus: "frete_magnus"
};


async function buscarLinhasFretes(){

    // de 1000 em 1000 (lerTodasAsLinhas, banco.js)
    const buscarTabela = async (transportadora, tabela) =>
        (await lerTodasAsLinhas(() => supabaseClient.from(tabela).select("modelo, cidade, valor").order("id")))
            .map(linha => ({
                transportadora: transportadora,
                modelo: linha.modelo,
                cidade: linha.cidade,
                valor: linha.valor
            }));

    const resultados =
        await Promise.all(
            Object.entries(TABELAS_FRETES).map(
                ([transportadora, tabela]) =>
                    buscarTabela(transportadora, tabela)
            )
        );

    return resultados.flat();
}
