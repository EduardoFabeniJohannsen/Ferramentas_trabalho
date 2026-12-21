// Agenda: o 💳 da linha copia o pedido de card (Cliente, CRM, Ficha de Locação e Data do Frete, uma
// linha cada). Só com frete por nossa conta ou dividido; por conta do cliente o botão fica
// invisível. O que falta sai em branco e o aviso diz o quê (na manutenção terceirizada, sem
// proposta, o CRM e a ficha não fazem falta). Coleta com mais de um contrato: todos.
// Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia } = require("./apoio-agenda.js");

// a data como no pedido (2026-12-18 -> 18/12/2026)
const dataBR = (iso) => iso.split("-").reverse().join("/");

const base = { status: "Confirmado", horario: "08:00", transportadora: "Trans A", frete: 500, prazos_pagamento: [] };

const linhas = [
    { ...base, id: 1, tipo: "Entrega", data: dia(3), plataforma: "WAE18R001", cliente: "Construtora Alfa", proposta: "712804",
        ficha_locacao: "4521", frete_conta: "nossa" },
    // dividido, sem a proposta e com o contrato ainda não migrado
    { ...base, id: 2, tipo: "Entrega", data: dia(1), plataforma: "WAE18R002", cliente: "Beta Obras", proposta: "",
        ficha_locacao: "AGUARDANDO CSC", frete_conta: "dividido", frete_nossa: 200 },
    { ...base, id: 3, tipo: "Entrega", data: dia(1), plataforma: "WAE18R003", cliente: "Gama", proposta: "712900", frete_conta: "cliente" },
    // coleta de dois contratos
    { ...base, id: 4, tipo: "Coleta", data: dia(2), plataforma: "WAE18R004 + WTE14R005", cliente: "Construtora Alfa", proposta: "712805",
        ficha_locacao: "4600", frete_conta: "nossa",
        outros_contratos: [{ cliente: "Delta", proposta: "700002", periodo: "" }] },
    // manutenção terceirizada: sem proposta
    { ...base, id: 5, tipo: "Manutenção terceirizada", data: dia(3), plataforma: "WTE12R060", cliente: "Oficina Zeta", frete_conta: "nossa" }
];

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere, linhaDe }) => {

    await pagina.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", { value: { writeText: async (texto) => { window.__copiado = texto; } }, configurable: true });
    });

    // clica no 💳 da linha e devolve o texto copiado e o aviso
    const copiarCard = async (patrimonio) => {
        await pagina.evaluate(() => { window.__copiado = null; });
        await linhaDe(patrimonio).locator(".btn-card").click();
        await pagina.waitForFunction(() => window.__copiado !== null);
        return { texto: await pagina.evaluate(() => window.__copiado), aviso: await pagina.innerText("#toast") };
    };
    const visibilidade = (patrimonio) => linhaDe(patrimonio).locator(".btn-card").evaluate(b => getComputedStyle(b).visibility);

    // ---------- o botão ----------
    confere("💳 no frete por nossa conta e no dividido; por conta do cliente, invisível (para alinhar)",
        (await visibilidade("WAE18R001")) === "visible" && (await visibilidade("WAE18R002")) === "visible" && (await visibilidade("WAE18R003")) === "hidden",
        [await visibilidade("WAE18R001"), await visibilidade("WAE18R002"), await visibilidade("WAE18R003")]);
    confere("💳 depois do 🧾 faturamento", await linhaDe("WAE18R001").locator(".ag-botoes").evaluate(b => {
        const classes = [...b.children].map(botao => botao.className);
        return classes.indexOf("btn-card") === classes.indexOf("btn-faturamento") + 1;
    }));
    confere("no 🔘 Botões", await pagina.evaluate(() => BOTOES_LINHA.some(botao => botao.id === "card" && botao.rotulo.startsWith("💳"))));

    // ---------- o texto ----------
    let copiado = await copiarCard("WAE18R001");
    confere("pedido de card: cliente, CRM, ficha e data do frete", copiado.texto === "Cliente:Construtora Alfa\nCRM:712804\nFicha de Locação:4521\nData do Frete:" + dataBR(dia(3)), copiado.texto);
    confere("aviso de copiado", copiado.aviso === "Pedido de card copiado", copiado.aviso);

    copiado = await copiarCard("WAE18R002");
    confere("sem a proposta: o CRM em branco e o aviso diz que faltou; a ficha aguardando o CSC vai como está",
        copiado.texto.split("\n")[1] === "CRM:" && copiado.texto.split("\n")[2] === "Ficha de Locação:AGUARDANDO CSC" && copiado.aviso === "Pedido de card copiado, sem: CRM", copiado);

    copiado = await copiarCard("WAE18R004");
    confere("coleta de dois contratos: os clientes e as propostas de todos",
        copiado.texto.startsWith("Cliente:Construtora Alfa + Delta\nCRM:712805 / 700002\nFicha de Locação:4600\n"), copiado.texto);

    copiado = await copiarCard("WTE12R060");
    confere("manutenção terceirizada (sem proposta): o CRM e a ficha não fazem falta",
        copiado.texto.startsWith("Cliente:Oficina Zeta\nCRM:\nFicha de Locação:\n") && copiado.aviso === "Pedido de card copiado", copiado);

    const semData = await pagina.evaluate(() => textoPedidoCard({ tipo: TIPO_ENTREGA, cliente: "X", proposta: "1", fichaLocacao: "2", data: "" }));
    confere("sem data: a data em branco e no aviso", semData.texto.endsWith("Data do Frete:") && JSON.stringify(semData.faltam) === '["Data do Frete"]', semData);
});
