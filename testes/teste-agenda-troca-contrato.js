// Agenda: tipo "Troca de contrato" (a máquina sai do cliente de antes direto para o cliente novo,
// sem passar pela W Rental). Dois contratos como a entrega/coleta (referência da coleta = o contrato
// que termina; a de sempre e o faturamento = o contrato novo) e dois locais de cliente como a
// transferência entre obras (local de coleta e de entrega, cada um com o seu contato). Fica só no
// Transportador, reserva a máquina, não entra na Demanda; o ↩️ cria a coleta no cliente novo de
// volta para a W Rental; o mapa mostra os dois locais. Cada cliente paga a sua parte do frete
// (frete da coleta e da entrega, cada um pago pelo seu cliente ou por nós, e os e-mails do
// cliente de antes; o banco guarda o total em frete e quem paga o total em frete_conta). Só um
// cliente pagando, a outra parte fica zerada e o Zap sai só com o bloco de quem paga.
// Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const base = { status: "Confirmado", horario: "08:00", transportadora: "Trans A", frete_conta: "nossa", prazos_pagamento: [] };

const REF_COLETA = "ORÇAMENTO DE LOCAÇÃO DE PLATAFORMA CONSTRUTORA ALFA_WTE16_15 DIAS - Proposta: 712804";

const linhas = [
    // a WTE16 sai da obra da Alfa (contrato que termina) direto para a obra da Beta (contrato novo)
    { ...base, id: 1, tipo: "Troca de contrato", data: dia(0), plataforma: "WTE16R010",
        cliente: "Construtora Beta", proposta: "714000", periodo: "30 dias", referencia_recolha: REF_COLETA,
        origem_nome: "Obra Alfa", origem_endereco: "Rua X, 10, Brusque/SC", contato_origem: "Ana 47 3333-1234",
        destino_nome: "Obra Beta", destino_endereco: "Rua Y, 20, Itajaí/SC", contato: "Bia 47 98888-0000",
        frete: 350, frete_coleta: 200, emails_coleta: "fin@alfa.com", emails: "fin@beta.com", card: "CARD-1", vendedor: "Eduardo" },
    // a Beta já recebeu antes em outro lugar: o local aparece nos botões da entrega
    { ...base, id: 2, tipo: "Entrega", data: dia(-10), horario: "09:00", plataforma: "WAE18R030", cliente: "Construtora Beta", proposta: "700100",
        destino_nome: "Obra Beta Centro", destino_endereco: "Rua Z, 30, Gaspar/SC", contato: "Caio", frete: 200 },
    { ...base, id: 3, tipo: "Entrega", data: dia(0), horario: "10:00", plataforma: "WTE12R040", cliente: "Gama", proposta: "713500",
        destino_endereco: "Rua W, Itajaí/SC", frete: 300 },
    // só um cliente paga: o frete é todo da coleta (o da entrega zerado)
    { ...base, id: 4, tipo: "Troca de contrato", data: dia(1), plataforma: "WTE16R020",
        cliente: "Construtora Delta", proposta: "715000", periodo: "30 dias", referencia_recolha: REF_COLETA,
        origem_nome: "Obra Alfa 2", origem_endereco: "Rua X, 50, Brusque/SC", destino_nome: "Obra Delta", destino_endereco: "Rua K, 5, Itajaí/SC",
        frete: 1600, frete_coleta: 1600, frete_coleta_conta: "cliente", frete_conta: "cliente", emails_coleta: "fin@alfa.com", emails: "fin@delta.com" }
];

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere, ultimoGravado, quantosGravados, visivel, salvar, linhaDe }) => {

    // ---------- o tipo e a lista ----------
    confere("Troca de contrato na lista de tipos do formulário (depois da Entrega/Coleta)", await pagina.evaluate(() => {
        const valores = [...document.getElementById("agTipo").options].map(opcao => opcao.value);
        return valores.indexOf("Troca de contrato") === valores.indexOf("Entrega/Coleta") + 1;
    }));
    confere("não vai para a expedição; tem faturamento e ↩️; reserva a máquina; não sai na demanda", await pagina.evaluate(() =>
        !TIPOS_EXPEDICAO.includes("Troca de contrato") &&
        TIPOS_CONTRATO_NOVO.includes("Troca de contrato") &&
        TIPOS_GERAM_COLETA.includes("Troca de contrato") &&
        agendamentoReservaMaquina({ tipo: "Troca de contrato", status: "Confirmado", plataforma: "WTE16R010" }) &&
        !TIPOS_SAEM_DEMANDA.includes("Troca de contrato")
    ));
    const linha1 = linhaDe("WTE16R010");
    const tag = await linha1.locator(".tag[data-tipo]").evaluate(t => [t.textContent, getComputedStyle(t).backgroundColor]);
    confere("na lista: a etiqueta Troca de contrato em rosa", tag[0] === "Troca de contrato" && tag[1] === "rgb(190, 24, 93)", tag);
    const botoes = await linha1.evaluate(linha => [linha.querySelector(".btn-faturamento").style.visibility, linha.querySelector(".btn-coleta").style.visibility, linha.querySelector(".btn-coleta").title]);
    confere("na lista: o 🧾 do faturamento e o ↩️ da coleta (contrato novo)", botoes[0] !== "hidden" && botoes[1] !== "hidden" && botoes[2] === "Criar uma coleta a partir desta troca de contrato", botoes);
    const contato = await pagina.evaluate(() => textoContatoCelula(agendamentos.find(a => a.id === 1)));
    confere("coluna Contato: o do local de coleta e o do local de entrega", contato === "Coleta: Ana 47 3333-1234 · Entrega: Bia 47 98888-0000", contato);
    const textoLinha = await linha1.innerText();
    confere("na lista: a retirada é a obra do cliente de antes (não a W Rental)", textoLinha.includes("Obra Alfa") && !textoLinha.includes("W Rental"), textoLinha);
    await pagina.screenshot({ path: captura("agenda-troca-contrato.png") });

    // ---------- expedição: não sai da W Rental ----------
    await pagina.click("#btnModoExpedicao");
    await pagina.waitForTimeout(100);
    confere("🏭 Expedição: a troca de contrato não aparece (a entrega sim)", (await linhaDe("WTE16R010").count()) === 0 && (await linhaDe("WTE12R040").count()) === 1);
    await pagina.click("#btnModoTransportador");
    await pagina.waitForTimeout(100);
    confere("🚚 Transportador: aparece", (await linhaDe("WTE16R010").count()) === 1);

    // ---------- mensagem do Zap ----------
    const zap = await pagina.evaluate(() => montarTextoZap(agendamentos.find(a => a.id === 1)).texto || "");
    confere("Zap: o nome do tipo no título", zap.startsWith("🚚 AGENDAMENTO DE TROCA DE CONTRATO"), zap.split("\n")[0]);
    confere("Zap: sai da obra do cliente de antes e vai para a do novo (nada de WR)", zap.includes("*Local de Saída:* Obra Alfa\n*Endereço:* Rua X, 10, Brusque/SC") && zap.includes("*Local de Entrega:* Obra Beta\n*Endereço:* Rua Y, 20, Itajaí/SC") && !zap.includes("WR"), zap);
    confere("Zap: uma máquina só, sem a coleta no mesmo local", zap.includes("*Equipamento:* WTE16R010") && !zap.includes("🔁"), zap);
    confere("Zap: um contato em cada local", zap.includes("Contato no local de coleta: Ana 47 3333-1234\nContato no local de entrega: Bia 47 98888-0000"), zap);
    confere("Zap: as duas referências, a do contrato que termina e depois a do novo (montada)", zap.includes(`* ${REF_COLETA}\n* CONSTRUTORA BETA_WTE16_30 DIAS - Proposta: 714000\n* CARD:CARD-1`), zap);
    const erroZap = await pagina.evaluate(() => montarTextoZap({ ...agendamentos.find(a => a.id === 1), referenciaRecolha: "" }).erro);
    confere("Zap sem a referência da coleta: avisa", erroZap === "Informe a referência da coleta (mensagem do Zap)", erroZap);
    confere("Zap por nossa conta: o frete total", zap.includes("* FRETE POR NOSSA CONTA - R$ 350,00"), zap);
    const zapClientes = await pagina.evaluate(() => montarTextoZap({ ...agendamentos.find(a => a.id === 1), freteConta: "cliente" }).texto || "");
    confere("Zap por conta dos clientes: um bloco por contrato (frete, referência e o financeiro de cada um), sem CARD", zapClientes.endsWith([
        "",
        "* FRETE DA COLETA POR CONTA DO CLIENTE - R$ 200,00",
        `* ${REF_COLETA}`,
        "* Contatos: ⤵️",
        "📍Financeiro da coleta:",
        "fin@alfa.com",
        "===============",
        "* FRETE DA ENTREGA POR CONTA DO CLIENTE - R$ 150,00",
        "* CONSTRUTORA BETA_WTE16_30 DIAS - Proposta: 714000",
        "* Contatos: ⤵️",
        "📍Financeiro da entrega:",
        "fin@beta.com"
    ].join("\n")) && !zapClientes.includes("CARD"), zapClientes);
    // só um cliente paga (a outra parte zerada): só o bloco de quem paga, sem o "=====";
    // com a coleta zerada, a referência da coleta nem é pedida
    const soEntrega = await pagina.evaluate(() => montarTextoZap({ ...agendamentos.find(a => a.id === 1), freteConta: "cliente", freteColeta: "", referenciaRecolha: "" }));
    confere("Zap com o frete da coleta zerado: só o bloco da entrega, sem pedir a referência da coleta", !soEntrega.erro && (soEntrega.texto || "").endsWith([
        "",
        "* FRETE DA ENTREGA POR CONTA DO CLIENTE - R$ 350,00",
        "* CONSTRUTORA BETA_WTE16_30 DIAS - Proposta: 714000",
        "* Contatos: ⤵️",
        "📍Financeiro da entrega:",
        "fin@beta.com"
    ].join("\n")) && !soEntrega.texto.includes("=====") && !soEntrega.texto.includes("FRETE DA COLETA"), soEntrega);
    const soColeta = await pagina.evaluate(() => montarTextoZap({ ...agendamentos.find(a => a.id === 1), freteConta: "cliente", frete: "1.600,00", freteColeta: "1.600,00" }).texto || "");
    confere("Zap com o frete da entrega zerado: só o bloco da coleta", soColeta.endsWith([
        "",
        "* FRETE DA COLETA POR CONTA DO CLIENTE - R$ 1.600,00",
        `* ${REF_COLETA}`,
        "* Contatos: ⤵️",
        "📍Financeiro da coleta:",
        "fin@alfa.com"
    ].join("\n")) && !soColeta.includes("=====") && !soColeta.includes("FRETE DA ENTREGA") && !soColeta.includes("CONSTRUTORA BETA_WTE16"), soColeta);
    const erroSemFrete = await pagina.evaluate(() => montarTextoZap({ ...agendamentos.find(a => a.id === 1), freteConta: "cliente", frete: "", freteColeta: "" }).erro);
    confere("Zap sem frete nenhum: continua avisando", erroSemFrete === "Informe o frete do agendamento", erroSemFrete);
    // coleta pelo cliente de antes e entrega por nossa conta (no banco: dividido, a nossa parte é a entrega)
    const zapColetaCliente = await pagina.evaluate(() => montarTextoZap({ ...agendamentos.find(a => a.id === 1), freteConta: "dividido", freteNossa: "150,00", freteColetaConta: "cliente" }).texto || "");
    confere("Zap: coleta pelo cliente (com o financeiro dela) e entrega por nossa conta (com o CARD)", zapColetaCliente.endsWith([
        "",
        "* FRETE DA COLETA POR CONTA DO CLIENTE - R$ 200,00",
        `* ${REF_COLETA}`,
        "* Contatos: ⤵️",
        "📍Financeiro da coleta:",
        "fin@alfa.com",
        "===============",
        "* FRETE DA ENTREGA POR NOSSA CONTA - R$ 150,00",
        "* CARD:CARD-1",
        "* CONSTRUTORA BETA_WTE16_30 DIAS - Proposta: 714000"
    ].join("\n")), zapColetaCliente);
    // e o contrário (o exemplo pedido): a coleta por nossa conta e a entrega pelo cliente novo
    const zapEntregaCliente = await pagina.evaluate(() => montarTextoZap({ ...agendamentos.find(a => a.id === 1), freteConta: "dividido", freteNossa: "200,00", freteColetaConta: "nossa", card: "" }).texto || "");
    confere("Zap: coleta por nossa conta (CARD logo embaixo, depois a referência) e entrega pelo cliente (referência e o financeiro)", zapEntregaCliente.endsWith([
        "",
        "* FRETE DA COLETA POR NOSSA CONTA - R$ 200,00",
        "* CARD:",
        `* ${REF_COLETA}`,
        "===============",
        "* FRETE DA ENTREGA POR CONTA DO CLIENTE - R$ 150,00",
        "* CONSTRUTORA BETA_WTE16_30 DIAS - Proposta: 714000",
        "* Contatos: ⤵️",
        "📍Financeiro da entrega:",
        "fin@beta.com"
    ].join("\n")) && zapEntregaCliente.includes("Contato no local de coleta: Ana"), zapEntregaCliente);
    const zapEntrega = await pagina.evaluate(() => montarTextoZap({ ...agendamentos.find(a => a.id === 3), freteConta: "cliente", emails: "fin@gama.com" }).texto || "");
    confere("Zap da entrega continua igual (um frete e um financeiro)", zapEntrega.includes("* FRETE POR CONTA DO CLIENTE - R$ 300,00") && zapEntrega.endsWith("📍Financeiro:\nfin@gama.com"), zapEntrega);
    const conta = await pagina.evaluate(() => [
        textoContaFreteTroca({ ...agendamentos.find(a => a.id === 1), freteConta: "cliente" }),
        textoContaFreteTroca({ ...agendamentos.find(a => a.id === 1), freteConta: "dividido", freteNossa: "150,00", freteColetaConta: "cliente" }),
        textoContaFreteTroca(agendamentos.find(a => a.id === 1)),
        textoContaFreteTroca(agendamentos.find(a => a.id === 4)),
        textoContaFreteTroca({ ...agendamentos.find(a => a.id === 1), freteConta: "cliente", freteColeta: "" })
    ]);
    confere("coluna Frete por conta de: cada parte com quem paga (a zerada não aparece; só nós: o texto de sempre)",
        conta[0] === "Coleta R$ 200,00 (cliente de antes) + entrega R$ 150,00 (cliente novo)" &&
        conta[1] === "Coleta R$ 200,00 (cliente de antes) + entrega R$ 150,00 (nossa conta)" && conta[2] === "" &&
        conta[3] === "Coleta R$ 1.600,00 (cliente de antes)" && conta[4] === "Entrega R$ 350,00 (cliente novo)", conta);

    // ---------- mapa: os dois locais ----------
    const mapa = await pagina.evaluate(() => ladosNoMapa("Troca de contrato", { nome: "Obra Alfa", endereco: "Rua X" }, { nome: "Obra Beta", endereco: "Rua Y" }).map(lado => `${lado.papel}:${lado.nome}`).join(" "));
    confere("mapa: o local de coleta e o de entrega", mapa === "Retirada:Obra Alfa Entrega:Obra Beta", mapa);

    // ---------- formulário ----------
    await pagina.evaluate(() => abrirModalAgenda(1));
    await pagina.waitForTimeout(50);
    const formulario = await pagina.evaluate(() => ({
        cliente: document.getElementById("rotuloCliente").innerText,
        referencia: document.getElementById("rotuloReferencia").innerText,
        referenciaColeta: document.getElementById("rotuloReferenciaRecolha").innerText,
        retirada: document.getElementById("textoTituloRetirada").innerText,
        entrega: document.getElementById("tituloEntregaLocal").innerText,
        contato: document.getElementById("rotuloContato").innerText,
        retiradaRecolhida: document.getElementById("tituloRetirada").classList.contains("recolhida"),
        contatoOrigem: document.getElementById("agContatoOrigem").value,
        valorReferenciaColeta: document.getElementById("agReferenciaRecolha").value
    }));
    confere("formulário: o aviso do que é de cada contrato", await visivel("#dicaTrocaContrato") && (await pagina.innerText("#dicaTrocaContrato")).includes("direto para o cliente novo"));
    confere("formulário: cliente novo, referência da coleta (contrato que termina) e da entrega (contrato novo)",
        formulario.cliente === "Cliente novo (recebe a máquina)" && formulario.referenciaColeta.startsWith("Referência da coleta (contrato que termina)") &&
        formulario.referencia.startsWith("Referência da entrega (contrato novo)") && await visivel("#agReferenciaRecolha") && formulario.valorReferenciaColeta === REF_COLETA, formulario);
    confere("formulário: uma máquina só (sem a máquina que volta)", !(await visivel("#blocoRecolha")));
    confere("formulário: local de coleta (aberto) e de entrega, cada um com o seu contato",
        formulario.retirada === "📍 Local de coleta (cliente de antes)" && formulario.entrega === "📍 Local de entrega (cliente novo)" &&
        !formulario.retiradaRecolhida && await visivel("#agOrigemEndereco") && await visivel("#agContatoOrigem") &&
        formulario.contatoOrigem === "Ana 47 3333-1234" && formulario.contato === "Contato no local de entrega", formulario);
    confere("formulário: tem o faturamento (contrato novo)", await visivel(".etapa-faturamento"));
    confere("formulário: os locais já usados pela Beta só no lado da entrega", await pagina.evaluate(() => {
        const lados = ladosLocalCliente();
        return lados.length === 1 && lados[0].endereco === "agDestinoEndereco" && lados[0].contato === "agContato";
    }) && await visivel("#blocoLocaisEntrega") && !(await visivel("#blocoLocaisCliente")) && (await pagina.innerText("#chipsLocaisEntrega")).includes("Obra Beta Centro"));
    confere("locais da Beta: a troca conta só o local de entrega (a coleta é de outro cliente)", await pagina.evaluate(() =>
        JSON.stringify(locaisDoItem(agendamentos.find(a => a.id === 1)).map(local => local.nome)) === '["Obra Beta"]'));
    await pagina.locator("#dicaTrocaContrato").scrollIntoViewIfNeeded();
    await pagina.screenshot({ path: captura("agenda-troca-contrato-formulario.png") });
    const frete = await pagina.evaluate(() => ({
        coleta: document.getElementById("agFreteColeta").value,
        entrega: document.getElementById("agFrete").value,
        rotulo: document.getElementById("rotuloFrete").innerText,
        total: document.getElementById("textoFreteTroca").innerText,
        emailsColeta: document.getElementById("agEmailsColeta").value,
        rotuloEmails: document.getElementById("rotuloEmails").innerText,
        rotuloConta: document.getElementById("rotuloFreteConta").innerText,
        contaEntrega: document.getElementById("agFreteConta").value,
        contaColeta: document.getElementById("agFreteColetaConta").value,
        opcaoCliente: document.querySelector('#agFreteConta option[value="cliente"]').textContent,
        divididoFora: document.querySelector('#agFreteConta option[value="dividido"]').disabled
    }));
    confere("formulário: o frete da coleta e o da entrega (o total salvo é separado), com o total embaixo",
        frete.coleta === "200,00" && frete.entrega === "150,00" && frete.rotulo === "Frete da entrega (R$)" &&
        frete.total === "Total do frete: R$ 350,00 (coleta R$ 200,00, nossa conta + entrega R$ 150,00, nossa conta)", frete);
    confere("formulário: quem paga cada parte (salvo por nossa conta: as duas nossas; sem o dividido)",
        await visivel("#agFreteColetaConta") && frete.rotuloConta === "Frete da entrega por conta de" && frete.contaEntrega === "nossa" && frete.contaColeta === "nossa" &&
        frete.opcaoCliente === "Cliente novo" && frete.divididoFora && await visivel("#blocoCard"), frete);
    confere("formulário: os e-mails de faturamento de cada cliente",
        await visivel("#agEmailsColeta") && frete.emailsColeta === "fin@alfa.com" && frete.rotuloEmails === "E-mails do cliente novo (faturamento)", frete);
    await pagina.selectOption("#agFreteConta", "cliente");
    await pagina.selectOption("#agFreteColetaConta", "cliente");
    confere("formulário: os dois clientes pagando, o Card some", !(await visivel("#blocoCard")));
    await pagina.selectOption("#agFreteConta", "nossa");
    confere("formulário: pagamos a entrega, o Card volta", await visivel("#blocoCard"));
    await pagina.fill("#agFreteColeta", "220,00");
    confere("formulário: o total acompanha o que é digitado e quem paga", (await pagina.innerText("#textoFreteTroca")) === "Total do frete: R$ 370,00 (coleta R$ 220,00, cliente de antes + entrega R$ 150,00, nossa conta)", await pagina.innerText("#textoFreteTroca"));
    await pagina.locator("#agEmailsColeta").scrollIntoViewIfNeeded();
    await pagina.screenshot({ path: captura("agenda-troca-contrato-frete.png") });

    await pagina.fill("#agContatoOrigem", "Ana 47 3333-9999");
    await salvar();
    let gravado = await ultimoGravado();
    confere("salva o tipo, a referência da coleta, os dois locais e os dois contatos", gravado?.modo === "update" && gravado.dados.tipo === "Troca de contrato" &&
        gravado.dados.referencia_recolha === REF_COLETA && gravado.dados.contato_origem === "Ana 47 3333-9999" && gravado.dados.contato === "Bia 47 98888-0000" &&
        gravado.dados.origem_nome === "Obra Alfa" && gravado.dados.destino_nome === "Obra Beta" && gravado.dados.plataforma_recolha === "" && gravado.dados.proposta === "714000", gravado?.dados);
    confere("salva o total em frete, a coleta, quem paga ela e os e-mails do cliente de antes", gravado?.dados.frete === 370 && gravado.dados.frete_coleta === 220 && gravado.dados.frete_coleta_conta === "cliente" && gravado.dados.emails_coleta === "fin@alfa.com", gravado?.dados);
    confere("quem paga o total vai para o banco como dividido, com a nossa parte (a entrega): a Análise de fretes soma o nosso custo certo", gravado?.dados.frete_conta === "dividido" && gravado.dados.frete_nossa === 150, gravado?.dados);
    await pagina.evaluate(() => abrirModalAgenda(1));
    const reaberto = await pagina.evaluate(() => [document.getElementById("agFrete").value, document.getElementById("agFreteConta").value, document.getElementById("agFreteColeta").value, document.getElementById("agFreteColetaConta").value]);
    confere("reaberto: cada parte com quem paga, como foi salvo", JSON.stringify(reaberto) === JSON.stringify(["150,00", "nossa", "220,00", "cliente"]), reaberto);
    await pagina.evaluate(() => encerrarModalAgenda());
    await pagina.waitForTimeout(100);
    const zapSalvo = await pagina.evaluate(() => montarTextoZap(agendamentos.find(a => a.id === 1)).texto || "");
    confere("Zap do que foi salvo: coleta pelo cliente, entrega por nossa conta", zapSalvo.includes("* FRETE DA COLETA POR CONTA DO CLIENTE - R$ 220,00\n* ORÇAMENTO") && zapSalvo.includes("===============\n* FRETE DA ENTREGA POR NOSSA CONTA - R$ 150,00\n* CARD:CARD-1\n* CONSTRUTORA BETA"), zapSalvo);
    await pagina.evaluate(() => abrirModalAgenda(1));
    await pagina.fill("#agFreteColeta", "x");
    const antesInvalido = await quantosGravados();
    await salvar();
    confere("frete da coleta inválido: avisa e não salva", (await quantosGravados()) === antesInvalido && (await pagina.innerText("#toast")).includes("Frete da coleta inválido"), await pagina.innerText("#toast"));
    // fecha sem deixar o "x" no rascunho: com o computador lento, o rascunho (400 ms depois de
    // digitar) já foi guardado e voltaria ao reabrir
    await pagina.evaluate(() => { encerrarModalAgenda(); removerRascunho("edit:1"); });

    // ---------- virou entrega: some o que é só da troca de contrato ----------
    await pagina.evaluate(() => abrirModalAgenda(1));
    await pagina.selectOption("#agTipo", "Entrega");
    const juntou = await pagina.evaluate(() => [document.getElementById("agFrete").value, document.getElementById("agFreteColeta").value, document.getElementById("rotuloFrete").innerText,
        document.querySelector('#agFreteConta option[value="dividido"]').disabled, document.getElementById("agFreteConta").value, document.getElementById("agFreteNossa").value]);
    confere("virou Entrega: as duas partes voltam a ser um frete só, dividido com a nossa parte (a entrega)", juntou[0] === "370,00" && juntou[1] === "" && juntou[2] === "Frete (R$)" && !juntou[3] && juntou[4] === "dividido" && juntou[5] === "150,00", juntou);
    confere("virou Entrega: sem o aviso, cliente de sempre, sem a referência e o contato da coleta", !(await visivel("#dicaTrocaContrato")) &&
        (await pagina.innerText("#rotuloCliente")) === "Cliente" && !(await visivel("#agReferenciaRecolha")) && !(await visivel("#agContatoOrigem")) &&
        (await pagina.innerText("#textoTituloRetirada")).startsWith("📍 Retirada") && (await pagina.innerText("#tituloEntregaLocal")).startsWith("📍 Entrega"));
    await salvar();
    gravado = await ultimoGravado();
    confere("virou Entrega: a referência e o contato da coleta são apagados", gravado?.dados.tipo === "Entrega" && gravado.dados.referencia_recolha === "" && gravado.dados.contato_origem === "", gravado?.dados);
    confere("virou Entrega: o frete total fica (dividido) e o frete, quem paga e os e-mails da coleta são apagados", gravado?.dados.frete === 370 && gravado.dados.frete_conta === "dividido" && gravado.dados.frete_nossa === 150 &&
        gravado.dados.frete_coleta === null && gravado.dados.frete_coleta_conta === "" && gravado.dados.emails_coleta === "", gravado?.dados);

    // ---------- outro tipo que nunca teve: nada da troca vai para o banco ----------
    await pagina.evaluate(() => abrirModalAgenda(3));
    await salvar();
    gravado = await ultimoGravado();
    confere("entrega que nunca teve: nada da coleta vai para o banco (salvar funciona antes do SQL)", gravado?.dados.tipo === "Entrega" && !("frete_coleta" in gravado.dados) && !("frete_coleta_conta" in gravado.dados) && !("emails_coleta" in gravado.dados), gravado && Object.keys(gravado.dados));

    // ---------- agendamento novo: virou troca de contrato, os clientes pagam ----------
    await pagina.evaluate(() => { removerRascunho("novo"); abrirModalAgenda(); });
    await pagina.selectOption("#agTipo", "Troca de contrato");
    confere("novo: escolher Troca de contrato passa as duas partes para os clientes (sem o Card)", (await pagina.inputValue("#agFreteConta")) === "cliente" && (await pagina.inputValue("#agFreteColetaConta")) === "cliente" && !(await visivel("#blocoCard")) && await visivel("#agFreteColeta"));
    await pagina.evaluate(() => { encerrarModalAgenda(); removerRascunho("novo"); });
    await pagina.waitForTimeout(100);

    // ---------- só um cliente paga: um dos fretes zerado ----------
    await pagina.evaluate(() => { removerRascunho("edit:4"); abrirModalAgenda(4); });
    await pagina.waitForTimeout(50);
    const soColetaForm = await pagina.evaluate(() => ["agFreteColeta", "agFreteColetaConta", "agFrete", "agFreteConta"].map(id => document.getElementById(id).value)
        .concat(document.getElementById("textoFreteTroca").innerText));
    confere("formulário: só a coleta com frete (cliente de antes), a entrega zerada, e o total embaixo",
        JSON.stringify(soColetaForm) === JSON.stringify(["1.600,00", "cliente", "0,00", "cliente", "Total do frete: R$ 1.600,00 (só a coleta, cliente de antes; a entrega sem frete)"]), soColetaForm);
    await salvar();
    gravado = await ultimoGravado();
    confere("salva com o frete da entrega zerado: o total é o da coleta, pago pelo cliente", gravado?.modo === "update" && gravado.dados.frete === 1600 && gravado.dados.frete_coleta === 1600 &&
        gravado.dados.frete_coleta_conta === "cliente" && gravado.dados.frete_conta === "cliente", gravado?.dados);
    const zapSoColeta = await pagina.evaluate(() => montarTextoZap(agendamentos.find(a => a.id === 4)));
    confere("Zap do salvo: só o bloco da coleta", !zapSoColeta.erro && (zapSoColeta.texto || "").endsWith(`* FRETE DA COLETA POR CONTA DO CLIENTE - R$ 1.600,00\n* ${REF_COLETA}\n* Contatos: ⤵️\n📍Financeiro da coleta:\nfin@alfa.com`) &&
        !zapSoColeta.texto.includes("====="), zapSoColeta);
    // o contrário: a coleta zerada, só o cliente novo paga (e a referência da coleta pode ficar vazia)
    await pagina.evaluate(() => { removerRascunho("edit:4"); abrirModalAgenda(4); });
    await pagina.waitForTimeout(50);
    await pagina.fill("#agFreteColeta", "0,00");
    await pagina.fill("#agFrete", "1.600,00");
    await pagina.fill("#agReferenciaRecolha", "");
    const soEntregaTotal = await pagina.innerText("#textoFreteTroca");
    confere("formulário: só a entrega com frete, o total embaixo", soEntregaTotal === "Total do frete: R$ 1.600,00 (só a entrega, cliente novo; a coleta sem frete)", soEntregaTotal);
    await salvar();
    gravado = await ultimoGravado();
    confere("salva com o frete da coleta zerado: o total é o da entrega", gravado?.dados.frete === 1600 && gravado.dados.frete_coleta === 0 && gravado.dados.frete_conta === "cliente" &&
        gravado.dados.referencia_recolha === "", gravado?.dados);
    const zapSoEntrega = await pagina.evaluate(() => montarTextoZap(agendamentos.find(a => a.id === 4)));
    confere("Zap do salvo: só o bloco da entrega, sem pedir a referência da coleta", !zapSoEntrega.erro &&
        (zapSoEntrega.texto || "").endsWith("* FRETE DA ENTREGA POR CONTA DO CLIENTE - R$ 1.600,00\n* CONSTRUTORA DELTA_WTE16_30 DIAS - Proposta: 715000\n* Contatos: ⤵️\n📍Financeiro da entrega:\nfin@delta.com") &&
        !zapSoEntrega.texto.includes("====="), zapSoEntrega);
    const voltas = await pagina.evaluate(() => [
        valoresColetaDaTroca(agendamentos.find(a => a.id === 4)).frete,
        valoresColetaDaTroca({ ...agendamentos.find(a => a.id === 4), frete: "1.600,00", freteColeta: "1.600,00" }).frete
    ]);
    confere("↩️ com um frete zerado: a volta sugere o da entrega; com a entrega zerada, em branco (não o da coleta)", voltas[0] === "1.600,00" && voltas[1] === "", voltas);

    // ---------- ↩️ coleta no cliente novo, de volta para a W Rental ----------
    await pagina.evaluate((ref) => copiarEntregaParaColeta({ ...agendamentos.find(a => a.id === 1), tipo: "Troca de contrato", referenciaRecolha: ref, frete: "350,00", freteColeta: "200,00", emailsColeta: "fin@alfa.com",
        freteConta: "dividido", freteNossa: "150,00", freteColetaConta: "cliente",
        origemNome: "Obra Alfa", origemEndereco: "Rua X, 10, Brusque/SC", contatoOrigem: "Ana", destinoNome: "Obra Beta", destinoEndereco: "Rua Y, 20, Itajaí/SC", contato: "Bia" }), REF_COLETA);
    await pagina.waitForTimeout(50);
    const coleta = await pagina.evaluate(() => ({
        tipo: document.getElementById("agTipo").value,
        plataforma: document.getElementById("agPlataforma").value,
        cliente: document.getElementById("agCliente").value,
        proposta: document.getElementById("agProposta").value,
        retirada: document.getElementById("agOrigemEndereco").value,
        entrega: document.getElementById("agDestinoEndereco").value,
        entregaNome: document.getElementById("agDestinoNome").value,
        contato: document.getElementById("agContato").value,
        referenciaColeta: document.getElementById("agReferenciaRecolha").value,
        frete: document.getElementById("agFrete").value,
        freteConta: document.getElementById("agFreteConta").value,
        freteColeta: document.getElementById("agFreteColeta").value,
        emailsColeta: document.getElementById("agEmailsColeta").value,
        aviso: document.getElementById("avisoRascunho").innerText
    }));
    confere("↩️: coleta da máquina no cliente novo, de volta para a W Rental (não para o cliente de antes)",
        coleta.tipo === "Coleta" && coleta.plataforma === "WTE16R010" && coleta.cliente === "Construtora Beta" && coleta.proposta === "714000" &&
        coleta.retirada === "Rua Y, 20, Itajaí/SC" && !coleta.entrega && !coleta.entregaNome && coleta.contato === "Bia" && !coleta.referenciaColeta, coleta);
    confere("↩️: o frete sugerido é o da entrega, com quem pagou ela (nada da coleta)", coleta.frete === "150,00" && coleta.freteConta === "nossa" && !coleta.freteColeta && !coleta.emailsColeta, coleta);
    confere("↩️: o aviso fala da troca de contrato", coleta.aviso.includes("Coleta criada a partir da troca de contrato de WTE16R010"), coleta.aviso);
    await pagina.evaluate(() => fecharModalAgenda?.());
    await pagina.waitForTimeout(100);

    // ---------- aberta pelo ↩️ ou pelo 🏗️ da entrega: o cliente de antes vai para a coleta ----------
    const ENTREGA_GAMA = { periodo: "30 dias", vendedor: "Eduardo", fichaLocacao: "4800", emails: "fin@gama.com", contato: "Rui 47 1111", destinoNome: "Obra Gama" };
    const camposTroca = () => pagina.evaluate(() => Object.fromEntries(
        ["agCliente", "agProposta", "agPeriodo", "agVendedor", "agFichaLocacao", "agReferencia", "agEmails", "agContato",
            "agReferenciaRecolha", "agEmailsColeta", "agContatoOrigem", "agOrigemEndereco"].map(id => [id.slice(2), document.getElementById(id).value])
    ));
    await pagina.evaluate((extra) => copiarEntregaParaColeta({ ...agendamentos.find(a => a.id === 3), ...extra }), ENTREGA_GAMA);
    await pagina.selectOption("#agTipo", "Troca de contrato");
    let troca = await camposTroca();
    confere("↩️ da entrega virando troca: o cliente novo e o contrato novo em branco",
        ["Cliente", "Proposta", "Periodo", "Vendedor", "FichaLocacao", "Referencia", "Emails"].every(campo => troca[campo] === ""), troca);
    confere("↩️ da entrega virando troca: a referência, os e-mails e o contato do cliente de antes vão para a coleta",
        troca.ReferenciaRecolha.startsWith("GAMA_WTE12") && troca.ReferenciaRecolha.endsWith("Proposta: 713500") && troca.EmailsColeta === "fin@gama.com" &&
        troca.ContatoOrigem === "Rui 47 1111" && troca.Contato === "" && troca.OrigemEndereco === "Rua W, Itajaí/SC", troca);
    confere("o aviso diz quem é o cliente de antes e pede o novo", (await pagina.innerText("#toast")).includes("Gama é o cliente de antes"), await pagina.innerText("#toast"));

    // voltou para coleta sem mexer: tudo como era
    await pagina.selectOption("#agTipo", "Coleta");
    troca = await camposTroca();
    confere("voltando para coleta: o que não foi mexido volta como era",
        troca.Cliente === "Gama" && troca.Proposta === "713500" && troca.Vendedor === "Eduardo" && troca.FichaLocacao === "4800" && troca.Emails === "fin@gama.com" &&
        troca.Contato === "Rui 47 1111" && troca.ContatoOrigem === "" && troca.ReferenciaRecolha === "" && troca.EmailsColeta === "", troca);

    // trocou de novo e informou o cliente novo: ao voltar, o que foi digitado fica
    await pagina.selectOption("#agTipo", "Troca de contrato");
    await pagina.fill("#agCliente", "Construtora Beta");
    await pagina.selectOption("#agTipo", "Coleta");
    troca = await camposTroca();
    confere("o cliente digitado fica; o resto volta", troca.Cliente === "Construtora Beta" && troca.Proposta === "713500", troca);
    await pagina.evaluate(() => { fecharModalAgenda(); removerRascunho("novo"); });

    // 🏗️ com o cliente novo já digitado: ele fica, o contrato de antes sai
    await pagina.evaluate((extra) => criarTransferenciaDaObra({ ...agendamentos.find(a => a.id === 3), ...extra }), ENTREGA_GAMA);
    await pagina.fill("#agCliente", "Construtora Beta");
    await pagina.selectOption("#agTipo", "Troca de contrato");
    troca = await camposTroca();
    confere("🏗️ virando troca: o cliente novo já digitado fica (com os e-mails dele), a proposta de antes sai e o contato da obra continua na coleta",
        troca.Cliente === "Construtora Beta" && troca.Emails === "fin@beta.com" && troca.Proposta === "" && troca.EmailsColeta === "fin@gama.com" && troca.ContatoOrigem === "Rui 47 1111" && troca.ReferenciaRecolha.endsWith("Proposta: 713500"), troca);
    await pagina.evaluate(() => { fecharModalAgenda(); removerRascunho("novo"); });

    // 📆 duplicar (a mesma entrega em outro dia) não é a máquina no cliente: não muda nada
    await pagina.evaluate((extra) => duplicarAgendamento({ ...agendamentos.find(a => a.id === 3), ...extra }), ENTREGA_GAMA);
    await pagina.selectOption("#agTipo", "Troca de contrato");
    troca = await camposTroca();
    confere("📆 duplicar virando troca: o cliente continua", troca.Cliente === "Gama" && troca.Proposta === "713500" && troca.ReferenciaRecolha === "", troca);
    await pagina.evaluate(() => { fecharModalAgenda(); removerRascunho("novo"); });

});
