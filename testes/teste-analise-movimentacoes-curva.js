// Análise de movimentações: a curva das saídas e dos retornos somados desde o começo do período (duas
// linhas no SVG que só sobem, o número no fim de cada uma sem encavalar, a régua com a dica pelo
// mouse, pelo teclado e pelo dedo, a tabela com os dias que mudaram), por semana no período longo,
// os filtros valendo nela, o texto de vazio e a tela estreita (sem os números do fim). Agendamentos
// inventados (apoio-analise-movimentacoes.js).
const { abrirAnaliseMovimentos, AGENDAMENTOS } = require("./apoio-analise-movimentacoes.js");

abrirAnaliseMovimentos(async ({ confere, abrir, definirPeriodo, tabela, captura }) => {

    const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, AGENDAMENTOS);
    await definirPeriodo(pagina, "2026-10-01", "2026-10-31");

    const iguais = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const dica = () => pagina.$eval("#dicaCurvaMovimentos", d => d.hidden ? "" : d.innerText.replace(/\s+/g, " ").trim());

    // ---------- as linhas ----------
    const classes = await pagina.$$eval("#curvaMovimentos .linha-curva", caminhos => caminhos.map(caminho => caminho.getAttribute("class")));
    confere("duas linhas: saídas e retornos", iguais(classes, ["linha-curva curva-saida", "linha-curva curva-retorno"]), classes);
    // [[x, y], ...] de cada linha
    const pontos = await pagina.$$eval("#curvaMovimentos .linha-curva", caminhos => caminhos.map(caminho =>
        caminho.getAttribute("d").split(" ").map(parte => parte.slice(1).split(",").map(Number))));
    confere("um ponto por dia do período (31)", pontos.every(linha => linha.length === 31), pontos.map(linha => linha.length));
    confere("as linhas só sobem (o somado nunca diminui)", pontos.every(linha => linha.every(([, y], i) => i === 0 || y <= linha[i - 1][1] + 0.01)));
    confere("no fim, a de saídas fica acima (saíram mais do que voltaram)", pontos[0][30][1] < pontos[1][30][1], [pontos[0][30], pontos[1][30]]);
    const rotulos = await pagina.$$eval("#curvaMovimentos .rotulo-fim-curva", textos => textos.map(texto => [texto.textContent, Number(texto.getAttribute("y"))]));
    confere("o número no fim de cada linha, sem encavalar", iguais(rotulos.map(([texto]) => texto), ["6 saídas", "5 retornos"]) && rotulos[1][1] - rotulos[0][1] >= 16, rotulos);
    const legenda = await pagina.$$eval(".legenda-movimentos", legendas => legendas[1].innerText);
    confere("a legenda da curva com as duas linhas", legenda.includes("Saídas") && legenda.includes("Retornos"), legenda);

    // números do fim perto demais se afastam, sem sair do gráfico
    const afastados = await pagina.evaluate(() => [
        afastarRotulosCurva([100, 105], 12, 206),
        afastarRotulosCurva([110, 100], 12, 206),
        afastarRotulosCurva([206, 206], 12, 206),
        afastarRotulosCurva([12, 14], 12, 206),
        afastarRotulosCurva([40, 90], 12, 206)
    ]);
    confere("números do fim perto demais: o de cima sobe e o de baixo desce, dentro do gráfico", iguais(afastados, [[94.5, 110.5], [113, 97], [190, 206], [12, 28], [40, 90]]), afastados);

    // ---------- a régua: mouse ----------
    await pagina.evaluate(() => document.fonts.ready.then(() => true));
    // a curva fica abaixo da dobra: o mouse só chega nela na tela
    const caixa = await pagina.$eval("#curvaMovimentos svg", svg => { svg.scrollIntoView({ block: "center" }); const c = svg.getBoundingClientRect(); return { x: c.x, y: c.y, w: c.width, h: c.height }; });
    // margem da esquerda 40 e, com os números do fim, 96 na direita
    const passo = (caixa.w - 40 - 96) / 31;
    await pagina.mouse.move(caixa.x + 40 + passo * 4.5, caixa.y + 60);
    confere("passar o mouse: o somado até o dia", (await dica()) === "Até seg, 05/10 5 saídas 2 retornos Saldo: +3", await dica());
    const destaque = await pagina.evaluate(() => ({
        regua: document.querySelector("#curvaMovimentos .regua-curva").getAttribute("visibility"),
        pontos: [...document.querySelectorAll('#curvaMovimentos circle[r="5"]')].map(ponto => ponto.getAttribute("visibility"))
    }));
    confere("a régua e os dois pontos do dia aparecem", destaque.regua === "visible" && iguais(destaque.pontos, ["visible", "visible"]), destaque);
    // qualquer altura serve: a régua acha o dia mais perto
    await pagina.mouse.move(caixa.x + 40 + passo * 1.4, caixa.y + caixa.h - 30);
    confere("perto da data, em qualquer altura", (await dica()) === "Até sex, 02/10 4 saídas 0 retornos Saldo: +4", await dica());
    await pagina.mouse.move(caixa.x + caixa.w / 2, caixa.y + caixa.h + 80);
    confere("saiu da curva: a dica e a régua somem", (await dica()) === "" && await pagina.$eval("#curvaMovimentos .regua-curva", regua => regua.getAttribute("visibility") === "hidden"));

    // ---------- a régua: teclado ----------
    await pagina.focus("#curvaMovimentos svg");
    confere("pelo teclado: ao entrar, o último dia", (await dica()) === "Até sáb, 31/10 6 saídas 5 retornos Saldo: +1", await dica());
    await pagina.keyboard.press("Home");
    confere("Home: o primeiro dia (nada ainda)", (await dica()) === "Até qui, 01/10 0 saídas 0 retornos Saldo: 0", await dica());
    await pagina.keyboard.press("ArrowRight");
    confere("seta para a direita: o dia seguinte", (await dica()).startsWith("Até sex, 02/10 4 saídas"), await dica());
    await pagina.keyboard.press("End");
    confere("End: o último dia", (await dica()).startsWith("Até sáb, 31/10"), await dica());
    await pagina.keyboard.press("ArrowLeft");
    await pagina.screenshot({ path: captura("analise-movimentacoes-curva.png"), clip: { x: caixa.x - 10, y: caixa.y - 70, width: caixa.w + 20, height: caixa.h + 80 } });
    await pagina.focus("#movimentosCliente");
    confere("saiu do gráfico pelo teclado: a dica some", (await dica()) === "");

    // ---------- os números ----------
    await pagina.click("#curvaMovimentos ~ .numeros-viagens summary");
    let linhas = await tabela(pagina, "corpoCurvaMovimentos");
    confere("os números da curva em tabela (só os dias em que mudou)", iguais(linhas, [
        ["sex, 02/10", "4", "0", "+4"], ["sáb, 03/10", "4", "1", "+3"], ["seg, 05/10", "5", "2", "+3"],
        ["sex, 09/10", "5", "3", "+2"], ["sáb, 10/10", "5", "5", "0"], ["seg, 12/10", "6", "5", "+1"]
    ]), linhas);

    // ---------- os filtros valem na curva ----------
    await pagina.check("#movimentosConcluidos");
    let fins = await pagina.$$eval("#curvaMovimentos .rotulo-fim-curva", textos => textos.map(texto => texto.textContent));
    confere("só concluídos: a curva também", iguais(fins, ["5 saídas", "4 retornos"]), fins);
    await pagina.uncheck("#movimentosConcluidos");
    await pagina.fill("#movimentosCliente", "beta");
    fins = await pagina.$$eval("#curvaMovimentos .rotulo-fim-curva", textos => textos.map(texto => texto.textContent));
    confere("a busca do cliente também (um nome só quando é 1)", iguais(fins, ["1 saída", "1 retorno"]), fins);
    await pagina.fill("#movimentosCliente", "");

    // ---------- período longo: por semana ----------
    await definirPeriodo(pagina, "2026-01-01", "2026-10-31");
    linhas = await tabela(pagina, "corpoCurvaMovimentos");
    confere("período longo: somado por semana, até o domingo de cada uma", iguais(linhas, [["20/09", "1", "0", "+1"], ["04/10", "5", "1", "+4"], ["11/10", "6", "5", "+1"], ["18/10", "7", "5", "+2"]]), linhas);
    await pagina.focus("#curvaMovimentos svg");
    confere("por semana, a dica diz até quando (a última semana acaba no fim do período)", (await dica()) === "Até 31/10 7 saídas 5 retornos Saldo: +2", await dica());
    await pagina.focus("#movimentosCliente");

    // ---------- sem movimento ----------
    await pagina.evaluate(() => { window.__agendamentos = []; });
    await definirPeriodo(pagina, "2026-08-01", "2026-08-31");
    confere("período sem movimento: a curva e a tabela dizem isso", (await pagina.innerText("#curvaMovimentos")).includes("Nenhuma máquina saiu ou voltou no período") && (await pagina.innerText("#corpoCurvaMovimentos")).includes("Nenhuma máquina saiu ou voltou"));

    confere("sem erros no console", erros.length === 0, erros);
    await contexto.close();

    // ---------- celular: sem os números do fim, o toque mostra a dica ----------
    {
        const { contexto, pagina, erros } = await abrir({ width: 390, height: 844 }, AGENDAMENTOS, { celular: true });
        await definirPeriodo(pagina, "2026-10-01", "2026-10-31");
        const largura = await pagina.$eval("#curvaMovimentos svg", svg => svg.getBoundingClientRect().width);
        confere("celular: a curva cabe na tela", largura <= 390, largura);
        confere("celular: tela estreita fica sem os números do fim (a legenda e a dica dizem)", (await pagina.$$("#curvaMovimentos .rotulo-fim-curva")).length === 0 && (await pagina.$$("#curvaMovimentos .ponto-curva")).length >= 2);
        await pagina.tap("#curvaMovimentos svg");
        await pagina.waitForTimeout(150);
        confere("celular: tocar mostra a dica (e ela fica depois de soltar o dedo)", (await pagina.$eval("#dicaCurvaMovimentos", d => !d.hidden)));
        const dentro = await pagina.$eval("#dicaCurvaMovimentos", d => { const c = d.getBoundingClientRect(); return c.left >= 0 && c.right <= window.innerWidth; });
        confere("celular: a dica fica dentro da tela", dentro);
        await pagina.tap("h2");
        confere("celular: tocar fora fecha a dica", await pagina.$eval("#dicaCurvaMovimentos", d => d.hidden));
        confere("celular: sem erros", erros.length === 0, erros);
        await contexto.close();
    }
});
