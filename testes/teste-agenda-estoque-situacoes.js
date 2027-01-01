// Agenda: 🔍 Consultar estoque com as quatro situações (Disponível, Manutenção, 📅 Coleta agendada e
// ⏳ Previsão de retorno), ligadas e desligadas nas caixas do topo (guardado no navegador). A coleta
// agendada vem da agenda (coleta e a recolha da entrega/coleta, de hoje em diante); a previsão de
// retorno, da função estoque_previsao_retorno (as locadas). Sem a função no banco, a janela avisa e
// o resto funciona. Clicar no título de uma coluna ordena por ela (de novo inverte; guardado no
// navegador). O Usar de uma locada que só volta depois da saída pergunta antes (com as locadas da
// janela). Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const linhas = [
    // a entrega em que a lupa abre (modelo WTE14)
    { id: 1, tipo: "Entrega", status: "Agendado", data: dia(0), horario: "08:00", plataforma: "WTE14", cliente: "Maquinas Ficticias" },
    // coleta de uma locada do estoque (que também tem previsão): fica só como coleta agendada
    { id: 2, tipo: "Coleta", status: "Agendado", data: dia(1), plataforma: "WTE14R005", cliente: "Cliente Coleta" },
    // a máquina que volta na entrega/coleta, para Joinville; o estoque não tem ela como locada
    { id: 3, tipo: "Entrega/Coleta", status: "Agendado", data: dia(2), plataforma: "WTE14R020", plataforma_recolha: "WTE14R006", origem_nome: "W Rental Joinville", cliente: "Cliente Troca" },
    // volta para uma unidade que não é filial do estoque
    { id: 4, tipo: "Coleta", status: "Agendado", data: dia(3), plataforma: "WTE14R007", destino_nome: "W Rental Curitiba", cliente: "Cliente Curitiba" },
    // não entram: coleta de ontem, coleta concluída, recolha da troca técnica e coleta sem patrimônio
    { id: 5, tipo: "Coleta", status: "Agendado", data: dia(-1), plataforma: "WTE14R008", cliente: "Coleta Atrasada" },
    { id: 6, tipo: "Coleta", status: "Concluído", data: dia(1), plataforma: "WTE14R009", cliente: "Coleta Feita" },
    { id: 7, tipo: "Troca técnica", status: "Agendado", data: dia(1), plataforma: "WTE14R030", plataforma_recolha: "WTE14R010", cliente: "Cliente Defeito" },
    { id: 8, tipo: "Coleta", status: "Agendado", data: dia(1), plataforma: "2x WTE14", cliente: "Coleta Sem Patrimonio" },
    // a entrega de depois de amanhã ainda sem máquina: o Usar da locada que só volta depois pergunta antes
    { id: 9, tipo: "Entrega", status: "Agendado", data: dia(2), plataforma: "WAE18", cliente: "Cliente Usar" }
];

const agora = new Date().toISOString();

const tabelas = {
    agendamentos: linhas,
    "rpc:estoque_disponiveis": [
        { filial_id: 2, atualizado_em: agora, disponiveis: {}, manutencao: {} },
        { filial_id: 1, atualizado_em: agora,
            disponiveis: { WTE14: [{ p: "WTE14R001", m: "JLG", f: "10RS", a: "2020" }] },
            manutencao: { WTE14: [{ p: "WTE14R002", m: "JLG", f: "10RS" }] } }
    ],
    "rpc:estoque_previsao_retorno": [
        { filial_id: 1, atualizado_em: agora, locados: {
            WTE14: [
                { p: "WTE14R003", m: "GENIE", f: "GS3246", a: "2018", r: "10/01/2099" },
                { p: "WTE14R004", m: "GENIE", f: "GS3246", r: "Sem previsão" },
                { p: "WTE14R005", m: "GENIE", f: "GS3246", r: "15/01/2099" }
            ],
            WAE18: [{ p: "WAE18R050", m: "JLG", f: "E450", r: "05/01/2099" }]
        } }
    ]
};

abrirPagina("agenda.html", tabelas, async ({ pagina, confere, dialogos, quantosGravados, ultimoGravado }) => {

    const abrirLupa = async () => {
        await pagina.evaluate(() => abrirEstoqueAgenda(agendamentos.find(item => item.id === 1)));
        await pagina.waitForSelector("#listaEstoqueAgenda .estoque-filial");
    };

    // { Itajaí: [[patrimônio, marca, modelo, ano, situação, retorno, agenda, usar], ...], ... }
    const secoes = () => pagina.$$eval("#listaEstoqueAgenda .estoque-filial", lista => Object.fromEntries(lista.map(secao => [
        secao.querySelector("h4").textContent.split(":")[0],
        [...secao.querySelectorAll("tbody tr")].map(linha => [...linha.children].map(celula => celula.textContent.trim()))
    ])));

    const linhaDo = (tudo, patrimonio) => Object.values(tudo).flat().find(linha => linha[0] === patrimonio);

    const titulos = () => pagina.$$eval("#listaEstoqueAgenda .estoque-filial h4", lista => lista.map(h4 => h4.textContent));

    await abrirLupa();

    confere("o título da janela", (await pagina.textContent("#modalEstoque h3")).trim() === "🔍 Consultar estoque");

    const caixas = await pagina.$$eval("#listaEstoqueAgenda .estoque-situacoes label", lista => lista.map(rotulo => [rotulo.textContent.trim(), rotulo.querySelector("input").checked]));
    confere("as quatro situações, todas marcadas", JSON.stringify(caixas) === JSON.stringify([["Disponível", true], ["Manutenção", true], ["📅 Coleta agendada", true], ["⏳ Previsão de retorno", true]]), caixas);

    let tudo = await secoes();
    confere("disponível e manutenção como antes", linhaDo(tudo, "WTE14R001")?.[4] === "Disponível" && linhaDo(tudo, "WTE14R002")?.[4] === "Manutenção", tudo);

    const previsao = linhaDo(tudo, "WTE14R003");
    confere("locada com a previsão de retorno: marca, ano e a data", previsao && previsao[1] === "GENIE" && previsao[3] === "2018" && previsao[4] === "Previsão de retorno" && previsao[5] === "10/01/2099" && previsao[6] === "", previsao);
    confere("locada sem data de previsão não entra", !linhaDo(tudo, "WTE14R004"));

    const coleta = linhaDo(tudo, "WTE14R005");
    const dataColeta = await pagina.evaluate((data) => dataLixeira(data), linhas[1].data);
    confere("locada com coleta agendada: só como coleta, com a data e o cliente (e a marca do estoque)", coleta && coleta[4] === "Coleta agendada" && coleta[5] === dataColeta && coleta[6] === "coleta: Cliente Coleta" && coleta[1] === "GENIE", coleta);
    confere("a coleta não aparece duas vezes", Object.values(tudo).flat().filter(linha => linha[0] === "WTE14R005").length === 1);

    const joinville = tudo["Joinville"] || [];
    confere("a recolha da entrega/coleta entra na unidade para onde volta (Joinville), sem marca", joinville.length === 1 && joinville[0][0] === "WTE14R006" && joinville[0][4] === "Coleta agendada" && joinville[0][1] === "—", joinville);
    confere("disponível e manutenção sem data de retorno", linhaDo(tudo, "WTE14R001")[5] === "" && linhaDo(tudo, "WTE14R002")[5] === "");

    confere("unidade que não é filial do estoque ganha uma seção só com as coletas", (tudo["Curitiba"] || []).length === 1 && tudo["Curitiba"][0][0] === "WTE14R007", tudo["Curitiba"]);
    confere("a seção de fora explica que é só da agenda", (await pagina.innerText("#listaEstoqueAgenda")).includes("Só as coletas da agenda"));

    confere("não entram: coleta de ontem, concluída, recolha da troca técnica e sem patrimônio", ["WTE14R008", "WTE14R009", "WTE14R010"].every(patrimonio => !linhaDo(tudo, patrimonio)) && !(await pagina.innerText("#listaEstoqueAgenda")).includes("Coleta Sem Patrimonio"));
    confere("outro modelo fica para o Ver todos", !linhaDo(tudo, "WAE18R050"));

    let h4 = await titulos();
    confere("o total de cada situação na filial", h4[0] === "Itajaí: 1 disponível(is), 1 em manutenção, 1 com coleta agendada, 1 com previsão de retorno", h4);

    const cores = await pagina.$$eval("#listaEstoqueAgenda tbody tr .estoque-situacao", lista => lista.map(etiqueta => getComputedStyle(etiqueta).color));
    confere("cada situação com a sua cor", new Set(cores).size === 4, cores);
    const cabe = await pagina.$$eval("#listaEstoqueAgenda .estoque-filial", lista => lista.every(secao => secao.scrollWidth <= secao.clientWidth));
    confere("a tabela cabe na janela, sem rolar para o lado", cabe);
    const sobra = await pagina.$$eval("#listaEstoqueAgenda tbody td", lista => lista.filter(celula => !celula.classList.contains("estoque-cortar") && celula.scrollWidth > celula.clientWidth + 1).map(celula => celula.textContent));
    confere("nenhum texto passa por cima da coluna do lado", sobra.length === 0, sobra);
    confere("o Usar também nas que vão voltar", await pagina.locator("#listaEstoqueAgenda tbody tr", { hasText: "WTE14R005" }).locator(".estoque-usar button").count() === 1);
    await pagina.screenshot({ path: captura("agenda-estoque-situacoes.png") });

    // ---------- ordenar pelo título da coluna ----------
    const itajai = async () => ((await secoes())["Itajaí"] || []).map(linha => linha[0]);
    const primeira = () => pagina.locator("#listaEstoqueAgenda .estoque-filial").first();
    const ordenar = (coluna) => primeira().locator(`.estoque-ordenar[data-coluna="${coluna}"]`).click();
    const titulosTabela = () => primeira().locator("th").evaluateAll(lista => lista.map(th => [th.textContent.trim(), th.getAttribute("aria-sort")]));

    confere("de início, na ordem do patrimônio", JSON.stringify(await itajai()) === '["WTE14R001","WTE14R002","WTE14R003","WTE14R005"]', await itajai());
    let ths = await titulosTabela();
    confere("os títulos: Patrimônio com ▲ e os outros com ↕", ths[0][0] === "Patrimônio▲" && ths[0][1] === "ascending" && ths[3][0] === "Ano↕" && ths[3][1] === "none" && ths.map(th => th[0].replace(/[▲▼↕]/, "")).join("|") === "Patrimônio|Marca|Modelo|Ano|Situação|Retorno|Agenda|", ths);

    await ordenar("ano");
    confere("Ano: do mais antigo, e os sem ano no fim", JSON.stringify(await itajai()) === '["WTE14R003","WTE14R001","WTE14R002","WTE14R005"]', await itajai());
    await ordenar("ano");
    confere("Ano de novo: do mais novo, e os sem ano continuam no fim", JSON.stringify(await itajai()) === '["WTE14R001","WTE14R003","WTE14R002","WTE14R005"]', await itajai());
    ths = await titulosTabela();
    confere("Ano de novo: ▼ no título", ths[3][0] === "Ano▼" && ths[3][1] === "descending" && ths[0][0] === "Patrimônio↕", ths);

    await ordenar("retorno");
    confere("Retorno: a coleta de amanhã, depois a previsão, e os sem data no fim", JSON.stringify(await itajai()) === '["WTE14R005","WTE14R003","WTE14R001","WTE14R002"]', await itajai());
    await ordenar("situacao");
    confere("Situação: disponível, manutenção, coleta e previsão", JSON.stringify(await itajai()) === '["WTE14R001","WTE14R002","WTE14R005","WTE14R003"]', await itajai());
    await ordenar("agenda");
    confere("Agenda: as que têm algo na agenda primeiro", (await itajai())[0] === "WTE14R005", await itajai());
    await ordenar("marca");
    confere("Marca: GENIE antes de JLG (no empate, o patrimônio)", JSON.stringify(await itajai()) === '["WTE14R003","WTE14R005","WTE14R001","WTE14R002"]', await itajai());
    const ordemGuardada = await pagina.evaluate(() => JSON.parse(localStorage.getItem(CHAVE_AGENDA_ESTOQUE_ORDEM)));
    confere("a ordem fica guardada no navegador", JSON.stringify(ordemGuardada) === '{"coluna":"marca","desc":false}', ordemGuardada);
    await pagina.screenshot({ path: captura("agenda-estoque-ordem.png") });

    await pagina.click("#modalEstoque .btn-fechar");
    await abrirLupa();
    confere("fechar e abrir de novo mantém a ordem", JSON.stringify(await itajai()) === '["WTE14R003","WTE14R005","WTE14R001","WTE14R002"]', await itajai());

    // celular: os títulos viram botões pequenos em cima, e ordenam igual
    await pagina.setViewportSize({ width: 420, height: 900 });
    confere("celular: os botões de ordenar aparecem", await primeira().locator(".estoque-ordenar").first().isVisible());
    await ordenar("modelo");
    confere("celular: ordenar funciona", JSON.stringify(await itajai()) === '["WTE14R001","WTE14R002","WTE14R003","WTE14R005"]', await itajai());
    await pagina.screenshot({ path: captura("agenda-estoque-ordem-celular.png") });
    await pagina.setViewportSize({ width: 1500, height: 1000 });

    await pagina.evaluate(() => localStorage.removeItem(CHAVE_AGENDA_ESTOQUE_ORDEM));
    await pagina.click("#modalEstoque .btn-fechar");
    await abrirLupa();

    await pagina.click("#listaEstoqueAgenda .estoque-topo button");
    tudo = await secoes();
    confere("Ver todos: a previsão de outro modelo aparece", linhaDo(tudo, "WAE18R050")?.[4] === "Previsão de retorno", linhaDo(tudo, "WAE18R050"));
    await pagina.click("#listaEstoqueAgenda .estoque-topo button");

    // ---------- só disponíveis ----------
    for(const chave of ["manutencao", "coleta", "previsao"]){
        await pagina.locator(`#listaEstoqueAgenda .estoque-situacoes input[data-situacao="${chave}"]`).uncheck();
    }
    tudo = await secoes();
    confere("só disponíveis: só a disponível", JSON.stringify(Object.values(tudo).flat().map(linha => linha[0])) === '["WTE14R001"]', tudo);
    h4 = await titulos();
    confere("só disponíveis: o total só da situação marcada, e a seção de fora some", h4.includes("Itajaí: 1 disponível(is)") && !h4.some(titulo => titulo.startsWith("Curitiba")), h4);
    confere("filial sem nenhuma: a mensagem", (await pagina.innerText("#listaEstoqueAgenda")).includes("Nenhuma máquina nas situações marcadas deste modelo."));
    const guardado = await pagina.evaluate(() => JSON.parse(localStorage.getItem(CHAVE_AGENDA_ESTOQUE_OCULTAS)));
    confere("a escolha fica guardada no navegador", JSON.stringify(guardado) === '["manutencao","coleta","previsao"]', guardado);

    await pagina.click("#modalEstoque .btn-fechar");
    await abrirLupa();
    tudo = await secoes();
    confere("fechar e abrir de novo mantém a escolha", JSON.stringify(Object.values(tudo).flat().map(linha => linha[0])) === '["WTE14R001"]', tudo);

    await pagina.locator('#listaEstoqueAgenda .estoque-situacoes input[data-situacao="coleta"]').check();
    tudo = await secoes();
    confere("marcar de novo traz as coletas", ["WTE14R005", "WTE14R006", "WTE14R007"].every(patrimonio => linhaDo(tudo, patrimonio)), tudo);
    await pagina.locator('#listaEstoqueAgenda .estoque-situacoes input[data-situacao="manutencao"]').check();
    await pagina.locator('#listaEstoqueAgenda .estoque-situacoes input[data-situacao="previsao"]').check();
    await pagina.click("#modalEstoque .btn-fechar");

    // ---------- Usar uma locada que só volta depois da saída: o alerta pergunta antes ----------
    await pagina.evaluate(() => abrirEstoqueAgenda(agendamentos.find(item => item.id === 9)));
    await pagina.waitForSelector("#listaEstoqueAgenda .estoque-filial");
    const perguntasLocadas = () => pagina.evaluate(() => (window.__rpcs || []).filter(([nome]) => nome === "estoque_previsao_retorno").length);
    const antesDoUsar = { dialogos: dialogos.length, gravados: await quantosGravados(), perguntas: await perguntasLocadas() };
    await pagina.locator("#listaEstoqueAgenda tbody tr", { hasText: "WAE18R050" }).locator(".estoque-usar button").click();
    for(let vez = 0; vez < 40 && (await quantosGravados()) === antesDoUsar.gravados; vez++) await pagina.waitForTimeout(50);
    const saida = await pagina.evaluate((data) => dataBR(data), dia(2));
    const doUsar = { dialogos: dialogos.slice(antesDoUsar.dialogos), gravado: (await ultimoGravado())?.dados?.plataforma };
    confere("Usar uma locada que só volta depois da saída: o alerta pergunta antes (aceito, grava)",
        doUsar.dialogos.length === 1 && doUsar.dialogos[0].includes(`• WAE18R050 está locada e só volta em 05/01/2099 (previsão de retorno), depois da saída em ${saida}`) && doUsar.gravado === "WAE18R050", doUsar);
    confere("o Usar confere com as locadas da janela, sem perguntar de novo ao banco", (await perguntasLocadas()) === antesDoUsar.perguntas, await perguntasLocadas());

    // ---------- banco sem a função nova ----------
    await pagina.evaluate(() => {
        const rpc = supabaseClient.rpc;
        supabaseClient.rpc = async (nome) => nome === "estoque_previsao_retorno"
            ? { data: null, error: { code: "PGRST202", message: "not found" } }
            : rpc(nome);
    });
    await abrirLupa();
    tudo = await secoes();
    const texto = await pagina.innerText("#listaEstoqueAgenda");
    confere("sem a função: avisa o que falta", texto.includes("depois de criar a função estoque_previsao_retorno no Supabase"), texto.slice(-300));
    confere("sem a função: disponível e manutenção continuam", linhaDo(tudo, "WTE14R001") && linhaDo(tudo, "WTE14R002"));
    confere("sem a função: a coleta continua (vem da agenda, na unidade para onde volta)", linhaDo(tudo, "WTE14R005")?.[4] === "Coleta agendada" && (tudo["Itajaí"] || []).some(linha => linha[0] === "WTE14R005"), tudo["Itajaí"]);
    confere("sem a função: nada de previsão", !linhaDo(tudo, "WTE14R003"));

    await pagina.locator('#listaEstoqueAgenda .estoque-situacoes input[data-situacao="previsao"]').uncheck();
    confere("previsão desmarcada: o aviso some", !(await pagina.innerText("#listaEstoqueAgenda")).includes("estoque_previsao_retorno"));
});
