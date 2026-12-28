// Agenda: campos do formulário. O vendedor (a lista, o fora da lista, o duplicar e a coleta que
// levam ele, a coluna oculta de início), o frete dividido (a parte por nossa conta e o que o
// cliente paga, o Zap com as duas partes, a coluna Frete por conta de) e o contato, a obs. para a
// entrega e os e-mails do cliente em várias linhas (na tabela, no Zap e no 🧾 faturamento).
// Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, captura } = require("./apoio-agenda.js");
const { TABELAS, JANELA, atalhos } = require("./apoio-agenda-tabela.js");

abrirPagina("agenda.html", TABELAS, async ({ pagina, confere, erros }) => {

    const { modo, titulos, abreOpcao } = atalhos(pagina);

    // como no teste de antes, começa no modo Transportador
    await modo("transportador");

    // ---------- vendedor ----------
    await pagina.evaluate(() => {
        window.__inseridos = [];
        inserirAgendamento = async (dados) => { window.__inseridos.push(dados); return { ...dados, id: 97 }; };
        removerRascunho("novo");
        abrirModalAgenda();
    });
    await pagina.waitForSelector(".modal-overlay.aberto");
    const opcoesVendedor = await pagina.$$eval("#agVendedor option", l => l.map(o => o.value || o.textContent));
    confere("vendedor: a caixa traz os 6 vendedores", JSON.stringify(opcoesVendedor) === JSON.stringify(["Escolha o vendedor", "Eduardo", "Maria Luiza", "Fernanda", "Abdan", "Julie", "Vinicius"]), opcoesVendedor);
    confere("vendedor: novo começa sem vendedor", (await pagina.inputValue("#agVendedor")) === "");
    await pagina.locator(".ag-plataforma-item").first().fill("WTE10010");
    await pagina.selectOption("#agTipo", "Coleta");
    await pagina.fill("#agCliente", "Cliente Vendedor");
    await pagina.selectOption("#agVendedor", "Fernanda");
    await pagina.evaluate(() => salvarAgendamento());
    await pagina.waitForTimeout(150);
    const comVendedor = await pagina.evaluate(() => window.__inseridos[0] || {});
    confere("vendedor: salva o escolhido", comVendedor.vendedor === "Fernanda", comVendedor);
    confere("vendedor: vai para a coluna vendedor do banco", (await pagina.evaluate(() => paraBanco({ vendedor: "Julie" }).vendedor)) === "Julie");

    await pagina.evaluate(() => { encerrarModalAgenda(); removerRascunho("novo"); abrirModalAgenda(1); });
    await pagina.waitForSelector(".modal-overlay.aberto");
    confere("vendedor: editar mostra o salvo", (await pagina.inputValue("#agVendedor")) === "Maria Luiza");
    await pagina.evaluate(() => { encerrarModalAgenda(); removerRascunho("edit:1"); abrirModalAgenda(2); });
    await pagina.waitForSelector(".modal-overlay.aberto");
    const foraDaLista = await pagina.$eval("#agVendedor", s => [s.value, s.options[s.selectedIndex].textContent]);
    confere("vendedor fora da lista continua no agendamento", foraDaLista[0] === "Carlos" && foraDaLista[1] === "Carlos (fora da lista)", foraDaLista);
    await pagina.evaluate(() => { encerrarModalAgenda(); removerRascunho("edit:2"); });

    const copiasVendedor = await pagina.evaluate(() => {
        const entrega = agendamentos.find(ag => ag.id === 1);
        return [valoresDuplicados(entrega).vendedor, valoresColetaDaEntrega(entrega).vendedor];
    });
    confere("vendedor: duplicar e criar coleta levam o vendedor", copiasVendedor.join() === "Maria Luiza,Maria Luiza", copiasVendedor);

    await modo("expedicao");
    await abreOpcao("#btnColunas");
    await pagina.locator("#listaColunasVisiveis label").filter({ hasText: /^Vendedor$/ }).locator("input").check();
    await pagina.mouse.click(5, 5);
    const titulosVendedor = await titulos();
    const celulaVendedor = await pagina.locator("tr.ag-item", { hasText: "WAE18R001" }).first()
        .evaluate((l, i) => l.children[i].textContent.trim(), titulosVendedor.indexOf("Vendedor"));
    confere("expedição: coluna Vendedor (oculta de início) mostra o vendedor", titulosVendedor.includes("Vendedor") && celulaVendedor === "Maria Luiza", [titulosVendedor, celulaVendedor]);
    await pagina.evaluate(() => localStorage.clear());

    // ---------- frete dividido (parte do cliente, parte nossa) ----------
    await modo("transportador");
    await pagina.evaluate(() => {
        window.__inseridos = [];
        inserirAgendamento = async (dados) => { window.__inseridos.push(dados); return { ...dados, id: 96 }; };
        removerRascunho("novo");
        abrirModalAgenda();
    });
    await pagina.waitForSelector(".modal-overlay.aberto");
    confere("frete dividido: a parte por nossa conta começa escondida", !(await pagina.isVisible("#agFreteNossa")));
    confere("novo: o frete começa por conta do cliente (sem o Card)", (await pagina.inputValue("#agFreteConta")) === "cliente" && !(await pagina.isVisible("#agCard")));
    await pagina.locator(".ag-plataforma-item").first().fill("WAE18R010");
    await pagina.selectOption("#agTipo", "Coleta");
    await pagina.fill("#agCliente", "Cliente Dividido");
    await pagina.fill("#agFrete", "500,00");
    await pagina.selectOption("#agFreteConta", "dividido");
    confere("dividido: aparecem a parte por nossa conta e o Card", await pagina.isVisible("#agFreteNossa") && await pagina.isVisible("#agCard"));
    await pagina.selectOption("#agFreteConta", "nossa");
    confere("voltar para nossa conta esconde a parte", !(await pagina.isVisible("#agFreteNossa")));
    await pagina.selectOption("#agFreteConta", "dividido");
    await pagina.fill("#agFreteNossa", "600,00");
    confere("dividido: avisa quando a parte não cabe no frete", (await pagina.innerText("#textoFreteCliente")).includes("menor que o frete"), await pagina.innerText("#textoFreteCliente"));
    await pagina.evaluate(() => salvarAgendamento());
    confere("dividido: não salva com a parte maior que o frete", (await pagina.evaluate(() => window.__inseridos.length)) === 0 && (await pagina.innerText("#toast")).includes("A parte por nossa conta precisa ser maior que zero e menor que o frete"), await pagina.innerText("#toast"));
    await pagina.fill("#agFreteNossa", "200,00");
    confere("dividido: mostra quanto o cliente paga", (await pagina.innerText("#textoFreteCliente")) === "O cliente paga R$ 300,00", await pagina.innerText("#textoFreteCliente"));
    await pagina.locator("#agFreteNossa").scrollIntoViewIfNeeded();
    await pagina.screenshot({ path: captura("16-agenda-frete-dividido.png") });
    await pagina.evaluate(() => salvarAgendamento());
    await pagina.waitForTimeout(150);
    const salvoDividido = await pagina.evaluate(() => window.__inseridos[0] || {});
    confere("dividido: salva a conta e a parte por nossa conta", salvoDividido.freteConta === "dividido" && salvoDividido.freteNossa === "200,00" && salvoDividido.frete === "500,00", salvoDividido);
    const banco = await pagina.evaluate(() => [paraBanco({ freteNossa: "200,00" }).frete_nossa, paraBanco({ freteNossa: "" }).frete_nossa, doBanco({ id: 1, frete: 500, frete_conta: "dividido", frete_nossa: 200 }).freteNossa, doBanco({ id: 2, frete: 500 }).freteNossa]);
    confere("dividido: coluna frete_nossa numérica no banco", JSON.stringify(banco) === JSON.stringify([200, null, "200,00", ""]), banco);
    await pagina.evaluate(() => { encerrarModalAgenda(); removerRascunho("novo"); });

    const zaps = await pagina.evaluate(() => {
        const entrega = agendamentos.find(ag => ag.id === 1);
        return {
            dividido: montarTextoZap({ ...entrega, freteConta: "dividido", frete: "500,00", freteNossa: "200,00" }).texto || "",
            nossa: montarTextoZap({ ...entrega, freteConta: "nossa" }).texto || "",
            cliente: montarTextoZap({ ...entrega, freteConta: "cliente" }).texto || "",
            errado: montarTextoZap({ ...entrega, freteConta: "dividido", frete: "500,00", freteNossa: "" }).erro || ""
        };
    });
    confere("Zap dividido: uma linha para a parte do cliente e outra para a nossa", zaps.dividido.includes("* FRETE POR CONTA DO CLIENTE - R$ 300,00\n* FRETE POR NOSSA CONTA - R$ 200,00\n"), zaps.dividido);
    confere("Zap dividido: vão o CARD e os contatos do financeiro", zaps.dividido.includes("* CARD:CARD-1\n* Contatos: ⤵️\n📍Financeiro:\na@cliente.com"), zaps.dividido);
    confere("Zap por nossa conta continua igual (CARD, sem financeiro)", zaps.nossa.includes("* FRETE POR NOSSA CONTA - R$ 1.150,00") && zaps.nossa.includes("* CARD:CARD-1") && !zaps.nossa.includes("Financeiro"), zaps.nossa);
    confere("Zap por conta do cliente continua igual (financeiro, sem CARD)", zaps.cliente.includes("* FRETE POR CONTA DO CLIENTE - R$ 1.150,00") && !zaps.cliente.includes("CARD") && zaps.cliente.includes("📍Financeiro:"), zaps.cliente);
    confere("Zap dividido sem a parte nossa: avisa", zaps.errado === "Confira a parte do frete por nossa conta", zaps.errado);

    const copiasDividido = await pagina.evaluate(() => {
        const entrega = { ...agendamentos.find(ag => ag.id === 1), freteConta: "dividido", freteNossa: "200,00" };
        return [valoresDuplicados(entrega).freteNossa, valoresColetaDaEntrega(entrega).freteNossa];
    });
    confere("dividido: duplicar e criar coleta levam a parte por nossa conta", copiasDividido.join() === "200,00,200,00", copiasDividido);

    // ---------- contato e obs. para a entrega em várias linhas ----------
    await pagina.evaluate(() => {
        window.__inseridos = [];
        inserirAgendamento = async (dados) => { window.__inseridos.push(dados); return { ...dados, id: 95 }; };
        removerRascunho("novo");
        abrirModalAgenda();
    });
    await pagina.waitForSelector(".modal-overlay.aberto");
    const caixasLinhas = await pagina.evaluate(() => ["agContato", "agContatoOrigem", "agObsEntrega", "agEmails"].map(id => $(id).tagName));
    confere("contato, obs. para a entrega e e-mails do cliente são caixas de várias linhas", caixasLinhas.join() === "TEXTAREA,TEXTAREA,TEXTAREA,TEXTAREA", caixasLinhas);
    await pagina.locator(".ag-plataforma-item").first().fill("WAE18R011");
    await pagina.selectOption("#agTipo", "Coleta");
    await pagina.fill("#agCliente", "Cliente   Linhas");
    await pagina.fill("#agFrete", "500,00");
    await pagina.click("#agContato");
    await pagina.keyboard.type("Nome: Fulana ");
    await pagina.keyboard.press("Enter");
    await pagina.keyboard.type("Telefone: 47 91234-5678");
    await pagina.keyboard.press("Enter");
    await pagina.keyboard.press("Enter");
    await pagina.keyboard.type("recebimento@exemplo.com.br  ");
    confere("Enter no contato pula linha (não salva nem fecha)", (await pagina.evaluate(() => window.__inseridos.length)) === 0 && await pagina.isVisible(".modal-overlay.aberto") && (await pagina.inputValue("#agContato")).split("\n").length === 4);
    await pagina.fill("#agObsEntrega", "Portão 3\nFalar com a segurança");
    await pagina.click("#agEmails");
    await pagina.keyboard.type(" Nome: Ana Souza ");
    await pagina.keyboard.press("Enter");
    await pagina.keyboard.type("Telefone: 11 90000-0000");
    await pagina.keyboard.press("Enter");
    await pagina.keyboard.press("Enter");
    await pagina.keyboard.type("financeiro@cliente.com");
    confere("Enter nos e-mails do cliente pula linha (não salva nem fecha)", (await pagina.evaluate(() => window.__inseridos.length)) === 0 && await pagina.isVisible(".modal-overlay.aberto") && (await pagina.inputValue("#agEmails")).split("\n").length === 4);
    await pagina.locator("#agContato").scrollIntoViewIfNeeded();
    await pagina.screenshot({ path: captura("16b-agenda-contato-varias-linhas.png") });
    await pagina.evaluate(() => salvarAgendamento());
    await pagina.waitForTimeout(150);
    const salvoLinhas = await pagina.evaluate(() => window.__inseridos[0] || {});
    confere("salva as linhas do contato e da obs. (sem espaço sobrando nem linha vazia)", salvoLinhas.contato === "Nome: Fulana\nTelefone: 47 91234-5678\nrecebimento@exemplo.com.br" && salvoLinhas.obsEntrega === "Portão 3\nFalar com a segurança", salvoLinhas);
    confere("salva as linhas dos e-mails do cliente", salvoLinhas.emails === "Nome: Ana Souza\nTelefone: 11 90000-0000\nfinanceiro@cliente.com", salvoLinhas.emails);
    confere("os outros campos continuam numa linha só", salvoLinhas.cliente === "Cliente Linhas", salvoLinhas.cliente);
    const obsNaTabela = await pagina.locator("tr.ag-item", { hasText: "WAE18R011" }).first().locator("p.ag-extra.ag-quebra-linhas").innerText().catch(e => String(e).slice(0, 200));
    confere("tabela: a observação aparece com as linhas", obsNaTabela === "Portão 3\nFalar com a segurança", obsNaTabela);
    await pagina.evaluate(() => { encerrarModalAgenda(); removerRascunho("novo"); abrirModalAgenda(95); });
    await pagina.waitForSelector(".modal-overlay.aberto");
    confere("editar: o contato volta com as linhas", (await pagina.inputValue("#agContato")) === "Nome: Fulana\nTelefone: 47 91234-5678\nrecebimento@exemplo.com.br", await pagina.inputValue("#agContato"));
    confere("editar: os e-mails do cliente voltam com as linhas", (await pagina.inputValue("#agEmails")) === "Nome: Ana Souza\nTelefone: 11 90000-0000\nfinanceiro@cliente.com", await pagina.inputValue("#agEmails"));
    await pagina.evaluate(() => { encerrarModalAgenda(); removerRascunho("edit:95"); });
    const zapLinhas = await pagina.evaluate(() => montarTextoZap({
        ...agendamentos.find(ag => ag.id === 1),
        contato: "Nome: Fulana\nTelefone: 47 91234-5678\nrecebimento@exemplo.com.br",
        obsEntrega: "Portão 3\nFalar com a segurança"
    }).texto || "");
    confere("Zap: o contato e a observação saem com as quebras de linha", zapLinhas.includes("Contato de quem vai receber: Nome: Fulana\nTelefone: 47 91234-5678\nrecebimento@exemplo.com.br\n") && zapLinhas.includes("*Observação:* Portão 3\nFalar com a segurança\n"), zapLinhas);
    const emailsLinhas = await pagina.evaluate(() => {
        const emails = "Nome: Ana Souza\nTelefone: 11 90000-0000\nfinanceiro@cliente.com; Outro@Cliente.com";
        return {
            zap: montarTextoZap({ ...agendamentos.find(ag => ag.id === 1), freteConta: "cliente", emails }).texto || "",
            faturamento: textoFaturamento({ emails, formaPagamento: "Boleto", prazosPagamento: [] }).texto || ""
        };
    });
    confere("Zap: os e-mails do cliente saem com as quebras de linha no Financeiro", emailsLinhas.zap.endsWith("📍Financeiro:\nNome: Ana Souza\nTelefone: 11 90000-0000\nfinanceiro@cliente.com; Outro@Cliente.com"), emailsLinhas.zap);
    confere("🧾 faturamento com várias linhas: só os e-mails, um por linha", emailsLinhas.faturamento === "Boleto - Enviar para:  \nfinanceiro@cliente.com\noutro@cliente.com", emailsLinhas.faturamento);

    await pagina.evaluate(() => {
        agendamentos.push({ ...agendamentos.find(ag => ag.id === 1), id: 95, plataforma: "WAE18R095", freteConta: "dividido", frete: "500,00", freteNossa: "200,00" });
    });
    await modo("expedicao");
    await abreOpcao("#btnColunas");
    await pagina.locator("#listaColunasVisiveis label").filter({ hasText: /^Frete por conta de$/ }).locator("input").check();
    await pagina.mouse.click(5, 5);
    const titulosConta = await titulos();
    const celulaConta = await pagina.locator("tr.ag-item", { hasText: "WAE18R095" }).first()
        .evaluate((l, i) => l.children[i].textContent.trim(), titulosConta.indexOf("Frete por conta de"));
    confere("expedição: a coluna Frete por conta de mostra as duas partes", celulaConta === "Cliente R$ 300,00 + nossa R$ 200,00", [titulosConta, celulaConta]);
    await pagina.evaluate(() => { agendamentos = agendamentos.filter(ag => ag.id !== 95); localStorage.clear(); renderizarAgenda(); });

}, JANELA);
