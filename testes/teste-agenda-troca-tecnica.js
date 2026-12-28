// Agenda: o 🔁 da linha cria uma troca técnica a partir de uma entrega (ou de outro tipo que deixa
// uma máquina no cliente, como a transferência entre obras): a máquina que está no cliente vira a
// que volta, no mesmo local, contrato e contato; a saída é a W Rental; a máquina que vai, a data,
// o motorista e o frete ficam em branco, e o "por conta de" começa em Nossa conta. Nada é salvo
// até clicar em Salvar; o rascunho de agendamento novo pergunta antes; o 🔘 Botões liga e
// desliga. Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const base = { status: "Confirmado", horario: "08:00", transportadora: "Trans A", frete_conta: "nossa", prazos_pagamento: [] };

const linhas = [
    // a WTE16 foi entregue na obra Centro da Alfa (frete do cliente)
    { ...base, id: 1, tipo: "Entrega", data: dia(0), plataforma: "WTE16R010", cliente: "Construtora Alfa", proposta: "714000",
        periodo: "30 dias", vendedor: "Eduardo", motorista: "João", referencia: "FICHA ALFA 30 DIAS",
        destino_nome: "Obra Alfa Centro", destino_endereco: "Rua X, 10, Brusque/SC", link_destino: "https://maps.app/centro",
        contato: "Ana 47 3333-1234", frete: 350, frete_conta: "cliente", emails: "fin@alfa.com", card: "CARD-1",
        obs_expedicao: "levar cinta", obs_entrega: "portão 2" },
    // a WAE18 já foi da obra Centro para a obra Norte: a troca é na Norte
    { ...base, id: 2, tipo: "Transferência", data: dia(0), horario: "10:00", plataforma: "WAE18R030", cliente: "Construtora Alfa", proposta: "714100",
        origem_nome: "Obra Alfa Centro", origem_endereco: "Rua X, 10, Brusque/SC", contato_origem: "Ana",
        destino_nome: "Obra Alfa Norte", destino_endereco: "Rua Y, 20, Gaspar/SC", contato: "Bia 47 98888-0000", frete: 200 },
    // a coleta não deixa máquina no cliente
    { ...base, id: 3, tipo: "Coleta", data: dia(0), horario: "11:00", plataforma: "WTE12R040", cliente: "Gama", proposta: "713500",
        origem_endereco: "Rua W, Itajaí/SC", frete: 300 }
];

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere, dialogos, ultimoGravado, quantosGravados, visivel, salvar, linhaDe }) => {

    // ---------- o botão ----------
    // depois de salvar a troca, a WTE16 aparece em duas linhas: esta é a da entrega
    const linhaEntrega = linhaDe("WTE16R010").filter({ has: pagina.locator('.tag[data-tipo="Entrega"]') });
    const linhaTransf = linhaDe("WAE18R030");
    const estado = (linha) => linha.locator(".btn-troca").evaluate(b => [b.style.visibility, b.title, b.textContent, b.tabIndex]);
    const naEntrega = await estado(linhaEntrega);
    const naTransf = await estado(linhaTransf);
    confere("🔁 na entrega e na transferência entre obras, com a dica", naEntrega[0] !== "hidden" && naTransf[0] !== "hidden" && naEntrega[2] === "🔁" &&
        naEntrega[1] === "Criar uma troca técnica a partir desta entrega (volta a máquina que está no cliente)", [naEntrega, naTransf]);
    const naColeta = await estado(linhaDe("WTE12R040"));
    confere("coleta: o botão fica invisível (só para alinhar) e fora do Tab", naColeta[0] === "hidden" && naColeta[3] === -1, naColeta);
    const ordem = await linhaEntrega.locator(".ag-botoes").evaluate(b => [...b.children].map(c => c.className).join("|"));
    confere("logo depois do 🏗️ da transferência", ordem.includes("btn-transferencia|btn-troca"), ordem);
    await linhaEntrega.locator(".ag-botoes").screenshot({ path: captura("agenda-botao-troca.png") });

    // ---------- a partir da entrega ----------
    await linhaEntrega.locator(".btn-troca").click();
    await pagina.waitForSelector(".modal-overlay.aberto");
    const valor = (id) => pagina.inputValue(`#${id}`);
    const form = async () => ({
        tipo: await valor("agTipo"), data: await valor("agData"), motorista: await valor("agMotorista"),
        plataforma: await valor("agPlataforma"), recolha: await valor("agPlataformaRecolha"), cliente: await valor("agCliente"),
        proposta: await valor("agProposta"), periodo: await valor("agPeriodo"), referencia: await valor("agReferencia"),
        saidaNome: await valor("agOrigemNome"), saidaEndereco: await valor("agOrigemEndereco"),
        entregaNome: await valor("agDestinoNome"), entregaEndereco: await valor("agDestinoEndereco"), entregaLink: await valor("agLinkDestino"),
        contato: await valor("agContato"), frete: await valor("agFrete"), freteConta: await valor("agFreteConta"),
        card: await valor("agCard"), emails: await valor("agEmails"), obsExpedicao: await valor("agObsExpedicao"), obsEntrega: await valor("agObsEntrega"),
        aviso: await pagina.innerText("#avisoRascunho"), foco: await pagina.evaluate(() => !!document.activeElement?.matches("#listaPlataformas .ag-plataforma-item"))
    });
    let f = await form();
    confere("abre como troca técnica: a máquina da entrega é a que volta e a que vai fica em branco, com o cursor nela",
        f.tipo === "Troca técnica" && f.recolha === "WTE16R010" && !f.plataforma && f.foco, f);
    confere("o mesmo cliente e contrato", f.cliente === "Construtora Alfa" && f.proposta === "714000" && f.periodo === "30 dias" && f.referencia === "FICHA ALFA 30 DIAS", f);
    confere("no local da entrega, com o contato de lá; a saída fica vazia (a W Rental)",
        f.entregaNome === "Obra Alfa Centro" && f.entregaEndereco === "Rua X, 10, Brusque/SC" && f.entregaLink === "https://maps.app/centro" &&
        f.contato === "Ana 47 3333-1234" && !f.saidaNome && !f.saidaEndereco, f);
    confere("a data, o motorista e o frete em branco; o por conta de começa em Nossa conta (não o do cliente, da entrega)",
        !f.data && !f.motorista && !f.frete && f.freteConta === "nossa", f);
    confere("os e-mails e a observação do local vêm junto; card e observação da expedição não", f.emails === "fin@alfa.com" && f.obsEntrega === "portão 2" && !f.card && !f.obsExpedicao, f);
    confere("o aviso diz de onde veio e o que falta", f.aviso.includes("Troca técnica criada a partir da entrega de WTE16R010") && f.aviso.includes("Informe a máquina que vai"), f.aviso);
    confere("o formulário fica no jeito da troca (a máquina que volta à vista)", await visivel("#agPlataformaRecolha"));
    confere("nada foi salvo ainda", (await quantosGravados()) === 0);
    await pagina.screenshot({ path: captura("agenda-troca-da-entrega.png") });

    // a máquina que vai, a data, o frete e salva
    await pagina.locator("#listaPlataformas .ag-plataforma-item").first().fill("WTE16R099");
    await pagina.fill("#agData", dia(2));
    await pagina.fill("#agFrete", "300,00");
    await salvar();
    const gravado = await ultimoGravado();
    const d = gravado?.dados || {};
    confere("salva uma troca técnica nova: leva a WTE16R099 e traz a WTE16R010 da obra Centro",
        gravado?.modo === "insert" && d.tipo === "Troca técnica" && d.plataforma === "WTE16R099" && d.plataforma_recolha === "WTE16R010" &&
        d.cliente === "Construtora Alfa" && d.proposta === "714000" && d.destino_nome === "Obra Alfa Centro" && d.contato === "Ana 47 3333-1234" &&
        d.data === dia(2) && Number(d.frete) === 300 && d.frete_conta === "nossa", d);
    confere("a entrega de antes não mudou (salvou um só)", (await quantosGravados()) === 1);

    // ---------- a partir da transferência ----------
    await linhaTransf.locator(".btn-troca").click();
    await pagina.waitForSelector(".modal-overlay.aberto");
    f = await form();
    confere("da transferência: a troca é na obra para onde ela foi, com o contato de lá",
        f.tipo === "Troca técnica" && f.recolha === "WAE18R030" && f.entregaNome === "Obra Alfa Norte" && f.entregaEndereco === "Rua Y, 20, Gaspar/SC" &&
        f.contato === "Bia 47 98888-0000" && !f.saidaNome && !f.saidaEndereco, f);
    confere("o aviso fala da transferência", f.aviso.includes("criada a partir da transferência entre obras de WAE18R030"), f.aviso);

    // ---------- rascunho de agendamento novo: pergunta antes de trocar ----------
    await pagina.fill("#agObsEntrega", "rascunho em andamento");
    await pagina.waitForTimeout(700);
    await pagina.evaluate(() => fecharModalAgenda());
    await pagina.waitForTimeout(100);
    confere("ficou um rascunho do agendamento novo", await pagina.evaluate(() => !!lerRascunhos().novo));
    const antes = dialogos.length;
    pagina.removeAllListeners("dialog");
    pagina.once("dialog", dl => { dialogos.push(dl.message()); dl.dismiss(); });
    await linhaEntrega.locator(".btn-troca").click();
    await pagina.waitForTimeout(150);
    confere("pergunta antes de substituir o rascunho e, cancelando, não abre nada",
        dialogos.length === antes + 1 && dialogos[antes].includes("Substituir por esta troca técnica?") && !(await visivel(".modal-overlay.aberto")) &&
        await pagina.evaluate(() => !!lerRascunhos().novo), dialogos.slice(antes));
    pagina.on("dialog", dl => { dialogos.push(dl.message()); dl.accept(); });

    // ---------- 🔘 Botões ----------
    await pagina.click("#btnFiltros");
    await pagina.waitForTimeout(50);
    await pagina.click("#btnBotoes");
    await pagina.waitForTimeout(50);
    const caixa = pagina.locator("#listaBotoesLinha label", { hasText: "Criar troca técnica" }).locator("input");
    confere("no 🔘 Botões, ligado de início", (await caixa.count()) === 1 && await caixa.isChecked());
    await caixa.uncheck();
    confere("desligando, some das linhas", (await linhaEntrega.locator(".btn-troca").count()) === 0 && (await linhaDe("WTE12R040").locator(".btn-troca").count()) === 0);
    await caixa.check();
    confere("ligando, volta", (await linhaEntrega.locator(".btn-troca").count()) === 1);
});
