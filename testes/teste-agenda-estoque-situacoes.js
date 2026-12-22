// Agenda: 🔍 Consultar estoque com as quatro situações (Disponível, Manutenção, 📅 Coleta agendada e
// ⏳ Previsão de retorno), ligadas e desligadas nas caixas do topo (guardado no navegador). A coleta
// agendada vem da agenda (coleta e a recolha da entrega/coleta, de hoje em diante); a previsão de
// retorno, da função estoque_previsao_retorno (as locadas). Sem a função no banco, a janela avisa e
// o resto funciona. Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const linhas = [
    // a entrega em que a lupa abre (modelo WTE14)
    { id: 1, tipo: "Entrega", status: "Agendado", data: dia(0), horario: "08:00", plataforma: "WTE14", cliente: "Toyama do Brasil" },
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
    { id: 8, tipo: "Coleta", status: "Agendado", data: dia(1), plataforma: "2x WTE14", cliente: "Coleta Sem Patrimonio" }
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
                { p: "WTE14R003", m: "GENIE", f: "GS3246", a: "2018", r: "10/01/2027" },
                { p: "WTE14R004", m: "GENIE", f: "GS3246", r: "Sem previsão" },
                { p: "WTE14R005", m: "GENIE", f: "GS3246", r: "15/01/2027" }
            ],
            WAE18: [{ p: "WAE18R050", m: "JLG", f: "E450", r: "05/01/2027" }]
        } }
    ]
};

abrirPagina("agenda.html", tabelas, async ({ pagina, confere }) => {

    const abrirLupa = async () => {
        await pagina.evaluate(() => abrirEstoqueAgenda(agendamentos.find(item => item.id === 1)));
        await pagina.waitForSelector("#listaEstoqueAgenda .estoque-filial");
    };

    // { Itajaí: [[patrimônio, marca, modelo, ano, situação, detalhe], ...], ... }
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
    confere("locada com a previsão de retorno: marca, ano e a data", previsao && previsao[1] === "GENIE" && previsao[3] === "2018" && previsao[4] === "Previsão de retorno" && previsao[5] === "retorno previsto: 10/01/2027", previsao);
    confere("locada sem data de previsão não entra", !linhaDo(tudo, "WTE14R004"));

    const coleta = linhaDo(tudo, "WTE14R005");
    const dataColeta = await pagina.evaluate((data) => dataLixeira(data), linhas[1].data);
    confere("locada com coleta agendada: só como coleta, com a data e o cliente (e a marca do estoque)", coleta && coleta[4] === "Coleta agendada" && coleta[5] === `coleta: ${dataColeta} — Cliente Coleta` && coleta[1] === "GENIE", coleta);
    confere("a coleta não aparece duas vezes", Object.values(tudo).flat().filter(linha => linha[0] === "WTE14R005").length === 1);

    const joinville = tudo["Joinville"] || [];
    confere("a recolha da entrega/coleta entra na unidade para onde volta (Joinville), sem marca", joinville.length === 1 && joinville[0][0] === "WTE14R006" && joinville[0][4] === "Coleta agendada" && joinville[0][1] === "—", joinville);

    confere("unidade que não é filial do estoque ganha uma seção só com as coletas", (tudo["Curitiba"] || []).length === 1 && tudo["Curitiba"][0][0] === "WTE14R007", tudo["Curitiba"]);
    confere("a seção de fora explica que é só da agenda", (await pagina.innerText("#listaEstoqueAgenda")).includes("Só as coletas da agenda"));

    confere("não entram: coleta de ontem, concluída, recolha da troca técnica e sem patrimônio", ["WTE14R008", "WTE14R009", "WTE14R010"].every(patrimonio => !linhaDo(tudo, patrimonio)) && !(await pagina.innerText("#listaEstoqueAgenda")).includes("Coleta Sem Patrimonio"));
    confere("outro modelo fica para o Ver todos", !linhaDo(tudo, "WAE18R050"));

    let h4 = await titulos();
    confere("o total de cada situação na filial", h4[0] === "Itajaí: 1 disponível(is), 1 em manutenção, 1 com coleta agendada, 1 com previsão de retorno", h4);

    const cores = await pagina.$$eval("#listaEstoqueAgenda tbody tr", lista => lista.map(linha => getComputedStyle(linha.children[4]).color));
    confere("cada situação com a sua cor", new Set(cores).size === 4, cores);
    confere("o Usar também nas que vão voltar", await pagina.locator("#listaEstoqueAgenda tbody tr", { hasText: "WTE14R005" }).locator(".estoque-usar button").count() === 1);
    await pagina.screenshot({ path: captura("agenda-estoque-situacoes.png") });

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
