// Análise de movimentações: as tabelas por modelo e por cliente ordenam pela coluna (clicar no
// título ordena, clicar de novo inverte; a seta, o aria-sort e a dica do botão mostram qual), com a
// linha "sem" sempre no fim e o empate na ordem de mais movimento. Cada tabela tem a sua ordem, que
// continua com os filtros, vale pelo teclado e vem antes de cortar os 15 primeiros clientes.
// Agendamentos inventados (apoio-analise-movimentacoes.js).
const { abrirAnaliseMovimentos, AGENDAMENTOS_FILTROS } = require("./apoio-analise-movimentacoes.js");

abrirAnaliseMovimentos(async ({ confere, abrir, definirPeriodo, tabela, captura }) => {

    const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, AGENDAMENTOS_FILTROS);
    await definirPeriodo(pagina, "2026-10-01", "2026-10-31");

    const iguais = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const nomes = async (id) => (await tabela(pagina, id)).map(linha => linha[0]);
    const titulo = (qual, coluna) => `[data-clique="ordenarMovimentos"][data-arg="${qual}:${coluna}"]`;
    // "coluna:aria-sort:seta" de cada título da tabela
    const estado = (qual) => pagina.$$eval(`[data-clique="ordenarMovimentos"][data-arg^="${qual}:"]`,
        botoes => botoes.map(botao => `${botao.dataset.arg.split(":")[1]}:${botao.closest("th").getAttribute("aria-sort")}:${botao.querySelector(".seta-ordem").textContent}`));
    const so = (qual, coluna, sentido, seta) => ["nome", "saidas", "retornos", "saldo", "total"].map(item => item === coluna ? `${item}:${sentido}:${seta}` : `${item}:none:↕`);

    // ---------- por modelo ----------
    let lista = await nomes("corpoModelosMovimentos");
    confere("começa pelo Total, do maior (a seta no Total)", iguais(lista, ["WTE12", "WAE15", "WAD16", "WTLD25", "Sem máquina informada"]) && iguais(await estado("modelos"), so("modelos", "total", "descending", "▼")), [lista, await estado("modelos")]);
    confere("a dica do botão diz o que ele faz", (await pagina.getAttribute(titulo("modelos", "total"), "title")) === "Clique para inverter a ordem" && (await pagina.getAttribute(titulo("modelos", "saidas"), "title")) === "Ordenar por saídas");

    await pagina.click(titulo("modelos", "retornos"));
    lista = await nomes("corpoModelosMovimentos");
    confere("Retornos: do maior; no empate, a ordem de mais movimento; sem máquina no fim", iguais(lista, ["WTE12", "WAE15", "WTLD25", "WAD16", "Sem máquina informada"]) && iguais(await estado("modelos"), so("modelos", "retornos", "descending", "▼")), [lista, await estado("modelos")]);

    await pagina.click(titulo("modelos", "retornos"));
    lista = await nomes("corpoModelosMovimentos");
    confere("clicar de novo inverte (do menor), e o sem máquina continua no fim", iguais(lista, ["WAD16", "WAE15", "WTLD25", "WTE12", "Sem máquina informada"]) && iguais(await estado("modelos"), so("modelos", "retornos", "ascending", "▲")), [lista, await estado("modelos")]);

    await pagina.click(titulo("modelos", "saldo"));
    lista = await nomes("corpoModelosMovimentos");
    confere("Saldo: do maior (o negativo por último)", iguais(lista, ["WTE12", "WAE15", "WAD16", "WTLD25", "Sem máquina informada"]), lista);

    await pagina.click(titulo("modelos", "nome"));
    lista = await nomes("corpoModelosMovimentos");
    confere("Modelo: de A a Z, pelo número dentro do nome", iguais(lista, ["WAD16", "WAE15", "WTE12", "WTLD25", "Sem máquina informada"]) && iguais(await estado("modelos"), so("modelos", "nome", "ascending", "▲")), [lista, await estado("modelos")]);
    confere("a linha ordenada leva os números dela", iguais((await tabela(pagina, "corpoModelosMovimentos"))[0], ["WAD16", "1", "0", "+1", "1"]), (await tabela(pagina, "corpoModelosMovimentos"))[0]);

    // ---------- por cliente: a ordem é só dela ----------
    lista = await nomes("corpoClientesMovimentos");
    confere("a tabela por cliente continua pelo Total (cada tabela tem a sua ordem)", iguais(lista, ["Construtora Alfa", "Beta Obras", "Gama Metalúrgica", "(Sem cliente)"]) && iguais(await estado("clientes"), so("clientes", "total", "descending", "▼")), [lista, await estado("clientes")]);

    await pagina.click(titulo("clientes", "saldo"));
    await pagina.click(titulo("clientes", "saldo"));
    lista = await nomes("corpoClientesMovimentos");
    confere("cliente pelo saldo, do menor", iguais(lista, ["Beta Obras", "Gama Metalúrgica", "Construtora Alfa", "(Sem cliente)"]) && iguais((await tabela(pagina, "corpoClientesMovimentos"))[0], ["Beta Obras", "1", "2", "−1", "3"]), lista);

    // pelo teclado: o título é um botão
    await pagina.focus(titulo("clientes", "total"));
    await pagina.keyboard.press("Enter");
    lista = await nomes("corpoClientesMovimentos");
    confere("pelo teclado (Enter no título) também ordena", iguais(lista, ["Construtora Alfa", "Beta Obras", "Gama Metalúrgica", "(Sem cliente)"]) && iguais(await estado("clientes"), so("clientes", "total", "descending", "▼")), lista);

    // ---------- com filtro, a ordem continua ----------
    await pagina.fill("#movimentosCliente", "beta");
    lista = await nomes("corpoModelosMovimentos");
    confere("com a busca do cliente, a tabela por modelo segue na ordem escolhida (de A a Z)", iguais(lista, ["WAE15", "WTLD25"]) && iguais(await estado("modelos"), so("modelos", "nome", "ascending", "▲")), lista);
    await pagina.fill("#movimentosCliente", "");
    await pagina.screenshot({ path: captura("analise-movimentacoes-tabelas.png"), fullPage: true });

    confere("sem erros no console", erros.length === 0, erros);
    await contexto.close();

    // ---------- muitos clientes: ordena antes de cortar os 15 primeiros ----------
    {
        const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, [], { quantos: 2300 });
        await definirPeriodo(pagina, "2026-10-01", "2026-10-31");
        const nomesMuitos = async () => (await tabela(pagina, "corpoClientesMovimentos")).map(linha => linha[0]);
        confere("muitos clientes empatados: pelo nome, de A a Z", (await nomesMuitos())[0] === "Cliente 00");
        await pagina.click(titulo("clientes", "nome"));
        await pagina.click(titulo("clientes", "nome"));
        const lista = await nomesMuitos();
        confere("de Z a A: os 15 primeiros saem da lista toda ordenada (não só dos que já apareciam)", lista.length === 15 && lista[0] === "Cliente 19" && lista[14] === "Cliente 05", lista);
        confere("muitos: sem erros", erros.length === 0, erros);
        await contexto.close();
    }
});
