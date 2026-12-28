// Página Análise de fretes (analise-fretes.html, só admin): a abertura nos últimos 30 dias e a
// busca no banco (período, lixeira, as colunas, de 1000 em 1000, o banco fora), o resumo (fretes,
// valor, nosso custo, médias, viagens por dia), a tabela por transportadora, a comparação por
// cidade (alerta por modelo quando a mais usada cobra mais), o frete por modelo e cidade de
// outubro, o gráfico de viagens com a dica, os filtros, o período (semana, datas trocadas, os
// atalhos) e o celular. O 📥 Excel fica no teste-analise-fretes-excel e o frete por modelo e
// cidade no semestre (tendência e mês a mês) no teste-analise-fretes-modelo, com o mesmo apoio
// (os agendamentos e o banco simulado: nada aqui toca o Supabase de produção).
const { abrirAnaliseFretes, AGENDAMENTOS } = require("./apoio-analise-fretes.js");

abrirAnaliseFretes(async ({ confere, abrir, esperar, definirPeriodo, resumo, tabela, captura }) => {

    // ---------- abre: últimos 30 dias, busca no banco certo ----------
    const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, AGENDAMENTOS);

    const busca = await pagina.evaluate(() => {
        const consulta = window.__consultas.filter(item => item.tabela === "agendamentos").pop();
        return { chamadas: consulta.chamadas, de: document.getElementById("analiseDe").value, ate: document.getElementById("analiseAte").value };
    });
    const chamada = (nome) => busca.chamadas.find(item => item[0] === nome);
    const hoje = await pagina.evaluate(() => isoDaData(new Date()));
    const trintaDias = await pagina.evaluate(() => isoDaData(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() - 29)));
    confere("abre nos últimos 30 dias (com hoje)", busca.de === trintaDias && busca.ate === hoje, [busca.de, busca.ate]);
    confere("o atalho 30 dias fica marcado", await pagina.evaluate(() => document.querySelector('[data-arg="30"]').classList.contains("ativo")));
    confere("pede ao banco só o período", JSON.stringify(chamada("gte")) === JSON.stringify(["gte", "data", busca.de]) && JSON.stringify(chamada("lte")) === JSON.stringify(["lte", "data", busca.ate]), busca.chamadas);
    confere("sem os da lixeira", JSON.stringify(chamada("is")) === JSON.stringify(["is", "excluido_em", null]), busca.chamadas);
    confere("só as colunas que usa (com as do 📥 Excel)", !chamada("select")[1].includes("*") && ["frete_nossa", "ficha_locacao", "nf_remessa", "data_cobranca", "prazos_pagamento"].every(coluna => chamada("select")[1].includes(coluna)), chamada("select"));
    confere("na própria página, o menu não repete o link dela", await pagina.evaluate(() => !!document.querySelector('.topbar a[href="admin.html"]') && !document.querySelector('.topbar a[href="analise-fretes.html"]')));

    // ---------- outubro ----------
    await definirPeriodo(pagina, "2026-10-01", "2026-10-31");

    let r = await resumo(pagina);
    confere("conta 9 agendamentos (sem o cancelado e o de setembro)", (await pagina.innerText("#contagemAnalise")) === "9 agendamentos", await pagina.innerText("#contagemAnalise"));
    confere("resumo: fretes, com o que está sem transportadora", r["Fretes"][0] === "9" && r["Fretes"][1] === "1 sem transportadora", r["Fretes"]);
    confere("resumo: valor (só o que tem valor) e aviso dos sem valor", r["Valor dos fretes"][0] === "R$ 2.990,00" && r["Valor dos fretes"][1].includes("2 fretes sem valor"), r["Valor dos fretes"]);
    confere("resumo: nosso custo (conta do cliente fica fora; do dividido, só a nossa parte)", r["Nosso custo"][0] === "R$ 2.440,00" && r["Nosso custo"][1] === "R$ 550,00 por conta do cliente", r["Nosso custo"]);
    confere("resumo: frete médio", r["Frete médio"][0] === "R$ 427,14", r["Frete médio"]);
    confere("resumo: frete por máquina (2x conta 2)", r["Frete por máquina"][0] === "R$ 332,22" && r["Frete por máquina"][1] === "11 máquinas transportadas", r["Frete por máquina"]);
    confere("resumo: viagens por dia e o dia mais cheio", r["Viagens por dia"][0] === "1,3" && r["Viagens por dia"][1].includes("02/10 (2)"), r["Viagens por dia"]);

    let linhas = await tabela(pagina, "corpoTransportadorasAnalise");
    confere("por transportadora: mais fretes primeiro, sem transportadora por último", linhas.map(l => l[0]).join("|") === "Transp A|Transp B|(Sem transportadora)", linhas.map(l => l[0]));
    confere("Transp A: fretes, parte, valor, parte do valor, custo, médio, por máquina e sem valor", JSON.stringify(linhas[0]) === JSON.stringify(["Transp A", "5", "56%", "R$ 1.940,00", "65%", "R$ 1.940,00", "R$ 485,00", "R$ 323,33", "1"]), linhas[0]);
    confere("Transp B: nosso custo menor que o valor (cliente e dividido)", JSON.stringify(linhas[1]) === JSON.stringify(["Transp B", "3", "33%", "R$ 1.050,00", "35%", "R$ 500,00", "R$ 350,00", "R$ 350,00", ""]), linhas[1]);
    confere("a barrinha da parte acompanha o número", (await pagina.$eval("#corpoTransportadorasAnalise tr .preenchido-parte", barra => barra.style.width)).startsWith("55.5"));

    linhas = await tabela(pagina, "corpoCidadesAnalise");
    confere("cidades com 2 ou mais transportadoras (Blumenau só teve uma)", linhas.filter(l => l.length === 1).map(l => l[0].split(" · ")[0]).join("|") === "Brusque/SC|Itajaí/SC", linhas);
    confere("coleta conta a cidade da origem (Transp B em Brusque)", linhas.some(l => l[0] === "Transp B" && l[1] === "1" && l[2] === "R$ 250,00"), linhas);
    confere("Brusque: no mesmo modelo (WAE15, 1 máquina) as duas fizeram 1 frete: sem alerta", !linhas.find(l => l[0].startsWith("Brusque")).join(" ").includes("⚠️"), linhas);
    confere("Itajaí: alerta do modelo em que a mais usada cobra mais", linhas.find(l => l[0].startsWith("Itajaí"))[0].includes("⚠️ WAE15: Transp A é a mais usada e cobra 30% a mais que Transp B"), linhas.find(l => l[0].startsWith("Itajaí")));

    // ---------- frete por modelo e cidade (outubro) ----------
    confere("modelo e cidade: o que entra e o que fica de fora", (await pagina.innerText("#foraPrecoModelo")) === "6 entregas e coletas entram na conta; ficam de fora 1 com mais de uma máquina, 1 sem valor.", await pagina.innerText("#foraPrecoModelo"));
    linhas = await tabela(pagina, "corpoPrecoModelo");
    confere("modelo: só fretes de 1 máquina (o de 2x WAE15 + WTE14 fica fora), sem tendência sem frete na 2ª metade", JSON.stringify(linhas) === JSON.stringify([
        ["WAE15", "5", "R$ 398,00", "R$ 250,00", "R$ 540,00", "R$ 400,00 em 12/10/2026", "—"],
        ["WTE14", "1", "R$ 400,00", "R$ 400,00", "R$ 400,00", "R$ 400,00 em 05/10/2026", "—"]
    ]), linhas);
    confere("modelo: as caixas com os modelos e as cidades do período", JSON.stringify(await pagina.$$eval("#analiseModelo option", o => o.map(x => x.value))) === JSON.stringify(["", "WAE15", "WTE14"]) && (await pagina.$$eval("#analiseCidade option", o => o.length)) === 4);
    await pagina.click('#corpoPrecoModelo button[data-arg="WAE15"]');
    linhas = await tabela(pagina, "corpoPrecoModelo");
    confere("clicar no modelo: uma linha por cidade (a coleta conta a cidade da origem)", (await pagina.inputValue("#analiseModelo")) === "WAE15" && (await pagina.innerText("#tituloNomePreco")) === "Cidade" && JSON.stringify(linhas) === JSON.stringify([
        ["Itajaí/SC", "3", "R$ 480,00", "R$ 400,00", "R$ 540,00", "R$ 400,00 em 12/10/2026", "—"],
        ["Brusque/SC", "2", "R$ 275,00", "R$ 250,00", "R$ 300,00", "R$ 250,00 em 03/10/2026", "—"]
    ]), linhas);
    confere("com o modelo, a caixa de cidade só tem as dele", JSON.stringify(await pagina.$$eval("#analiseCidade option", o => o.map(x => x.value))) === JSON.stringify(["", "Brusque/SC", "Itajaí/SC"]));
    await pagina.selectOption("#analiseTipo", "Troca técnica");
    confere("tipo que não é entrega nem coleta: explica", (await pagina.innerText("#corpoPrecoModelo")).includes("Esta comparação usa só entregas e coletas"), await pagina.innerText("#corpoPrecoModelo"));
    await pagina.selectOption("#analiseTipo", "");
    await pagina.click("#btnLimparPreco");
    confere("✕ Limpar volta para todos os modelos (e o botão some)", (await pagina.inputValue("#analiseModelo")) === "" && (await tabela(pagina, "corpoPrecoModelo")).length === 2 && !(await pagina.isVisible("#btnLimparPreco")));

    // ---------- gráfico ----------
    confere("uma coluna por dia com viagem (31 dias, 7 com viagem)", (await pagina.$$("#graficoViagens .barra-viagens")).length === 7 && (await pagina.innerText("#tituloViagens")) === "Viagens por dia");
    // a letra do site (Inter) chegando depois muda a altura do texto e o gráfico desce:
    // mede só com ela carregada, senão o mouse cai fora do gráfico
    await pagina.evaluate(() => document.fonts.ready.then(() => true));
    const caixa = await pagina.$eval("#graficoViagens svg", svg => { const c = svg.getBoundingClientRect(); return { x: c.x, y: c.y, w: c.width, h: c.height }; });
    const passo = (caixa.w - 32 - 8) / 31;
    await pagina.mouse.move(caixa.x + 32 + passo * 1.5, caixa.y + caixa.h - 30);
    let dica = await pagina.innerText("#dicaViagens");
    confere("passar o mouse: dia, viagens, valor e quem fez", dica.includes("sex, 02/10") && dica.includes("2 viagens") && dica.includes("R$ 900,00 em fretes") && dica.includes("Transp A: 2"), dica);
    confere("a coluna fica em destaque", (await pagina.$$("#graficoViagens .barra-viagens.destacada")).length === 1);
    await pagina.mouse.move(caixa.x + 32 + passo * 3.5, caixa.y + 20);
    dica = await pagina.innerText("#dicaViagens");
    confere("o alto da coluna (fora da barra) também responde; dia vazio diz isso", dica.includes("dom, 04/10") && dica.includes("Nenhuma viagem"), dica);
    await pagina.mouse.move(caixa.x + caixa.w / 2, caixa.y + caixa.h + 60);
    confere("saiu do gráfico: a dica some", await pagina.$eval("#dicaViagens", d => d.hidden));
    await pagina.click(".numeros-viagens summary");
    linhas = await tabela(pagina, "corpoViagensAnalise");
    confere("os números do gráfico em tabela (só dias com viagem)", linhas.length === 7 && JSON.stringify(linhas[0]) === JSON.stringify(["sex, 02/10", "2", "R$ 900,00", "Transp A: 2"]), linhas[0]);
    await pagina.screenshot({ path: captura("analise-fretes.png"), fullPage: true });

    // ---------- filtros ----------
    await pagina.selectOption("#analiseTipo", "Coleta");
    r = await resumo(pagina);
    confere("tipo Coleta: só a coleta, por conta do cliente", r["Fretes"][0] === "1" && r["Valor dos fretes"][0] === "R$ 250,00" && r["Nosso custo"][0] === "R$ 0,00", r);
    confere("tipo mostra o nome da tela (Transferência entre obras)", await pagina.evaluate(() => [...document.getElementById("analiseTipo").options].some(opcao => opcao.value === "Transferência" && opcao.text === "Transferência entre obras")));
    await pagina.selectOption("#analiseTipo", "");
    await pagina.check("#analiseConcluidos");
    confere("só concluídos", (await resumo(pagina))["Fretes"][0] === "7", (await resumo(pagina))["Fretes"]);
    await pagina.uncheck("#analiseConcluidos");

    await definirPeriodo(pagina, "2026-01-01", "2026-10-31");
    confere("período longo: uma coluna por semana", (await pagina.innerText("#tituloViagens")) === "Viagens por semana" && (await pagina.$$("#graficoViagens .barra-viagens")).length === 4, (await pagina.$$("#graficoViagens .barra-viagens")).length);
    confere("a semana na tabela: segunda a domingo", (await tabela(pagina, "corpoViagensAnalise"))[1][0] === "28/09 a 04/10" && (await tabela(pagina, "corpoViagensAnalise"))[1][1] === "3", (await tabela(pagina, "corpoViagensAnalise"))[1]);
    confere("nenhum atalho marcado com datas escolhidas à mão", await pagina.evaluate(() => !document.querySelector(".atalhos-periodo .ativo")));

    await definirPeriodo(pagina, "2026-10-31", "2026-10-01");
    confere("data inicial depois da final: avisa", (await pagina.innerText("#corpoTransportadorasAnalise")).includes("a data inicial não pode passar da final"));

    await pagina.click('[data-arg="mes-passado"]');
    await esperar(pagina, () => !carregandoAnalise);
    const mesPassado = await pagina.evaluate(() => [document.getElementById("analiseDe").value, document.getElementById("analiseAte").value, periodoDoAtalho("mes-passado", new Date(2026, 0, 17))]);
    confere("mês passado: do dia 1 ao último dia (e em janeiro volta para dezembro)", mesPassado[0].endsWith("-01") && mesPassado[2].de === "2025-12-01" && mesPassado[2].ate === "2025-12-31", mesPassado);
    confere("o atalho clicado fica marcado", await pagina.evaluate(() => document.querySelector('[data-arg="mes-passado"]').classList.contains("ativo")));

    await pagina.click('[data-arg="365"]');
    await esperar(pagina, () => !carregandoAnalise);
    const dozeMeses = await pagina.evaluate(() => [document.getElementById("analiseDe").value, document.getElementById("analiseAte").value, isoDaData(new Date()), isoDaData(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() - 364))]);
    confere("12 meses: os últimos 365 dias, com hoje (e fica marcado)", dozeMeses[0] === dozeMeses[3] && dozeMeses[1] === dozeMeses[2] && await pagina.evaluate(() => document.querySelector('[data-arg="365"]').classList.contains("ativo")), dozeMeses);

    confere("sem erros no console", erros.length === 0, erros);
    await contexto.close();

    // ---------- celular ----------
    {
        const { contexto, pagina, erros } = await abrir({ width: 390, height: 844 }, AGENDAMENTOS, { celular: true });
        await definirPeriodo(pagina, "2026-10-01", "2026-10-31");
        const larguras = await pagina.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
        confere("celular: a página não passa da largura da tela (as tabelas rolam dentro)", larguras[0] <= larguras[1], larguras);
        const caixa = await pagina.$eval("#graficoViagens svg", svg => svg.getBoundingClientRect().width);
        confere("celular: o gráfico cabe na tela", caixa <= larguras[1], caixa);
        await pagina.tap("#graficoViagens svg");
        await pagina.waitForTimeout(150);
        confere("celular: tocar no gráfico mostra a dica (e ela fica depois de soltar o dedo)", !(await pagina.$eval("#dicaViagens", d => d.hidden)));
        await pagina.tap("h2");
        confere("celular: tocar fora do gráfico fecha a dica", await pagina.$eval("#dicaViagens", d => d.hidden));
        await pagina.tap('#corpoPrecoModelo button[data-arg="WAE15"]');
        await pagina.tap('#corpoPrecoModelo button[data-arg="Itajaí/SC"]');
        const comDetalhe = await pagina.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
        confere("celular: o detalhe do modelo na cidade também cabe (as tabelas rolam dentro)", (await pagina.isVisible("#detalhePrecoModelo")) && comDetalhe[0] <= comDetalhe[1], comDetalhe);
        await pagina.screenshot({ path: captura("analise-fretes-celular.png"), fullPage: true });
        confere("celular: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- muitos agendamentos: busca de 1000 em 1000 ----------
    {
        const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, [], { quantos: 2300 });
        await definirPeriodo(pagina, "2026-10-01", "2026-10-31");
        const faixas = await pagina.evaluate(() => window.__consultas.filter(item => item.tabela === "agendamentos").slice(-3).map(item => item.chamadas.find(chamada => chamada[0] === "range")));
        confere("busca em páginas de 1000 até acabar", (await pagina.innerText("#contagemAnalise")) === "2.300 agendamentos" && JSON.stringify(faixas) === JSON.stringify([["range", 0, 999], ["range", 1000, 1999], ["range", 2000, 2999]]), faixas);
        confere("muitos: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- banco fora ----------
    {
        const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, [], { falha: true });
        await esperar(pagina, () => !carregandoAnalise);
        confere("falha no banco: avisa nas tabelas", (await pagina.innerText("#corpoTransportadorasAnalise")).includes("Não foi possível carregar os agendamentos"));
        confere("falha no banco: registra o erro para o admin", erros.some(texto => texto.includes("[analise-fretes] Falha ao carregar")), erros);
        await contexto.close();
    }

});
