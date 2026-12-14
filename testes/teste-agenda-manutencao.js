// Agenda: tipo "Manutenção terceirizada" (agenda-manutencao.js): a máquina vai para uma oficina de
// fora ou volta dela. O "Cliente" vira a Oficina; sem proposta (somem proposta, período, vendedor,
// ficha, BID e e-mails, e o salvar limpa o que ficou neles); o frete é sempre por nossa conta (some
// o "por conta de", aparece o Card). Ida: retirada vazia = W Rental, entra na expedição. Volta: a
// oficina na retirada e a entrega vazia vira "W Rental" ao salvar; o ↩️ da ida abre a volta
// preenchida. O Zap (texto inteiro), o mapa e a Análise de movimentações.
// Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const MANUTENCAO = "Manutenção terceirizada";

const OFICINA = { nome: "Oficina Zeta", endereco: "Rua das Oficinas, 50, Itajaí/SC" };

const base = { status: "Confirmado", transportadora: "Trans A" };

const linhas = [
    // uma entrega que vira manutenção: tinha proposta, ficha, BID, vendedor e e-mails
    { ...base, id: 1, tipo: "Entrega", data: dia(1), horario: "08:00", plataforma: "WTE12R060", cliente: "Construtora Alfa",
        proposta: "712804", periodo: "28 dias", contrato_bid: true, ficha_locacao: "4521", vendedor: "Fulano", emails: "fin@alfa.com",
        destino_nome: "Obra Alfa", destino_endereco: "Rua A, 1, Brusque/SC", frete: 250, frete_conta: "cliente" },
    // a ida para a oficina (retirada vazia = W Rental)
    { ...base, id: 2, tipo: MANUTENCAO, data: dia(2), horario: "09:00", plataforma: "WAE18R001", cliente: OFICINA.nome,
        destino_nome: OFICINA.nome, destino_endereco: OFICINA.endereco, frete: 300, frete_conta: "nossa", card: "4455",
        contato: "Carlos 47 99999-0000" },
    // a volta da oficina (entrega na W Rental)
    { ...base, id: 3, tipo: MANUTENCAO, data: dia(5), horario: "10:00", plataforma: "WTE14R020", cliente: OFICINA.nome,
        origem_nome: OFICINA.nome, origem_endereco: OFICINA.endereco, destino_nome: "W Rental", frete: 320, frete_conta: "nossa",
        card: "4456", contato: "Carlos 47 99999-0000" }
];

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere, dialogos, ultimoGravado, quantosGravados, visivel, salvar, linhaDe }) => {

    const valor = (id) => pagina.inputValue(id);
    const texto = (id) => pagina.innerText(id);

    // ---------- o tipo e a tabela ----------
    confere("Manutenção terceirizada na lista de tipos do formulário",
        await pagina.evaluate((tipo) => [...document.getElementById("agTipo").options].some(opcao => opcao.value === tipo && opcao.textContent === tipo), MANUTENCAO));
    const tag = await linhaDe("WAE18R001").locator(".tag[data-tipo]").evaluate(t => [t.textContent, getComputedStyle(t).backgroundColor]);
    confere("na lista: a etiqueta da manutenção, em cinza", tag[0] === MANUTENCAO && tag[1] === "rgb(87, 83, 78)", tag);
    const coleta = async (patrimonio) => linhaDe(patrimonio).locator(".btn-coleta").evaluate(b => [getComputedStyle(b).visibility, b.title]);
    confere("a ida tem o ↩️ da volta; a volta não", (await coleta("WAE18R001"))[0] !== "hidden" && (await coleta("WAE18R001"))[1] === "Criar a volta da oficina (para a W Rental)" && (await coleta("WTE14R020"))[0] === "hidden", [await coleta("WAE18R001"), await coleta("WTE14R020")]);
    confere("sem 🧾 faturamento", await linhaDe("WAE18R001").locator(".btn-faturamento").evaluate(b => getComputedStyle(b).visibility === "hidden"));
    confere("a ida reserva a máquina (sai do pátio); a volta, não", await pagina.evaluate(() => agendamentoReservaMaquina(agendamentos.find(a => a.id === 2)) && !agendamentoReservaMaquina(agendamentos.find(a => a.id === 3))));

    // ---------- o formulário ----------
    await pagina.evaluate(() => { removerRascunho("novo"); abrirModalAgenda(); });
    await pagina.locator(".ag-plataforma-item").first().fill("WTE12R099");
    await pagina.fill("#agProposta", "999999");
    await pagina.selectOption("#agTipo", MANUTENCAO);
    const escondidos = ["#agProposta", "#agPeriodo", "#agVendedor", "#agFichaLocacao", "#agContratoBid", "#agEmails", "#agFreteConta"];
    const quaisVisiveis = async (lista) => (await Promise.all(lista.map(async seletor => (await visivel(seletor)) ? seletor : ""))).filter(Boolean);
    confere("somem proposta, período, vendedor, ficha, BID, e-mails e o 'por conta de'", (await quaisVisiveis(escondidos)).length === 0, await quaisVisiveis(escondidos));
    confere("ficam a oficina, o frete, o Card, a referência e a dica", (await quaisVisiveis(["#agCliente", "#agFrete", "#agCard", "#agReferencia", "#dicaManutencao", "#agOrigemNome"])).length === 6);
    confere("sem a etapa do faturamento", !(await visivel(".etapa-faturamento")));
    const nomes = { cliente: await texto("#rotuloCliente"), dica: await pagina.getAttribute("#agCliente", "placeholder"), frete: await texto("#rotuloFrete"),
        retirada: await texto("#textoTituloRetirada"), entrega: await texto("#tituloEntregaLocal"), contato: await texto("#rotuloContato") };
    confere("os nomes da oficina", nomes.cliente === "Oficina (quem faz a manutenção)" && nomes.dica === "Nome da oficina" && nomes.frete === "Frete (R$), por nossa conta" &&
        nomes.retirada === "📍 Retirada (vazio = W Rental: a ida para a oficina)" && nomes.entrega === "📍 Entrega (vazio = W Rental: a volta da oficina)" && nomes.contato === "Contato na oficina", nomes);
    await pagina.screenshot({ path: captura("agenda-manutencao-formulario.png") });

    // voltar para entrega: tudo de volta, sem perder o que foi digitado
    await pagina.selectOption("#agTipo", "Entrega");
    confere("de volta à entrega: os campos voltam com o que foi digitado", (await quaisVisiveis(escondidos)).length === escondidos.length &&await valor("#agProposta") === "999999" &&
        await valor("#agFreteConta") === "cliente" && (await texto("#rotuloCliente")) === "Cliente" && (await texto("#rotuloFrete")) === "Frete (R$)" && !(await visivel("#dicaManutencao")),
        [await quaisVisiveis(escondidos), await valor("#agProposta"), await valor("#agFreteConta"), await texto("#rotuloCliente")]);

    // ---------- salvar a ida ----------
    await pagina.selectOption("#agTipo", MANUTENCAO);
    let antes = await quantosGravados();
    await salvar();
    confere("sem a oficina não salva e pede ela", (await quantosGravados()) === antes && (await texto("#toast")).includes("Informe a oficina"), await texto("#toast"));

    // a oficina conhecida: o endereço e o contato dela vêm da última ida, na entrega
    await pagina.fill("#agCliente", OFICINA.nome);
    await pagina.dispatchEvent("#agCliente", "change");
    confere("a oficina já usada: o endereço e o contato vêm da última ida (na entrega)", await valor("#agDestinoEndereco") === OFICINA.endereco && await valor("#agContato") === "Carlos 47 99999-0000" && await valor("#agOrigemEndereco") === "",
        [await valor("#agDestinoEndereco"), await valor("#agContato")]);
    await pagina.fill("#agFrete", "280,00");
    await pagina.fill("#agCard", "5001");
    await salvar();
    let gravado = await ultimoGravado();
    confere("salva a ida: Nossa conta, sem proposta, retirada vazia (a W Rental)", gravado?.modo === "insert" && gravado.dados.tipo === MANUTENCAO && gravado.dados.frete_conta === "nossa" &&
        !gravado.dados.proposta && !gravado.dados.origem_nome && gravado.dados.destino_endereco === OFICINA.endereco && gravado.dados.card === "5001", gravado?.dados);
    confere("ficha e BID vazios nem vão para o banco (novo)", gravado && !("contrato_bid" in gravado.dados) && !("ficha_locacao" in gravado.dados), gravado && Object.keys(gravado.dados));

    // ---------- a entrega que vira manutenção: o contrato sai ----------
    await pagina.evaluate(() => abrirModalAgenda(1));
    await pagina.selectOption("#agTipo", MANUTENCAO);
    await salvar();
    gravado = await ultimoGravado();
    const d = gravado?.dados || {};
    confere("vira manutenção: proposta, período, vendedor, ficha, BID e e-mails saem; o frete fica nosso",
        gravado?.modo === "update" && d.tipo === MANUTENCAO && d.frete_conta === "nossa" && !d.proposta && !d.periodo && !d.vendedor && !d.ficha_locacao && d.contrato_bid === false && !d.emails, d);

    // ---------- a volta: entrega vazia vira W Rental ----------
    await pagina.evaluate(() => { removerRascunho("novo"); abrirModalAgenda(); });
    await pagina.selectOption("#agTipo", MANUTENCAO);
    await pagina.locator(".ag-plataforma-item").first().fill("WTE16R030");
    await pagina.fill("#agCliente", "Oficina Nova");
    await pagina.fill("#agOrigemNome", "Oficina Nova");
    await pagina.fill("#agOrigemEndereco", "Rua Y, 5, Navegantes/SC");
    await pagina.fill("#agFrete", "200,00");
    await salvar();
    gravado = await ultimoGravado();
    confere("volta (oficina na retirada, entrega vazia): a entrega vira W Rental", gravado?.modo === "insert" && gravado.dados.destino_nome === "W Rental" && gravado.dados.origem_endereco === "Rua Y, 5, Navegantes/SC", gravado?.dados);

    // ---------- o ↩️ da ida abre a volta ----------
    await linhaDe("WAE18R001").locator(".btn-coleta").click();
    const volta = await pagina.evaluate(() => ({
        tipo: agTipo.value, data: agData.value, motorista: agMotorista.value, card: agCard.value, cliente: agCliente.value,
        origem: [agOrigemNome.value, agOrigemEndereco.value], destino: [agDestinoNome.value, agDestinoEndereco.value],
        plataforma: agPlataforma.value, frete: agFrete.value, aviso: avisoRascunho.innerText
    }));
    confere("↩️: a volta preenchida, da oficina para a W Rental (data, motorista e card em branco)",
        volta.tipo === MANUTENCAO && volta.data === "" && volta.motorista === "" && volta.card === "" && volta.cliente === OFICINA.nome &&
        volta.origem.join("|") === `${OFICINA.nome}|${OFICINA.endereco}` && volta.destino.join("|") === "W Rental|" && volta.plataforma === "WAE18R001" && volta.frete !== "", volta);
    confere("↩️: o aviso explica", volta.aviso.includes("Volta da oficina") && volta.aviso.includes("WAE18R001"), volta.aviso);
    await pagina.fill("#agData", dia(9));
    const dialogosAntes = dialogos.length;
    await salvar();
    gravado = await ultimoGravado();
    confere("↩️: salva a volta", gravado?.modo === "insert" && gravado.dados.tipo === MANUTENCAO && gravado.dados.destino_nome === "W Rental" && gravado.dados.origem_endereco === OFICINA.endereco && gravado.dados.data === dia(9), gravado?.dados);
    confere("↩️: a volta não acusa conflito com a ida da mesma máquina", dialogos.length === dialogosAntes, dialogos.slice(dialogosAntes));

    // ---------- Zap (o texto inteiro) ----------
    const zap = (id) => pagina.evaluate((id) => montarTextoZap(agendamentos.find(a => a.id === id)), id);
    const dataZap = (iso) => pagina.evaluate((iso) => textoDataZap(iso), iso);
    const ida = await zap(2);
    confere("Zap da ida: sai da WR, a oficina na entrega, frete nosso, a referência sem proposta e o CARD", ida.texto === [
        "🚚 AGENDAMENTO DE MANUTENÇÃO TERCEIRIZADA", "",
        `*Data:* ${await dataZap(dia(2))}`, "*Horário:* 09:00", "*Equipamento:* WAE18R001",
        "*Local de Saída:* WR",
        "*Local de Entrega:* Oficina Zeta", `*Endereço:* ${OFICINA.endereco}`, "",
        "Contato na oficina: Carlos 47 99999-0000", "",
        "* FRETE POR NOSSA CONTA - R$ 300,00", "* OFICINA ZETA_WAE18", "* CARD:4455"
    ].join("\n"), ida);
    const voltaZap = await zap(3);
    confere("Zap da volta: sai da oficina e entrega na WR", voltaZap.texto === [
        "🚚 AGENDAMENTO DE MANUTENÇÃO TERCEIRIZADA", "",
        `*Data:* ${await dataZap(dia(5))}`, "*Horário:* 10:00", "*Equipamento:* WTE14R020",
        "*Local de Saída:* Oficina Zeta", `*Endereço:* ${OFICINA.endereco}`,
        "*Local de Entrega:* WR", "",
        "Contato na oficina: Carlos 47 99999-0000", "",
        "* FRETE POR NOSSA CONTA - R$ 320,00", "* OFICINA ZETA_WTE14", "* CARD:4456"
    ].join("\n"), voltaZap);

    // ---------- expedição e mapa ----------
    await pagina.click("#btnModoExpedicao");
    await pagina.waitForTimeout(50);
    confere("expedição: a ida (sai da W Rental) aparece; a volta, não", (await linhaDe("WAE18R001").count()) === 1 && (await linhaDe("WTE14R020").count()) === 0,
        [await linhaDe("WAE18R001").count(), await linhaDe("WTE14R020").count()]);
    await pagina.click("#btnModoTransportador");
    const mapa = await pagina.evaluate(() => {
        const lados = (item) => ladosNoMapa(item.tipo, { nome: item.origemNome, endereco: item.origemEndereco }, { nome: item.destinoNome, endereco: item.destinoEndereco })
            .map(lado => `${lado.papel}:${lado.nome}`).join(" ");
        return [lados(agendamentos.find(a => a.id === 2)), lados(agendamentos.find(a => a.id === 3))];
    });
    confere("mapa: a oficina, na ida (entrega) e na volta (retirada)", mapa[0] === "Entrega:Oficina Zeta" && mapa[1] === "Retirada:Oficina Zeta", mapa);

});
