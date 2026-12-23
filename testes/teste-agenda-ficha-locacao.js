// Agenda: ficha de locação e contrato BID. Todo agendamento pode ter a ficha (o número, ou
// AGUARDANDO CSC enquanto o contrato não migrou); a caixa 📑 Contrato BID só decide o Zap: no BID
// com o número, a referência leva a ficha no lugar da proposta. Coluna Ficha na expedição,
// pesquisa por número/"aguardando"/"bid", cópias (duplicar, coleta) e o salvar antes do SQL das
// colunas (sem ficha e sem BID, salva como sempre).
// Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const base = { status: "Confirmado", data: dia(1), horario: "08:00", transportadora: "Trans A", periodo: "28 dias", frete: 350, frete_conta: "nossa", destino_endereco: "Rua X, 10, Brusque/SC" };

const linhas = [
    { ...base, id: 1, tipo: "Entrega", plataforma: "WAE18R001", cliente: "Construtora Alfa", proposta: "712804", contrato_bid: true, ficha_locacao: "4521" },
    { ...base, id: 2, tipo: "Entrega", plataforma: "WTE12R002", cliente: "Beta Obras", proposta: "713000", contrato_bid: true, ficha_locacao: "AGUARDANDO CSC" },
    // de antes do SQL: sem as colunas novas
    { ...base, id: 3, tipo: "Entrega", plataforma: "WTE16R003", cliente: "Gama", proposta: "714000" },
    { ...base, id: 4, tipo: "Troca técnica", plataforma: "WTE10R004", plataforma_recolha: "WTE10R005", cliente: "Delta", proposta: "715000", referencia: "TROCA 123", contrato_bid: true, ficha_locacao: "9001" },
    { ...base, id: 5, tipo: "Coleta", plataforma: "WAE18R006", cliente: "Epsilon", proposta: "716000", contrato_bid: true, ficha_locacao: "7777",
        outros_contratos: [{ cliente: "Zeta", proposta: "717000", periodo: "16 dias" }] },
    // não é BID, com a ficha
    { ...base, id: 6, tipo: "Entrega", plataforma: "WTE16R007", cliente: "Omega", proposta: "718000", contrato_bid: false, ficha_locacao: "3030" }
];

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere, salvar, ultimoGravado, visivel }) => {

    // ---------- do banco ----------
    const lidos = await pagina.evaluate(() => agendamentos.map(a => [a.id, a.contratoBid, a.fichaLocacao]));
    confere("do banco: BID vira sim/não e a ficha vem como está; sem as colunas, sem ficha e não é BID", JSON.stringify(lidos) === JSON.stringify([[1, true, "4521"], [2, true, "AGUARDANDO CSC"], [3, false, ""], [4, true, "9001"], [5, true, "7777"], [6, false, "3030"]]), lidos);

    // ---------- a referência do Zap ----------
    const referencias = await pagina.evaluate(() => [1, 2, 3, 6].map(id => {
        const texto = montarTextoZap(agendamentos.find(a => a.id === id)).texto || "";
        return texto.split("\n").find(linha => /Ficha:|Proposta:/.test(linha));
    }));
    confere("BID com a ficha: a ficha no lugar da proposta", referencias[0] === "* CONSTRUTORA ALFA_WAE18_28 DIAS - Ficha: 4521", referencias);
    confere("BID aguardando o CSC: vai a proposta", referencias[1] === "* BETA OBRAS_WTE12_28 DIAS - Proposta: 713000", referencias);
    confere("sem ficha e sem BID: a proposta, como sempre", referencias[2] === "* GAMA_WTE16_28 DIAS - Proposta: 714000", referencias);
    confere("com a ficha, mas sem BID: a proposta (a ficha fica só para nós)", referencias[3] === "* OMEGA_WTE16_28 DIAS - Proposta: 718000", referencias);
    const avisos = await pagina.evaluate(() => [1, 2, 3, 6].map(id => avisoFichaZap(agendamentos.find(a => a.id === id))));
    confere("o 📋 avisa o BID sem a ficha (e só ele)", JSON.stringify(avisos) === JSON.stringify(["", " (contrato BID sem a ficha: aguardando o CSC)", "", ""]), avisos);
    const outras = await pagina.evaluate(() => ({
        troca: referenciaZap(agendamentos.find(a => a.id === 4)),
        manual: referenciaZap({ ...agendamentos.find(a => a.id === 1), referencia: "ORÇAMENTO ALFA - Proposta: 712804" }),
        jaTem: referenciaZap({ ...agendamentos.find(a => a.id === 1), referencia: "ALFA FICHA 4521" }),
        contratos: referenciasZap(agendamentos.find(a => a.id === 5))
    }));
    confere("troca técnica: a referência digitada ganha a ficha", outras.troca === "TROCA 123 - Ficha: 9001", outras.troca);
    confere("referência digitada sem a ficha ganha \" - Ficha: N\"; com ela, fica como está", outras.manual === "ORÇAMENTO ALFA - Proposta: 712804 - Ficha: 4521" && outras.jaTem === "ALFA FICHA 4521", outras);
    confere("coleta com dois contratos: a ficha de cima é a do 1º; o 2º, sem ficha, vai com a proposta", JSON.stringify(outras.contratos) === JSON.stringify(["EPSILON_28 DIAS - Ficha: 7777", "ZETA_16 DIAS - Proposta: 717000"]), outras.contratos);

    // ---------- a coluna Ficha ----------
    confere("transportador: a coluna Ficha começa oculta", !(await pagina.$$eval(".ag-tabela thead th", l => l.map(t => t.textContent.trim()))).includes("Ficha"));
    await pagina.click("#btnModoExpedicao");
    await pagina.waitForTimeout(100);
    const titulos = await pagina.$$eval(".ag-tabela thead th", l => l.map(t => t.textContent.trim()));
    confere("expedição: a coluna Ficha antes da Proposta", titulos.indexOf("Ficha") === titulos.indexOf("Proposta") - 1, titulos);
    const celulas = await pagina.$$eval("tr.ag-item", l => Object.fromEntries(l.map(tr => {
        const td = tr.querySelector('td[data-coluna="ficha"]');
        const tag = td.querySelector(".tag");
        return [
            tr.querySelector(".ag-titulo")?.textContent.match(/W[A-Z]+\d+R\d+/)?.[0],
            { partes: [...td.querySelectorAll(".ficha-celula > span")].map(parte => parte.textContent), cor: tag ? getComputedStyle(tag).backgroundColor : "" }
        ];
    })));
    confere("célula: o número da ficha e a etiqueta BID", JSON.stringify(celulas.WAE18R001?.partes) === JSON.stringify(["4521", "BID"]), celulas);
    confere("célula: ⏳ Aguardando CSC em amarelo", JSON.stringify(celulas.WTE12R002?.partes) === JSON.stringify(["⏳ Aguardando CSC", "BID"]) && celulas.WTE12R002.cor === "rgb(161, 98, 7)", celulas.WTE12R002);
    confere("célula: a ficha sem BID, sem a etiqueta", JSON.stringify(celulas.WTE16R007?.partes) === JSON.stringify(["3030"]), celulas.WTE16R007);
    confere("célula: vazia sem ficha e sem BID", celulas.WTE16R003?.partes.length === 0, celulas.WTE16R003);

    // ---------- pesquisa ----------
    const busca = await pagina.evaluate(() => ["aguardando csc", "bid", "4521", "3030"].map(texto => {
        document.getElementById("buscaAgenda").value = texto;
        const ids = agendamentos.filter(itemCombinaBusca).map(a => a.id);
        document.getElementById("buscaAgenda").value = "";
        return ids;
    }));
    confere("pesquisa: \"aguardando csc\" acha o que não migrou, \"bid\" os BID e o número a ficha (BID ou não)", JSON.stringify(busca) === JSON.stringify([[2], [1, 2, 4, 5], [1], [6]]), busca);

    // ---------- formulário: sem ficha e sem BID ----------
    await pagina.evaluate(() => abrirModalAgenda(3));
    confere("a ficha fica sempre à mostra; sem BID, a caixa desmarcada e sem a dica do Zap", (await visivel("#agFichaLocacao")) && !(await pagina.isChecked("#agContratoBid")) && !(await visivel("#dicaFichaLocacao")));
    await salvar();
    let gravado = await ultimoGravado();
    confere("salvar sem ficha e sem BID não manda as colunas novas (funciona antes do SQL)", gravado?.modo === "update" && !("contrato_bid" in gravado.dados) && !("ficha_locacao" in gravado.dados), gravado && Object.keys(gravado.dados));

    // ---------- a ficha sem BID ----------
    await pagina.evaluate(() => abrirModalAgenda(3));
    await pagina.fill("#agFichaLocacao", "Ficha nº 5555");
    confere("sem BID, a ficha não mostra a dica do Zap", !(await visivel("#dicaFichaLocacao")));
    await salvar();
    gravado = await ultimoGravado();
    confere("salva a ficha (só o número) sem marcar o BID", gravado?.dados.ficha_locacao === "5555" && !("contrato_bid" in gravado.dados), gravado?.dados);

    // ---------- marcar o BID ----------
    await pagina.evaluate(() => abrirModalAgenda(3));
    await pagina.check("#agContratoBid");
    confere("marcar o Contrato BID mostra o que vai no Zap", (await pagina.innerText("#dicaFichaLocacao")).includes("\"Ficha: 5555\" no lugar da proposta"), await pagina.innerText("#dicaFichaLocacao"));
    await pagina.waitForTimeout(500);
    const rascunho = await pagina.evaluate(() => lerRascunhos()["edit:3"]?.campos);
    confere("o rascunho guarda a caixa marcada (true) e a ficha", rascunho?.contratoBid === true && rascunho?.fichaLocacao === "5555", rascunho && [rascunho.contratoBid, rascunho.fichaLocacao]);
    await pagina.screenshot({ path: captura("agenda-ficha-locacao.png") });
    await salvar();
    gravado = await ultimoGravado();
    confere("salva o BID com a ficha", gravado?.dados.contrato_bid === true && gravado.dados.ficha_locacao === "5555", gravado?.dados);

    // ---------- aguardando o CSC ----------
    await pagina.evaluate(() => abrirModalAgenda(2));
    confere("BID aguardando: caixa marcada e a ficha com AGUARDANDO CSC", (await pagina.isChecked("#agContratoBid")) && (await pagina.inputValue("#agFichaLocacao")) === "AGUARDANDO CSC");
    confere("a dica explica que ainda não migrou", (await pagina.innerText("#dicaFichaLocacao")).includes("não migrado"), await pagina.innerText("#dicaFichaLocacao"));
    await pagina.fill("#agFichaLocacao", "aguardando o csc");
    await salvar();
    gravado = await ultimoGravado();
    confere("\"aguardando o csc\" digitado vira AGUARDANDO CSC", gravado?.dados.ficha_locacao === "AGUARDANDO CSC", gravado?.dados.ficha_locacao);

    // ---------- desmarcar o BID ----------
    await pagina.evaluate(() => abrirModalAgenda(1));
    await pagina.uncheck("#agContratoBid");
    confere("desmarcar o BID tira a dica e deixa a ficha", !(await visivel("#dicaFichaLocacao")) && (await pagina.inputValue("#agFichaLocacao")) === "4521");
    await salvar();
    gravado = await ultimoGravado();
    confere("desmarcado: grava não-BID e a ficha continua", gravado?.dados.contrato_bid === false && gravado.dados.ficha_locacao === "4521", gravado?.dados);

    // ---------- cópias e regras ----------
    const copias = await pagina.evaluate(() => {
        const beta = { ...agendamentos.find(a => a.id === 2) };
        const dados = { tipo: TIPO_TRANSFERENCIA_UNIDADES, contratoBid: true, fichaLocacao: "1" };
        conferirFichaLocacao(dados, null);
        return {
            duplicado: [valoresDuplicados(beta).contratoBid, valoresDuplicados(beta).fichaLocacao],
            coleta: [valoresColetaDaEntrega(beta).contratoBid, valoresColetaDaEntrega(beta).fichaLocacao],
            entreUnidades: dados
        };
    });
    confere("📆 duplicar e ↩️ coleta levam o BID e a ficha (o mesmo contrato)", JSON.stringify(copias.duplicado) === JSON.stringify([true, "AGUARDANDO CSC"]) && JSON.stringify(copias.coleta) === JSON.stringify([true, "AGUARDANDO CSC"]), copias);
    confere("transferência entre unidades não tem contrato: sem BID, a ficha fica", JSON.stringify(copias.entreUnidades) === JSON.stringify({ tipo: "Transferência entre unidades", fichaLocacao: "1" }), copias.entreUnidades);
    await pagina.evaluate(() => abrirModalAgenda(3));
    await pagina.selectOption("#agTipo", "Transferência entre unidades");
    confere("entre unidades: a caixa Contrato BID some, a ficha fica", !(await visivel("#agContratoBid")) && (await visivel("#agFichaLocacao")) && !(await visivel("#dicaFichaLocacao")));
    await pagina.evaluate(() => fecharModalAgenda());

    // ---------- nomes e avisos ----------
    const textos = await pagina.evaluate(() => ({
        historico: [nomeCampoHistorico("contrato_bid"), nomeCampoHistorico("ficha_locacao")],
        offline: [ROTULOS_CAMPOS_OFFLINE.contratoBid, ROTULOS_CAMPOS_OFFLINE.fichaLocacao, textoValorOffline(true), textoValorOffline(false)],
        semSql: mensagemErroSalvar({ code: "PGRST204", message: "Could not find the 'ficha_locacao' column of 'agendamentos' in the schema cache" })
    }));
    confere("📜 histórico e aviso do offline com os nomes dos campos", textos.historico.join() === "Contrato BID,Ficha de locação" && textos.offline.join() === "Contrato BID,Ficha de locação,marcado,desmarcado", textos);
    confere("ficha preenchida antes do SQL: o aviso diz que falta a coluna", textos.semSql.includes("falta a coluna \"ficha_locacao\""), textos.semSql);

});
