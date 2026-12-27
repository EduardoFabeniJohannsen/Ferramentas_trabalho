// Agenda, transportador: os concluídos e cancelados de até anteontem ficam numa barra com a contagem
// (agenda-dias-anteriores.js). O ⏪ Mostrar desenha as linhas e o Esconder junta de novo; a escolha
// fica salva por usuário e vale ao reabrir. Ontem e os de antes ainda abertos continuam na tabela; a
// pesquisa e o filtro de datas mostram tudo; a contagem segue os outros filtros; com Horário ▼ a
// barra fica no lugar dos dias dela e, ordenado por outra coluna, no alto; a expedição não tem
// barra; no celular ela vira uma faixa. Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const base = { tipo: "Entrega", horario: "08:00", transportadora: "Trans A", motorista: "Motorista A", periodo: "3 dias", frete: 300, frete_conta: "nossa", prazos_pagamento: [] };

// R001-R004: concluídos e cancelado de até anteontem (vão para a barra); R005 e R006: de antes, ainda
// abertos; R007: concluído ontem; R008 hoje; R009 depois de amanhã
const linhas = [
    { ...base, id: 1, status: "Concluído", data: dia(-10), plataforma: "WAE18R001", cliente: "Alfa Antiga" },
    { ...base, id: 2, tipo: "Coleta", status: "Concluído", data: dia(-5), plataforma: "WAE18R002", cliente: "Beta Antiga" },
    { ...base, id: 3, status: "Cancelado", data: dia(-3), horario: "09:00", plataforma: "WAE18R003", cliente: "Gama Cancelada" },
    { ...base, id: 4, status: "Concluído", data: dia(-2), plataforma: "WAE18R004", cliente: "Delta Anteontem" },
    // o menor frete: ordenado pelo Frete, vem antes dos que estão na barra
    { ...base, id: 5, status: "Confirmado", data: dia(-4), plataforma: "WAE18R005", cliente: "Epsilon Aberta", frete: 100 },
    { ...base, id: 6, status: "Em rota", data: dia(-3), horario: "07:00", plataforma: "WAE18R006", cliente: "Zeta Em Rota" },
    { ...base, id: 7, status: "Concluído", data: dia(-1), plataforma: "WAE18R007", cliente: "Eta Ontem" },
    { ...base, id: 8, status: "Confirmado", data: dia(0), plataforma: "WAE18R008", cliente: "Teta Hoje" },
    { ...base, id: 9, tipo: "Coleta", status: "A confirmar", data: dia(2), plataforma: "WAE18R009", cliente: "Iota Futura" }
];

// "dd/mm" de anteontem
const anteontem = dia(-2).slice(8, 10) + "/" + dia(-2).slice(5, 7);

const JUNTADA = "barra,dia,R005,dia,R006,dia,R007,dia,R008,dia,R009";

const ABERTA = "barra,dia,R001,dia,R002,dia,R005,dia,R006,R003,dia,R004,dia,R007,dia,R008,dia,R009";

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere }) => {

    // as linhas do corpo da tabela: "barra", "dia" (cabeçalho do dia) e o patrimônio de cada agendamento
    const sequencia = () => pagina.$$eval("#listaAgenda tbody tr", trs => trs.map(tr =>
        tr.classList.contains("ag-dias-anteriores") ? "barra"
            : tr.classList.contains("ag-dia") ? "dia"
            : ((tr.querySelector(".ag-titulo")?.textContent || "").match(/R\d{3}/) || ["?"])[0]
    ).join(","));

    const barra = () => pagina.evaluate(() => {
        const linha = document.querySelector("#listaAgenda tr.ag-dias-anteriores");
        if(!linha) return null;
        const botao = linha.querySelector("button.btn-dias-anteriores");
        return {
            botao: botao.textContent,
            aberta: botao.getAttribute("aria-expanded"),
            conta: linha.querySelector(".ag-dias-anteriores-conta").textContent,
            colunas: linha.querySelector("th").colSpan,
            titulos: document.querySelectorAll("#listaAgenda thead th").length
        };
    });

    const salvo = () => pagina.evaluate(() => localStorage.getItem("agendaDiasAnteriores:u1"));

    const clicarBarra = () => pagina.click("button.btn-dias-anteriores");

    const clicarTitulo = (id) => pagina.click(`.ag-cab-${id}`, { position: { x: 12, y: 8 } });

    const reabrir = async () => {
        await pagina.reload();
        await pagina.waitForSelector("tr.ag-item");
    };

    // ---------- abre juntado ----------
    confere("abre no transportador", await pagina.evaluate(() => modoVisualizacao) === "transportador");
    confere("os concluídos e cancelados de até anteontem ficam na barra, no lugar deles; ontem e os de antes ainda abertos continuam",
        await sequencia() === JUNTADA, await sequencia());
    let b = await barra();
    confere("a barra: ⏪ Mostrar, fechada, a contagem ao lado e a largura da tabela toda",
        b?.botao === "⏪ Mostrar os dias anteriores ▾" && b.aberta === "false" &&
        b.conta === `Até anteontem (${anteontem}): 3 concluídos e 1 cancelado` && b.colunas === b.titulos && b.titulos > 3, b);
    confere("a contagem do alto conta todos, também os da barra", (await pagina.innerText("#contagemAgenda")).startsWith("9 agendamento(s)"), await pagina.innerText("#contagemAgenda"));
    confere("o texto do botão não leva a contagem (o Histórico de uso junta os cliques num item só)",
        await pagina.$eval("button.btn-dias-anteriores", botao => rotuloDoElementoUso(botao, "data-clique")) === "⏪ Mostrar os dias anteriores ▾");
    await pagina.screenshot({ path: captura("agenda-dias-anteriores.png") });

    // ---------- mostrar, lembrar, esconder ----------
    await clicarBarra();
    confere("⏪ Mostrar: as linhas e os dias deles aparecem, com a barra no alto", await sequencia() === ABERTA, await sequencia());
    b = await barra();
    confere("aberta: o botão vira ⏪ Esconder", b?.botao === "⏪ Esconder os dias anteriores ▴" && b.aberta === "true" && b.conta === `Até anteontem (${anteontem}): 3 concluídos e 1 cancelado`, b);
    confere("a escolha fica salva por usuário", await salvo() === "1", await salvo());
    await reabrir();
    confere("reabrindo: continua aberta", await sequencia() === ABERTA && (await barra())?.aberta === "true", await sequencia());
    await clicarBarra();
    confere("⏪ Esconder: junta de novo e esquece a escolha", await sequencia() === JUNTADA && await salvo() === null, [await sequencia(), await salvo()]);
    await reabrir();
    confere("reabrindo: continua juntada", await sequencia() === JUNTADA, await sequencia());
    await pagina.evaluate(() => localStorage.setItem("agendaDiasAnteriores:outro", "1"));
    await reabrir();
    confere("a escolha de outro usuário não vale", await sequencia() === JUNTADA, await sequencia());

    // ---------- pesquisa e filtro de datas mostram tudo ----------
    await pagina.fill("#buscaAgenda", "Antiga");
    confere("pesquisando: acha os antigos, sem a barra", await sequencia() === "dia,R001,dia,R002", await sequencia());
    await pagina.fill("#buscaAgenda", "");
    confere("limpou a pesquisa: a barra volta", await sequencia() === JUNTADA, await sequencia());
    await pagina.evaluate(() => selecionarAteHoje());
    confere("com o filtro de datas (hoje e anteriores): todos os dias escolhidos aparecem, sem a barra",
        await sequencia() === "dia,R001,dia,R002,dia,R005,dia,R006,R003,dia,R004,dia,R007,dia,R008", await sequencia());
    await pagina.evaluate(() => limparFiltros());
    confere("limpou os filtros: a barra volta", await sequencia() === JUNTADA, await sequencia());

    // ---------- a contagem segue os outros filtros ----------
    await pagina.evaluate(() => { statusOcultos.add("Cancelado"); renderizarAgenda(); });
    b = await barra();
    confere("sem os cancelados no filtro de status: a barra conta só os concluídos", b?.conta === `Até anteontem (${anteontem}): 3 concluídos`, b);
    await pagina.evaluate(() => { statusOcultos.add("Concluído"); renderizarAgenda(); });
    confere("sem os concluídos também: nada para juntar, sem a barra", await sequencia() === "dia,R005,dia,R006,dia,R008,dia,R009", await sequencia());
    await pagina.evaluate(() => limparFiltros());

    // a barra no meio de um dia: só o cancelado das 09:00 junta; o em rota das 07:00, do mesmo dia, fica
    await pagina.evaluate(() => { statusOcultos.add("Concluído"); renderizarAgenda(); });
    confere("a barra no meio de um dia (só o cancelado junta): depois do aberto do mesmo dia",
        await sequencia() === "dia,R005,dia,R006,barra,dia,R008,dia,R009", await sequencia());
    await clicarBarra();
    const cabecalhos = await pagina.$$eval("#listaAgenda tr.ag-dia th", ths => ths.map(th => th.textContent));
    confere("aberta: o que vem depois da barra ganha o cabeçalho do dia de novo",
        await sequencia() === "dia,R005,dia,R006,barra,dia,R003,dia,R008,dia,R009" && cabecalhos[1] === cabecalhos[2], [await sequencia(), cabecalhos]);
    await clicarBarra();
    await pagina.evaluate(() => limparFiltros());
    confere("a contagem no singular", await pagina.evaluate(() => [
        textoContagemDiasAnteriores(new Set([{ status: "Concluído" }])),
        textoContagemDiasAnteriores(new Set([{ status: "Cancelado" }, { status: "Concluído" }])),
        textoContagemDiasAnteriores(new Set([{ status: "Cancelado" }, { status: "Cancelado" }]))
    ].join("|")) === "1 concluído|1 concluído e 1 cancelado|2 cancelados");

    // ---------- concluiu um antigo: vai para a barra ----------
    await pagina.evaluate(() => { agendamentos.find(item => item.id === 5).status = STATUS_CONCLUIDO; renderizarAgenda(); });
    confere("concluído um aberto de antes: entra na barra", await sequencia() === "barra,dia,R006,dia,R007,dia,R008,dia,R009" &&
        (await barra())?.conta === `Até anteontem (${anteontem}): 4 concluídos e 1 cancelado`, await sequencia());
    await pagina.evaluate(() => { agendamentos.find(item => item.id === 5).status = "Confirmado"; renderizarAgenda(); });

    // ---------- outras ordens ----------
    await clicarTitulo("horario");
    confere("Horário ▼: a barra fica no lugar dos dias dela (depois de ontem)", await sequencia() === "dia,R009,dia,R008,dia,R007,barra,dia,R006,dia,R005", await sequencia());
    await clicarBarra();
    confere("Horário ▼ aberta: os dias dela embaixo da barra, dos mais recentes para trás",
        await sequencia() === "dia,R009,dia,R008,dia,R007,barra,dia,R004,dia,R006,R003,dia,R005,dia,R002,dia,R001", await sequencia());
    await clicarBarra();
    await clicarTitulo("horario");
    confere("de volta à ordem normal", await sequencia() === JUNTADA, await sequencia());
    await clicarTitulo("frete");
    confere("ordenado por outra coluna (sem os dias separados): a barra no alto", await sequencia() === "barra,R005,R006,R007,R008,R009", await sequencia());
    await pagina.click("#btnOrdemNormal");
    confere("↺ Ordem normal: a barra volta ao lugar", await sequencia() === JUNTADA, await sequencia());

    // ---------- a expedição não tem barra ----------
    await pagina.click("#btnModoExpedicao");
    confere("expedição: sem a barra (os concluídos e cancelados nem aparecem)", await barra() === null && (await sequencia()).includes("R005") && (await sequencia()).includes("R008"), await sequencia());
    await pagina.click("#btnModoTransportador");
    confere("de volta ao transportador: a barra", await sequencia() === JUNTADA, await sequencia());

    // ---------- celular ----------
    await pagina.setViewportSize({ width: 390, height: 844 });
    const celular = await pagina.evaluate(() => {
        const linha = document.querySelector("#listaAgenda tr.ag-dias-anteriores");
        const botao = linha.querySelector("button.btn-dias-anteriores").getBoundingClientRect();
        const lista = document.getElementById("listaAgenda").getBoundingClientRect();
        return { exibe: getComputedStyle(linha).display, altura: botao.height, cabe: botao.right <= lista.right + 1 };
    });
    confere("celular: a barra vira uma faixa, o botão cabe e é fácil de tocar", celular.exibe === "block" && celular.altura >= 40 && celular.cabe, celular);
    await pagina.screenshot({ path: captura("agenda-dias-anteriores-celular.png") });
    await clicarBarra();
    confere("celular: tocar mostra os dias anteriores", await sequencia() === ABERTA, await sequencia());
    await clicarBarra();
    await pagina.setViewportSize({ width: 1500, height: 1000 });
});
