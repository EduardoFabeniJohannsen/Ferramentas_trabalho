// Agenda: o 🏗️ da linha cria uma transferência entre obras a partir de uma entrega ou de outra
// transferência entre obras (a máquina está na obra onde foi entregue e vai para outra obra do
// mesmo cliente). O local de entrega, com o contato, vira o local de coleta; o novo local de
// entrega, o contato dele, a data, o motorista e o frete ficam em branco. Nada é salvo até
// clicar em Salvar. O ↩️ da transferência cria a coleta na obra para onde a máquina foi, de
// volta para a W Rental, com o frete em branco. Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const base = { status: "Confirmado", horario: "08:00", transportadora: "Trans A", frete_conta: "nossa", prazos_pagamento: [] };

const linhas = [
    // a WTE16 foi entregue na obra Centro da Alfa (frete do cliente)
    { ...base, id: 1, tipo: "Entrega", data: dia(0), plataforma: "WTE16R010", cliente: "Construtora Alfa", proposta: "714000",
        periodo: "30 dias", vendedor: "Eduardo", motorista: "João", referencia: "FICHA ALFA 30 DIAS",
        destino_nome: "Obra Alfa Centro", destino_endereco: "Rua X, 10, Brusque/SC", link_destino: "https://maps.app/centro",
        contato: "Ana 47 3333-1234", frete: 350, frete_conta: "cliente", emails: "fin@alfa.com", card: "CARD-1",
        obs_expedicao: "levar cinta", obs_entrega: "portão 2", forma_pagamento: "Boleto", prazos_pagamento: [28] },
    // a WAE18 já foi da obra Centro para a obra Norte da Alfa
    { ...base, id: 2, tipo: "Transferência", data: dia(0), horario: "10:00", plataforma: "WAE18R030", cliente: "Construtora Alfa", proposta: "714100",
        origem_nome: "Obra Alfa Centro", origem_endereco: "Rua X, 10, Brusque/SC", contato_origem: "Ana",
        destino_nome: "Obra Alfa Norte", destino_endereco: "Rua Y, 20, Gaspar/SC", link_destino: "https://maps.app/norte", contato: "Bia 47 98888-0000", frete: 200,
        referencia: "FICHA ALFA NORTE", obs_entrega: "portaria da Norte", emails: "fin@alfa.com" },
    // coleta e troca técnica não criam transferência
    { ...base, id: 3, tipo: "Coleta", data: dia(0), horario: "11:00", plataforma: "WTE12R040", cliente: "Gama", proposta: "713500",
        origem_endereco: "Rua W, Itajaí/SC", frete: 300 },
    { ...base, id: 4, tipo: "Troca técnica", data: dia(0), horario: "12:00", plataforma: "WTE12R050", plataforma_recolha: "WTE12R051",
        cliente: "Gama", proposta: "713501", destino_endereco: "Rua W, Itajaí/SC", frete: 300 }
];

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere, dialogos, ultimoGravado, quantosGravados, visivel, salvar, linhaDe }) => {

    // ---------- o botão ----------
    // depois de salvar a transferência nova, a WTE16 tem duas linhas: esta é a da entrega
    const linhaEntrega = linhaDe("WTE16R010").filter({ has: pagina.locator('.tag[data-tipo="Entrega"]') });
    const linhaTransf = linhaDe("WAE18R030");
    const estado = (linha) => linha.locator(".btn-transferencia").evaluate(b => [b.style.visibility, b.title, b.textContent, b.tabIndex]);
    const naEntrega = await estado(linhaEntrega);
    const naTransf = await estado(linhaTransf);
    confere("🏗️ na entrega e na transferência entre obras, com a dica", naEntrega[0] !== "hidden" && naTransf[0] !== "hidden" && naEntrega[2] === "🏗️" && naEntrega[1].startsWith("Criar uma transferência entre obras"), [naEntrega, naTransf]);
    const naColeta = await estado(linhaDe("WTE12R040"));
    const naTroca = await estado(linhaDe("WTE12R050"));
    confere("coleta e troca técnica: o botão fica invisível (só para alinhar) e fora do Tab", naColeta[0] === "hidden" && naTroca[0] === "hidden" && naColeta[3] === -1, [naColeta, naTroca]);
    const ordem = await linhaEntrega.locator(".ag-botoes").evaluate(b => [...b.children].map(c => c.className).join("|"));
    confere("logo depois do ↩️ da coleta", ordem.includes("btn-coleta|btn-transferencia"), ordem);
    await linhaEntrega.locator(".ag-botoes").screenshot({ path: captura("agenda-botao-transferencia.png") });

    // ---------- a partir da entrega ----------
    await linhaEntrega.locator(".btn-transferencia").click();
    await pagina.waitForSelector(".modal-overlay.aberto");
    const valor = (id) => pagina.inputValue(`#${id}`);
    const form = async () => ({
        tipo: await valor("agTipo"), data: await valor("agData"), motorista: await valor("agMotorista"),
        plataforma: await valor("agPlataforma"), cliente: await valor("agCliente"), proposta: await valor("agProposta"),
        periodo: await valor("agPeriodo"), referencia: await valor("agReferencia"),
        coletaNome: await valor("agOrigemNome"), coletaEndereco: await valor("agOrigemEndereco"), coletaLink: await valor("agLinkOrigem"),
        contatoColeta: await valor("agContatoOrigem"),
        entregaNome: await valor("agDestinoNome"), entregaEndereco: await valor("agDestinoEndereco"), entregaLink: await valor("agLinkDestino"),
        contato: await valor("agContato"), frete: await valor("agFrete"), freteConta: await valor("agFreteConta"),
        card: await valor("agCard"), emails: await valor("agEmails"), obsExpedicao: await valor("agObsExpedicao"), obsEntrega: await valor("agObsEntrega"),
        aviso: await pagina.innerText("#avisoRascunho")
    });
    let f = await form();
    confere("abre como transferência entre obras, com a máquina, o cliente e o contrato da entrega",
        f.tipo === "Transferência" && f.plataforma === "WTE16R010" && f.cliente === "Construtora Alfa" && f.proposta === "714000" && f.periodo === "30 dias" && f.referencia === "FICHA ALFA 30 DIAS", f);
    confere("o local de coleta é a obra onde a máquina foi entregue, com o contato de lá",
        f.coletaNome === "Obra Alfa Centro" && f.coletaEndereco === "Rua X, 10, Brusque/SC" && f.coletaLink === "https://maps.app/centro" && f.contatoColeta === "Ana 47 3333-1234", f);
    confere("o local de entrega, o contato dele, a data, o motorista e o frete ficam em branco",
        !f.entregaNome && !f.entregaEndereco && !f.entregaLink && !f.contato && !f.data && !f.motorista && !f.frete, f);
    confere("quem paga o frete e os e-mails do cliente vêm junto; card e observações não", f.freteConta === "cliente" && f.emails === "fin@alfa.com" && !f.card && !f.obsExpedicao && !f.obsEntrega, f);
    confere("o aviso diz de onde veio e o que falta", f.aviso.includes("Transferência entre obras criada a partir da entrega de WTE16R010") && f.aviso.includes("Informe o local de entrega"), f.aviso);
    confere("o formulário fica no jeito da transferência (local de coleta aberto, contato da coleta)",
        await visivel("#agContatoOrigem") && await visivel("#agOrigemEndereco") && (await pagina.innerText("#textoTituloRetirada")).includes("Local de coleta"));
    confere("os locais da Alfa nos dois lados", await visivel("#blocoLocaisCliente") && await visivel("#blocoLocaisEntrega") && (await pagina.innerText("#chipsLocaisEntrega")).includes("Obra Alfa Norte"));
    confere("nada foi salvo ainda", (await quantosGravados()) === 0);
    await pagina.screenshot({ path: captura("agenda-transferencia-da-entrega.png") });

    // escolhe a outra obra, a data e salva
    await pagina.locator("#chipsLocaisEntrega .chip-local", { hasText: "Obra Alfa Norte" }).click();
    await pagina.fill("#agData", dia(2));
    await pagina.fill("#agFrete", "180,00");
    await salvar();
    const gravado = await ultimoGravado();
    const d = gravado?.dados || {};
    confere("salva uma transferência nova com a coleta na obra Centro e a entrega na Norte",
        gravado?.modo === "insert" && d.tipo === "Transferência" && d.plataforma === "WTE16R010" && d.cliente === "Construtora Alfa" &&
        d.origem_nome === "Obra Alfa Centro" && d.contato_origem === "Ana 47 3333-1234" &&
        d.destino_nome === "Obra Alfa Norte" && d.destino_endereco === "Rua Y, 20, Gaspar/SC" && d.contato === "Bia 47 98888-0000" &&
        d.data === dia(2) && Number(d.frete) === 180 && d.frete_conta === "cliente", d);
    confere("a entrega de antes não mudou (salvou um só)", (await quantosGravados()) === 1);

    // ---------- a partir de outra transferência ----------
    await linhaTransf.locator(".btn-transferencia").click();
    await pagina.waitForSelector(".modal-overlay.aberto");
    f = await form();
    confere("da transferência: a coleta é a obra para onde ela foi, com o contato de lá",
        f.tipo === "Transferência" && f.plataforma === "WAE18R030" && f.coletaNome === "Obra Alfa Norte" && f.coletaEndereco === "Rua Y, 20, Gaspar/SC" &&
        f.contatoColeta === "Bia 47 98888-0000" && !f.entregaNome && !f.entregaEndereco && !f.contato && !f.frete && f.freteConta === "nossa", f);
    confere("o aviso fala da transferência", f.aviso.includes("criada a partir da transferência de WAE18R030"), f.aviso);

    // ---------- rascunho de agendamento novo: pergunta antes de trocar ----------
    await pagina.fill("#agObsEntrega", "rascunho em andamento");
    await pagina.waitForTimeout(700);
    await pagina.evaluate(() => fecharModalAgenda());
    await pagina.waitForTimeout(100);
    confere("ficou um rascunho do agendamento novo", await pagina.evaluate(() => !!lerRascunhos().novo));
    const antes = dialogos.length;
    pagina.removeAllListeners("dialog");
    pagina.once("dialog", dl => { dialogos.push(dl.message()); dl.dismiss(); });
    await linhaEntrega.locator(".btn-transferencia").click();
    await pagina.waitForTimeout(150);
    confere("pergunta antes de substituir o rascunho e, cancelando, não abre nada",
        dialogos.length === antes + 1 && dialogos[antes].includes("Substituir por esta transferência?") && !(await visivel(".modal-overlay.aberto")) && await pagina.evaluate(() => !!lerRascunhos().novo), dialogos.slice(antes));
    pagina.on("dialog", dl => { dialogos.push(dl.message()); dl.accept(); });

    // ---------- 🔘 Botões ----------
    await pagina.click("#btnFiltros");
    await pagina.waitForTimeout(50);
    await pagina.click("#btnBotoes");
    await pagina.waitForTimeout(50);
    const caixa = pagina.locator("#listaBotoesLinha label", { hasText: "Criar transferência entre obras" }).locator("input");
    confere("no 🔘 Botões, ligado de início", (await caixa.count()) === 1 && await caixa.isChecked());
    await caixa.uncheck();
    confere("desligando, some das linhas", (await linhaEntrega.locator(".btn-transferencia").count()) === 0 && (await linhaDe("WTE12R040").locator(".btn-transferencia").count()) === 0);
    await caixa.check();
    confere("ligando, volta", (await linhaEntrega.locator(".btn-transferencia").count()) === 1);
    await pagina.mouse.click(5, 5);

    // ---------- ↩️ coleta a partir da transferência ----------
    // a WAE18 está na obra Norte: a coleta é lá, com o contato de lá, e volta para a W Rental
    const coletaNaTransf = await linhaTransf.locator(".btn-coleta").evaluate(b => [b.style.visibility, b.title, b.tabIndex]);
    confere("↩️ na transferência entre obras, com a dica", coletaNaTransf[0] !== "hidden" && coletaNaTransf[1] === "Criar uma coleta a partir desta transferência entre obras" && coletaNaTransf[2] !== -1, coletaNaTransf);
    const antesColeta = dialogos.length;
    await linhaTransf.locator(".btn-coleta").click();
    await pagina.waitForSelector(".modal-overlay.aberto");
    confere("o rascunho de antes: pergunta antes de substituir pela coleta", dialogos.slice(antesColeta).some(m => m.includes("Substituir por esta coleta?")), dialogos.slice(antesColeta));
    f = await form();
    confere("abre como coleta, com a máquina, o cliente e o contrato da transferência",
        f.tipo === "Coleta" && f.plataforma === "WAE18R030" && f.cliente === "Construtora Alfa" && f.proposta === "714100" && f.referencia === "FICHA ALFA NORTE", f);
    confere("a coleta é na obra para onde a máquina foi, com o contato de lá",
        f.coletaNome === "Obra Alfa Norte" && f.coletaEndereco === "Rua Y, 20, Gaspar/SC" && f.coletaLink === "https://maps.app/norte" && f.contato === "Bia 47 98888-0000" && !f.contatoColeta, f);
    confere("volta para a W Rental, não para a obra de antes", !f.entregaNome && !f.entregaEndereco && !f.entregaLink, f);
    confere("data, motorista e frete em branco; quem paga, a observação da obra e os e-mails vêm junto",
        !f.data && !f.motorista && !f.frete && f.freteConta === "nossa" && f.obsEntrega === "portaria da Norte" && f.emails === "fin@alfa.com" && !f.card, f);
    confere("o aviso diz de onde veio e pede o frete", f.aviso.includes("Coleta criada a partir da transferência entre obras de WAE18R030") && f.aviso.includes("o motorista e o frete"), f.aviso);
    confere("o formulário fica no jeito da coleta (sem o contato do local de coleta da transferência)", !(await visivel("#agContatoOrigem")));
    await pagina.screenshot({ path: captura("agenda-coleta-da-transferencia.png") });
    const gravadosAntes = await quantosGravados();
    await pagina.fill("#agData", dia(3));
    await pagina.fill("#agFrete", "250,00");
    await salvar();
    const coleta = (await ultimoGravado())?.dados || {};
    confere("salva a coleta na obra Norte, de volta para a W Rental",
        (await quantosGravados()) === gravadosAntes + 1 && coleta.tipo === "Coleta" && coleta.plataforma === "WAE18R030" && coleta.origem_nome === "Obra Alfa Norte" &&
        coleta.contato === "Bia 47 98888-0000" && !coleta.destino_nome && !coleta.destino_endereco && !coleta.contato_origem && Number(coleta.frete) === 250, coleta);
    confere("o ✉️ da transferência continua sem emails (o 📦 Confirmação de entrega não vale para ela)",
        await pagina.evaluate(() => emailsDoAgendamento({ tipo: TIPO_TRANSFERENCIA_OBRAS }).length === 0 && emailsDoAgendamento({ tipo: TIPO_ENTREGA }).some(e => e.id === "confirmacao-entrega")));

});
