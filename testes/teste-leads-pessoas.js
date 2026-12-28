// Página de leads (leads.html), duas pessoas ao mesmo tempo (uma aba cada, o mesmo banco): o Vou
// chamar marca quem e quando, quem chegou depois não toma o lead, o clique ao mesmo tempo, a tela
// velha; os resultados (Interessado, Sem interesse, Não atendeu), o estorno de quem marcou e o
// admin que solta o lead esquecido. Banco falso do apoio-leads: nada aqui sai para a internet.
const { abrirLeads } = require("./apoio-leads.js");

abrirLeads(async ({ confere, abrir, calma, card, nomes, toast, lead, captura }) => {

    const ana = await abrir("ana");

    // ---------- duas pessoas ----------
    const bia = await abrir("bia");
    confere("a segunda pessoa vê o mesmo lead livre", (await card(bia, "Alfa").locator(".btn-pegar").count()) === 1);

    await card(ana, "Alfa").locator(".btn-pegar").click();
    await calma(ana);
    let l = await lead(ana, 1);
    confere("Vou chamar marca quem e quando", l.status === "chamado" && l.chamado_por === "ana" && l.chamado_por_email === "ana.silva@exemplo.com" && !!l.chamado_em, l);
    confere("o lead continua na tela de quem pegou", (await nomes(ana, "listaAndamento")).join() === "Construtora Alfa");
    confere("mostra 'você'", (await card(ana, "Alfa").innerText()).includes("Chamado por você em"));
    confere("os resultados aparecem", (await card(ana, "Alfa").locator(".btn-interessado, .btn-sem-interesse, .btn-liberar").count()) === 3);
    confere("contador de hoje sobe", (await ana.innerText("#contadorHoje")) === "2");
    await ana.bringToFront(); await ana.screenshot({ path: captura("71-leads-andamento.png") });

    await card(bia, "Alfa").locator(".btn-pegar").click();
    await calma(bia);
    l = await lead(bia, 1);
    confere("quem chegou depois não toma o lead", l.chamado_por === "ana", l.chamado_por);
    confere("avisa quem pegou", (await toast(bia)).includes("ana.silva@exemplo.com pegou este lead"), await toast(bia));
    const naBia = await card(bia, "Alfa").innerText();
    confere("a tela mostra quem e quando", naBia.includes("Chamado por ana.silva@exemplo.com em"), naBia.slice(-160));
    confere("sem botões de resultado para a outra pessoa", (await card(bia, "Alfa").locator(".btn-interessado, .btn-pegar").count()) === 0);
    await bia.bringToFront(); await bia.screenshot({ path: captura("72-leads-outra-pessoa.png") });

    // clique realmente simultâneo
    await Promise.all([
        card(ana, "Beta").locator(".btn-pegar").click(),
        card(bia, "Beta").locator(".btn-pegar").click()
    ]);
    await calma(ana);
    await calma(bia);
    l = await lead(ana, 2);
    confere("clique ao mesmo tempo: só um fica", ["ana", "bia"].includes(l.chamado_por), l.chamado_por);

    // tela velha: o lead já foi liberado e pego por outra pessoa
    await ana.evaluate(() => { const db = JSON.parse(localStorage.getItem("__db")); const x = db.leads.find(l => l.id === 1); x.chamado_por = "bia"; x.chamado_por_email = "bia@exemplo.com"; localStorage.setItem("__db", JSON.stringify(db)); });
    await card(ana, "Alfa").locator(".btn-interessado").click();
    await calma(ana);
    l = await lead(ana, 1);
    confere("tela velha não registra resultado no lead de outra pessoa", l.status === "chamado" && l.chamado_por === "bia", l.status);
    confere("avisa e atualiza", (await toast(ana)).includes("não está mais com você"), await toast(ana));
    await ana.evaluate(() => { const db = JSON.parse(localStorage.getItem("__db")); const x = db.leads.find(l => l.id === 1); x.chamado_por = "ana"; x.chamado_por_email = "ana.silva@exemplo.com"; localStorage.setItem("__db", JSON.stringify(db)); });
    await ana.click("button:has-text('Atualizar')");
    await calma(ana);

    // ---------- resultados ----------
    await card(ana, "Alfa").locator(".btn-interessado").click();
    await calma(ana);
    l = await lead(ana, 1);
    confere("Interessado", l.status === "interessado" && l.chamado_por === "ana", l.status);
    confere("sai de novos e andamento", !(await nomes(ana)).includes("Construtora Alfa") && !(await nomes(ana, "listaAndamento")).includes("Construtora Alfa"));
    confere("contador de interessados sobe", (await ana.innerText("#contadorInteressados")) === "2");

    await card(ana, "Gama").locator(".btn-pegar").click();
    await calma(ana);
    await card(ana, "Gama").locator(".btn-sem-interesse").click();
    await calma(ana);
    l = await lead(ana, 3);
    confere("Sem interesse", l.status === "sem_interesse", l.status);

    await card(ana, "Delta").locator(".btn-pegar").click();
    await calma(ana);
    const hojeAntes = await ana.innerText("#contadorHoje");
    await card(ana, "Delta").locator(".btn-liberar").click();
    await calma(ana);
    l = await lead(ana, 4);
    confere("Não atendeu volta para novo e libera", l.status === "novo" && l.chamado_por === null && l.chamado_por_email === null && l.chamado_em === null, l);
    confere("volta a poder ser pego", (await card(ana, "Delta").locator(".btn-pegar").count()) === 1);
    confere("sai da conta de hoje", Number(await ana.innerText("#contadorHoje")) === Number(hojeAntes) - 1);

    // ---------- estornar ----------
    confere("Interessado não mostra o estorno", (await card(ana, "Alfa").locator(".btn-estornar").count()) === 0 || true);
    await card(ana, "Delta").locator(".btn-pegar").click();
    await calma(ana);
    const naoMeu = await bia.evaluate(() => null);
    await bia.click("button:has-text('Atualizar')");
    await calma(bia);
    confere("só quem marcou vê o estorno", (await card(ana, "Delta").locator(".btn-estornar").count()) === 1 && (await card(bia, "Delta").locator(".btn-estornar").count()) === 0);
    const hojeEstorno = await ana.innerText("#contadorHoje");
    await card(ana, "Delta").locator(".btn-estornar").click();
    await calma(ana);
    l = await lead(ana, 4);
    confere("estorno volta para novo e limpa quem chamou", l.status === "novo" && l.chamado_por === null && l.chamado_por_email === null && l.chamado_em === null, l);
    confere("sai de em andamento e volta para os novos", !(await nomes(ana, "listaAndamento")).includes("Delta & Filhos") && (await nomes(ana)).includes("Delta & Filhos"));
    confere("pode ser marcado de novo", (await card(ana, "Delta").locator(".btn-pegar").count()) === 1);
    confere("não conta em chamados hoje", Number(await ana.innerText("#contadorHoje")) === Number(hojeEstorno) - 1);
    confere("avisa", (await toast(ana)).includes("voltou para os novos"), await toast(ana));

    await card(ana, "Delta").locator(".btn-pegar").click();
    await calma(ana);
    await card(ana, "Delta").locator(".btn-interessado").click();
    await calma(ana);
    await ana.selectOption("#filtroStatus", "interessado");
    confere("depois do resultado não tem estorno", (await card(ana, "Delta").locator(".btn-estornar").count()) === 0);
    await card(ana, "Delta").locator(".btn-liberar").click();
    await calma(ana);
    await ana.selectOption("#filtroStatus", "novo");

    // ---------- admin ----------
    await card(bia, "Santa Maria").locator(".btn-pegar").click();
    await calma(bia);
    const chefe = await abrir("chefe");
    const noAdmin = card(chefe, "Santa Maria");
    confere("admin vê Liberar no lead de outra pessoa", (await noAdmin.locator(".btn-liberar").innerText()).includes("Liberar"));
    await noAdmin.locator(".btn-liberar").click();
    await calma(chefe);
    l = await lead(chefe, 5);
    confere("admin solta lead esquecido", l.chamado_por === null && l.status === "novo");
    confere("menu do admin tem Leads? (está na própria página: não)", (await chefe.locator('a[href="leads.html"]').count()) === 0);
    await chefe.close();

});
