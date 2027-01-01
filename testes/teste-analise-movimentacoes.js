// Página "Análise de movimentações" (analise-movimentacoes.html, só admin): máquinas que saíram
// (entrega e a que vai na troca técnica) e que voltaram (coleta e a recolha da troca), saldo,
// transferências e fretes frustrados à parte, gráfico com saídas para cima e retornos para baixo
// (com a dica), por modelo e por cliente (com o Total e o "Mostrar todos"), "Só concluídos", o
// período e a busca no banco. Os filtros do ⚙️ Filtros e a busca do cliente ficam no
// teste-analise-movimentacoes-filtros.js, a ordem das tabelas no -tabelas.js e a curva no -curva.js.
// Os números esperados foram feitos à mão a partir dos agendamentos do apoio. Banco simulado: nada
// aqui toca o Supabase de produção.
const { abrirAnaliseMovimentos, AGENDAMENTOS } = require("./apoio-analise-movimentacoes.js");

abrirAnaliseMovimentos(async ({ confere, abrir, esperar, definirPeriodo, resumo, tabela, captura }) => {

    // ---------- abre: últimos 30 dias, busca no banco certo ----------
    const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, AGENDAMENTOS);

    const busca = await pagina.evaluate(() => {
        const consulta = window.__consultas.filter(item => item.tabela === "agendamentos").pop();
        return { chamadas: consulta.chamadas, de: document.getElementById("movimentosDe").value, ate: document.getElementById("movimentosAte").value };
    });
    const chamada = (nome) => busca.chamadas.find(item => item[0] === nome);
    const hoje = await pagina.evaluate(() => isoDaData(new Date()));
    const trintaDias = await pagina.evaluate(() => isoDaData(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() - 29)));
    confere("abre nos últimos 30 dias (com hoje)", busca.de === trintaDias && busca.ate === hoje, [busca.de, busca.ate]);
    confere("o atalho 30 dias fica marcado", await pagina.evaluate(() => document.querySelector('[data-arg="30"]').classList.contains("ativo")));
    confere("pede ao banco só o período, sem os da lixeira", JSON.stringify(chamada("gte")) === JSON.stringify(["gte", "data", busca.de]) && JSON.stringify(chamada("lte")) === JSON.stringify(["lte", "data", busca.ate]) && JSON.stringify(chamada("is")) === JSON.stringify(["is", "excluido_em", null]), busca.chamadas);
    const colunas = chamada("select")[1];
    confere("só as colunas que usa (com a recolha da troca, o vendedor e os endereços da cidade)", !colunas.includes("*") && ["plataforma_recolha", "cliente", "vendedor", "origem_endereco", "destino_endereco", "destino_nome"].every(coluna => colunas.includes(coluna)), colunas);
    confere("na própria página, o menu não repete o link dela (e tem o da Análise de fretes)", await pagina.evaluate(() => !!document.querySelector('.topbar a[href="analise-fretes.html"]') && !document.querySelector('.topbar a[href="analise-movimentacoes.html"]')));

    // ---------- outubro ----------
    await definirPeriodo(pagina, "2026-10-01", "2026-10-31");

    let r = await resumo(pagina);
    confere("conta 11 agendamentos (sem o cancelado e o de setembro)", (await pagina.innerText("#contagemMovimentos")) === "11 agendamentos", await pagina.innerText("#contagemMovimentos"));
    confere("saídas: entregas e a máquina que vai na troca ('2x' conta 2)", r["Saídas"][0] === "6" && r["Saídas"][1] === "em 3 entregas e 1 troca técnica", r["Saídas"]);
    confere("retornos: coletas e a recolha da troca (coleta sem máquina conta 1)", r["Retornos"][0] === "5" && r["Retornos"][1] === "em 3 coletas e 1 troca técnica", r["Retornos"]);
    confere("saldo com sinal", r["Saldo"][0] === "+1" && r["Saldo"][1] === "saíram mais do que voltaram", r["Saldo"]);
    confere("máquinas por dia (11 em 6 dias) e o dia mais cheio", r["Máquinas por dia"][0] === "1,8" && r["Máquinas por dia"][1].includes("02/10 (4)"), r["Máquinas por dia"]);
    confere("transferências (entre obras e entre unidades) fora do saldo", r["Transferências"][0] === "3" && r["Transferências"][1] === "2 agendamentos entre obras, unidades ou de contrato (fora do saldo)", r["Transferências"]);
    confere("frete frustrado fora do saldo", r["Fretes frustrados"][0] === "1", r["Fretes frustrados"]);
    confere("manutenção terceirizada fora do saldo, no seu cartão (e não nas transferências nem nas tabelas)", JSON.stringify(r["Manutenções"]) === JSON.stringify(["1", "1 agendamento para a oficina de fora ou de volta (fora do saldo)"]) && !(await pagina.innerText("#corpoClientesMovimentos")).includes("Oficina Zeta"), r["Manutenções"]);
    const entregaColeta = await pagina.evaluate(() => movimentosDaLinha({ id: 50, data: "2026-10-20", tipo: "Entrega/Coleta", status: "Confirmado", plataforma: "WTE16R010", plataforma_recolha: "WTE12R020", cliente: "X" }).map(m => `${m.sentido}:${m.modelo}`).join(" "));
    confere("entrega/coleta: a máquina nova sai e a outra volta", entregaColeta === "saida:WTE16 retorno:WTE12", entregaColeta);
    const trocaContrato = await pagina.evaluate(() => movimentosDaLinha({ id: 51, data: "2026-10-20", tipo: "Troca de contrato", status: "Confirmado", plataforma: "WTE16R010", cliente: "X" }).map(m => `${m.sentido}:${m.modelo}`).join(" "));
    confere("troca de contrato: de um cliente direto para outro, com as transferências (fora do saldo)", trocaContrato === "transferencia:WTE16" && await pagina.evaluate(() => somarMovimentos(movimentosDaLinha({ id: 51, data: "2026-10-20", tipo: "Troca de contrato", status: "Confirmado", plataforma: "WTE16R010", cliente: "X" })).transferencias === 1), trocaContrato);

    let linhas = await tabela(pagina, "corpoModelosMovimentos");
    confere("por modelo: mais movimento primeiro, com o Total, sem máquina por último (transferência não entra)", JSON.stringify(linhas) === JSON.stringify([["WTE12", "4", "3", "+1", "7"], ["WAE15", "2", "1", "+1", "3"], ["Sem máquina informada", "0", "1", "−1", "1"]]), linhas);

    linhas = await tabela(pagina, "corpoClientesMovimentos");
    confere("por cliente: o mesmo cliente em minúsculas ou com LTDA fica junto; sem cliente por último", JSON.stringify(linhas) === JSON.stringify([["Construtora Alfa", "5", "3", "+2", "8"], ["Beta Obras", "1", "1", "0", "2"], ["(Sem cliente)", "0", "1", "−1", "1"]]), linhas);
    confere("poucos clientes: sem o botão Mostrar todos", await pagina.$eval("#btnTodosClientes", botao => botao.hidden && botao.offsetParent === null));

    // ---------- gráfico ----------
    confere("saídas sobem nos dias com saída e retornos descem nos dias com retorno", (await pagina.$$("#graficoMovimentos .barra-saida")).length === 3 && (await pagina.$$("#graficoMovimentos .barra-retorno")).length === 4 && (await pagina.innerText("#tituloMovimentos")) === "Saídas e retornos por dia");
    const posicoes = await pagina.evaluate(() => {
        const base = document.querySelector("#graficoMovimentos .base-grafico").getAttribute("y1");
        const caixa = (seletor) => { const c = document.querySelector(seletor).getBBox(); return { y: c.y, height: c.height }; };
        return { base: Number(base), saida: caixa("#graficoMovimentos .barra-saida"), retorno: caixa("#graficoMovimentos .barra-retorno") };
    });
    confere("saída acima da linha do zero e retorno abaixo, sem encostar nela", posicoes.saida.y + posicoes.saida.height <= posicoes.base - 0.9 && posicoes.retorno.y >= posicoes.base + 0.9, posicoes);
    const legenda = await pagina.innerText(".legenda-movimentos");
    confere("legenda das duas cores", legenda.includes("Saídas") && legenda.includes("Retornos"), legenda);
    // a letra do site (Inter) chegando depois muda a altura do texto e o gráfico desce:
    // mede só com ela carregada, senão o mouse cai fora do gráfico
    await pagina.evaluate(() => document.fonts.ready.then(() => true));
    const caixa = await pagina.$eval("#graficoMovimentos svg", svg => { const c = svg.getBoundingClientRect(); return { x: c.x, y: c.y, w: c.width, h: c.height }; });
    const passo = (caixa.w - 32 - 8) / 31;
    await pagina.mouse.move(caixa.x + 32 + passo * 4.5, caixa.y + 20);
    let dica = await pagina.innerText("#dicaMovimentos");
    confere("passar o mouse (no alto da coluna): dia, saídas, retornos e saldo", dica.includes("seg, 05/10") && dica.includes("1 saída") && dica.includes("1 retorno") && dica.includes("Saldo: 0"), dica);
    confere("as duas colunas do dia ficam em destaque", (await pagina.$$("#graficoMovimentos .destacada")).length === 2);
    await pagina.mouse.move(caixa.x + 32 + passo * 1.5, caixa.y + caixa.h - 30);
    dica = await pagina.innerText("#dicaMovimentos");
    confere("dia só com saídas", dica.includes("sex, 02/10") && dica.includes("4 saídas") && dica.includes("0 retornos") && dica.includes("Saldo: +4"), dica);
    await pagina.mouse.move(caixa.x + 32 + passo * 3.5, caixa.y + 20);
    confere("dia sem movimento diz isso", (await pagina.innerText("#dicaMovimentos")).includes("Nenhum movimento"));
    await pagina.mouse.move(caixa.x + caixa.w / 2, caixa.y + caixa.h + 60);
    confere("saiu do gráfico: a dica some", await pagina.$eval("#dicaMovimentos", d => d.hidden));
    await pagina.click(".numeros-viagens summary");
    linhas = await tabela(pagina, "corpoDiasMovimentos");
    confere("os números do gráfico em tabela (só dias com movimento)", linhas.length === 6 && JSON.stringify(linhas[0]) === JSON.stringify(["sex, 02/10", "4", "0", "+4"]), linhas);
    await pagina.screenshot({ path: captura("analise-movimentacoes.png"), fullPage: true });

    // ---------- só concluídos, período longo, período errado e atalhos ----------
    await pagina.check("#movimentosConcluidos");
    r = await resumo(pagina);
    confere("só concluídos (sem a coleta e a entrega confirmadas)", r["Saídas"][0] === "5" && r["Retornos"][0] === "4", r);
    await pagina.uncheck("#movimentosConcluidos");

    await definirPeriodo(pagina, "2026-01-01", "2026-10-31");
    linhas = await tabela(pagina, "corpoDiasMovimentos");
    confere("período longo: uma coluna por semana (segunda a domingo)", (await pagina.innerText("#tituloMovimentos")) === "Saídas e retornos por semana" && JSON.stringify(linhas) === JSON.stringify([["14/09 a 20/09", "1", "0", "+1"], ["28/09 a 04/10", "4", "1", "+3"], ["05/10 a 11/10", "1", "4", "−3"], ["12/10 a 18/10", "1", "0", "+1"]]), linhas);
    confere("nenhum atalho marcado com datas escolhidas à mão", await pagina.evaluate(() => !document.querySelector(".atalhos-periodo .ativo")));

    await definirPeriodo(pagina, "2026-10-31", "2026-10-01");
    confere("data inicial depois da final: avisa", (await pagina.innerText("#corpoModelosMovimentos")).includes("a data inicial não pode passar da final"));

    await pagina.click('[data-arg="mes-passado"]');
    await esperar(pagina, () => !carregandoMovimentos);
    confere("o atalho clicado fica marcado", await pagina.evaluate(() => document.querySelector('[data-arg="mes-passado"]').classList.contains("ativo")));

    confere("sem erros no console", erros.length === 0, erros);
    await contexto.close();

    // ---------- celular (como o iPhone: respeita a meta viewport) ----------
    {
        const { contexto, pagina, erros } = await abrir({ width: 390, height: 844 }, AGENDAMENTOS, { celular: true });
        await definirPeriodo(pagina, "2026-10-01", "2026-10-31");
        const larguras = await pagina.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
        confere("celular: a página não passa da largura da tela", larguras[0] <= larguras[1] && larguras[1] === 390, larguras);
        const largura = await pagina.$eval("#graficoMovimentos svg", svg => svg.getBoundingClientRect().width);
        confere("celular: o gráfico cabe na tela", largura <= larguras[1], largura);
        await pagina.tap("#graficoMovimentos svg");
        await pagina.waitForTimeout(150);
        confere("celular: tocar no gráfico mostra a dica (e ela fica depois de soltar o dedo)", !(await pagina.$eval("#dicaMovimentos", d => d.hidden)));
        await pagina.tap("h2");
        confere("celular: tocar fora do gráfico fecha a dica", await pagina.$eval("#dicaMovimentos", d => d.hidden));
        await pagina.screenshot({ path: captura("analise-movimentacoes-celular.png"), fullPage: true });
        confere("celular: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- muitos agendamentos: busca de 1000 em 1000; muitos clientes ----------
    {
        const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, [], { quantos: 2300 });
        await definirPeriodo(pagina, "2026-10-01", "2026-10-31");
        const faixas = await pagina.evaluate(() => window.__consultas.filter(item => item.tabela === "agendamentos").slice(-3).map(item => item.chamadas.find(chamada => chamada[0] === "range")));
        confere("busca em páginas de 1000 até acabar", (await pagina.innerText("#contagemMovimentos")) === "2.300 agendamentos" && JSON.stringify(faixas) === JSON.stringify([["range", 0, 999], ["range", 1000, 1999], ["range", 2000, 2999]]), faixas);
        confere("saídas com ponto de milhar", (await resumo(pagina))["Saídas"][0] === "2.300");
        confere("muitos clientes: mostra os 15 primeiros e o botão", (await tabela(pagina, "corpoClientesMovimentos")).length === 15 && (await pagina.innerText("#btnTodosClientes")) === "Mostrar todos os 20 clientes");
        await pagina.click("#btnTodosClientes");
        confere("Mostrar todos: os 20, e o botão volta para só os primeiros", (await tabela(pagina, "corpoClientesMovimentos")).length === 20 && (await pagina.innerText("#btnTodosClientes")) === "Mostrar só os 15 primeiros");
        confere("muitos: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- banco fora ----------
    {
        const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, [], { falha: true });
        await esperar(pagina, () => !carregandoMovimentos);
        confere("falha no banco: avisa nas tabelas e nos dois gráficos", (await pagina.innerText("#corpoModelosMovimentos")).includes("Não foi possível carregar os agendamentos") && (await pagina.innerText("#graficoMovimentos")).includes("Não foi possível carregar") && (await pagina.innerText("#curvaMovimentos")).includes("Não foi possível carregar"));
        confere("falha no banco: registra o erro para o admin", erros.some(texto => texto.includes("[analise-movimentacoes] Falha ao carregar")), erros);
        await contexto.close();
    }
});
