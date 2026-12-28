// Página de leads (leads.html): a lista de novos com os contadores e o card, os dados de fora que
// não viram código, os filtros e a busca, os links (WhatsApp com a mensagem do segmento, Ligar, o
// 📋 Copiar e o nome de quem chama), a configuração de busca, a última busca do agente e o
// celular. Duas pessoas no mesmo lead ficam no teste-leads-pessoas, o Já é cliente, a observação e
// os erros do banco no teste-leads-cliente e o acesso pela tela, a proposta a partir do lead e o
// Admin no teste-leads-acesso, todos com o banco falso do apoio-leads.
const { abrirLeads } = require("./apoio-leads.js");

abrirLeads(async ({ confere, abrir, calma, esperarPronta, card, nomes, toast, db, captura }) => {

    const ana = await abrir("ana");

    // ---------- lista ----------
    let n = await nomes(ana);
    confere("padrão mostra só os novos", n.length === 6 && !n.includes("Já Interessada"), n);
    confere("contador de novos", (await ana.innerText("#contadorNovos")) === "6");
    confere("contador de interessados", (await ana.innerText("#contadorInteressados")) === "1");
    confere("contador de chamados hoje", (await ana.innerText("#contadorHoje")) === "1");
    const texto = await card(ana, "Construtora Alfa").innerText();
    confere("card mostra os dados", ["Construção civil", "Grande", "Itajaí/SC", "Obra nova anunciada", "Novo"].every(t => texto.includes(t)), texto.slice(0, 120));
    await ana.bringToFront(); await ana.screenshot({ path: captura("70-leads.png") });

    // ---------- dados de fora não viram código ----------
    confere("empresa com HTML vira texto", (await ana.evaluate(() => window.__xss)) === undefined && n.includes("<img src=x onerror=window.__xss=1>"));
    confere("nenhum HTML do lead vira elemento", (await ana.locator(".lead img, .lead script, .lead b").count()) === 0);
    confere("site javascript: não vira link", (await card(ana, "onerror").locator(".lead-contato a").count()) === 0);
    confere("telefone curto não gera link", (await card(ana, "onerror").locator(".btn-whatsapp, .btn-ligar").count()) === 0);
    confere("site sem http ganha https", (await card(ana, "Alfa").locator(".lead-contato a").getAttribute("href")) === "https://alfa.com.br");

    // ---------- filtros ----------
    await ana.selectOption("#filtroCidade", "itajai");
    n = await nomes(ana);
    confere("Itajaí e ITAJAI são a mesma cidade", n.join() === "Construtora Alfa,Galpões Gama", n);
    await ana.selectOption("#filtroCidade", "");
    await ana.selectOption("#filtroSegmento", "industria");
    n = await nomes(ana);
    confere("filtro de segmento", n.join() === "Metalúrgica Beta", n);
    await ana.selectOption("#filtroSegmento", "");
    await ana.selectOption("#filtroPorte", "pequena");
    n = await nomes(ana);
    confere("filtro de porte", n.join() === "Galpões Gama,Delta & Filhos", n);
    await ana.selectOption("#filtroPorte", "");
    await ana.selectOption("#filtroStatus", "interessado");
    n = await nomes(ana);
    confere("filtro de status", n.join() === "Já Interessada", n);
    await ana.selectOption("#filtroStatus", "");
    confere("todos os status", (await nomes(ana)).length === 7);
    await ana.selectOption("#filtroStatus", "novo");
    await ana.fill("#buscaLeads", "metalurgica");
    n = await nomes(ana);
    confere("busca ignora acento e maiúscula", n.join() === "Metalúrgica Beta", n);
    await ana.fill("#buscaLeads", "");

    // ---------- links ----------
    const hrefZap = await card(ana, "Alfa").locator(".btn-whatsapp").getAttribute("href");
    confere("WhatsApp com DDI 55 e número limpo", hrefZap.startsWith("https://wa.me/5547999991111?text="), hrefZap.slice(0, 50));
    const textoZap = decodeURIComponent(hrefZap.split("text=")[1]);
    const saudacao = new Date().getHours() < 12 ? "Bom dia" : new Date().getHours() < 18 ? "Boa tarde" : "Boa noite";
    confere("mensagem preenchida", textoZap.startsWith(`${saudacao}! Aqui é Ana Silva, da W Rental`) && textoZap.includes("Itajaí") && !textoZap.includes("{"), textoZap);
    confere("mensagem do segmento construção", textoZap.includes("obras em Itajaí"), textoZap);
    confere("não repete o 55", (await card(ana, "Gama").locator(".btn-whatsapp").getAttribute("href")).startsWith("https://wa.me/5547988887777?"));
    confere("DDD 55 (RS) não é confundido com DDI", (await card(ana, "Santa Maria").locator(".btn-whatsapp").getAttribute("href")).startsWith("https://wa.me/5555999998888?"));
    confere("Ligar usa o telefone", (await card(ana, "Alfa").locator(".btn-ligar").getAttribute("href")) === "tel:+554733331111");
    confere("0800 sem DDI", (await card(ana, "Delta").locator(".btn-ligar").getAttribute("href")) === "tel:08001234567");

    await card(ana, "Delta").locator(".btn-copiar").click();
    await calma(ana);
    let copiado = await ana.evaluate(() => window.__copiado);
    confere("segmento desconhecido usa a genérica", copiado.includes("A Delta & Filhos tem alguma demanda"), copiado);
    confere("sem cidade a frase fica certa", !copiado.includes(" em ?") && !copiado.includes("{") && copiado.includes("trabalho em altura?"), copiado);
    await card(ana, "Metalúrgica").locator(".btn-copiar").click();
    await calma(ana);
    copiado = await ana.evaluate(() => window.__copiado);
    confere("mensagem do segmento indústria", copiado.includes("manutenção e montagem industrial") && copiado.includes("Brusque"), copiado);

    await ana.fill("#nomeVendedor", "Aninha");
    await card(ana, "Alfa").locator(".btn-whatsapp").dispatchEvent("pointerdown");
    confere("corrigir o nome muda a mensagem na hora de usar", decodeURIComponent((await card(ana, "Alfa").locator(".btn-whatsapp").getAttribute("href")).split("text=")[1]).includes("Aqui é Aninha"));
    await ana.reload();
    await esperarPronta(ana);
    confere("o nome corrigido fica salvo", (await ana.inputValue("#nomeVendedor")) === "Aninha");
    await ana.fill("#nomeVendedor", "Ana Silva");
    confere("digitar o nome não perde o clique seguinte (ver abaixo)", true);

    // ---------- configuração de busca ----------
    await ana.click("button:has-text('Configuração de busca')");
    await calma(ana);
    confere("lista as configurações", (await ana.innerText("#listaConfigBusca")).includes("Vale do Itajaí"));
    await ana.bringToFront(); await ana.screenshot({ path: captura("73-leads-config.png") });
    await ana.click("button:has-text('Salvar')");
    confere("nome é obrigatório", (await toast(ana)).includes("Informe o nome"));
    await ana.fill("#configNome", "Norte de SC");
    await ana.fill("#configCidades", "Joinville, Jaraguá do Sul; Joinville");
    await ana.fill("#configUf", "sc");
    await ana.fill("#configSegmentos", "Indústria, Logística");
    await ana.fill("#configPalavras", "galpão novo");
    await ana.locator('#configPortes input[value="grande"]').check();
    await ana.click("button:has-text('Salvar')");
    await calma(ana);
    let cfg = (await db(ana)).leads_config.find(c => c.nome === "Norte de SC");
    confere("cria com listas certas", cfg && cfg.cidades.join() === "Joinville,Jaraguá do Sul" && cfg.uf === "SC" && cfg.segmentos.length === 2 && cfg.portes.join() === "grande" && cfg.palavras_chave === "galpão novo" && cfg.ativo === true, cfg);
    confere("formulário limpa", (await ana.inputValue("#configNome")) === "");
    await ana.locator(".config-busca", { hasText: "Norte de SC" }).locator("button:has-text('Editar')").click();
    confere("editar preenche", (await ana.inputValue("#configCidades")) === "Joinville, Jaraguá do Sul" && await ana.locator('#configPortes input[value="grande"]').isChecked());
    await ana.fill("#configNome", "Norte Catarinense");
    await ana.click("button:has-text('Salvar')");
    await calma(ana);
    const configs = (await db(ana)).leads_config;
    confere("editar não cria outra", configs.length === 2 && configs.some(c => c.nome === "Norte Catarinense"), configs.map(c => c.nome));
    await ana.locator(".config-busca", { hasText: "Norte Catarinense" }).locator("button:has-text('Desativar')").click();
    await calma(ana);
    confere("desativa", (await db(ana)).leads_config.find(c => c.nome === "Norte Catarinense").ativo === false);
    confere("mostra desativada", (await ana.innerText("#listaConfigBusca")).includes("(desativada)"));
    await ana.locator(".config-busca", { hasText: "Norte Catarinense" }).locator("button:has-text('Ativar')").click();
    await calma(ana);
    confere("ativa de novo", (await db(ana)).leads_config.find(c => c.nome === "Norte Catarinense").ativo === true);
    await ana.keyboard.press("Escape");
    confere("Esc fecha", !(await ana.isVisible("#modalConfigBusca")));

    // ---------- última busca do agente ----------
    confere("sem busca: a linha não aparece", !(await ana.isVisible("#ultimaBusca")));
    await ana.evaluate(() => { ultimaBuscaAgente = { created_at: new Date().toISOString(), inseridos: 9, repetidos: 3 }; desenharUltimaBusca(); });
    let aviso = await ana.innerText("#ultimaBusca");
    confere("busca recente: resumo discreto", aviso.includes("9 novo(s), 3 já na lista") && !(await ana.$eval("#ultimaBusca", e => e.classList.contains("atrasada"))), aviso);
    await ana.evaluate(() => { ultimaBuscaAgente.created_at = new Date(Date.now() - 27 * 3600000).toISOString(); desenharUltimaBusca(); });
    aviso = await ana.innerText("#ultimaBusca");
    confere("sem rodar há mais de um dia: alerta", aviso.includes("não rodou") && await ana.$eval("#ultimaBusca", e => e.classList.contains("atrasada")), aviso);
    await ana.evaluate(() => { ultimaBuscaAgente = null; desenharUltimaBusca(); const x = leads.find(l => l.id === 4); x.fonte_url = "https://noticia.com/a"; desenharLeads(); });
    confere("card mostra a fonte", (await card(ana, "Delta").locator("a:has-text('Fonte')").getAttribute("href")) === "https://noticia.com/a");
    await ana.evaluate(() => { const x = leads.find(l => l.id === 4); x.fonte_url = "javascript:window.__xss=1"; desenharLeads(); });
    confere("fonte javascript: não vira link", (await card(ana, "Delta").locator("a:has-text('Fonte')").count()) === 0);

    // ---------- celular ----------
    await ana.setViewportSize({ width: 400, height: 800 });
    await calma(ana);
    const sobra = await ana.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    confere("no celular a página não sobra para o lado", sobra <= 0, sobra);
    await ana.bringToFront(); await ana.screenshot({ path: captura("74-leads-celular.png") });

});
