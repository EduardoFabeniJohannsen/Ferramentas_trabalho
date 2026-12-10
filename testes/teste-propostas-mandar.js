// Tela de propostas e a fila "Gerar no Zoho" (propostas.html): o 📤 Mandar para gerar (o que pede, o que
// grava, a tela inteira para o 📄 Abrir, mandar de novo, sem a tabela), o contador do link 📝 Gerar no
// Zoho no menu e as 📤 Minhas mandadas (⏳ esperando, ✋ quem está gerando, ✅ gerada com o Nº, ✏️
// corrigida na fila com o que era antes, o aviso na hora quando uma é gerada ou corrigida e o 📄
// Abrir). E a volta: mandada daqui, o 📄 Abrir da fila
// (gerar-propostas.html) traz de novo para a tela. A fila em si fica em teste-gerar-propostas.js.
// Banco simulado (apoio-gerar-propostas.js): nada aqui toca o Supabase de produção.
const { iniciar, proposta, telaDe } = require("./apoio-gerar-propostas.js");

// de outra pessoa (Ana): duas para gerar e uma gerada. Agora = 09/12/2026 14:00 (17:00Z)
const FILA = [
    proposta(1, "Construtora Alfa", "2026-12-09T12:00:00Z"),
    proposta(2, "Beta Ltda", "2026-12-09T13:00:00Z"),
    proposta(3, "Gama", "2026-12-08T10:00:00Z", { gerada_em: "2026-12-08T11:00:00Z", gerada_por: "bia@exemplo.com" })
];

// as minhas (u1): esperando, sendo gerada pela Bia, corrigida e gerada com o Nº e outra esperando
const minha = (id, cliente, criado, extra = {}) => proposta(id, cliente, criado, { usuario_id: "u1", usuario_email: "eu@t", ...extra });

const MINHAS = [
    minha(11, "Obra Um", "2026-12-09T16:20:00Z", { dados: { tela: telaDe("Obra Um") } }),
    minha(12, "Obra Dois", "2026-12-09T16:50:00Z", { gerando_em: "2026-12-09T16:50:00Z", gerando_por: "bia@exemplo.com" }),
    minha(13, "Obra Três", "2026-12-08T15:00:00Z", {
        gerada_em: "2026-12-08T16:00:00Z", gerada_por: "bia@exemplo.com", numero_zoho: "PZ-7", dados: { tela: telaDe("Obra Três") },
        corrigida_em: "2026-12-08T15:30:00Z", corrigida_por: "bia@exemplo.com", correcao: { cliente: "Obra 3", textos: ["zap"] }
    }),
    minha(14, "Obra Quatro", "2026-12-09T16:40:00Z")
];

iniciar(async ({ abrir, confere, esperar, toast, responder, captura }) => {

    const pronta = async (pagina) => {
        await pagina.waitForSelector("#formaPagamento", { state: "attached" });
        await pagina.waitForTimeout(150);
    };

    // [cliente, status, Nº do Zoho (sem o 📋)] de cada uma das Minhas mandadas
    const minhas = (pagina) => pagina.$$eval("#listaMinhasMandadas .minha-mandada", l => l.map(item => [
        item.querySelector("strong").textContent,
        item.querySelector(".minha-status").childNodes[0].textContent,
        item.querySelector(".minha-numero")?.childNodes[0].textContent || ""
    ]));

    // ✏️ corrigida: o título e as linhas de cada uma das Minhas mandadas ([] na que não foi corrigida)
    const corrigidas = (pagina) => pagina.$$eval("#listaMinhasMandadas .minha-mandada", l => l.map(item =>
        [...item.querySelectorAll(".minha-corrigida, .minha-correcao")].map(linha => linha.childNodes[0].textContent)));

    let filaDepoisDeMandar = [];

    // =============== 📤 Mandar para gerar ===============
    {
        const { contexto, pagina, erros } = await abrir("propostas.html", FILA);
        await pronta(pagina);

        const link = 'a.botao-topbar[href="gerar-propostas.html"]';
        await esperar(pagina, (seletor) => document.querySelector(seletor)?.innerText.includes("(2)"), link);
        confere("menu: o link 📝 Gerar no Zoho mostra quantas faltam gerar", (await pagina.innerText(link)) === "📝 Gerar no Zoho (2)" && await pagina.evaluate((seletor) => document.querySelector(seletor).classList.contains("tem-pendentes"), link), await pagina.innerText(link));
        confere("botão 📤 Mandar para gerar depois do Copiar faturamento", await pagina.evaluate(() => {
            const botoes = [...document.querySelectorAll("button")];
            return botoes.indexOf(document.getElementById("btnMandarGerar")) === botoes.indexOf(document.getElementById("btnCopiarFaturamento")) + 1;
        }));
        confere("Minhas mandadas: escondida enquanto não mandei nenhuma", await pagina.isHidden("#minhasMandadas"));

        await pagina.click("#btnMandarGerar");
        confere("sem o cliente: pede o nome e não manda", (await toast(pagina)) === "Informe o nome do cliente" && (await pagina.evaluate(() => window.__inseridos.length)) === 0, await toast(pagina));
        await pagina.fill("#nomeCliente", "Construtora Delta");
        await pagina.click("#btnMandarGerar");
        confere("sem o equipamento: pede como o Copiar Proposta Zap", (await toast(pagina)) === "Informe o modelo" && (await pagina.evaluate(() => window.__inseridos.length)) === 0, await toast(pagina));

        await pagina.fill(".equipamento-linha .equipamento", "WAE18");
        await pagina.fill("#periodo", "28");
        await pagina.fill("#cidade", "Brusque");
        await pagina.fill("#valorFrete", "500,00");
        await pagina.evaluate(() => {
            if(!document.querySelector(".desconto-item")) gerarTextos();
            const bloco = document.querySelector(".desconto-item");
            bloco.dataset.valorFinal = "1000";
            bloco.dataset.valorTabela = "1100";
        });

        // o que cada botão de copiar copia
        const copiado = async (seletor) => { await pagina.evaluate(() => { window.__copiado = null; }); await pagina.click(seletor); await pagina.waitForTimeout(60); return pagina.evaluate(() => window.__copiado); };
        const esperado = {
            oportunidade: await copiado("[data-arg=textoOportunidade]"),
            propostaZoho: await copiado("[data-arg=textoOrcamento]"),
            frete: await copiado("#btnCopiarFrete"),
            faturamento: await copiado("#btnCopiarFaturamento"),
            zap: await copiado("[data-clique=copiarPropostaZap]")
        };
        await pagina.evaluate(() => { window.__inseridos = []; window.__avisos = []; });

        // os dois campos em cima do botão
        confere("nome da pessoa e observação logo acima do botão", await pagina.evaluate(() => {
            const botao = document.getElementById("btnMandarGerar");
            const campos = [...document.querySelectorAll("#contatoGerar, #observacaoGerar")];
            return campos.length === 2 && campos.every(campo => campo.compareDocumentPosition(botao) & Node.DOCUMENT_POSITION_FOLLOWING) && document.getElementById("observacaoGerar").tagName === "TEXTAREA";
        }));
        await pagina.fill("#contatoGerar", "  Maria Souza ");
        await pagina.fill("#observacaoGerar", "Cliente quer para segunda.\nLigar antes.");

        await pagina.click("#btnMandarGerar");
        await esperar(pagina, () => window.__inseridos.length === 1);
        const mandada = await pagina.evaluate(() => window.__inseridos[0]);
        const linha = mandada?.linha || {};
        const hoje = await pagina.evaluate(() => formatarData(new Date()));
        confere("grava na propostas_gerar o cliente, a cidade e o total", mandada?.tabela === "propostas_gerar" && linha.cliente === "Construtora Delta" && linha.cidade === "Brusque" && linha.valor_total === 1070, linha);
        confere("os textos são os mesmos dos botões de copiar", JSON.stringify(linha.textos) === JSON.stringify(esperado) && linha.textos.oportunidade === `CONSTRUTORA DELTA_${hoje}` && linha.textos.frete.includes("Frete entrega: R$ 500,00"), linha.textos);
        confere("os dados da proposta: equipamento com tabela e valor, período e frete", linha.dados?.equipamentos?.[0]?.modelo === "WAE18" && linha.dados.equipamentos[0].valorTabela === 1100 && linha.dados.equipamentos[0].valorFinal === 1000 && linha.dados.diasTotal === 28 && linha.dados.frete === 500, linha.dados);
        confere("o nome da pessoa e a observação vão nos dados", linha.dados?.contato === "Maria Souza" && linha.dados.observacao === "Cliente quer para segunda.\nLigar antes.", [linha.dados?.contato, linha.dados?.observacao]);
        const tela = linha.dados?.tela || {};
        confere("a tela inteira vai junto (para o 📄 Abrir)", tela.nomeCliente === "Construtora Delta" && tela.cidade === "Brusque" && tela.periodo === "28" && tela.valorFrete === "500,00" && tela.contatoGerar === "  Maria Souza " && tela.observacaoGerar === "Cliente quer para segunda.\nLigar antes." && tela.equipamentos?.[0]?.modelo === "WAE18", tela);
        confere("quem mandou o banco preenche (não vai do navegador)", !("usuario_email" in linha) && !("usuario_id" in linha) && !("aparelho" in linha), Object.keys(linha));
        confere("avisa que mandou e avisa a fila", (await toast(pagina)) === "Proposta mandada para gerar no Zoho" && JSON.stringify(await pagina.evaluate(() => window.__avisos)) === JSON.stringify([["propostas-gerar", "mudou"]]), await pagina.evaluate(() => window.__avisos));
        await esperar(pagina, (seletor) => document.querySelector(seletor)?.innerText.includes("(3)"), link);
        confere("o contador do menu sobe na hora", (await pagina.innerText(link)) === "📝 Gerar no Zoho (3)", await pagina.innerText(link));
        await esperar(pagina, () => !document.getElementById("minhasMandadas").hidden);
        confere("aparece nas Minhas mandadas, esperando", JSON.stringify(await minhas(pagina)) === JSON.stringify([["Construtora Delta", "⏳ Esperando · agora", ""]]) && (await pagina.innerText("#resumoMinhasMandadas")) === "📤 Minhas mandadas (1 esperando)", await minhas(pagina));

        // mandar de novo a mesma proposta: pergunta antes
        let pergunta = responder(pagina, false);
        await pagina.click("#btnMandarGerar");
        confere("mandar de novo a mesma: pergunta, e cancelar não manda", (await pergunta).includes("já foi mandada") && (await pagina.evaluate(() => window.__inseridos.length)) === 1, await pergunta);
        responder(pagina, true);
        await pagina.click("#btnMandarGerar");
        await esperar(pagina, () => window.__inseridos.length === 2);
        confere("confirmar manda de novo", (await pagina.evaluate(() => window.__inseridos.length)) === 2);
        let perguntou = false;
        const perguntaObservacao = () => { perguntou = true; };
        pagina.once("dialog", perguntaObservacao);
        await pagina.fill("#observacaoGerar", "Cliente quer para terça.");
        await pagina.click("#btnMandarGerar");
        await esperar(pagina, () => window.__inseridos.length === 3);
        pagina.off("dialog", perguntaObservacao);
        confere("outra observação: manda sem perguntar", !perguntou && (await pagina.evaluate(() => window.__inseridos[2].linha.dados.observacao)) === "Cliente quer para terça.");
        await esperar(pagina, () => document.querySelectorAll("#listaMinhasMandadas .minha-mandada").length === 3);
        confere("as três nas Minhas mandadas", (await pagina.innerText("#resumoMinhasMandadas")) === "📤 Minhas mandadas (3 esperando)", await pagina.innerText("#resumoMinhasMandadas"));
        filaDepoisDeMandar = await pagina.evaluate(() => window.__fila);

        // sem a tabela (SQL não rodado)
        await pagina.fill("#nomeCliente", "Construtora Épsilon");
        await pagina.evaluate(() => {
            // trocar o cliente redesenha o Calcular Desconto
            if(!document.querySelector(".desconto-item")) gerarTextos();
            document.querySelector(".desconto-item").dataset.valorFinal = "1000";
            window.__erroInsert = { code: "PGRST205", message: "tabela não existe" };
        });
        await pagina.click("#btnMandarGerar");
        await esperar(pagina, () => window.__inseridos.length === 4);
        await pagina.waitForTimeout(60);
        confere("sem a tabela: avisa para rodar o SQL e o botão volta", (await toast(pagina)).includes("rode o SQL") && !(await pagina.isDisabled("#btnMandarGerar")), await toast(pagina));

        // os dois campos ficam guardados com a proposta; o Limpar tudo apaga
        await pagina.reload();
        await pronta(pagina);
        confere("recarregar: o nome da pessoa e a observação continuam", (await pagina.inputValue("#contatoGerar")) === "  Maria Souza " && (await pagina.inputValue("#observacaoGerar")) === "Cliente quer para terça.", [await pagina.inputValue("#contatoGerar"), await pagina.inputValue("#observacaoGerar")]);
        responder(pagina, true);
        await pagina.click(".btn-limpar-tudo");
        await pagina.waitForTimeout(60);
        confere("🗑️ Limpar tudo apaga os dois", (await pagina.inputValue("#contatoGerar")) === "" && (await pagina.inputValue("#observacaoGerar")) === "");

        confere("📤 Mandar: sem erros na página", erros.length === 0, erros);
        await contexto.close();
    }

    // =============== a volta: 📄 Abrir na fila traz a mandada para a tela ===============
    {
        const { contexto, pagina, erros } = await abrir("gerar-propostas.html", filaDepoisDeMandar);
        await pagina.waitForSelector('.cartao-gerar[data-id="101"]');
        await pagina.click('.cartao-gerar[data-id="101"] .btn-abrir-gerar');
        await pagina.waitForURL("**/propostas.html");
        await esperar(pagina, () => document.getElementById("nomeCliente")?.value === "Construtora Delta" && document.querySelector(".equipamento-linha .equipamento")?.value === "WAE18");
        const tela = await pagina.evaluate(() => [$("nomeCliente").value, $("cidade").value, $("periodo").value, $("valorFrete").value, $("contatoGerar").value, $("observacaoGerar").value, document.querySelector(".equipamento-linha .equipamento").value]);
        confere("mandada daqui, aberta da fila: a tela volta igual", JSON.stringify(tela) === JSON.stringify(["Construtora Delta", "Brusque", "28", "500,00", "  Maria Souza ", "Cliente quer para segunda.\nLigar antes.", "WAE18"]), tela);
        confere("a volta: sem erros na página", erros.length === 0, erros);
        await contexto.close();
    }

    // =============== 📤 Minhas mandadas ===============
    {
        const { contexto, pagina, erros } = await abrir("propostas.html", [...FILA, ...MINHAS]);
        await pronta(pagina);
        await esperar(pagina, () => !document.getElementById("minhasMandadas").hidden);
        await pagina.click("#resumoMinhasMandadas");

        const lista = await minhas(pagina);
        confere("só as minhas, a mais nova primeiro, com como está cada uma", JSON.stringify(lista) === JSON.stringify([
            ["Obra Dois", "✋ bia@exemplo.com está gerando · há 10 min", ""],
            ["Obra Quatro", "⏳ Esperando · há 20 min", ""],
            ["Obra Um", "⏳ Esperando · há 40 min", ""],
            ["Obra Três", "✅ Gerada por bia@exemplo.com", "Nº no Zoho: PZ-7"]
        ]), lista);
        const correcoes = await corrigidas(pagina);
        confere("✏️ corrigida na fila: por quem, quando, o cliente de antes e os textos (sem aviso ao abrir)", JSON.stringify(correcoes) === JSON.stringify([[], [], [], [
            "✏️ Corrigida por bia@exemplo.com em 08/12/2026 12:30", "Cliente: Obra 3 → Obra Três", "Textos corrigidos: Proposta Zap"
        ]]) && !(await toast(pagina)).includes("corrigida"), [correcoes, await toast(pagina)]);
        confere("lê pelo login (usuario_id), não a fila inteira", (await pagina.evaluate(() => window.__consultas)).some(filtros => JSON.stringify(filtros) === JSON.stringify([["usuario_id", "u1"]])));
        confere("o resumo diz quantas estão esperando", (await pagina.innerText("#resumoMinhasMandadas")) === "📤 Minhas mandadas (3 esperando)", await pagina.innerText("#resumoMinhasMandadas"));
        confere("esperando há mais de 30 min: amarela", await pagina.evaluate(() => [...document.querySelectorAll(".minha-status")].map(status => status.classList.contains("espera-atencao")).join()) === "false,false,true,false");
        await pagina.click("#listaMinhasMandadas .btn-copiar-minha");
        await pagina.waitForTimeout(60);
        confere("📋 copia o Nº do Zoho", (await pagina.evaluate(() => window.__copiado)) === "PZ-7" && (await toast(pagina)) === "Copiado: Nº do Zoho", await pagina.evaluate(() => window.__copiado));
        await pagina.locator("#minhasMandadas").screenshot({ path: captura("propostas-minhas-mandadas.png") });

        // alguém mexe na fila: só a que foi gerada ou corrigida avisa
        const mudarNaFila = (id, valores) => pagina.evaluate(([id, valores]) => {
            document.getElementById("toast").innerText = "";
            Object.assign(window.__fila.find(item => item.id === id), valores);
            avisarPropostasGerarMudou();
        }, [id, valores]);
        await mudarNaFila(11, { gerando_em: "2026-12-09T17:00:00Z", gerando_por: "bia@exemplo.com" });
        await esperar(pagina, () => document.querySelector("#listaMinhasMandadas .minha-mandada:nth-child(3) .minha-status").textContent.startsWith("✋"));
        await pagina.waitForTimeout(100);
        confere("começaram a gerar a minha: muda na lista, sem aviso", (await minhas(pagina))[2][1] === "✋ bia@exemplo.com está gerando · agora" && (await toast(pagina)) === "", await minhas(pagina));
        await mudarNaFila(11, { gerada_em: "2026-12-09T17:00:00Z", gerada_por: "bia@exemplo.com", numero_zoho: "PZ-8", gerando_em: null, gerando_por: null });
        await esperar(pagina, () => document.getElementById("toast").innerText !== "");
        confere("gerada: avisa na hora quem gerou e o Nº", (await toast(pagina)) === "✅ Sua proposta da Obra Um foi gerada por bia@exemplo.com (Nº PZ-8)" && JSON.stringify((await minhas(pagina))[2]) === JSON.stringify(["Obra Um", "✅ Gerada por bia@exemplo.com", "Nº no Zoho: PZ-8"]) && (await pagina.innerText("#resumoMinhasMandadas")) === "📤 Minhas mandadas (2 esperando)", [await toast(pagina), await minhas(pagina)]);
        await mudarNaFila(14, {
            cliente: "Obra 4 Ltda", dados: { ...MINHAS[3].dados, contato: "João" }, corrigida_em: "2026-12-09T17:00:00Z", corrigida_por: "bia@exemplo.com",
            correcao: { cliente: "Obra Quatro", contato: "", textos: ["frete"] }
        });
        await esperar(pagina, () => document.getElementById("toast").innerText !== "");
        confere("corrigida: avisa na hora quem corrigiu e o quê, e mostra o que era antes", (await toast(pagina)) === "✏️ Sua proposta da Obra 4 Ltda foi corrigida por bia@exemplo.com: cliente, nome da pessoa, Frete" && JSON.stringify((await corrigidas(pagina))[1]) === JSON.stringify([
            "✏️ Corrigida por bia@exemplo.com em 09/12/2026 14:00", "Cliente: Obra Quatro → Obra 4 Ltda", "Nome da pessoa: (vazio) → João", "Textos corrigidos: Frete"
        ]), [await toast(pagina), await corrigidas(pagina)]);
        await pagina.evaluate(() => {
            document.getElementById("toast").innerText = "";
            window.__fila.filter(item => item.id === 12 || item.id === 14).forEach(item => Object.assign(item, { gerada_em: "2026-12-09T17:00:00Z", gerada_por: "eu@t", gerando_em: null }));
            avisarPropostasGerarMudou();
        });
        await esperar(pagina, () => document.getElementById("toast").innerText !== "");
        confere("duas geradas de uma vez: um aviso só", (await toast(pagina)) === "✅ 2 propostas suas foram geradas no Zoho" && (await pagina.innerText("#resumoMinhasMandadas")) === "📤 Minhas mandadas", await toast(pagina));

        // 📄 Abrir
        await pagina.locator("#listaMinhasMandadas .minha-mandada", { hasText: "Obra Dois" }).locator(".btn-abrir-minha").click();
        await pagina.waitForTimeout(60);
        confere("📄 Abrir sem a tela guardada: avisa", (await toast(pagina)) === "Essa proposta foi mandada antes de dar para abrir: monte de novo na tela de propostas", await toast(pagina));
        await pagina.locator("#listaMinhasMandadas .minha-mandada", { hasText: "Obra Um" }).locator(".btn-abrir-minha").click();
        await esperar(pagina, () => document.getElementById("nomeCliente")?.value === "Obra Um");
        await pronta(pagina);
        confere("📄 Abrir com a tela vazia: troca sem perguntar", (await pagina.inputValue("#nomeCliente")) === "Obra Um" && (await pagina.inputValue(".equipamento-linha .equipamento")) === "WAE18", await pagina.inputValue("#nomeCliente"));
        await esperar(pagina, () => !document.getElementById("minhasMandadas").hidden);
        await pagina.click("#resumoMinhasMandadas");
        const pergunta = responder(pagina, false);
        await pagina.locator("#listaMinhasMandadas .minha-mandada", { hasText: "Obra Três" }).locator(".btn-abrir-minha").click();
        confere("📄 Abrir com outra na tela: pergunta, e cancelar não troca", (await pergunta) === "A tela de propostas está com a proposta de Obra Um. Trocar pela de Obra Três?" && (await pagina.inputValue("#nomeCliente")) === "Obra Um", await pergunta);

        confere("Minhas mandadas: sem erros na página", erros.length === 0, erros);
        await contexto.close();
    }

    // =============== sem a tabela (SQL não rodado) ===============
    {
        const { contexto, pagina, erros, avisos } = await abrir("propostas.html", [], { extra: { __erroFila: { code: "PGRST205", message: "tabela não existe" } } });
        await pronta(pagina);
        await esperar(pagina, () => window.__consultas.length >= 2);
        await pagina.waitForTimeout(100);
        confere("sem a tabela: Minhas mandadas escondida, só aviso no console", await pagina.isHidden("#minhasMandadas") && erros.length === 0 && avisos.some(aviso => aviso.includes("Falha ao carregar as minhas mandadas")), [erros, avisos]);
        await contexto.close();
    }
});
