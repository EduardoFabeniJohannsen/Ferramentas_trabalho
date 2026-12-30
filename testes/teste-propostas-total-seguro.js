// Propostas (propostas.html): o total com seguro (digitar o total que o cliente quer pagar, com
// o seguro, dá o valor desejado; com 2 períodos divide o total; fica salvo), o tipo do Zap pelo
// código do modelo, o resumo da proposta, o frete dentro do total (terceirizado, ou na locação
// complementar com a bitributação), o 📋 dos valores no formato do Zoho e o Copiar frete da
// locação complementar (pela cidade de saída). Banco simulado: nada aqui toca o Supabase de
// produção. As regras são as de mentira do dados-regras-comerciais.js: seguro de 10% (locação =
// total / 1,1), bitributação de 50% e o boleto do frete de 10 dias.
const { abrirPropostas } = require("./apoio-propostas.js");

abrirPropostas(async ({ pagina, confere, captura, abrir, fecharConfig, escolher, preencher, usarTabela, zapAtual, linhaZap, resumo, desejado, freteLocComp, OBS }) => {

    // como a tela ficava depois do Limpar tudo (teste-propostas.js): o formulário vazio e o Boleto escolhido
    await escolher("Boleto");
    await fecharConfig();

    // ---------- total com seguro ----------
    // o tipo do Zap sai do código do modelo; TL é telescópica (WTLD41 era barrado como "fora do padrão")
    const modelos = await pagina.evaluate(() =>
        ["WTLD41", "WTLE20", "WTE12", "WTD15", "WAE18", "WAD26", "WME10", "WQ8", "WQE12", "WT12", "WXE10", "WAE"]
            .map(modelo => [modelo, partesDoModeloZap(modelo)]));
    const textoModelo = (p) => p ? [p.tipo, p.energia, p.altura].filter(Boolean).join(" ") : null;
    confere(
        "Zap: tipo pelo código do modelo (telescópica, tesoura, articulada, mastro, quick up; só a quick up pode vir sem o motor)",
        JSON.stringify(modelos.map(([m, p]) => [m, textoModelo(p)])) === JSON.stringify([
            ["WTLD41", "Telescópica diesel 41"], ["WTLE20", "Telescópica elétrica 20"], ["WTE12", "Tesoura elétrica 12"],
            ["WTD15", "Tesoura diesel 15"], ["WAE18", "Articulada elétrica 18"], ["WAD26", "Articulada diesel 26"],
            ["WME10", "Mastro elétrica 10"], ["WQ8", "Quick Up 8"], ["WQE12", "Quick Up elétrica 12"],
            ["WT12", null], ["WXE10", null], ["WAE", null]
        ]),
        modelos.map(([m, p]) => [m, textoModelo(p)])
    );
    const titulos = await pagina.evaluate(() => ["WAE18", "WQ8", "WQE12"].map(textoModeloZap));
    confere("Zap: linha do modelo (quick up sem o motor sai sem ele, sem espaço sobrando)", JSON.stringify(titulos) === JSON.stringify([
        "WAE18 Articulada elétrica – 18 metros de altura de trabalho",
        "WQ8 Quick Up – 8 metros de altura de trabalho",
        "WQE12 Quick Up elétrica – 12 metros de altura de trabalho"
    ]), titulos);

    await usarTabela();
    await preencher();
    await pagina.fill(".descTotalSeguro", "5.000,00");
    // 5.000,00 / 1,1 = 4.545,45 de locação e 454,55 de seguro
    confere("total com seguro preenche o valor desejado", (await pagina.inputValue(".descValorDesejado")) === "4.545,45", await pagina.inputValue(".descValorDesejado"));
    let rs = await resumo();
    confere("resumo: tabela, desconto, locação, seguro e máquina + seguro", rs.eq[0]?.titulo === "WAE18" && rs.eq[0].linhas["Tabela"] === "R$ 5.500,00" && rs.eq[0].linhas["Desconto"] === "R$ 954,55 (17,36%)" && rs.eq[0].linhas["Locação"] === "R$ 4.545,45" && rs.eq[0].linhas["Seguro (10%)"] === "R$ 454,55" && rs.eq[0].linhas["Máquina + seguro"] === "R$ 5.000,00", rs.eq[0]);
    confere("resumo: frete terceirizado fora do valor final", rs.frete.linhas?.["Entrega + retirada"] === "R$ 1.000,00" && rs.total.linhas["Valor final"] === "R$ 5.000,00" && rs.total.linhas["Com o frete terceirizado"] === "R$ 6.000,00", [rs.frete, rs.total]);
    confere("o bloco do desconto fica só com os campos", (await pagina.innerText(".desconto-item-resultado")) === "");
    let zap = await zapAtual();
    confere("Zap: total máquina + seguro bate com o digitado", linhaZap(zap, "Total máquina + seguro").endsWith("R$ 5.000,00*"), linhaZap(zap, "Total máquina + seguro"));
    confere("Zap: locação e seguro iguais aos do resumo", linhaZap(zap, "Valor da locação").endsWith("R$ 4.545,45") && linhaZap(zap, "Seguro contra").endsWith("R$ 454,55"), [linhaZap(zap, "Valor da locação"), linhaZap(zap, "Seguro contra")]);
    confere("Zap: frete terceirizado avisa o boleto da transportadora, com os dias da regra", zap.includes("(Nosso frete é terceirizado, sendo um boleto na entrega e outro na retirada, boleto com vencimento em 10 dias)"), linhaZap(zap, "terceirizado"));

    await pagina.fill("#periodo", "60");
    rs = await resumo();
    // 4.545,45 / 2 períodos = 2.272,73; o desconto de 1 período: 6.000,00 - 2.272,73 = 3.727,27
    confere("com 2 períodos divide o total", (await pagina.inputValue(".descValorDesejado")) === "2.272,73" && rs.periodo === "60 dias (2 períodos de 30)" && rs.eq[0].linhas["Locação"] === "R$ 4.545,45" && rs.eq[0].linhas["Tabela"] === "R$ 12.000,00" && rs.eq[0].linhas["Máquina + seguro"] === "R$ 5.000,00", [await pagina.inputValue(".descValorDesejado"), rs.periodo, rs.eq[0]]);
    confere("com 2 períodos o desconto é o de 1 período (o % é o mesmo)", rs.eq[0].linhas["Desconto"] === "R$ 3.727,27 (62,12%)" && rs.eq[0].notas.startsWith("de 1 período (30 dias)"), rs.eq[0]);
    zap = await zapAtual();
    confere("Zap com 2 períodos continua no total digitado", linhaZap(zap, "Total máquina + seguro").endsWith("R$ 5.000,00*"), linhaZap(zap, "Total máquina + seguro"));

    await pagina.waitForTimeout(100);
    await abrir();
    confere("recarregar mantém o total com seguro", (await pagina.inputValue(".descTotalSeguro")) === "5.000,00");
    await usarTabela();
    confere("recarregado recalcula pelo total", (await pagina.inputValue(".descValorDesejado")) === "2.272,73", await pagina.inputValue(".descValorDesejado"));

    await pagina.fill(".descPercentual", "10");
    confere("digitar % limpa o total com seguro", (await pagina.inputValue(".descTotalSeguro")) === "" && (await pagina.inputValue(".descValorDesejado")) === "5.400,00");
    // 6.600,00 / 1,1 / 2 períodos = 3.000,00
    await pagina.fill(".descTotalSeguro", "6600");
    confere("digitar o total limpa o %", (await pagina.inputValue(".descPercentual")) === "" && (await pagina.inputValue(".descValorDesejado")) === "3.000,00", await pagina.inputValue(".descValorDesejado"));
    await pagina.screenshot({ path: captura("23-propostas-total-seguro.png") });

    // ---------- frete no total com seguro ----------
    await pagina.fill("#periodo", "28");
    await pagina.fill(".descTotalSeguro", "5.000,00");
    rs = await resumo();
    confere("frete fora do total por padrão", (await pagina.innerText("#btnFreteNoTotal")).includes("Não") && (await desejado()) === "4.545,45" && !rs.frete.notas.includes("Dentro do Total"), rs.frete);

    await pagina.click("#btnFreteNoTotal");
    rs = await resumo();
    // (5.000,00 - 1.000,00 de frete) / 1,1 = 3.636,36 de locação e 363,64 de seguro
    confere("frete terceirizado: ida e volta sem bitributação", (await desejado()) === "3.636,36" && !(await pagina.isVisible("#btnBitributacaoDesconto")) && rs.frete.linhas["Entrega + retirada"] === "R$ 1.000,00" && rs.frete.notas.includes("Dentro do Total com seguro do WAE18"), [await desejado(), rs.frete]);
    confere("resumo com o frete dentro do total", rs.eq[0].linhas["Locação"] === "R$ 3.636,36" && rs.eq[0].linhas["Seguro (10%)"] === "R$ 363,64" && rs.total.linhas["Valor final"] === "R$ 4.000,00" && rs.total.linhas["Com o frete terceirizado"] === "R$ 5.000,00", [rs.eq[0], rs.total]);

    await pagina.evaluate(() => alternarLocacaoComplementar());
    rs = await resumo();
    // frete 1.000,00 + 50% = 1.500,00; (5.000,00 - 1.500,00) / 1,1 = 3.181,82
    confere("locação complementar com bitributação: frete x 2 + 50%", (await desejado()) === "3.181,82" && await pagina.isVisible("#btnBitributacaoDesconto") && rs.frete.linhas["Locação complementar"] === "R$ 1.500,00" && rs.frete.notas.includes("R$ 500,00 x 2 (ida e volta) + 50% bitributação") && rs.total.linhas["Valor final com frete"] === "R$ 5.000,00", [await desejado(), rs.frete, rs.total]);
    zap = await zapAtual();
    confere("Zap: total com frete +50% bate com o digitado", linhaZap(zap, "Total máquina + seguro").endsWith("R$ 5.000,00*") && linhaZap(zap, "Total máquina + seguro").includes("(+50%)"), linhaZap(zap, "Total máquina + seguro"));

    // 📋 do resumo: copia desconto e locação complementar no formato do Zoho
    const zoho = await pagina.evaluate(async () => {
        const copiados = [];
        for(const botao of document.querySelectorAll("#conteudoResumo .resumo-zoho")){
            window.__copiado = null;
            botao.click();
            await new Promise(r => setTimeout(r, 30));
            copiados.push([(botao.closest(".resumo-linha")?.querySelector(".resumo-rotulo").innerText || botao.closest(".resumo-nota").innerText).trim(), window.__copiado]);
        }
        return { copiados, toast: document.getElementById("toast").innerText };
    });
    const descontoTela = rs.eq[0].linhas["Desconto"] || "";
    const descontoZoho = descontoTela.replace(/^R\$ /, "").replace(/ \(.*$/, "").replace(/\./g, "").replace(",", ".");
    confere("📋 Zoho: só no desconto e na locação complementar", zoho.copiados.map(z => z[0]).join() === "Desconto,Locação complementar", zoho);
    confere("📋 Zoho: sem o ponto do milhar e com ponto nos centavos", /^\d+\.\d\d$/.test(descontoZoho) && zoho.copiados[0][1] === descontoZoho && zoho.copiados[1][1] === "1500.00" && zoho.toast.includes("1500.00 copiado"), [zoho, descontoTela]);
    confere("formato Zoho: milhões e centavos", (await pagina.evaluate(() => [formatarNumeroPonto(1234567.891), formatarNumeroPonto(0.5), formatarNumeroPonto(2160)].join())) === "1234567.89,0.50,2160.00");
    // o formato guardado (helpers.js) dá o mesmo texto que o toLocaleString de 2 casas
    const moedaDiferente = await pagina.evaluate(() => [0, -0, 0.005, 1.005, 2.675, 999.995, -1234.567, 123456789.995, 1e21, NaN, Infinity, "12.5", "1,5", "", null, undefined]
        .filter(valor => formatarMoedaBR(valor) !== Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
        .map(valor => [String(valor), formatarMoedaBR(valor)]));
    confere("formatarMoedaBR: o mesmo texto do toLocaleString (arredondamento, negativo, milhões, texto, vazio)", moedaDiferente.length === 0, moedaDiferente);

    // o Copiar frete segue a locação complementar do ⚙️; as observações do fim (OBS): o valor sujeito
    // a alterações e a validade, os dias da regra depois de hoje
    confere("a barra de cima não tem mais os botões de frete", (await pagina.locator(".topbar button", { hasText: "Frete" }).count()) === 0);
    await pagina.fill("#cidade", " Brusque ");
    let locComp = await freteLocComp();
    confere("Copiar frete avisa qual copiou", (await pagina.innerText("#toast")).includes("Frete (locação complementar) copiado"), await pagina.innerText("#toast"));
    confere("Copiar frete (locação complementar): entrega e retirada com as cidades", locComp === "- FRETE INCLUSO NO ITEM LOCAÇÃO COMPLEMENTAR\n  - ENTREGA ( ITAJAÍ x BRUSQUE )\n  - RETIRADA ( BRUSQUE x ITAJAÍ )\n- CNPJ da NF de remessa - Filial de Itajaí\n- CNPJ da cobrança da locação - Matriz Eldorado" + OBS, locComp);
    await pagina.evaluate(() => { cidadeSaidaAtual = "JOINVILLE"; });
    locComp = await freteLocComp();
    confere("Copiar frete (locação complementar): sai da cidade de saída escolhida, e a NF de remessa pela filial dela", locComp === "- FRETE INCLUSO NO ITEM LOCAÇÃO COMPLEMENTAR\n  - ENTREGA ( JOINVILLE x BRUSQUE )\n  - RETIRADA ( BRUSQUE x JOINVILLE )\n- CNPJ da NF de remessa - Filial de Joinville\n- CNPJ da cobrança da locação - Matriz Eldorado" + OBS, locComp);
    await pagina.evaluate(() => { cidadeSaidaAtual = "ITAJAI"; });
    await pagina.fill("#cidade", "");
    locComp = await freteLocComp();
    confere("Copiar frete (locação complementar): sem cidade não copia e avisa", locComp === null && (await pagina.innerText("#toast")).includes("Informe a cidade"), [locComp, await pagina.innerText("#toast")]);
    await pagina.fill("#cidade", "Brusque");

});
