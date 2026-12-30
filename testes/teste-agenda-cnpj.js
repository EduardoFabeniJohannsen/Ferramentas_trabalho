// Agenda: o CNPJ do cliente para faturar (agenda-cnpj.js), junto dos e-mails do faturamento. A conta
// dos dígitos (o CNPJ de números e o novo, com letras; o CPF de quem não é empresa), a máscara ao
// sair do campo, o salvar (com a máscara; inválido, o aviso e nada gravado; vazio e sem ter tido
// antes, nem vai para o banco; apagado, vai vazio), o tipo que esconde o campo, o nome na troca de
// contrato (e o cliente de antes que sai dele), o ⚙️ Campos, os nomes no histórico e na fila sem
// internet e a coleta criada da entrega, que leva o CNPJ junto. Dados inventados (o CNPJ e o CPF
// são os de exemplo); banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const base = { status: "Confirmado", data: dia(1), horario: "08:00", transportadora: "Trans A", proposta: "100", periodo: "28 dias", frete: 350, frete_conta: "cliente" };

const linhas = [
    // a linha sem a coluna cnpj_faturamento (como antes do SQL)
    { ...base, id: 1, tipo: "Entrega", plataforma: "WAE18R001", cliente: "Construtora Ficticia", destino_endereco: "Rua X, 10, Brusque/SC", emails: "fin@ficticia.test" },
    // já com o CNPJ
    { ...base, id: 2, tipo: "Entrega", plataforma: "WAE18R002", cliente: "Mercado Inventado", destino_endereco: "Rua Y, 20, Itajaí/SC", cnpj_faturamento: "11.222.333/0001-81" }
];

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere, salvar, ultimoGravado, quantosGravados }) => {

    // ---------- a conta dos dígitos e a máscara ----------
    const contas = await pagina.evaluate(() => ({
        validos: ["11.222.333/0001-81", "11222333000181", "12.ABC.345/01DE-35", "12abc34501de35"].map(cnpjValido),
        invalidos: ["11.222.333/0001-82", "00.000.000/0000-00", "11.222.333/0001", "12.ABC.345/01DE-3A", "", "123.456.789-09"].map(cnpjValido),
        mascaras: ["11222333000181", "12abc34501de35", "12345678909", " 12.3 ", "11.222.333/0001-81"].map(formatarCnpjOuCpf),
        doCliente: [cnpjDoCliente([{ cnpjFaturamento: "" }, { cnpjFaturamento: " 11.222.333/0001-81 " }, { cnpjFaturamento: "12.ABC.345/01DE-35" }]), cnpjDoCliente([]), cnpjDoCliente(undefined)]
    }));
    confere("cnpjValido: o de números, o novo com letras (minúsculas também) e com ou sem a máscara", contas.validos.every(Boolean), contas.validos);
    confere("cnpjValido: dígito errado, todos iguais, curto, letra no dígito, vazio e o CPF não valem", contas.invalidos.every(valido => !valido), contas.invalidos);
    confere("a máscara do CNPJ (as letras em maiúsculas) e do CPF; outro tamanho fica como veio", JSON.stringify(contas.mascaras) === JSON.stringify([
        "11.222.333/0001-81", "12.ABC.345/01DE-35", "123.456.789-09", "12.3", "11.222.333/0001-81"
    ]), contas.mascaras);
    confere("cnpjDoCliente: o do agendamento mais recente que tem", JSON.stringify(contas.doCliente) === JSON.stringify(["11.222.333/0001-81", "", ""]), contas.doCliente);

    // ---------- o campo no formulário ----------
    await pagina.evaluate(() => abrirModalAgenda(1));
    confere("o campo junto dos e-mails do faturamento, vazio na linha sem a coluna", (await pagina.isVisible("#agCnpj")) && (await pagina.inputValue("#agCnpj")) === "" &&
        (await pagina.innerText("#rotuloCnpj")) === "CNPJ do cliente (faturamento)" &&
        await pagina.evaluate(() => document.getElementById("blocoCnpj").nextElementSibling?.id === "blocoEmails"));
    await pagina.fill("#agCnpj", "11222333000181");
    await pagina.press("#agCnpj", "Tab");
    confere("ao sair do campo, a máscara", (await pagina.inputValue("#agCnpj")) === "11.222.333/0001-81", await pagina.inputValue("#agCnpj"));
    await pagina.$eval("#blocoCnpj", bloco => bloco.scrollIntoView({ block: "center" }));
    await pagina.screenshot({ path: captura("agenda-cnpj.png") });
    await salvar();
    let gravado = await ultimoGravado();
    confere("salva o CNPJ com a máscara", gravado?.modo === "update" && gravado.dados.cnpj_faturamento === "11.222.333/0001-81", gravado?.dados);

    // inválido: o aviso e nada gravado
    const antes = await quantosGravados();
    await pagina.evaluate(() => abrirModalAgenda(1));
    await pagina.fill("#agCnpj", "11.222.333/0001-82");
    await salvar();
    confere("CNPJ inválido: o aviso diz o que fazer e nada é gravado", (await pagina.innerText("#toast")).includes("CNPJ do cliente inválido") &&
        (await quantosGravados()) === antes && (await pagina.isVisible("#agCnpj")), await pagina.innerText("#toast"));

    // o CPF de quem não é empresa, digitado sem a máscara
    await pagina.fill("#agCnpj", "12345678909");
    await salvar();
    gravado = await ultimoGravado();
    confere("o CPF de quem não é empresa vale, com a máscara do CPF", gravado?.dados.cnpj_faturamento === "123.456.789-09", gravado?.dados.cnpj_faturamento);

    // apagado: vai vazio (tinha antes)
    await pagina.evaluate(() => abrirModalAgenda(2));
    confere("abre com o CNPJ que tem", (await pagina.inputValue("#agCnpj")) === "11.222.333/0001-81");
    await pagina.fill("#agCnpj", "");
    await salvar();
    gravado = await ultimoGravado();
    confere("apagado: vai vazio", "cnpj_faturamento" in (gravado?.dados || {}) && gravado.dados.cnpj_faturamento === "", gravado?.dados);

    // novo, sem CNPJ: nem vai para o banco (salvar funciona antes do SQL da coluna)
    await pagina.evaluate(() => { encerrarModalAgenda(); removerRascunho("novo"); abrirModalAgenda(null); });
    await pagina.selectOption("#agTipo", "Coleta");
    await pagina.locator("#listaPlataformas .ag-plataforma-item").first().fill("WAE18R009");
    await pagina.fill("#agCliente", "Cliente Sem Cnpj");
    await salvar();
    gravado = await ultimoGravado();
    confere("novo sem CNPJ: a coluna nem vai", gravado?.modo === "insert" && !("cnpj_faturamento" in gravado.dados), gravado && Object.keys(gravado.dados));

    // o tipo que esconde o campo (entre unidades e manutenção terceirizada): não vale
    const escondido = await pagina.evaluate(() => {
        const novo = { tipo: "Manutenção terceirizada", cnpjFaturamento: "11.222.333/0001-81" };
        const tinha = { tipo: "Transferência entre unidades", cnpjFaturamento: "11.222.333/0001-81" };
        const erros = [conferirCnpjFaturamento(novo, null), conferirCnpjFaturamento(tinha, { cnpjFaturamento: "11.222.333/0001-81" })];
        return { erros, novo: "cnpjFaturamento" in novo, tinha: tinha.cnpjFaturamento };
    });
    confere("no tipo sem o campo: sem erro, não vai (e o que tinha vai vazio)", escondido.erros.join("") === "" && !escondido.novo && escondido.tinha === "", escondido);

    // ---------- a coleta criada da entrega e a troca de contrato ----------
    await pagina.evaluate(() => { agendamentos.find(item => item.id === 1).cnpjFaturamento = "12.ABC.345/01DE-35"; copiarEntregaParaColeta(agendamentos.find(item => item.id === 1)); });
    confere("a coleta criada da entrega leva o CNPJ dela", (await pagina.inputValue("#agCnpj")) === "12.ABC.345/01DE-35", await pagina.inputValue("#agCnpj"));
    await pagina.selectOption("#agTipo", "Troca de contrato");
    confere("virando troca de contrato: o nome diz o cliente novo e o CNPJ do cliente de antes sai", (await pagina.innerText("#rotuloCnpj")) === "CNPJ do cliente novo (faturamento)" &&
        (await pagina.inputValue("#agCnpj")) === "", [await pagina.innerText("#rotuloCnpj"), await pagina.inputValue("#agCnpj")]);
    await pagina.selectOption("#agTipo", "Coleta");
    confere("voltando a outro tipo: o CNPJ volta como era", (await pagina.innerText("#rotuloCnpj")) === "CNPJ do cliente (faturamento)" &&
        (await pagina.inputValue("#agCnpj")) === "12.ABC.345/01DE-35", await pagina.inputValue("#agCnpj"));
    await pagina.evaluate(() => { encerrarModalAgenda(); removerRascunho("novo"); });

    // ---------- os nomes ----------
    const nomes = await pagina.evaluate(() => ({
        item: itemDoFormulario("emails"),
        historico: nomeCampoHistorico("cnpj_faturamento"),
        fila: ROTULOS_CAMPOS_OFFLINE.cnpjFaturamento,
        fora: filhosForaDosItens()
    }));
    confere("⚙️ Campos: o CNPJ no item dos e-mails do faturamento", nomes.item.rotulo === "CNPJ e e-mails do cliente (faturamento)" && nomes.item.partes.includes("agCnpj") && nomes.fora.length === 0, nomes);
    confere("o nome no 📜 Histórico e no aviso da fila sem internet", nomes.historico === "CNPJ do cliente" && nomes.fila === "CNPJ do cliente", nomes);
});
