// Agenda: a transferência entre obras segue o contrato do agendamento anterior da máquina no
// cliente (agenda-transferencia-contrato.js). Preencheu a proposta e a ficha na entrega depois de
// criar as transferências: ao salvar, as seguintes mudam junto (também a feita de outra
// transferência); mudou na entrega: as que estavam com o número de antes mudam, a com outro número
// fica. A transferência sem a proposta ou a ficha abre com as da entrega (com a dica), também a do
// 🏗️, e a criada à mão ganha as que faltam ao salvar. Coleta e outro cliente não mudam.
// Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const base = { status: "Confirmado", horario: "08:00", transportadora: "Trans A", frete_conta: "cliente", prazos_pagamento: [] };

const linhas = [
    // A: a proposta e a ficha saíram depois de criar as transferências
    { ...base, id: 1, tipo: "Entrega", data: dia(-5), plataforma: "WTE12R024", cliente: "M. Silva Ltda", periodo: "30 dias",
        destino_nome: "Obra Centro", destino_endereco: "Rua A, 1, Itajaí/SC" },
    { ...base, id: 2, tipo: "Transferência", data: dia(1), plataforma: "WTE12R024", cliente: "M. Silva Ltda",
        origem_nome: "Obra Centro", destino_nome: "Obra Norte" },
    // feita da transferência de antes (o cliente escrito de outro jeito)
    { ...base, id: 3, tipo: "Transferência", data: dia(4), horario: "09:00", plataforma: "WTE12R024", cliente: "M. SILVA LTDA",
        origem_nome: "Obra Norte", destino_nome: "Obra Sul" },
    // não seguem: a coleta e a transferência da mesma máquina em outro cliente
    { ...base, id: 4, tipo: "Coleta", data: dia(6), plataforma: "WTE12R024", cliente: "M. Silva Ltda", origem_nome: "Obra Sul" },
    { ...base, id: 5, tipo: "Transferência", data: dia(2), horario: "10:00", plataforma: "WTE12R024", cliente: "Outro Cliente",
        origem_nome: "Obra X", destino_nome: "Obra Y" },

    // B: o contrato BID migrou e a proposta mudou na entrega
    { ...base, id: 6, tipo: "Entrega", data: dia(-3), horario: "11:00", plataforma: "WAE18R001", cliente: "Gama", proposta: "800100",
        ficha_locacao: "AGUARDANDO CSC", contrato_bid: true, destino_nome: "Obra Gama 1" },
    { ...base, id: 7, tipo: "Transferência", data: dia(2), horario: "11:00", plataforma: "WAE18R001", cliente: "Gama", proposta: "800100",
        ficha_locacao: "AGUARDANDO CSC", contrato_bid: true, origem_nome: "Obra Gama 1", destino_nome: "Obra Gama 2" },
    // com outra proposta, digitada nela: a proposta fica; a ficha, que era a de antes, muda
    { ...base, id: 8, tipo: "Transferência", data: dia(3), horario: "11:00", plataforma: "WAE18R001", cliente: "Gama", proposta: "800999",
        ficha_locacao: "AGUARDANDO CSC", contrato_bid: true, origem_nome: "Obra Gama 2", destino_nome: "Obra Gama 3" },

    // C: a transferência criada antes da ficha existir
    { ...base, id: 9, tipo: "Entrega", data: dia(-10), horario: "12:00", plataforma: "WTE16R050", cliente: "Beta", proposta: "720000",
        ficha_locacao: "5555", destino_nome: "Obra Beta 1" },
    { ...base, id: 10, tipo: "Transferência", data: dia(1), horario: "12:00", plataforma: "WTE16R050", cliente: "Beta",
        origem_nome: "Obra Beta 1", destino_nome: "Obra Beta 2" }
];

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// 05/12
const diaMes = (n) => `${dia(n).slice(8, 10)}/${dia(n).slice(5, 7)}`;

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere, salvar }) => {

    const gravados = () => pagina.evaluate(() => window.__gravados.filter(g => g.tabela === "agendamentos").map(g => g.dados));
    const formulario = () => pagina.evaluate(() => ({
        proposta: agProposta.value, ficha: agFichaLocacao.value, bid: agContratoBid.checked,
        dica: dicaMesmoContrato.hidden ? null : dicaMesmoContrato.innerText
    }));
    const contrato = (id) => pagina.evaluate((qual) => {
        const item = agendamentos.find(ag => ag.id === qual);
        return [item.proposta, item.fichaLocacao, item.contratoBid];
    }, id);
    // salva e espera as transferências seguintes
    const salvarTudo = async () => {
        const antes = (await gravados()).length;
        await salvar();
        await pagina.waitForTimeout(250);
        return { novos: (await gravados()).slice(antes), toast: await pagina.innerText("#toast") };
    };
    const abrir = async (id) => {
        await pagina.evaluate((qual) => abrirModalAgenda(qual), id);
        await pagina.waitForSelector(".modal-overlay.aberto");
    };

    // ---------- A: preencheu na entrega depois ----------
    await abrir(1);
    confere("na entrega, sem a dica do mesmo contrato", (await formulario()).dica === null);
    await pagina.fill("#agProposta", "714000");
    await pagina.fill("#agFichaLocacao", "4521");
    await pagina.check("#agContratoBid");
    let salvo = await salvarTudo();
    confere("salva a entrega e as duas transferências seguintes (a 2ª veio da 1ª) com a proposta, a ficha e o BID",
        salvo.novos.length === 3 && salvo.novos[0].proposta === "714000" &&
        igual(salvo.novos.slice(1), [
            { proposta: "714000", ficha_locacao: "4521", contrato_bid: true },
            { proposta: "714000", ficha_locacao: "4521", contrato_bid: true }
        ]), salvo.novos);
    confere("na agenda, as duas ficam com o contrato da entrega",
        igual([await contrato(2), await contrato(3)], [["714000", "4521", true], ["714000", "4521", true]]), [await contrato(2), await contrato(3)]);
    confere("a coleta e a transferência de outro cliente não mudam",
        igual([await contrato(4), await contrato(5)], [["", "", false], ["", "", false]]), [await contrato(4), await contrato(5)]);
    confere("o aviso diz para quais foi",
        salvo.toast === `Agendamento salvo; a proposta, a ficha de locação e o Contrato BID também foram para as 2 transferências entre obras (${diaMes(1)} e ${diaMes(4)}), o mesmo contrato`,
        salvo.toast);
    const zap = await pagina.evaluate(() => referenciaZap(agendamentos.find(ag => ag.id === 2)));
    confere("o Zap da transferência sai com a ficha do contrato BID", zap.endsWith(" - Ficha: 4521"), zap);
    await abrir(2);
    confere("a transferência com o contrato completo abre sem a dica", (await formulario()).dica === null);
    await pagina.evaluate(() => encerrarModalAgenda());

    // ---------- B: mudou na entrega ----------
    await abrir(6);
    await pagina.fill("#agProposta", "800101");
    await pagina.fill("#agFichaLocacao", "9876");
    salvo = await salvarTudo();
    confere("muda a proposta e a ficha que estavam iguais às de antes; a outra proposta, digitada na 2ª, fica",
        salvo.novos.length === 3 && igual(salvo.novos.slice(1), [{ proposta: "800101", ficha_locacao: "9876" }, { ficha_locacao: "9876" }]) &&
        igual([await contrato(7), await contrato(8)], [["800101", "9876", true], ["800999", "9876", true]]), [salvo.novos, await contrato(8)]);
    confere("o aviso de B", salvo.toast.endsWith(`; a proposta e a ficha de locação também foram para as 2 transferências entre obras (${diaMes(2)} e ${diaMes(3)}), o mesmo contrato`), salvo.toast);

    // ---------- C: a transferência de antes da ficha ----------
    // o 🏗️ dela: o que falta vem da entrega (passando pela transferência, que também não tem)
    await pagina.evaluate(() => criarTransferenciaDaObra(agendamentos.find(ag => ag.id === 10)));
    await pagina.waitForSelector(".modal-overlay.aberto");
    let form = await formulario();
    confere("🏗️ da transferência sem a proposta e a ficha: vêm as da entrega, com a dica",
        form.proposta === "720000" && form.ficha === "5555" && !form.bid &&
        form.dica === `📑 A proposta e a ficha de locação vieram da entrega de ${diaMes(-10)}, o mesmo contrato. Salve para gravar.`, form);
    await pagina.evaluate(() => encerrarModalAgenda());

    // abrir para editar: já vem com elas; salvando, ficam gravadas
    await abrir(10);
    form = await formulario();
    confere("abrir a transferência sem a proposta e a ficha: vêm as da entrega", form.proposta === "720000" && form.ficha === "5555" && form.dica?.includes("vieram da entrega"), form);
    await pagina.screenshot({ path: captura("agenda-transferencia-contrato.png") });
    salvo = await salvarTudo();
    confere("salvando, ficam gravadas", salvo.novos.length === 1 && salvo.novos[0].proposta === "720000" && salvo.novos[0].ficha_locacao === "5555" && salvo.toast === "Agendamento salvo", salvo);

    // criada à mão: ganha ao salvar
    await pagina.evaluate(() => abrirModalAgenda(null));
    await pagina.waitForSelector(".modal-overlay.aberto");
    await pagina.selectOption("#agTipo", "Transferência");
    await pagina.locator("#listaPlataformas .ag-plataforma-item").first().fill("WTE16R050");
    await pagina.fill("#agCliente", "Beta");
    await pagina.fill("#agData", dia(5));
    salvo = await salvarTudo();
    confere("a transferência criada à mão ganha a proposta e a ficha ao salvar",
        salvo.novos.length === 1 && salvo.novos[0].tipo === "Transferência" && salvo.novos[0].proposta === "720000" && salvo.novos[0].ficha_locacao === "5555" &&
        salvo.toast.endsWith(`; a proposta e a ficha de locação vieram da transferência entre obras de ${diaMes(1)}, o mesmo contrato`), salvo);

    // ---------- a ordem e quem conta ----------
    const ordem = await pagina.evaluate(() => [
        vemAntesNoContrato({ data: "2026-12-01", id: 9 }, { data: "2026-12-02", id: 1 }),
        vemAntesNoContrato({ data: "2026-12-02", id: 1 }, { data: "2026-12-02", id: 2 }),
        vemAntesNoContrato({ data: "2026-12-02", id: 2 }, { data: "", id: 1 }),
        vemAntesNoContrato({ data: "", id: 5 }, { data: "", id: null }),
        vemAntesNoContrato({ data: "", id: null }, { data: "", id: 5 }),
        vemAntesNoContrato({ data: "2026-12-02", id: 7 }, { data: "2026-12-02", id: "local-abc" })
    ]);
    confere("a ordem: pela data, sem data no fim e, no mesmo dia, o criado antes (o novo por último)",
        igual(ordem, [true, true, true, true, false, true]), ordem);
    // hoje: antes dela, só a entrega de C
    const cancelada = await pagina.evaluate((hoje) => {
        const transferencia = { id: null, tipo: TIPO_TRANSFERENCIA_OBRAS, data: hoje, plataforma: "WTE16R050", cliente: "beta" };
        const antes = anteriorNoContrato(transferencia)?.id;
        agendamentos.find(ag => ag.id === 9).status = "Cancelado";
        const semCancelada = anteriorNoContrato(transferencia);
        agendamentos.find(ag => ag.id === 9).status = "Confirmado";
        return [antes, semCancelada, contratoQueFalta({ ...transferencia, tipo: TIPO_COLETA })];
    }, dia(0));
    confere("o cliente sem diferença de maiúscula; o cancelado não conta; a coleta não segue o contrato", igual(cancelada, [9, null, null]), cancelada);
});
