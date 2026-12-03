// Agenda: tipo "Frete frustrado" (a máquina carregou, chegou no local e precisou voltar). A
// própria entrega vira frete frustrado (frete digitado = ida + volta) e a entrega nova é criada à
// parte (Duplicar já abre como Entrega). O faturamento da entrega fica guardado: nada de pergunta
// nem de apagar o PDF do pedido. Não reserva a máquina e não vai para a expedição.
// Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const linhas = [
    // entrega com faturamento e PDF do pedido de compra
    { id: 1, tipo: "Entrega", status: "Em rota", data: dia(0), horario: "08:00", plataforma: "WAE18R001", cliente: "Construtora Alfa", proposta: "712804", periodo: "28 dias",
        transportadora: "Trans A", destino_endereco: "Rua X, 10, Brusque/SC", frete: 350, frete_conta: "nossa",
        forma_pagamento: "Boleto", prazos_pagamento: [28], pedido_compra: true, pedido_numero: "PC-77",
        pedido_pdf_caminho: "1/pedido.pdf", pedido_pdf_nome: "pedido.pdf" }
];

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere, dialogos, ultimoGravado }) => {

    // ---------- o tipo ----------
    confere("Frete frustrado na lista de tipos do formulário", await pagina.evaluate(() => [...document.getElementById("agTipo").options].some(opcao => opcao.value === "Frete frustrado")));
    confere("não reserva a máquina (voltou para o pátio) e não vai para a expedição", await pagina.evaluate(() =>
        !agendamentoReservaMaquina({ tipo: "Frete frustrado", status: "Concluído", plataforma: "WAE18R001" }) &&
        !agendamentoReservaMaquina({ tipo: "Frete frustrado", status: "Confirmado", plataforma: "WAE18R001" }) &&
        !TIPOS_EXPEDICAO.includes("Frete frustrado")
    ));

    // ---------- a entrega vira frete frustrado ----------
    await pagina.evaluate(() => abrirModalAgenda(1));
    await pagina.selectOption("#agTipo", "Frete frustrado");
    confere("frete frustrado: o faturamento some do formulário", !(await pagina.isVisible(".etapa-faturamento")));
    await pagina.evaluate(() => { document.getElementById("agFrete").value = "700,00"; });
    await pagina.click("#btnSalvarAgenda");
    await pagina.waitForTimeout(200);
    const gravado = await ultimoGravado();
    confere("salva como frete frustrado, com o frete digitado (ida + volta)", gravado?.modo === "update" && gravado.dados.tipo === "Frete frustrado" && gravado.dados.frete === 700, gravado?.dados);
    confere("sem a pergunta de apagar o faturamento", dialogos.length === 0, dialogos);
    confere("o faturamento da entrega não vai no salvar (fica como está no banco)", gravado && ["forma_pagamento", "prazos_pagamento", "pedido_compra", "pedido_numero", "pedido_pdf_caminho", "pedido_pdf_nome"].every(coluna => !(coluna in gravado.dados)), gravado && Object.keys(gravado.dados));
    confere("o PDF do pedido não é apagado", (await pagina.evaluate(() => window.__removidos)).length === 0, await pagina.evaluate(() => window.__removidos));
    const item = await pagina.evaluate(() => { const ag = agendamentos.find(a => a.id === 1); return { tipo: ag.tipo, forma: ag.formaPagamento, pdf: ag.pedidoPdfCaminho }; });
    confere("na agenda continua com o faturamento guardado", item.tipo === "Frete frustrado" && item.forma === "Boleto" && item.pdf === "1/pedido.pdf", item);
    const tag = await pagina.$eval("tr.ag-item .tag[data-tipo]", t => [t.textContent, getComputedStyle(t).backgroundColor]);
    confere("na lista: a etiqueta Frete frustrado em vermelho", tag[0] === "Frete frustrado" && tag[1] === "rgb(185, 28, 28)", tag);
    await pagina.screenshot({ path: captura("agenda-frete-frustrado.png") });

    // ---------- duplicar: a entrega remarcada ----------
    await pagina.evaluate(() => duplicarAgendamento(agendamentos.find(a => a.id === 1)));
    const copia = await pagina.evaluate(() => ({
        tipo: document.getElementById("agTipo").value,
        frete: document.getElementById("agFrete").value,
        data: document.getElementById("agData").value,
        cliente: document.getElementById("agCliente").value,
        forma: document.getElementById("agFormaPagamento").value,
        aviso: document.getElementById("avisoRascunho").innerText
    }));
    confere("duplicar o frete frustrado abre a entrega remarcada: tipo Entrega, frete e data em branco", copia.tipo === "Entrega" && copia.frete === "" && copia.data === "" && copia.cliente === "Construtora Alfa", copia);
    confere("a forma de pagamento da entrega vai junto", copia.forma === "Boleto", copia.forma);
    confere("o aviso explica", copia.aviso.includes("Entrega remarcada") && copia.aviso.includes("informe o frete"), copia.aviso);

    // banco sem o SQL do tipo novo: o aviso diz o que fazer (sem citar outro tipo)
    const aviso = await pagina.evaluate(() => [
        mensagemErroSalvar({ code: "23514", message: 'new row for relation "agendamentos" violates check constraint "agendamentos_tipo_check"' }),
        mensagemErroSalvar({ code: "22P02", message: 'invalid input value for enum tipo_agendamento: "Frete frustrado"' })
    ]);
    confere("banco sem o tipo novo (regra ou enum): avisa para aplicar o SQL dos tipos", aviso.every(texto => texto.includes("ainda não aceita este tipo") && texto.includes("SQL mais recente dos tipos") && !texto.includes("transferência entre unidades")), aviso);

});
