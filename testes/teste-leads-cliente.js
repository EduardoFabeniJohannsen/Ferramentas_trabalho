// Página de leads (leads.html): o Já é cliente (no lead livre e no de quem marcou Vou chamar, o
// filtro, o desfazer e a tela velha de outra pessoa), a observação que salva sozinha e os erros do
// banco (ao marcar, sem permissão, a tabela que não existe). Duas pessoas (ana e bia) com o banco
// falso do apoio-leads: nada aqui sai para a internet.
const { abrirLeads } = require("./apoio-leads.js");

abrirLeads(async ({ confere, abrir, calma, card, nomes, toast, lead }) => {

    const ana = await abrir("ana");
    const bia = await abrir("bia");
    let l;

    // ---------- já é cliente ----------
    await ana.selectOption("#filtroStatus", "novo");
    await bia.click("button:has-text('Atualizar')");
    await calma(bia);
    confere("lead livre mostra o botão", (await card(ana, "Delta").locator(".btn-ja-cliente").count()) === 1);
    const novosAntes = Number(await ana.innerText("#contadorNovos"));
    await card(ana, "Delta").locator(".btn-ja-cliente").click();
    await calma(ana);
    l = await lead(ana, 4);
    confere("marca sem precisar de Vou chamar", l.status === "ja_cliente" && l.chamado_por === null, l.status);
    confere("sai dos novos", !(await nomes(ana)).includes("Delta & Filhos"));
    confere("contador de novos desce", Number(await ana.innerText("#contadorNovos")) === novosAntes - 1);
    confere("avisa", (await toast(ana)).includes("Já é cliente"), await toast(ana));

    await ana.selectOption("#filtroStatus", "ja_cliente");
    confere("filtro Já é cliente mostra", (await nomes(ana)).join() === "Delta & Filhos", await nomes(ana));
    const cardCliente = card(ana, "Delta");
    confere("etiqueta certa", (await cardCliente.locator(".tag-lead").innerText()).includes("Já é cliente"));
    confere("sem Vou chamar nem resultados", (await cardCliente.locator(".btn-pegar, .btn-interessado, .btn-sem-interesse, .btn-liberar, .btn-ja-cliente").count()) === 0);
    await cardCliente.locator(".btn-estornar").click();
    await calma(ana);
    l = await lead(ana, 4);
    confere("dá para desfazer", l.status === "novo", l.status);
    await ana.selectOption("#filtroStatus", "novo");

    // quem marcou "Vou chamar" e descobriu que já é cliente
    await card(ana, "Delta").locator(".btn-pegar").click();
    await calma(ana);
    confere("com o lead em andamento também aparece", (await card(ana, "Delta").locator(".btn-ja-cliente").count()) === 1);
    await bia.click("button:has-text('Atualizar')");
    await calma(bia);
    confere("lead de outra pessoa não mostra o botão", (await card(bia, "Delta").locator(".btn-ja-cliente").count()) === 0);
    await card(ana, "Delta").locator(".btn-ja-cliente").click();
    await calma(ana);
    l = await lead(ana, 4);
    confere("em andamento vira cliente", l.status === "ja_cliente" && l.chamado_por === "ana", l.status);
    await ana.selectOption("#filtroStatus", "ja_cliente");
    await card(ana, "Delta").locator(".btn-estornar").click();
    await calma(ana);
    l = await lead(ana, 4);
    confere("desfazer libera o lead", l.status === "novo" && l.chamado_por === null, l.status);
    await ana.selectOption("#filtroStatus", "novo");

    // tela velha: outra pessoa pegou o lead nesse meio-tempo
    await bia.click("button:has-text('Atualizar')");
    await calma(bia);
    await ana.click("button:has-text('Atualizar')");
    await calma(ana);
    await card(ana, "Delta").locator(".btn-pegar").click();
    await calma(ana);
    await card(bia, "Delta").locator(".btn-ja-cliente").click();
    await calma(bia);
    l = await lead(bia, 4);
    confere("tela velha não marca lead que outra pessoa pegou", l.status === "chamado" && l.chamado_por === "ana", l.status);
    await card(ana, "Delta").locator(".btn-estornar").click();
    await calma(ana);

    // ---------- observação ----------
    const campoObs = card(ana, "Delta").locator(".lead-obs input");
    await campoObs.fill("Ligar depois das 14h");
    await card(ana, "Delta").locator(".lead-obs small", { hasText: /^salva$/ }).waitFor({ timeout: 4000 }).catch(() => {});
    await calma(ana);
    l = await lead(ana, 4);
    confere("observação salva sozinha", l.observacao === "Ligar depois das 14h", l.observacao);
    confere("mostra que salvou", (await card(ana, "Delta").locator(".lead-obs small").innerText()) === "salva");
    await campoObs.fill("Trocou");
    await campoObs.blur();
    await calma(ana);
    confere("ao sair do campo grava na hora", (await lead(ana, 4)).observacao === "Trocou");
    await ana.click("button:has-text('Atualizar')");
    await calma(ana);
    confere("observação volta ao recarregar", (await card(ana, "Delta").locator(".lead-obs input").inputValue()) === "Trocou");
    confere("limite de tamanho", (await campoObs.getAttribute("maxlength")) === "200");

    // ---------- erros do banco ----------
    await ana.evaluate(() => { window.__falharBanco = { code: "42501", message: "x" }; });
    await card(ana, "Delta").locator(".btn-pegar").click();
    await calma(ana);
    confere("erro ao marcar: avisa e não muda", (await toast(ana)).includes("Erro ao marcar") && (await lead(ana, 4)).chamado_por === null);
    await ana.evaluate(() => recarregarLeads(false));
    await calma(ana);
    confere("sem permissão: mantém a lista e explica se vazia", (await ana.evaluate(() => erroLeads)).includes("Peça ao admin"), await ana.evaluate(() => erroLeads));
    await ana.evaluate(() => { window.__falharBanco = { code: "42P01", message: "x" }; leads = []; return recarregarLeads(false); });
    await calma(ana);
    confere("tabela não criada: diz para rodar o SQL", (await ana.innerText("#leadsVazio")).includes("leads.sql"), await ana.innerText("#leadsVazio"));
    await ana.evaluate(() => { window.__falharBanco = null; return recarregarLeads(false); });
    await calma(ana);

});
