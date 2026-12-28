// Página de leads (leads.html) e as outras páginas: o acesso pela tela (sem a caixinha vai para
// outra página e não tem o link no menu; quem só tem Leads cai nos leads), a proposta a partir do
// lead (propostas.html recebe o cliente e a cidade, mesmo com dados salvos, e o F5 não apaga o que
// foi digitado) e a coluna Leads do Admin. Banco falso do apoio-leads: nada aqui sai para a internet.
const { abrirLeads } = require("./apoio-leads.js");

abrirLeads(async ({ confere, abrir, calma, esperarPronta, card }) => {

    const ana = await abrir("ana");

    // ---------- acesso pela tela ----------
    const caio = await abrir("caio");
    confere("sem a caixinha: é mandado para outra página", caio.url().endsWith("propostas.html"), caio.url());
    confere("sem a caixinha: sem link no menu", !(await caio.locator('a[href="leads.html"]').isVisible()));
    await caio.close();
    confere("com a caixinha: link no menu", await (async () => { const p = await abrir("ana", "propostas.html"); const v = await p.locator('a[href="leads.html"]').isVisible(); await p.close(); return v; })());
    const so = await abrir("bia", "propostas.html");
    confere("quem só tem Leads cai nos leads, não é deslogado", so.url().endsWith("leads.html"), so.url());
    await so.close();

    // ---------- gerar proposta ----------
    const hrefProposta = await card(ana, "Delta").locator(".btn-proposta").getAttribute("href");
    confere("empresa com & vai codificada", hrefProposta.includes("cliente=Delta%20%26%20Filhos"), hrefProposta);

    await ana.evaluate(() => localStorage.setItem("propostaCache", JSON.stringify({ nomeCliente: "Cliente Antigo", cidade: "Cidade Antiga", valorFrete: "100", periodo: "28", equipamentos: [] })));
    const prop = await abrir("ana", "propostas.html?cliente=Delta%20%26%20Filhos&cidade=Itaja%C3%AD");
    confere("proposta recebe o cliente, mesmo com dados salvos", (await prop.inputValue("#nomeCliente")) === "Delta & Filhos", await prop.inputValue("#nomeCliente"));
    confere("proposta recebe a cidade", (await prop.inputValue("#cidade")) === "Itajaí", await prop.inputValue("#cidade"));
    confere("mantém os outros campos", (await prop.inputValue("#periodo")) === "28");
    confere("limpa o endereço", prop.url().endsWith("/propostas.html"), prop.url());
    await prop.fill("#nomeCliente", "Digitado Depois");
    await prop.dispatchEvent("#nomeCliente", "input");
    await calma(prop);
    await prop.reload();
    await esperarPronta(prop);
    confere("F5 não apaga o que foi digitado", (await prop.inputValue("#nomeCliente")) === "Digitado Depois", await prop.inputValue("#nomeCliente"));
    await prop.close();

    const semParam = await abrir("ana", "propostas.html");
    confere("sem parâmetros continua como antes", (await semParam.inputValue("#cidade")) === "Itajaí" && (await semParam.inputValue("#nomeCliente")) === "Digitado Depois");
    await semParam.close();

    const semCidade = await abrir("ana", "propostas.html?cliente=Outra&cidade=");
    confere("lead sem cidade não deixa a cidade da proposta anterior", (await semCidade.inputValue("#cidade")) === "" && (await semCidade.inputValue("#nomeCliente")) === "Outra");
    await semCidade.close();

    // ---------- admin ----------
    const painel = await abrir("chefe", "admin.html");
    confere("Admin tem o botão Leads (para liberar o acesso)", await painel.locator('#corpoAdmin input[title="Leads"]').count() > 0);
    await painel.close();

});
