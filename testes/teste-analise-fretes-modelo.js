// Página Análise de fretes (analise-fretes.html, só admin): o frete por modelo e cidade no 1º
// semestre de 2026, só entregas e coletas de 1 máquina: o que fica de fora, a tendência (a 2ª
// metade do período contra a 1ª), só a cidade, o modelo por cidade, o detalhe da rota (o ⚠️ da
// mais usada cobrando mais, por transportadora, mês a mês e os fretes da rota), a comparação por
// cidade e a troca de modelo mantendo a cidade. O de outubro fica no teste-analise-fretes. Banco
// simulado (apoio-analise-fretes): nada aqui toca o Supabase de produção.
const { abrirAnaliseFretes, AGENDAMENTOS_MODELO } = require("./apoio-analise-fretes.js");

abrirAnaliseFretes(async ({ confere, abrir, definirPeriodo, tabela, captura }) => {

    const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, AGENDAMENTOS_MODELO);
    // 01/01 a 30/06: a 2ª metade começa em 01/04
    await definirPeriodo(pagina, "2026-01-01", "2026-06-30");

    confere("semestre: o que fica de fora (2 máquinas, sem cidade; a troca nem conta)", (await pagina.innerText("#foraPrecoModelo")) === "10 entregas e coletas entram na conta; ficam de fora 1 com mais de uma máquina, 1 sem cidade no endereço.", await pagina.innerText("#foraPrecoModelo"));
    let linhas = await tabela(pagina, "corpoPrecoModelo");
    confere("semestre: por modelo, com a tendência (2ª metade contra a 1ª) e o último pelo horário", JSON.stringify(linhas) === JSON.stringify([
        ["WAD12", "9", "R$ 428,89", "R$ 350,00", "R$ 500,00", "R$ 390,00 em 10/05/2026", "▲ 5%"],
        ["WTE16", "1", "R$ 900,00", "R$ 900,00", "R$ 900,00", "R$ 900,00 em 01/03/2026", "—"]
    ]), linhas);
    confere("a tendência mostra as duas médias ao parar o mouse", (await pagina.$eval("#corpoPrecoModelo tr td:last-child", td => td.title)) === "2ª metade do período: R$ 438,00 (5 fretes) · 1ª metade: R$ 417,50 (4 fretes)", await pagina.$eval("#corpoPrecoModelo tr td:last-child", td => td.title));

    await pagina.selectOption("#analiseCidade", "Brusque/SC");
    linhas = await tabela(pagina, "corpoPrecoModelo");
    confere("só a cidade: os modelos dela", (await pagina.innerText("#tituloNomePreco")) === "Modelo" && JSON.stringify(linhas.map(l => l.slice(0, 3))) === JSON.stringify([["WAD12", "7", "R$ 415,71"], ["WTE16", "1", "R$ 900,00"]]), linhas);
    await pagina.selectOption("#analiseCidade", "");

    await pagina.click('#corpoPrecoModelo button[data-arg="WAD12"]');
    linhas = await tabela(pagina, "corpoPrecoModelo");
    confere("WAD12 por cidade: preço descendo em Itajaí", JSON.stringify(linhas) === JSON.stringify([
        ["Brusque/SC", "7", "R$ 415,71", "R$ 350,00", "R$ 480,00", "R$ 390,00 em 10/05/2026", "▲ 12%"],
        ["Itajaí/SC", "2", "R$ 475,00", "R$ 450,00", "R$ 500,00", "R$ 450,00 em 01/05/2026", "▼ 10%"]
    ]), linhas);
    confere("subindo em vermelho, descendo em verde", JSON.stringify(await pagina.$$eval("#corpoPrecoModelo tr td:last-child", tds => tds.map(td => td.className))) === JSON.stringify(["variacao-sobe", "variacao-desce"]));

    await pagina.click('#corpoPrecoModelo button[data-arg="Brusque/SC"]');
    confere("modelo e cidade: a tabela dá lugar ao detalhe", (await pagina.inputValue("#analiseCidade")) === "Brusque/SC" && !(await pagina.isVisible("#resumoPrecoModelo")) && await pagina.isVisible("#detalhePrecoModelo"));
    const rota = await pagina.innerText("#resumoRotaPreco");
    confere("detalhe: resumo da rota e o ⚠️ da mais usada cobrando mais", rota.includes("WAD12 · Brusque/SC: 7 fretes, média de R$ 415,71 (de R$ 350,00 a R$ 480,00)") && rota.includes("⚠️ Transp A é a mais usada e cobra 19% a mais que Transp B"), rota);
    linhas = await tabela(pagina, "corpoPrecoTransportadoras");
    confere("detalhe: por transportadora (sem transportadora por último)", JSON.stringify(linhas) === JSON.stringify([
        ["Transp A", "4", "R$ 440,00", "R$ 400,00", "R$ 480,00", "R$ 480,00 em 10/05/2026", "▲ 15%"],
        ["Transp B", "2", "R$ 370,00", "R$ 350,00", "R$ 390,00", "R$ 390,00 em 10/05/2026", "▲ 11%"],
        ["(Sem transportadora)", "1", "R$ 410,00", "R$ 410,00", "R$ 410,00", "R$ 410,00 em 20/04/2026", "—"]
    ]), linhas);
    const cabeca = await pagina.$$eval("#cabecaMesesPreco th", ths => ths.map(th => th.innerText.trim()));
    confere("mês a mês: uma coluna por transportadora", JSON.stringify(cabeca) === JSON.stringify(["Mês", "Fretes", "Frete médio", "Variação", "Transp A", "Transp B", "(Sem transportadora)"]), cabeca);
    linhas = await tabela(pagina, "corpoMesesPreco");
    confere("mês a mês: só os meses com frete, a variação para o de cima e cada transportadora", JSON.stringify(linhas) === JSON.stringify([
        ["jan/2026", "2", "R$ 375,00", "—", "R$ 400,00 (1)", "R$ 350,00 (1)", "—"],
        ["fev/2026", "1", "R$ 420,00", "▲ 12%", "R$ 420,00 (1)", "—", "—"],
        ["abr/2026", "2", "R$ 435,00", "▲ 4%", "R$ 460,00 (1)", "—", "R$ 410,00 (1)"],
        ["mai/2026", "2", "R$ 435,00", "= estável", "R$ 480,00 (1)", "R$ 390,00 (1)", "—"]
    ]), linhas);
    await pagina.click("#tituloFretesPreco");
    linhas = await tabela(pagina, "corpoFretesPreco");
    confere("os fretes da rota, o mais novo primeiro (no mesmo dia, pelo horário)", (await pagina.innerText("#tituloFretesPreco")) === "Ver os fretes (7)" && linhas.length === 7 && JSON.stringify(linhas[0]) === JSON.stringify(["10/05/2026", "Entrega", "Transp B", "Obra Beta", "R$ 390,00"]) && linhas[1][2] === "Transp A" && linhas[6][0] === "10/01/2026", linhas);
    await pagina.screenshot({ path: captura("analise-fretes-modelo.png"), fullPage: true });

    linhas = await tabela(pagina, "corpoCidadesAnalise");
    confere("comparação por cidade: o ⚠️ do WAD12 em Brusque (o WTE16 e o frete de 2 máquinas não entram)", linhas.find(l => l[0].startsWith("Brusque"))[0].includes("⚠️ WAD12: Transp A é a mais usada e cobra 19% a mais que Transp B") && !linhas.find(l => l[0].startsWith("Brusque"))[0].includes("WTE16"), linhas.find(l => l[0].startsWith("Brusque")));

    await pagina.selectOption("#analiseModelo", "WTE16");
    confere("trocar o modelo mantém a cidade (para comparar os modelos na mesma cidade)", (await pagina.inputValue("#analiseCidade")) === "Brusque/SC" && (await pagina.innerText("#resumoRotaPreco")).startsWith("WTE16 · Brusque/SC: 1 frete") && (await pagina.$$("#cabecaMesesPreco th")).length === 4);
    confere("com o WTE16, a caixa de cidade só tem Brusque", JSON.stringify(await pagina.$$eval("#analiseCidade option", o => o.map(x => x.value))) === JSON.stringify(["", "Brusque/SC"]));
    await pagina.selectOption("#analiseModelo", "WAD12");
    await pagina.selectOption("#analiseCidade", "Itajaí/SC");
    await pagina.selectOption("#analiseModelo", "WTE16");
    confere("modelo que não foi para a cidade: avisa na tabela", (await pagina.isVisible("#resumoPrecoModelo")) && (await pagina.innerText("#corpoPrecoModelo")).includes("Nenhuma entrega ou coleta de 1 máquina de WTE16 em Itajaí/SC com valor e cidade no período"), await pagina.innerText("#corpoPrecoModelo"));

    confere("semestre: sem erros", erros.length === 0, erros);
    await contexto.close();

});
