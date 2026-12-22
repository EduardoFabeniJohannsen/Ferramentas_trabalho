// Agenda: os campos Nº NF de remessa (entrega, troca técnica, entrega/coleta e troca de contrato),
// Nº NF de retorno (coleta, troca técnica, entrega/coleta e troca de contrato) e Início da cobrança
// (contrato novo; vazio = o dia da entrega). Antes do SQL, vazios nem vão para o banco. A NF de
// remessa é a mesma do 🗂️ Administrativo e vai no email de confirmação, que ganha o ⚠️ Sinalizar
// divergência (o dia e a hora da entrega e o dia em que a cobrança inicia); a renovação conta o
// vencimento pelo início da cobrança. Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia } = require("./apoio-agenda.js");

const base = { status: "Confirmado", horario: "09:30", transportadora: "Trans A", frete: 300, frete_conta: "cliente", prazos_pagamento: [] };

// "2026-12-10" -> "10/12"
const diaMes = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

const linhas = [
    // entregue um dia antes do pedido: a cobrança só começa no dia seguinte
    { ...base, id: 1, tipo: "Entrega", data: dia(-20), plataforma: "WAE18R001", cliente: "Construtora Alfa", proposta: "712804", periodo: "25 dias",
        destino_endereco: "Rua X, 10, Brusque/SC", nf_remessa: "88123", data_cobranca: dia(-19), tarefas_adm: {} },
    // a NF que o Administrativo marcou antes desta versão (só nas tarefas)
    { ...base, id: 2, tipo: "Entrega", data: dia(0), plataforma: "WTE14R020", cliente: "Beta Obras", proposta: "713000",
        destino_endereco: "Rua Y, 20, Itajaí/SC", tarefas_adm: { nf: { em: "2026-12-01T12:00:00Z", numero: "4521" } } },
    { ...base, id: 3, tipo: "Coleta", data: dia(0), plataforma: "WAE18R002", cliente: "Gama", origem_endereco: "Rua Z, 5, Gaspar/SC", nf_retorno: "99001" },
    { ...base, id: 4, tipo: "Entrega", data: dia(0), plataforma: "WTE12R030", cliente: "Delta", destino_endereco: "Rua W, 1, Itajaí/SC", tarefas_adm: {} }
];

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere, ultimoGravado, quantosGravados, salvar, linhaDe }) => {

    const mostrados = () => pagina.evaluate(() => ["blocoNfRemessa", "blocoNfRetorno", "blocoDataCobranca"]
        .filter(id => getComputedStyle(document.getElementById(id)).display !== "none")
        .map(id => id.replace("bloco", "")));

    // ---------- o formulário: cada campo nos tipos que têm ----------
    await pagina.evaluate(() => { removerRascunho("novo"); abrirModalAgenda(null); });
    const porTipo = {};
    for(const tipo of ["Entrega", "Coleta", "Troca técnica", "Entrega/Coleta", "Troca de contrato", "Transferência", "Manutenção terceirizada", "Transferência entre unidades"]){
        await pagina.selectOption("#agTipo", tipo);
        porTipo[tipo] = (await mostrados()).join(" ");
    }
    confere("NF de remessa, NF de retorno e início da cobrança, cada um nos tipos que têm", JSON.stringify(porTipo) === JSON.stringify({
        "Entrega": "NfRemessa DataCobranca", "Coleta": "NfRetorno", "Troca técnica": "NfRemessa NfRetorno",
        "Entrega/Coleta": "NfRemessa NfRetorno DataCobranca", "Troca de contrato": "NfRemessa NfRetorno DataCobranca",
        "Transferência": "", "Manutenção terceirizada": "", "Transferência entre unidades": ""
    }), porTipo);

    // ---------- salvar ----------
    await pagina.evaluate(() => { encerrarModalAgenda(); removerRascunho("novo"); abrirModalAgenda(2); });
    let antes = await quantosGravados();
    await pagina.fill("#agDataCobranca", await pagina.evaluate(() => somarDiasIso(document.getElementById("agData").value, -1)));
    await salvar();
    confere("início da cobrança antes da entrega: não salva e avisa", (await quantosGravados()) === antes && (await pagina.innerText("#toast")).includes("não pode ser antes da entrega"), await pagina.innerText("#toast"));

    await pagina.fill("#agDataCobranca", dia(1));
    await pagina.fill("#agNfRemessa", " 4521 ");
    await salvar();
    let gravado = await ultimoGravado();
    confere("salva a NF de remessa e o início da cobrança", gravado?.dados.nf_remessa === "4521" && gravado.dados.data_cobranca === dia(1), gravado?.dados);
    confere("fora dos tipos que têm e vazia (sem ter tido): a NF de retorno nem vai para o banco (funciona antes do SQL)", gravado && !("nf_retorno" in gravado.dados), gravado && Object.keys(gravado.dados));

    // entrega nova sem nada: nenhuma das três colunas vai
    await pagina.evaluate(() => { removerRascunho("novo"); duplicarAgendamento(agendamentos.find(a => a.id === 1)); });
    const duplicado = await pagina.evaluate(() => [document.getElementById("agNfRemessa").value, document.getElementById("agDataCobranca").value]);
    confere("📆 duplicar não copia a NF nem o início da cobrança", JSON.stringify(duplicado) === '["",""]', duplicado);
    await pagina.fill("#agData", dia(3));
    await salvar();
    gravado = await ultimoGravado();
    confere("vazias e sem ter tido: nenhuma das três vai para o banco", gravado?.modo === "insert" && !["nf_remessa", "nf_retorno", "data_cobranca"].some(coluna => coluna in gravado.dados), gravado && Object.keys(gravado.dados));

    // a mesma data da entrega fica como foi digitada (não diverge)
    const igual = await pagina.evaluate(() => {
        const dados = { tipo: TIPO_ENTREGA, data: "2026-12-10", dataCobranca: "2026-12-10", nfRemessa: "", nfRetorno: "x" };
        const erro = conferirNfCobranca(dados, { dataCobranca: "2026-12-11" });
        return { erro, dados, diverge: cobrancaDiferente(dados) };
    });
    confere("início da cobrança igual à entrega: fica salvo (sem divergir); NF de retorno fora do tipo: some", igual.erro === "" && igual.dados.dataCobranca === "2026-12-10" && !igual.diverge && !("nfRetorno" in igual.dados) && !("nfRemessa" in igual.dados), igual);

    // a entrega muda de dia e o início da cobrança fica como estava
    const remarcada = await pagina.evaluate(() => {
        const anterior = { data: "2026-12-11", dataCobranca: "2026-12-11" };
        const adiantada = { tipo: TIPO_ENTREGA, data: "2026-12-10", dataCobranca: "2026-12-11" };
        const erroAdiantada = conferirNfCobranca(adiantada, anterior);
        const adiada = { tipo: TIPO_ENTREGA, data: "2026-12-14", dataCobranca: "2026-12-11" };
        const erroAdiada = conferirNfCobranca(adiada, anterior);
        const digitada = { tipo: TIPO_ENTREGA, data: "2026-12-14", dataCobranca: "2026-12-12" };
        const erroDigitada = conferirNfCobranca(digitada, anterior);
        return { erroAdiantada, adiantada: adiantada.dataCobranca, diverge: cobrancaDiferente(adiantada), erroAdiada, adiada: adiada.dataCobranca, erroDigitada };
    });
    confere("entrega adiantada para a quinta: a cobrança continua na sexta e diverge", remarcada.erroAdiantada === "" && remarcada.adiantada === "2026-12-11" && remarcada.diverge, remarcada);
    confere("entrega adiada sem mexer na cobrança: a cobrança vai junto com a entrega", remarcada.erroAdiada === "" && remarcada.adiada === "2026-12-14", remarcada);
    confere("cobrança digitada antes da entrega: avisa", remarcada.erroDigitada.includes("não pode ser antes da entrega"), remarcada);

    // o campo fica na Demanda, embaixo das datas
    const posicao = await pagina.evaluate(() => {
        const bloco = document.getElementById("blocoDataCobranca");
        const carregamento = document.getElementById("blocoHorarioCarregamento");
        return { etapa: bloco.closest(".etapa")?.dataset.etapa, depoisDasDatas: !!(carregamento.compareDocumentPosition(bloco) & Node.DOCUMENT_POSITION_FOLLOWING), antesDaPlataforma: !!(bloco.compareDocumentPosition(document.getElementById("agPlataforma")) & Node.DOCUMENT_POSITION_FOLLOWING) };
    });
    confere("início da cobrança na Demanda, embaixo das datas e antes da plataforma", posicao.etapa === "demanda" && posicao.depoisDasDatas && posicao.antesDaPlataforma, posicao);

    // ---------- a tabela ----------
    const celulas = await pagina.evaluate(() => {
        const ocultas = [...COLUNAS_TRANSPORTADOR, ...COLUNAS_EXPEDICAO].filter(c => ["nf", "cobranca"].includes(c.id));
        // ligadas no 👁️ Colunas (ocultas não são desenhadas)
        colunasDoModo().filter(c => ["nf", "cobranca"].includes(c.id)).forEach(c => ligarColuna(c, true));
        const celula = (id, coluna) => criarCelulasAgenda(agendamentos.find(a => a.id === id)).find(td => td.dataset.coluna === coluna)?.innerText ?? "(sem)";
        return { nf1: celula(1, "nf"), nf3: celula(3, "nf"), cobranca1: celula(1, "cobranca"), cobranca3: celula(3, "cobranca"),
            ocultas: ocultas.length === 4 && ocultas.every(c => c.oculta) };
    });
    confere("colunas NF e Início da cobrança (ocultas de início)", celulas.nf1 === "Remessa 88123" && celulas.nf3 === "Retorno 99001" && celulas.cobranca1 === await pagina.evaluate((iso) => dataBR(iso), dia(-19)) && celulas.cobranca3 === "" && celulas.ocultas, celulas);

    // ---------- a NF de remessa é a mesma do 🗂️ Administrativo ----------
    confere("a NF que o Administrativo marcou antes (só nas tarefas) vale como a NF de remessa", await pagina.evaluate(() => nfRemessaDe({ tarefasAdm: { nf: { numero: "4521" } } }) === "4521" && nfRemessaDe({ nfRemessa: "1", tarefasAdm: { nf: { numero: "2" } } }) === "1"));
    await pagina.evaluate(() => {
        window.prompt = (texto, padrao) => { window.__padraoNf = padrao; return "88124"; };
    });
    await pagina.evaluate(() => clicarTarefaAdm(1, "nf"));
    await pagina.waitForTimeout(250);
    gravado = await ultimoGravado();
    confere("🗂️ marcar a NF: já vem com a do agendamento e o número novo vai no campo NF de remessa",
        await pagina.evaluate(() => window.__padraoNf) === "88123" && gravado?.dados.nf_remessa === "88124" && gravado.dados.tarefas_adm?.nf?.numero === "88124" && await pagina.evaluate(() => agendamentos.find(a => a.id === 1).nfRemessa) === "88124",
        gravado?.dados);

    // sem o SQL da coluna: marca só nas tarefas, como antes
    await pagina.evaluate(() => {
        window.__atualizar = atualizarNoBanco;
        atualizarNoBanco = async (id, dados) => {
            if("nfRemessa" in dados) throw new Error("Could not find the 'nf_remessa' column of 'agendamentos' in the schema cache");
            return window.__atualizar(id, dados);
        };
        window.prompt = () => "77001";
    });
    await pagina.evaluate(() => clicarTarefaAdm(4, "nf"));
    await pagina.waitForTimeout(250);
    gravado = await ultimoGravado();
    confere("sem o SQL da coluna: a NF é marcada só nas tarefas, sem erro", gravado?.dados.tarefas_adm?.nf?.numero === "77001" && !("nf_remessa" in gravado.dados), gravado?.dados);
    await pagina.evaluate(() => { atualizarNoBanco = window.__atualizar; });

    // ---------- ⚠️ Sinalizar divergência na confirmação de entrega ----------
    const janela = () => pagina.evaluate(() => ({
        nf: document.getElementById("confirmacaoNf").value,
        botao: getComputedStyle(document.getElementById("btnDivergencia")).display !== "none",
        ligada: document.getElementById("btnDivergencia").getAttribute("aria-pressed") === "true",
        campos: getComputedStyle(document.getElementById("camposDivergencia")).display !== "none",
        entrega: document.getElementById("divergenciaEntrega").value,
        horario: document.getElementById("divergenciaHorario").value,
        cobranca: document.getElementById("divergenciaCobranca").value,
        previa: document.getElementById("previaConfirmacao").innerText,
        html: document.getElementById("previaConfirmacao").innerHTML,
        alertas: document.getElementById("alertasConfirmacao").innerText
    }));
    await pagina.evaluate(() => { encerrarModalAgenda?.(); abrirConfirmacaoAgenda({ ...agendamentos.find(a => a.id === 1), data: "2026-12-10", dataCobranca: "2026-12-11" }, "entrega"); });
    let jan = await janela();
    confere("com o início da cobrança no agendamento: a divergência já vem ligada, com os dias e a hora", jan.nf === "88124" && jan.botao && jan.ligada && jan.campos && jan.entrega === "2026-12-10" && jan.horario === "09:30" && jan.cobranca === "2026-12-11", jan);
    confere("o email diz o dia e a hora da entrega e o dia em que a cobrança inicia (os dias em negrito)",
        jan.previa.includes("nota de remessa 88124 abaixo") && jan.previa.includes("Equipamento entregue no dia 10/12 às 09:30") && jan.previa.includes("Cobrança de locação inicia somente no dia 11/12") &&
        jan.html.includes("<b>10/12 às 09:30</b>") && jan.html.includes("<b>11/12</b>"), jan.previa);
    const texto = await pagina.evaluate(() => textoConfirmacao(camposConfirmacaoDaJanela()));
    confere("o texto copiado também", texto.endsWith("Equipamento entregue no dia 10/12 às 09:30\nCobrança de locação inicia somente no dia 11/12"), texto);

    await pagina.click("#btnDivergencia");
    jan = await janela();
    confere("desligar: o email sai sem a divergência", !jan.ligada && !jan.campos && !jan.previa.includes("Cobrança de locação"), jan.previa);

    // sem o início da cobrança: desligada; ligando, sugere o dia seguinte
    await pagina.evaluate(() => abrirConfirmacaoAgenda({ ...agendamentos.find(a => a.id === 2), data: "2026-12-10", horario: "CONFIRMAR", dataCobranca: "" }, "entrega"));
    jan = await janela();
    confere("sem o início da cobrança: a divergência vem desligada; a NF é a que o Administrativo marcou antes", !jan.ligada && !jan.campos && jan.nf === "4521", jan);
    await pagina.click("#btnDivergencia");
    jan = await janela();
    confere("ligando: a cobrança sugerida é o dia seguinte; sem horário de verdade, sai só o dia", jan.ligada && jan.cobranca === "2026-12-11" && jan.horario === "" && jan.html.includes("Equipamento entregue no dia <b>10/12</b></p>") && jan.html.includes("inicia somente no dia <b>11/12</b>"), jan);
    await pagina.fill("#divergenciaCobranca", "2026-12-10");
    await pagina.dispatchEvent("#divergenciaCobranca", "change");
    jan = await janela();
    confere("cobrança no mesmo dia da entrega: avisa", jan.alertas.includes("a cobrança precisa iniciar depois do dia da entrega"), jan.alertas);

    await pagina.evaluate(() => abrirConfirmacaoAgenda(agendamentos.find(a => a.id === 3), "coleta"));
    jan = await janela();
    confere("na confirmação de coleta não tem divergência", !jan.botao && !jan.campos && !jan.previa.includes("Cobrança de locação"), jan);
    await pagina.evaluate(() => fecharConfirmacaoAgenda());

    // ---------- renovação: o vencimento conta do início da cobrança ----------
    const renovacao = await pagina.evaluate(() => {
        const hoje = isoDoDiaRenovacao(new Date());
        const item = agendamentos.find(a => a.id === 1);
        const inicio = dataCobrancaDe(item);
        const vencimento = proximoVencimento(inicio, item.periodo, hoje);
        return { inicio, vencimento: vencimento.iso, origem: textoOrigemVencimento(inicio, item.periodo, vencimento, cobrancaDiferente(item)) };
    });
    confere("renovação: entregue há 20 dias e cobrado desde o dia seguinte, 25 dias: vence daqui a 5 (não 4)",
        renovacao.inicio === dia(-19) && renovacao.vencimento === dia(5) && renovacao.origem.startsWith(`1º vencimento: cobrança desde ${diaMes(dia(-19))}`), renovacao);
});
