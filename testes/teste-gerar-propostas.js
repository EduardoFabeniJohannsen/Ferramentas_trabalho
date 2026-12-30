// Fila "Gerar no Zoho" (gerar-propostas.html): cartões, ⏳ há quanto tempo espera (e a cor), ✋ Estou
// gerando (Soltar, Assumir), 📋 Copiar (e o desconto e a locação complementar no formato do Zoho), o Nº do Zoho no ✅ Gerada (e guardado enquanto recarrega), ✏️
// Nº depois, ↩️ Voltar, a busca nas Geradas, proposta nova chegando na hora (com o 🔔 toque ou o 🐦
// bem-te-vi, também depois de a página recarregar sozinha), 🗑️ Excluir, 📄 Abrir na
// tela de propostas, ✏️ Editar (corrigir o cliente, com a Oportunidade e a Proposta ZOHO acompanhando
// o nome, e os textos), antes do SQL das colunas novas e do
// ✏️, sem a tabela e celular. O lado da tela de
// propostas (📤 Mandar e Minhas mandadas) fica em teste-propostas-mandar.js.
// Banco simulado (apoio-gerar-propostas.js): nada aqui toca o Supabase de produção.
const { iniciar, proposta, telaDe, semColunasNovas } = require("./apoio-gerar-propostas.js");

// agora = 09/12/2026 14:00 (17:00Z)
const FILA = [
    proposta(2, "Beta Ltda", "2026-12-09T16:15:00Z", { dados: { dias: 28, multiplicador: 3, frete: 300, freteBonificado: "entrega", cidadeSaida: "Joinville", configuracoes: { locacaoComplementar: true, bitributacao: true }, equipamentos: [{ modelo: "WTE12", quantidade: 2, valorTabela: 1000, valorFinal: 1050 }], valorComplementar: 450 } }),
    proposta(1, "Construtora Alfa", "2026-12-09T12:00:00Z"),
    proposta(3, "Gama", "2026-12-08T10:00:00Z", { cidade: "Itajaí", gerada_em: "2026-12-08T11:00:00Z", gerada_por: "bia@exemplo.com", numero_zoho: "PZ-0099" }),
    proposta(4, "Zeta", "2026-12-09T16:50:00Z", { gerando_em: "2026-12-09T16:55:00Z", gerando_por: "bia@exemplo.com" })
];

// a Alfa veio com o nome da pessoa, uma observação e a tela (para o 📄 Abrir)
Object.assign(FILA[1].dados, { contato: "Maria Souza", observacao: "Cliente quer para segunda.\nLigar antes.", tela: telaDe("Construtora Alfa", { contatoGerar: "Maria Souza" }) });

iniciar(async ({ abrir, confere, esperar, toast, responder, captura }) => {

    // =============== a fila ===============
    {
        const { contexto, pagina, erros } = await abrir("gerar-propostas.html", FILA);
        await pagina.waitForSelector(".cartao-gerar");

        const clientes = () => pagina.$$eval(".cartao-gerar .cliente-gerar", l => l.map(c => c.innerText));
        const abas = () => pagina.$$eval(".abas-gerar button", l => l.map(b => b.innerText));
        const cartao = (id) => pagina.locator(`.cartao-gerar[data-id="${id}"]`);
        const updates = () => pagina.evaluate(() => window.__updates);
        const [alfa, beta, gama, zeta] = [cartao(1), cartao(2), cartao(3), cartao(4)];

        // 🔔 o aviso sonoro (as notas tocadas ficam em window.__notas)
        const som = () => pagina.innerText("#btnSomGerar");
        const notas = () => pagina.evaluate(() => window.__notas);
        confere("🔔 antes de clicar na página: pede o clique (o navegador só deixa tocar depois) e a primeira carga não toca",
            (await som()) === "🔔 Clique para ativar o som" && await pagina.locator("#btnSomGerar.som-travado-gerar").count() === 1 && (await notas()).length === 0, await som());

        confere("Para gerar: só as que faltam, a mais antiga primeiro", JSON.stringify(await clientes()) === JSON.stringify(["Construtora Alfa", "Beta Ltda", "Zeta"]), await clientes());
        confere("abas com quantas e o título com quantas faltam", JSON.stringify((await abas()).slice(0, 2)) === JSON.stringify(["Para gerar (3)", "Geradas (1)"]) && (await pagina.title()) === "(3) Gerar no Zoho", [await abas(), await pagina.title()]);
        confere("cartão: quem mandou, equipamento com tabela, valor e desconto", (await alfa.innerText()).includes("Mandada por ana@exemplo.com em 09/12/2026 09:00") && (await alfa.locator(".tabela-gerar tbody td").allInnerTexts()).join("|") === "WAE18|1|R$ 1.100,00|R$ 1.000,00|−9,09%", await alfa.locator(".tabela-gerar tbody td").allInnerTexts());
        confere("cartão: período, frete e total", (await alfa.locator(".resumo-gerar").innerText()) === "Período: 28 dias · Frete: R$ 500,00, saindo de Itajaí · Total: R$ 1.100,00", await alfa.locator(".resumo-gerar").innerText());
        confere("acréscimo, períodos, bonificada e locação complementar", (await beta.locator(".tabela-gerar tbody td").last().innerText()) === "+5,00% (acréscimo)" && (await beta.locator(".resumo-gerar").innerText()) === "Período: 28 dias (3 períodos) · Frete: R$ 300,00, entrega bonificada, locação complementar + bitributação, saindo de Joinville · Total: R$ 1.100,00", await beta.locator(".resumo-gerar").innerText());

        // ⏳ há quanto tempo espera
        const esperas = await pagina.$$eval(".cartao-gerar", l => l.map(c => [c.querySelector(".espera-gerar")?.innerText, c.querySelector(".espera-gerar")?.className]));
        confere("⏳ espera: há 5 h vermelha, há 45 min amarela, há 10 min sem cor", JSON.stringify(esperas) === JSON.stringify([["⏳ há 5 h", "espera-gerar espera-atrasada"], ["⏳ há 45 min", "espera-gerar espera-atencao"], ["⏳ há 10 min", "espera-gerar"]]), esperas);

        // 📋 Copiar
        const rotulos = await alfa.locator(".texto-gerar .rotulo-gerar").allTextContents();
        confere("os textos na ordem do Zoho, a Proposta Zap fechada", JSON.stringify(rotulos) === JSON.stringify(["Nome da pessoa", "Oportunidade ZOHO", "Proposta ZOHO", "Desconto WAE18", "Frete", "Faturamento", "Proposta Zap"]) && !(await alfa.locator(".zap-gerar pre").isVisible()), rotulos);
        confere("observação em destaque, antes dos equipamentos; sem ela, nada", (await alfa.locator(".observacao-gerar").innerText()) === "📝 Cliente quer para segunda.\nLigar antes." && await alfa.evaluate(c => c.querySelector(".observacao-gerar").compareDocumentPosition(c.querySelector(".tabela-gerar")) === Node.DOCUMENT_POSITION_FOLLOWING) && (await beta.locator(".observacao-gerar").count()) === 0 && (await beta.locator(".rotulo-gerar", { hasText: "Nome da pessoa" }).count()) === 0, await alfa.locator(".observacao-gerar").innerText());
        await alfa.locator(".texto-gerar", { hasText: "Nome da pessoa" }).locator("button").click();
        await pagina.waitForTimeout(60);
        confere("📋 copia o nome da pessoa", (await pagina.evaluate(() => window.__copiado)) === "Maria Souza" && (await toast(pagina)) === "Copiado: Nome da pessoa", await pagina.evaluate(() => window.__copiado));
        await alfa.locator(".texto-gerar", { hasText: "Oportunidade ZOHO" }).locator("button").click();
        await pagina.waitForTimeout(60);
        confere("📋 copia a Oportunidade ZOHO", (await pagina.evaluate(() => window.__copiado)) === "CONSTRUTORA ALFA_09/12/2026" && (await toast(pagina)) === "Copiado: Oportunidade ZOHO", await pagina.evaluate(() => window.__copiado));

        // os valores dos itens no formato do Zoho (os mesmos 📋 do Resumo da proposta): [rótulo, valor]
        const valoresZoho = (cartaoDe) => cartaoDe.locator(".texto-gerar").evaluateAll(l => l
            .map(linha => [linha.querySelector(".rotulo-gerar").textContent, linha.querySelector("pre").textContent])
            .filter(([rotulo]) => /^(Desconto|Acréscimo|Locação complementar)/.test(rotulo)));
        confere("desconto no formato do Zoho (1 máquina, 1 período: o da linha)", JSON.stringify(await valoresZoho(alfa)) === JSON.stringify([["Desconto WAE18", "100.00"]]), await valoresZoho(alfa));
        confere("acréscimo com menos, de 1 período e por máquina, e a locação complementar", JSON.stringify(await valoresZoho(beta)) === JSON.stringify([
            ["Acréscimo WTE12 (1 período, por máquina)", "-25.00"], ["Locação complementar", "450.00"]
        ]), await valoresZoho(beta));
        await beta.locator(".texto-gerar", { hasText: "Locação complementar" }).locator("button").click();
        await pagina.waitForTimeout(60);
        confere("📋 copia a locação complementar", (await pagina.evaluate(() => window.__copiado)) === "450.00" && (await toast(pagina)) === "Copiado: Locação complementar", await pagina.evaluate(() => window.__copiado));
        await beta.locator(".texto-gerar", { hasText: "Acréscimo WTE12" }).locator("button").click();
        await pagina.waitForTimeout(60);
        confere("📋 copia o acréscimo (no Zoho, desconto negativo)", (await pagina.evaluate(() => window.__copiado)) === "-25.00", await pagina.evaluate(() => window.__copiado));
        await alfa.locator(".zap-gerar summary").click();
        await alfa.locator(".zap-gerar button").click();
        await pagina.waitForTimeout(60);
        confere("▸ abre a Proposta Zap e 📋 copia ela inteira", (await pagina.evaluate(() => window.__copiado)) === "*🟡 Modelo: WAE18*\nProposta de Construtora Alfa", await pagina.evaluate(() => window.__copiado));
        await pagina.evaluate(() => carregarPropostasGerar());
        confere("a Proposta Zap aberta continua aberta quando a lista recarrega", await alfa.locator(".zap-gerar pre").isVisible() && !(await beta.locator(".zap-gerar pre").isVisible()));
        await pagina.screenshot({ path: captura("gerar-propostas.png"), fullPage: true });

        // ✋ Estou gerando
        confere("✋ ninguém gerando: o botão; outra pessoa: o nome, há quanto tempo e Assumir", (await alfa.locator(".gerando-gerar button").innerText()) === "✋ Estou gerando" && (await zeta.locator(".gerando-outro .quem-gerando").innerText()) === "✋ bia@exemplo.com está gerando · há 5 min" && (await zeta.locator(".gerando-gerar button").innerText()) === "Assumir", await zeta.locator(".gerando-gerar").innerText());
        await pagina.evaluate(() => { window.__avisos = []; });
        await beta.locator(".btn-gerando").click();
        await esperar(pagina, () => !!document.querySelector('.cartao-gerar[data-id="2"] .gerando-eu'));
        confere("✋ grava só o gerando_em, da proposta certa, e avisa", JSON.stringify(await updates()) === JSON.stringify([{ tabela: "propostas_gerar", valores: { gerando_em: "2026-12-09T17:00:00.000Z" }, id: 2 }]) && (await pagina.evaluate(() => window.__avisos)).some(([canal]) => canal === "propostas-gerar"), await updates());
        confere("✋ minha: 'Você está gerando' e Soltar", (await beta.locator(".quem-gerando").innerText()) === "✋ Você está gerando · agora" && (await beta.locator(".gerando-gerar button").innerText()) === "Soltar", await beta.locator(".gerando-gerar").innerText());
        await beta.locator(".btn-soltar-gerar").click();
        await esperar(pagina, () => !!document.querySelector('.cartao-gerar[data-id="2"] .btn-gerando'));
        confere("Soltar apaga o gerando_em e volta o ✋", JSON.stringify((await updates())[1]) === JSON.stringify({ tabela: "propostas_gerar", valores: { gerando_em: null }, id: 2 }), (await updates())[1]);

        // outra pessoa gerando: ✅ e Assumir perguntam antes
        let pergunta = responder(pagina, false);
        await zeta.locator(".btn-gerada").click();
        confere("✅ na que outra pessoa está gerando: pergunta, e cancelar não marca", (await pergunta) === "bia@exemplo.com está gerando a proposta de Zeta. Marcar como gerada mesmo assim?" && (await updates()).length === 2 && !(await zeta.locator(".btn-gerada").isDisabled()), await pergunta);
        pergunta = responder(pagina, false);
        await zeta.locator(".btn-soltar-gerar").click();
        confere("Assumir: pergunta, e cancelar não muda", (await pergunta) === "bia@exemplo.com está gerando a proposta de Zeta. Assumir no lugar?" && (await updates()).length === 2, await pergunta);
        responder(pagina, true);
        await zeta.locator(".btn-soltar-gerar").click();
        await esperar(pagina, () => !!document.querySelector('.cartao-gerar[data-id="4"] .gerando-eu'));
        confere("Assumir: passa para mim", (await updates())[2]?.id === 4 && (await zeta.locator(".quem-gerando").innerText()) === "✋ Você está gerando · agora", await zeta.locator(".gerando-gerar").innerText());

        // o Nº do Zoho: guardado enquanto digita e quando a lista recarrega
        const campoAlfa = '.cartao-gerar[data-id="1"] .numero-zoho-gerar';
        await pagina.fill(campoAlfa, "PZ-1234");
        await pagina.evaluate((seletor) => { document.querySelector(seletor).__marca = 1; avisarPropostasGerarMudou(); }, campoAlfa);
        await pagina.waitForTimeout(900);
        confere("digitando o Nº: a lista espera para recarregar", await pagina.evaluate((seletor) => document.querySelector(seletor)?.__marca === 1, campoAlfa));
        await pagina.evaluate(() => document.activeElement.blur());
        await esperar(pagina, (seletor) => document.querySelector(seletor)?.__marca !== 1, campoAlfa);
        confere("saiu do campo: recarrega, e o Nº digitado continua", (await pagina.evaluate((seletor) => document.querySelector(seletor)?.__marca, campoAlfa)) === undefined && (await pagina.inputValue(campoAlfa)) === "PZ-1234");
        confere("o Nº e o ✅ à direita, o 🗑️ e o 📄 à esquerda", await alfa.evaluate(c => {
            const posicao = (seletor) => c.querySelector(seletor).getBoundingClientRect();
            return posicao(".btn-excluir-gerar").right < posicao(".btn-abrir-gerar").left && posicao(".btn-abrir-gerar").right < posicao(".numero-zoho-gerar").left && posicao(".numero-zoho-gerar").right < posicao(".btn-gerada").left;
        }));

        // ✅ Gerada com o Nº (Enter no campo)
        await pagina.evaluate(() => { window.__updates = []; window.__avisos = []; });
        await pagina.press(campoAlfa, "Enter");
        await esperar(pagina, () => !document.querySelector('.cartao-gerar[data-id="1"]'));
        const gerada = (await updates())[0];
        confere("Enter no Nº = ✅ Gerada: grava a gerada_em e o Nº, da proposta certa", gerada?.id === 1 && JSON.stringify(Object.keys(gerada.valores)) === JSON.stringify(["gerada_em", "numero_zoho"]) && gerada.valores.numero_zoho === "PZ-1234" && (await toast(pagina)) === "Marcada como gerada", gerada);
        confere("sai da fila, avisa e conta de novo", JSON.stringify(await clientes()) === JSON.stringify(["Beta Ltda", "Zeta"]) && JSON.stringify((await abas()).slice(0, 2)) === JSON.stringify(["Para gerar (2)", "Geradas (2)"]) && (await pagina.title()) === "(2) Gerar no Zoho" && (await pagina.evaluate(() => window.__avisos)).some(([canal]) => canal === "propostas-gerar") && (await pagina.evaluate(() => numerosDigitadosGerar[1])) === undefined, await abas());

        // Geradas
        confere("a busca só aparece nas Geradas", await pagina.isHidden("#buscaGerarCaixa"));
        await pagina.click("#abaGerarGeradas");
        confere("Geradas: a mais recente primeiro, quem gerou, quando e quanto esperou", JSON.stringify(await clientes()) === JSON.stringify(["Construtora Alfa", "Gama"]) && (await alfa.locator(".gerada-gerar").innerText()) === "✅ Gerada por eu@t em 09/12/2026 14:00 · esperou 5 h" && (await gama.locator(".gerada-gerar").innerText()) === "✅ Gerada por bia@exemplo.com em 08/12/2026 08:00 · esperou 1 h", [await clientes(), await alfa.locator(".gerada-gerar").innerText()]);
        confere("Geradas: sem ⏳ e sem ✋", (await pagina.locator(".cartao-gerar .espera-gerar, .cartao-gerar .gerando-gerar").count()) === 0);
        const rotulosGerada = await alfa.locator(".texto-gerar .rotulo-gerar").allTextContents();
        await alfa.locator(".texto-gerar", { hasText: "Nº no Zoho" }).locator("button").click();
        await pagina.waitForTimeout(60);
        confere("o Nº do Zoho antes dos textos, com 📋", rotulosGerada[0] === "Nº no Zoho" && (await pagina.evaluate(() => window.__copiado)) === "PZ-1234" && (await toast(pagina)) === "Copiado: Nº no Zoho", rotulosGerada);

        // 🔍 busca
        confere("a busca aparece nas Geradas", await pagina.isVisible("#buscaGerar"));
        const buscar = async (texto) => { await pagina.fill("#buscaGerar", texto); return [await clientes(), await pagina.innerText("#contagemGerar")]; };
        confere("busca pelo cliente", JSON.stringify(await buscar("alfa")) === JSON.stringify([["Construtora Alfa"], "1 de 2"]), await buscar("alfa"));
        confere("busca sem acento e sem maiúscula (cidade)", JSON.stringify((await buscar("ITAJAI"))[0]) === JSON.stringify(["Gama"]));
        confere("busca por quem gerou", JSON.stringify((await buscar("bia"))[0]) === JSON.stringify(["Gama"]));
        confere("busca por quem mandou e pelo Nº: cada palavra precisa aparecer", JSON.stringify((await buscar("ana pz-1234"))[0]) === JSON.stringify(["Construtora Alfa"]));
        confere("busca pela data", JSON.stringify((await buscar("08/12"))[0]) === JSON.stringify(["Gama"]));
        await buscar("xyz");
        confere("busca sem nada: avisa e conta", (await pagina.innerText(".vazio-gerar")) === "Nenhuma proposta gerada com essa busca" && (await pagina.innerText("#contagemGerar")) === "0 de 2");
        await pagina.click("#abaGerarPendentes");
        confere("a busca não mexe na fila", (await clientes()).length === 2 && await pagina.isHidden("#buscaGerarCaixa"));
        await pagina.click("#abaGerarGeradas");
        confere("limpar a busca mostra todas", JSON.stringify(await buscar("")) === JSON.stringify([["Construtora Alfa", "Gama"], ""]));

        // ✏️ Nº do Zoho nas geradas
        await pagina.evaluate(() => { window.__updates = []; });
        let padrao = "";
        pagina.once("dialog", d => { padrao = d.defaultValue(); d.dismiss(); });
        await gama.locator(".btn-numero-gerar").click();
        await pagina.waitForTimeout(100);
        confere("✏️ mostra o Nº que está, e cancelar não grava", padrao === "PZ-0099" && (await updates()).length === 0 && !(await gama.locator(".btn-numero-gerar").isDisabled()), padrao);
        pergunta = responder(pagina, "  PZ-0100 ");
        await gama.locator(".btn-numero-gerar").click();
        await esperar(pagina, () => document.querySelector('.cartao-gerar[data-id="3"]')?.innerText.includes("PZ-0100"));
        confere("✏️ troca o Nº (sem os espaços)", (await pergunta) === "Nº da proposta de Gama no Zoho (vazio apaga):" && JSON.stringify((await updates())[0]) === JSON.stringify({ tabela: "propostas_gerar", valores: { numero_zoho: "PZ-0100" }, id: 3 }) && (await toast(pagina)) === "Nº do Zoho guardado", await updates());
        responder(pagina, "");
        await gama.locator(".btn-numero-gerar").click();
        await esperar(pagina, () => document.querySelector('.cartao-gerar[data-id="3"] .btn-numero-gerar')?.innerText === "✏️ Pôr o Nº do Zoho");
        confere("✏️ vazio apaga o Nº", (await updates())[1]?.valores.numero_zoho === null && (await toast(pagina)) === "Nº do Zoho apagado" && (await gama.locator(".rotulo-gerar", { hasText: "Nº no Zoho" }).count()) === 0, await updates());

        // ↩️ Voltar para gerar
        await gama.locator(".btn-voltar-gerar").click();
        await esperar(pagina, () => document.querySelectorAll(".cartao-gerar").length === 1);
        const volta = (await updates())[2];
        confere("↩️ Voltar para gerar: gerada_em vazia e volta para a fila", volta?.id === 3 && volta.valores.gerada_em === null && (await toast(pagina)) === "Voltou para a fila" && JSON.stringify((await abas()).slice(0, 2)) === JSON.stringify(["Para gerar (3)", "Geradas (1)"]), volta);
        await pagina.click("#abaGerarPendentes");

        // proposta nova chegando
        confere("🔔 depois do primeiro clique na página: som ligado", (await som()) === "🔔 Som ligado" && (await notas()).length === 0, await som());
        await pagina.evaluate(() => {
            window.__fila.push({ id: 9, criado_em: "2026-12-09T16:58:00Z", usuario_email: "bia@exemplo.com", cliente: "Delta Obras", cidade: "Itajaí", valor_total: 500, gerada_em: null, textos: {}, dados: {} });
            avisarPropostasGerarMudou();
        });
        await esperar(pagina, () => document.querySelectorAll(".cartao-gerar").length === 4);
        confere("proposta mandada chega na hora, com aviso", (await clientes()).at(-1) === "Delta Obras" && (await toast(pagina)) === "📝 Nova proposta para gerar: Delta Obras" && (await pagina.title()) === "(4) Gerar no Zoho", [await clientes(), await toast(pagina)]);
        confere("e com o aviso sonoro (duas notas)", JSON.stringify(await notas()) === "[880,1320]", await notas());

        // 🔔 desliga e liga
        await pagina.click("#btnSomGerar");
        await pagina.evaluate(() => tocarSomGerar());
        confere("🔔 desliga: guardado no navegador e não toca mais", (await som()) === "🔕 Som desligado" && (await pagina.evaluate(() => localStorage.getItem("gerarSomDesligado"))) === "1" && (await notas()).length === 2, [await som(), await notas()]);
        await pagina.click("#btnSomGerar");
        confere("🔔 liga de novo e toca para ouvir como é", (await som()) === "🔔 Som ligado" && (await pagina.evaluate(() => localStorage.getItem("gerarSomDesligado"))) === null && (await notas()).length === 4, [await som(), await notas()]);

        // 🐦 o assobio do bem-te-vi
        confere("a caixa do som começa no 🔔 Toque", (await pagina.inputValue("#tipoSomGerar")) === "toque");
        await pagina.selectOption("#tipoSomGerar", "bem-te-vi");
        confere("escolher o 🐦 Bem-te-vi guarda no navegador e toca para ouvir (as três notas do assobio)",
            (await pagina.evaluate(() => localStorage.getItem("gerarSomTipo"))) === "bem-te-vi" && JSON.stringify((await notas()).slice(4)) === "[2000,2700,3000]", await notas());
        await pagina.evaluate(() => tocarSomGerar());
        confere("proposta nova: toca o bem-te-vi", JSON.stringify((await notas()).slice(7)) === "[2000,2700,3000]", await notas());
        await pagina.selectOption("#tipoSomGerar", "toque");
        confere("voltar para o 🔔 Toque: guarda e toca as duas notas", (await pagina.evaluate(() => localStorage.getItem("gerarSomTipo"))) === "toque" && JSON.stringify((await notas()).slice(10)) === "[880,1320]", await notas());
        const delta = cartao(9);
        confere("sem texto: 📋 desligado e um traço", await delta.locator(".texto-gerar button").first().isDisabled());

        // 🗑️ Excluir
        pergunta = responder(pagina, false);
        await delta.locator(".btn-excluir-gerar").click();
        confere("🗑️ pergunta antes, e cancelar não exclui", (await pergunta) === "Excluir a proposta de Delta Obras? Não dá para desfazer." && (await pagina.evaluate(() => window.__exclusoes.length)) === 0 && (await delta.count()) === 1, await pergunta);
        await pagina.evaluate(() => { window.__avisos = []; });
        responder(pagina, true);
        await delta.locator(".btn-excluir-gerar").click();
        await esperar(pagina, () => document.querySelectorAll(".cartao-gerar").length === 3);
        confere("confirmar exclui a proposta certa, avisa e tira da fila", JSON.stringify(await pagina.evaluate(() => window.__exclusoes)) === JSON.stringify([{ tabela: "propostas_gerar", id: 9 }]) && (await toast(pagina)) === "Proposta excluída" && (await delta.count()) === 0 && (await pagina.title()) === "(3) Gerar no Zoho" && (await pagina.evaluate(() => window.__avisos)).some(([canal]) => canal === "propostas-gerar"), await toast(pagina));
        // sem a policy de excluir (SQL não rodado): o banco não apaga e o site avisa
        await pagina.evaluate(() => { window.__semExcluir = true; });
        responder(pagina, true);
        await gama.locator(".btn-excluir-gerar").click();
        await esperar(pagina, () => window.__exclusoes.length === 2);
        await pagina.waitForTimeout(100);
        confere("sem a permissão no banco: avisa para rodar o SQL e a proposta fica", (await toast(pagina)).includes("falta rodar o SQL") && (await gama.count()) === 1, await toast(pagina));

        // 📄 Abrir na tela de propostas
        await beta.locator(".btn-abrir-gerar").click();
        await pagina.waitForTimeout(60);
        confere("📄 Abrir sem a tela guardada (mandada antes): avisa e fica", (await toast(pagina)) === "Essa proposta foi mandada antes de dar para abrir: monte de novo na tela de propostas" && pagina.url().endsWith("/gerar-propostas.html") && !(await beta.locator(".btn-abrir-gerar").isDisabled()), await toast(pagina));
        await pagina.evaluate((tela) => localStorage.setItem("propostaCache", JSON.stringify(tela)), telaDe("Outra Obra"));
        await pagina.click("#abaGerarGeradas");
        pergunta = responder(pagina, false);
        await alfa.locator(".btn-abrir-gerar").click();
        confere("📄 Abrir com outra proposta na tela: pergunta, e cancelar não troca", (await pergunta) === "A tela de propostas está com a proposta de Outra Obra. Trocar pela de Construtora Alfa?" && pagina.url().endsWith("/gerar-propostas.html") && (await pagina.evaluate(() => JSON.parse(localStorage.getItem("propostaCache")).nomeCliente)) === "Outra Obra", await pergunta);
        responder(pagina, true);
        await alfa.locator(".btn-abrir-gerar").click();
        await pagina.waitForURL("**/propostas.html");
        await esperar(pagina, () => document.getElementById("nomeCliente")?.value === "Construtora Alfa" && document.querySelector(".equipamento-linha .equipamento")?.value === "WAE18");
        const tela = await pagina.evaluate(() => [$("nomeCliente").value, $("cidade").value, $("periodo").value, $("contatoGerar").value, document.querySelector(".equipamento-linha .equipamento").value, document.querySelector(".equipamento-linha .quantidadeEquipamento").value]);
        confere("📄 Abrir: a tela de propostas abre com a proposta mandada", JSON.stringify(tela) === JSON.stringify(["Construtora Alfa", "Brusque", "28", "Maria Souza", "WAE18", "2"]), tela);

        confere("fila e tela de propostas: sem erros na página", erros.length === 0, erros);
        await contexto.close();
    }

    // =============== antes do SQL das colunas novas (Nº do Zoho e ✋) ===============
    {
        const { contexto, pagina, erros, avisos } = await abrir("gerar-propostas.html", FILA.slice(0, 2).map(semColunasNovas), { extra: { __semColunasNovas: true } });
        await pagina.waitForSelector(".cartao-gerar");
        const cartao = (id) => pagina.locator(`.cartao-gerar[data-id="${id}"]`);
        const updates = () => pagina.evaluate(() => window.__updates);

        await cartao(1).locator(".btn-gerando").click();
        await esperar(pagina, () => document.getElementById("toast").innerText.includes("SQL"));
        confere("✋ sem o SQL: avisa e o botão volta", (await toast(pagina)) === "O ✋ Estou gerando precisa do SQL novo: rode o SQL no Supabase" && await esperar(pagina, () => !document.querySelector('.cartao-gerar[data-id="1"] .btn-gerando').disabled), await toast(pagina));
        await pagina.fill('.cartao-gerar[data-id="2"] .numero-zoho-gerar', "PZ-1");
        await cartao(2).locator(".btn-gerada").click();
        await esperar(pagina, () => !document.querySelector('.cartao-gerar[data-id="2"]'));
        const marcar = (await updates()).slice(1);
        confere("✅ com o Nº sem o SQL: marca mesmo assim, sem o Nº, e avisa", marcar.length === 2 && "numero_zoho" in marcar[0].valores && JSON.stringify(Object.keys(marcar[1].valores)) === JSON.stringify(["gerada_em"]) && (await toast(pagina)) === "Marcada como gerada, mas o Nº do Zoho não foi guardado: falta rodar o SQL no Supabase", [marcar, await toast(pagina)]);
        await cartao(1).locator(".btn-gerada").click();
        await esperar(pagina, () => !document.querySelector('.cartao-gerar[data-id="1"]'));
        confere("✅ sem o Nº: como sempre", JSON.stringify(Object.keys((await updates()).at(-1).valores)) === JSON.stringify(["gerada_em"]) && (await toast(pagina)) === "Marcada como gerada");
        await pagina.click("#abaGerarGeradas");
        responder(pagina, "PZ-1");
        await cartao(2).locator(".btn-numero-gerar").click();
        await esperar(pagina, () => document.getElementById("toast").innerText.includes("Guardar"));
        confere("✏️ sem o SQL: avisa", (await toast(pagina)) === "Guardar o Nº do Zoho precisa do SQL novo: rode o SQL no Supabase", await toast(pagina));
        confere("sem o SQL: nada vai para os erros do Admin (só aviso no console)", erros.length === 0 && avisos.some(aviso => aviso.includes("[gerar]")), [erros, avisos]);
        await contexto.close();
    }

    // =============== ✏️ Editar: corrigir o nome ou um texto ===============
    {
        // a Zeta foi corrigida antes de o nome ir para os textos: o cliente mudou e eles ficaram em ZETA_
        const { contexto, pagina, erros } = await abrir("gerar-propostas.html", FILA.map(item => item.id === 4 ? { ...item, cliente: "Zeta Locações S.A." } : item));
        await pagina.waitForSelector(".cartao-gerar");
        const beta = pagina.locator('.cartao-gerar[data-id="2"]');
        const zeta = pagina.locator('.cartao-gerar[data-id="4"]');
        const updates = () => pagina.evaluate(() => window.__updates);
        const campoBeta = (chave) => `.cartao-gerar[data-id="2"] .campo-editar-gerar[data-campo="${chave}"]`;
        const clienteBeta = '.cartao-gerar[data-id="2"] .campo-cliente-gerar';
        const editando = () => beta.evaluate(c => c.classList.contains("editando-gerar"));
        // a Oportunidade, a Proposta ZOHO, o frete e a Proposta Zap nos campos da correção
        const textosCampos = (cartao) => cartao.evaluate(c => ["oportunidade", "propostaZoho", "frete", "zap"].map(chave => c.querySelector(`.campo-editar-gerar[data-campo="${chave}"]`).value));

        await beta.locator(".btn-editar-gerar").click();
        await pagina.waitForSelector(clienteBeta);
        const campos = await beta.evaluate(c => [c.querySelector(".campo-cliente-gerar").value, [...c.querySelectorAll(".campo-editar-gerar")].map(campo => [campo.dataset.campo, campo.value])]);
        confere("✏️ Editar: o cliente e cada texto viram campos, com o que está", campos[0] === "Beta Ltda" && JSON.stringify(campos[1].map(([chave]) => chave)) === JSON.stringify(["contato", "oportunidade", "propostaZoho", "frete", "faturamento", "zap"]) && campos[1][0][1] === "" && campos[1][1][1] === "BETA LTDA_09/12/2026", campos);
        confere("corrigindo: sem os 📋, com 💾 Salvar e Cancelar, e o cursor no cliente", (await beta.locator(".btn-copiar-gerar").count()) === 0 && await beta.locator(".btn-salvar-editar").isVisible() && await beta.locator(".btn-cancelar-editar").isVisible() && await pagina.evaluate(() => document.activeElement.classList.contains("campo-cliente-gerar")));

        await pagina.fill(clienteBeta, "Outro Nome");
        await beta.locator(".btn-cancelar-editar").click();
        confere("Cancelar: volta como estava, sem gravar", (await beta.locator(".cliente-gerar").innerText()) === "Beta Ltda" && !(await editando()) && (await updates()).length === 0);
        await beta.locator(".btn-editar-gerar").click();
        await beta.locator(".btn-salvar-editar").click();
        await pagina.waitForTimeout(60);
        confere("💾 sem mudar nada: só fecha", (await toast(pagina)) === "Nada mudou" && !(await editando()) && (await updates()).length === 0, await toast(pagina));

        // corrigir o cliente: a Oportunidade e a Proposta ZOHO acompanham, letra a letra
        await beta.locator(".btn-editar-gerar").click();
        await pagina.fill(clienteBeta, "");
        await pagina.locator(clienteBeta).pressSequentially("  Beta Comércio Ltda ");
        let textos = await textosCampos(beta);
        confere("mudar o cliente: a Oportunidade e a Proposta ZOHO trocam o nome enquanto digita (maiúsculo, sem os espaços das pontas); o frete e a Proposta Zap não", JSON.stringify(textos) === JSON.stringify(["BETA COMÉRCIO LTDA_09/12/2026", "BETA COMÉRCIO LTDA_WAE18_28 DIAS", "- Frete entrega: R$ 500,00 - ITAJAI x BRUSQUE", "*🟡 Modelo: WAE18*\nProposta de Beta Ltda"]), textos);

        // o nome mudado à mão num texto: esse texto não acompanha mais
        await pagina.fill(campoBeta("oportunidade"), "BETA COMERCIO LTDA_09/12/2026");
        await pagina.locator(clienteBeta).press("End");
        await pagina.locator(clienteBeta).pressSequentially("ME");
        textos = await textosCampos(beta);
        confere("Oportunidade com o nome mudado à mão: fica como está; a Proposta ZOHO continua acompanhando", textos[0] === "BETA COMERCIO LTDA_09/12/2026" && textos[1] === "BETA COMÉRCIO LTDA ME_WAE18_28 DIAS", textos);
        await pagina.locator(clienteBeta).press("Backspace");
        await pagina.locator(clienteBeta).press("Backspace");
        confere("apagar do nome: apaga do texto também", (await pagina.inputValue(campoBeta("propostaZoho"))) === "BETA COMÉRCIO LTDA_WAE18_28 DIAS", await pagina.inputValue(campoBeta("propostaZoho")));

        await pagina.fill(campoBeta("contato"), "João");
        await pagina.evaluate(() => { document.activeElement.blur(); return carregarPropostasGerar(); });
        confere("a lista recarregou: a correção continua nos campos", await editando() && (await pagina.inputValue(clienteBeta)) === "  Beta Comércio Ltda " && (await pagina.inputValue(campoBeta("oportunidade"))) === "BETA COMERCIO LTDA_09/12/2026" && (await pagina.inputValue(campoBeta("propostaZoho"))) === "BETA COMÉRCIO LTDA_WAE18_28 DIAS");
        await pagina.focus(campoBeta("frete"));
        await pagina.evaluate(() => { document.querySelector('.cartao-gerar[data-id="2"]').__marca = 1; avisarPropostasGerarMudou(); });
        await pagina.waitForTimeout(900);
        confere("digitando a correção: a lista espera para recarregar", await beta.evaluate(c => c.__marca === 1));

        await pagina.evaluate(() => { window.__avisos = []; });
        await beta.locator(".btn-salvar-editar").click();
        await esperar(pagina, () => !document.querySelector('.cartao-gerar[data-id="2"]').classList.contains("editando-gerar"));
        const correcao = (await updates()).at(-1);
        confere("💾 grava só o que mudou: o cliente (sem os espaços), os textos (a Proposta ZOHO com o nome novo) e os dados inteiros", correcao?.id === 2 && JSON.stringify(Object.keys(correcao.valores).sort()) === JSON.stringify(["cliente", "dados", "textos"]) && correcao.valores.cliente === "Beta Comércio Ltda" && correcao.valores.textos.oportunidade === "BETA COMERCIO LTDA_09/12/2026" && correcao.valores.textos.propostaZoho === "BETA COMÉRCIO LTDA_WAE18_28 DIAS" && correcao.valores.textos.zap === "*🟡 Modelo: WAE18*\nProposta de Beta Ltda" && correcao.valores.dados.contato === "João" && correcao.valores.dados.equipamentos?.[0]?.modelo === "WTE12", correcao);
        confere("salvo: o cartão volta corrigido, e avisa", (await beta.locator(".cliente-gerar").innerText()) === "Beta Comércio Ltda" && (await beta.locator(".texto-gerar", { hasText: "Proposta ZOHO" }).locator("pre").innerText()) === "BETA COMÉRCIO LTDA_WAE18_28 DIAS" && (await toast(pagina)) === "Correção salva" && (await pagina.evaluate(() => window.__avisos)).some(([canal]) => canal === "propostas-gerar"), await toast(pagina));
        await beta.locator(".texto-gerar", { hasText: "Oportunidade ZOHO" }).locator("button").click();
        await pagina.waitForTimeout(60);
        confere("📋 copia o texto corrigido, e o nome da pessoa aparece", (await pagina.evaluate(() => window.__copiado)) === "BETA COMERCIO LTDA_09/12/2026" && (await beta.locator(".texto-gerar", { hasText: "Nome da pessoa" }).locator("pre").innerText()) === "João", await pagina.evaluate(() => window.__copiado));

        // corrigida antes desta versão (cliente Zeta Locações S.A., textos ainda em ZETA_): abrir não
        // muda nada; mexer no nome (aqui, um espaço no fim) leva o nome do cliente para os textos
        await zeta.locator(".btn-editar-gerar").click();
        const textosAntes = (await textosCampos(zeta)).slice(0, 2);
        await zeta.locator(".campo-cliente-gerar").press("End");
        await zeta.locator(".campo-cliente-gerar").pressSequentially(" ");
        textos = await textosCampos(zeta);
        confere("cliente corrigido antes, com os textos no nome antigo: mexer no nome leva o nome do cliente para os dois", JSON.stringify(textosAntes) === JSON.stringify(["ZETA_09/12/2026", "ZETA_WAE18_28 DIAS"]) && textos[0] === "ZETA LOCAÇÕES S.A._09/12/2026" && textos[1] === "ZETA LOCAÇÕES S.A._WAE18_28 DIAS", [textosAntes, textos]);
        await zeta.locator(".btn-cancelar-editar").click();

        await beta.locator(".btn-editar-gerar").click();
        await pagina.fill(clienteBeta, " ");
        await beta.locator(".btn-salvar-editar").click();
        await pagina.waitForTimeout(60);
        confere("sem o nome do cliente: pede e não grava", (await toast(pagina)) === "Informe o nome do cliente" && (await updates()).length === 1 && await editando(), await toast(pagina));
        await pagina.screenshot({ path: captura("gerar-propostas-editar.png"), fullPage: true });
        confere("✏️ Editar: sem erros na página", erros.length === 0, erros);
        await contexto.close();
    }
    {
        const { contexto, pagina, erros, avisos } = await abrir("gerar-propostas.html", FILA, { extra: { __semEditar: true } });
        await pagina.waitForSelector(".cartao-gerar");
        const beta = pagina.locator('.cartao-gerar[data-id="2"]');
        await beta.locator(".btn-editar-gerar").click();
        await pagina.fill('.cartao-gerar[data-id="2"] .campo-cliente-gerar', "Beta Comércio Ltda");
        await beta.locator(".btn-salvar-editar").click();
        await esperar(pagina, () => document.getElementById("toast").innerText.includes("SQL"));
        confere("✏️ sem o SQL: avisa, e a correção continua nos campos", (await toast(pagina)) === "Corrigir a proposta precisa do SQL novo: rode o SQL no Supabase" && await esperar(pagina, () => document.querySelector('.cartao-gerar[data-id="2"] .campo-cliente-gerar')?.value === "Beta Comércio Ltda"), await toast(pagina));
        confere("✏️ sem o SQL: só aviso no console", erros.length === 0 && avisos.some(aviso => aviso.includes("Falha ao salvar a correção")), [erros, avisos]);
        await contexto.close();
    }

    // =============== o tempo passando, sem redesenhar ===============
    {
        const { contexto, pagina, erros } = await abrir("gerar-propostas.html", FILA);
        await pagina.waitForSelector(".cartao-gerar");
        const zeta = pagina.locator('.cartao-gerar[data-id="4"]');
        await pagina.evaluate(() => { document.querySelector('.cartao-gerar[data-id="4"]').__marca = 1; });
        await contexto.clock.setFixedTime("2026-12-09T17:25:00Z");
        await pagina.evaluate(() => atualizarTemposNaTela());
        confere("25 min depois: há 35 min, amarela; quem está gerando há 30 min", (await zeta.locator(".espera-gerar").innerText()) === "⏳ há 35 min" && (await zeta.locator(".espera-gerar").getAttribute("class")) === "espera-gerar espera-atencao" && (await zeta.locator(".quem-gerando").innerText()) === "✋ bia@exemplo.com está gerando · há 30 min", await zeta.locator(".espera-gerar").innerText());
        await contexto.clock.setFixedTime("2026-12-09T18:51:00Z");
        await pagina.evaluate(() => atualizarTemposNaTela());
        confere("mais de 2 h: vermelha", (await zeta.locator(".espera-gerar").innerText()) === "⏳ há 2 h 1 min" && (await zeta.locator(".espera-gerar").getAttribute("class")) === "espera-gerar espera-atrasada", await zeta.locator(".espera-gerar").innerText());
        confere("o cartão é o mesmo (só o tempo mudou)", await zeta.evaluate(c => c.__marca === 1));
        confere("tempo passando: sem erros na página", erros.length === 0, erros);
        await contexto.close();
    }

    // =============== o som depois de a página recarregar sozinha (versão nova) ===============
    {
        // o Chrome deixa tocar sem outro clique quando a aba já tinha um clique antes de recarregar
        const { contexto, pagina, erros } = await abrir("gerar-propostas.html", FILA, { extra: { __somLiberado: true } });
        await pagina.waitForSelector(".cartao-gerar");
        await pagina.evaluate(() => localStorage.setItem("gerarSomTipo", "bem-te-vi"));
        await pagina.reload();
        await pagina.waitForSelector(".cartao-gerar");
        confere("recarregou depois de um clique: o som já fica ligado, sem pedir outro clique", (await pagina.innerText("#btnSomGerar")) === "🔔 Som ligado" && await pagina.locator("#btnSomGerar.som-travado-gerar").count() === 0, await pagina.innerText("#btnSomGerar"));
        confere("e continua com o som escolhido", (await pagina.inputValue("#tipoSomGerar")) === "bem-te-vi");
        await pagina.evaluate(() => { window.__notas = []; tocarSomGerar(); });
        confere("proposta nova toca sem ninguém clicar", JSON.stringify(await pagina.evaluate(() => window.__notas)) === "[2000,2700,3000]", await pagina.evaluate(() => window.__notas));
        // desligado: nem prepara o som ao abrir
        await pagina.evaluate(() => localStorage.setItem("gerarSomDesligado", "1"));
        await pagina.reload();
        await pagina.waitForSelector(".cartao-gerar");
        confere("desligado: ao abrir, nem prepara o som", (await pagina.evaluate(() => window.__audios)) === undefined && (await pagina.innerText("#btnSomGerar")) === "🔕 Som desligado");
        confere("som depois de recarregar: sem erros na página", erros.length === 0, erros);
        await contexto.close();
    }

    // =============== sem a tabela, fila vazia e celular ===============
    {
        const { contexto, pagina, erros, avisos } = await abrir("gerar-propostas.html", [], { extra: { __erroFila: { code: "PGRST205", message: "tabela não existe" } } });
        await esperar(pagina, () => document.querySelector(".vazio-gerar")?.innerText.includes("SQL"));
        confere("sem a tabela: avisa para rodar o SQL", (await pagina.innerText(".vazio-gerar")).includes("rode o SQL"), await pagina.innerText(".vazio-gerar"));
        confere("sem a tabela: só aviso no console, nada nos erros", erros.length === 0 && avisos.some(aviso => aviso.includes("[gerar] Falha ao carregar a fila")), [erros, avisos]);
        await contexto.close();
    }
    {
        const { contexto, pagina, erros } = await abrir("gerar-propostas.html", []);
        await esperar(pagina, () => document.querySelector(".vazio-gerar")?.innerText.includes("Nenhuma"));
        confere("fila vazia: avisa", (await pagina.innerText(".vazio-gerar")) === "Nenhuma proposta esperando 🎉" && (await pagina.title()) === "Gerar no Zoho", await pagina.innerText(".vazio-gerar"));
        confere("fila vazia: sem erros na página", erros.length === 0, erros);
        await contexto.close();
    }
    {
        const { contexto, pagina, erros } = await abrir("gerar-propostas.html", FILA, { tela: { width: 390, height: 800 } });
        await pagina.waitForSelector(".cartao-gerar");
        const largura = await pagina.evaluate(() => ({ pagina: document.documentElement.scrollWidth, tela: window.innerWidth }));
        confere("celular: cabe na tela, sem rolar para o lado", largura.pagina <= largura.tela, largura);
        await pagina.screenshot({ path: captura("gerar-propostas-celular.png"), fullPage: true });
        await pagina.click("#abaGerarGeradas");
        const larguraGeradas = await pagina.evaluate(() => ({ pagina: document.documentElement.scrollWidth, tela: window.innerWidth }));
        confere("celular: Geradas com a busca também cabe", larguraGeradas.pagina <= larguraGeradas.tela && await pagina.isVisible("#buscaGerar"), larguraGeradas);
        confere("celular: sem erros na página", erros.length === 0, erros);
        await contexto.close();
    }
});
