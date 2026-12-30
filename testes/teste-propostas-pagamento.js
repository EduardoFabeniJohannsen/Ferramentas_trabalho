// Propostas (propostas.html): a forma de pagamento da Proposta Zap. O texto padrão (com e sem
// emojis), o boleto e o depósito com o prazo (um, dois vencimentos ou nenhum), o mediante
// aprovação cadastral que liga e desliga (fica salvo com a proposta), o Copiar faturamento, a
// escolha que continua ao recarregar e o Cliente novo (o prazo pela regra do financeiro, pelo
// tamanho da locação; e a escolha salva antes dele, que passa uma vez). Banco simulado: nada
// aqui toca o Supabase de produção. Os prazos são as regras de mentira do
// dados-regras-comerciais.js: o padrão de 35 dias e, no cliente novo, locação de até 10 dias =
// prazo de 9, até 20 = 18, até 30 = 25 e acima disso = 40.
const { abrirPropostas } = require("./apoio-propostas.js");

abrirPropostas(async ({ pagina, confere, captura, abrir, abrirConfig, fecharConfig, escolher, prazo, preencher, mensagem, linhaPagamento }) => {

    // o formulário preenchido, como no teste-propostas.js
    await preencher();

    // ---------- texto padrão (sem forma) não muda ----------
    await escolher("");
    let l = linhaPagamento(await mensagem());
    confere("padrão com emojis igual a antes", l.endsWith("Forma de pagamento: Mediante aprovação cadastral."), l);
    await pagina.evaluate(() => { emojisAtivo = false; });
    l = linhaPagamento(await mensagem());
    confere("padrão sem emojis: o prazo padrão da regra", l.endsWith("Forma de pagamento: 35 dias, mediante aprovação cadastral."), l);
    await pagina.evaluate(() => { emojisAtivo = true; });

    // ---------- boleto ----------
    await escolher("Boleto");
    confere("prazo aparece com o padrão da regra (35)", await pagina.isVisible("#prazoPagamento") && (await pagina.inputValue("#prazoPagamento")) === "35");
    await pagina.screenshot({ path: captura("22-config-boleto.png") });
    l = linhaPagamento(await mensagem());
    confere("boleto", l.endsWith("Forma de pagamento: Boleto com emissão no dia seguinte à entrega do equipamento, mediante aprovação cadastral, prazo de 35 dias."), l);
    await pagina.screenshot({ path: captura("20-propostas-boleto.png") });

    await prazo("45");
    l = linhaPagamento(await mensagem());
    confere("outro prazo", l.includes("prazo de 45 dias."), l);

    await prazo("30 e 60");
    l = linhaPagamento(await mensagem());
    confere("dois vencimentos", l.includes("prazo de 30/60 dias."), l);

    await prazo("");
    l = linhaPagamento(await mensagem());
    confere("sem prazo: não cita prazo", l.endsWith("mediante aprovação cadastral.") && !l.includes("prazo"), l);

    // ---------- depósito ----------
    await escolher("Depósito");
    confere("volta a sugerir o padrão (35)", (await pagina.inputValue("#prazoPagamento")) === "35");
    await prazo("30");
    l = linhaPagamento(await mensagem());
    confere("depósito", l.endsWith("Forma de pagamento: Depósito com emissão no dia seguinte à entrega do equipamento, mediante aprovação cadastral, prazo de 30 dias."), l);

    // ---------- mesmo texto sem emojis ----------
    await pagina.evaluate(() => { emojisAtivo = false; });
    l = linhaPagamento(await mensagem());
    confere("sem emojis usa a escolha", l.endsWith("Forma de pagamento: Depósito com emissão no dia seguinte à entrega do equipamento, mediante aprovação cadastral, prazo de 30 dias."), l);
    await pagina.evaluate(() => { emojisAtivo = true; });

    // botão "Copiar faturamento" (embaixo do Copiar Proposta Zap): a forma de pagamento
    const copiarFaturamento = async () => {
        await pagina.evaluate(() => { window.__copiado = null; });
        await fecharConfig();
        await pagina.click("#btnCopiarFaturamento");
        await pagina.waitForTimeout(60);
        return pagina.evaluate(() => window.__copiado);
    };

    // ---------- sem "mediante aprovação cadastral" (cliente já cadastrado) ----------
    // textContent: com o modal fechado o innerText não é confiável
    const botaoAprovacao = () => pagina.$eval("#btnAprovacaoCadastral", b => [b.textContent.trim(), b.classList.contains("ativo")]);
    await abrirConfig();
    confere("aprovação cadastral começa ativada", JSON.stringify(await botaoAprovacao()) === JSON.stringify(["Mediante aprovação cadastral: Ativado", true]), await botaoAprovacao());
    await pagina.click("#btnAprovacaoCadastral");
    confere("clicar desativa", JSON.stringify(await botaoAprovacao()) === JSON.stringify(["Mediante aprovação cadastral: Desativado", false]), await botaoAprovacao());
    l = linhaPagamento(await mensagem());
    confere("desativada: a forma de pagamento sai sem o trecho", l.endsWith("Forma de pagamento: Depósito com emissão no dia seguinte à entrega do equipamento, prazo de 30 dias."), l);
    confere("desativada: o Copiar faturamento também", (await copiarFaturamento()) === "Depósito com emissão no dia seguinte à entrega do equipamento, prazo de 30 dias.", await copiarFaturamento());
    await prazo("");
    l = linhaPagamento(await mensagem());
    confere("desativada e sem prazo", l.endsWith("Forma de pagamento: Depósito com emissão no dia seguinte à entrega do equipamento."), l);
    await prazo("30");
    await escolher("Cliente novo");
    l = linhaPagamento(await mensagem());
    // locação de 28 dias: até 30 = prazo de 25
    confere("desativada: cliente novo também", l.endsWith("Forma de pagamento: Boleto com emissão no dia seguinte à entrega do equipamento, prazo de 25 dias."), l);
    await escolher("");
    l = linhaPagamento(await mensagem());
    confere("desativada: o texto padrão (com emojis ficaria vazio) diz o prazo padrão", l.endsWith("Forma de pagamento: 35 dias."), l);
    await pagina.evaluate(() => { emojisAtivo = false; });
    l = linhaPagamento(await mensagem());
    confere("desativada: o texto padrão sem emojis também", l.endsWith("Forma de pagamento: 35 dias."), l);
    await pagina.evaluate(() => { emojisAtivo = true; });
    await escolher("Depósito");
    await pagina.waitForTimeout(100);
    await abrir();
    await abrirConfig();
    confere("recarregar mantém desativada (fica salva com a proposta)", JSON.stringify(await botaoAprovacao()) === JSON.stringify(["Mediante aprovação cadastral: Desativado", false]), await botaoAprovacao());
    await pagina.click("#btnAprovacaoCadastral");
    l = linhaPagamento(await mensagem());
    confere("ativar de novo volta o trecho", l.endsWith("Forma de pagamento: Depósito com emissão no dia seguinte à entrega do equipamento, mediante aprovação cadastral, prazo de 30 dias."), l);
    await pagina.waitForTimeout(100);
    confere("ativada também fica salva", (await pagina.evaluate(() => JSON.parse(localStorage.getItem("propostaCache")).aprovacaoCadastralAtiva)) === true);

    // ---------- recarregar mantém ----------
    await pagina.waitForTimeout(100);
    await abrir();
    confere("recarregar mantém a forma", (await pagina.inputValue("#formaPagamento")) === "Depósito");
    await abrirConfig();
    confere("recarregar mantém o prazo", (await pagina.inputValue("#prazoPagamento")) === "30" && await pagina.isVisible("#prazoPagamento"));
    await pagina.selectOption("#formaPagamento", "Boleto");
    await abrir();
    confere("só trocar a forma já salva", (await pagina.inputValue("#formaPagamento")) === "Boleto");
    await escolher("Depósito");

    // ---------- trocar forma mantém o prazo digitado ----------
    await escolher("Boleto");
    confere("trocar a forma mantém o prazo", (await pagina.inputValue("#prazoPagamento")) === "30");

    // ---------- voltar ao padrão ----------
    await escolher("");
    confere("padrão esconde o prazo", !(await pagina.isVisible("#prazoPagamento")));
    await preencher();
    l = linhaPagamento(await mensagem());
    confere("padrão ignora o prazo escondido", l.endsWith("Forma de pagamento: Mediante aprovação cadastral."), l);

    // ---------- cliente novo (regra do financeiro: prazo pelo tamanho da locação) ----------
    await escolher("Cliente novo");
    confere("cliente novo: sem o campo de prazo, com o prazo da regra na dica (e as faixas, com a de acima delas)", !(await pagina.isVisible("#prazoPagamento")) && (await pagina.innerText("#dicaClienteNovo")) === "Prazo de 25 dias (locação de 28 dias). Na mensagem sai como Boleto. Até 10 dias de locação: 9 dias; até 20: 18; até 30: 25; acima disso: 40.", await pagina.innerText("#dicaClienteNovo"));
    await pagina.screenshot({ path: captura("21-config-cliente-novo.png") });
    l = linhaPagamento(await mensagem());
    confere("cliente novo sai como boleto, com o prazo da regra", l.endsWith("Forma de pagamento: Boleto com emissão no dia seguinte à entrega do equipamento, mediante aprovação cadastral, prazo de 25 dias."), l);
    const faturamento = await copiarFaturamento();
    confere("Copiar faturamento: a mesma forma de pagamento da Proposta Zap", faturamento === "Boleto com emissão no dia seguinte à entrega do equipamento, mediante aprovação cadastral, prazo de 25 dias." && l.endsWith(faturamento), faturamento);
    confere("Copiar faturamento avisa", (await pagina.innerText("#toast")).includes("Faturamento copiado"), await pagina.innerText("#toast"));
    const prazosRegra = [];
    for(const [dias, periodos] of [["1", ""], ["10", ""], ["11", ""], ["20", ""], ["21", ""], ["30", ""], ["31", ""], ["60", ""], ["28", "3"], ["7", "2"]]){
        await pagina.fill("#periodo", dias);
        await pagina.fill("#periodos", periodos);
        prazosRegra.push(await pagina.evaluate(() => prazoPagamentoTexto()));
    }
    confere("cliente novo: até 10 dias = 9, até 20 = 18, até 30 = 25, acima = 40 (conta os períodos)", prazosRegra.join() === "9,9,18,18,25,25,40,40,40,18", prazosRegra);
    await pagina.fill("#periodo", "15");
    await pagina.fill("#periodos", "");
    l = linhaPagamento(await mensagem());
    confere("cliente novo: locação de 15 dias = prazo de 18 na mensagem", l.endsWith("prazo de 18 dias."), l);
    await abrirConfig();
    confere("abrir o ⚙️ atualiza a dica com o período novo", (await pagina.innerText("#dicaClienteNovo")).startsWith("Prazo de 18 dias (locação de 15 dias)."), await pagina.innerText("#dicaClienteNovo"));
    await pagina.fill("#periodo", "");
    confere("cliente novo sem período: sem prazo", (await pagina.evaluate(() => prazoPagamentoTexto())) === "");
    await pagina.fill("#periodo", "28");
    await escolher("Boleto");
    confere("voltar ao boleto: o prazo digitado continua", (await pagina.inputValue("#prazoPagamento")) === "30" && await pagina.isVisible("#prazoPagamento") && !(await pagina.isVisible("#dicaClienteNovo")));
    await escolher("");

    // ---------- Cliente novo virou o padrão: o salvo de antes passa uma vez ----------
    await pagina.waitForTimeout(100);
    await pagina.evaluate(() => {
        const salvo = JSON.parse(localStorage.getItem("propostaCache"));
        salvo.formaPagamento = "Depósito";
        salvo.prazoPagamento = "45";
        delete salvo.pagamentoClienteNovoPadrao;
        localStorage.setItem("propostaCache", JSON.stringify(salvo));
    });
    await abrir();
    confere("escolha salva antes desta versão passa uma vez para Cliente novo, guardando o prazo", (await pagina.inputValue("#formaPagamento")) === "Cliente novo" && (await pagina.inputValue("#prazoPagamento")) === "45", [await pagina.inputValue("#formaPagamento"), await pagina.inputValue("#prazoPagamento")]);
    await escolher("Depósito");
    await pagina.waitForTimeout(100);
    await abrir();
    confere("depois disso vale a escolha de cada um", (await pagina.inputValue("#formaPagamento")) === "Depósito" && (await pagina.inputValue("#prazoPagamento")) === "45");
    await escolher("");
    await pagina.waitForTimeout(100);
    await abrir();
    confere("o texto padrão escolhido depois também fica", (await pagina.inputValue("#formaPagamento")) === "");

});
