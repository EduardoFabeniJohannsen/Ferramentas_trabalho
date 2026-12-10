// Agenda: embaixo do Frete, o último frete usado para o local do cliente, com o "Usar". O do
// mesmo endereço; sem ele, o da mesma cidade (avisando que é outro endereço). Só viagens do pátio
// do mesmo jeito (simples ou com recolha), da mesma unidade e não canceladas; a mesma
// transportadora vem antes. A coleta criada pelo ↩️ da transferência entre obras (frete em
// branco) já abre com a dica. Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const norte = { destino_nome: "Obra Alfa Norte", destino_endereco: "Rua Y, 20, Gaspar/SC" };
const base = { horario: "08:00", status: "Concluído", cliente: "Construtora Alfa", proposta: "714000", frete_conta: "cliente", prazos_pagamento: [] };

const linhas = [
    // a obra Norte já recebeu duas entregas de Itajaí: a mais antiga pela Trans A, a outra pela Trans B
    { ...base, ...norte, id: 1, tipo: "Entrega", data: dia(-20), plataforma: "WTE16R010", transportadora: "Trans A", frete: 300 },
    { ...base, ...norte, id: 2, tipo: "Entrega", data: dia(-10), plataforma: "WTE16R011", transportadora: "Trans B", frete: 320 },
    // outra obra em Gaspar (de outro cliente)
    { ...base, id: 3, tipo: "Coleta", data: dia(-5), plataforma: "WTE12R020", cliente: "Beta Engenharia", transportadora: "Trans A",
        origem_nome: "Obra Beta", origem_endereco: "Rua Z, 5, Gaspar/SC", frete: 280 },
    // a transferência da obra Centro para a Norte: o ↩️ cria a coleta (o frete dela é de obra para obra)
    { ...base, ...norte, id: 4, tipo: "Transferência", status: "Confirmado", data: dia(0), plataforma: "WAE18R030", transportadora: "Trans A",
        origem_nome: "Obra Alfa Centro", origem_endereco: "Rua X, 10, Brusque/SC", contato: "Bia", frete: 200 },
    // não servem para uma coleta simples: troca técnica (leva e traz), saída de Joinville e cancelada
    { ...base, ...norte, id: 5, tipo: "Troca técnica", data: dia(-3), plataforma: "WTE12R050", plataforma_recolha: "WTE12R051", transportadora: "Trans A", frete: 500 },
    { ...base, ...norte, id: 6, tipo: "Entrega", data: dia(-2), plataforma: "WTE16R060", transportadora: "Trans A", origem_nome: "W Rental Joinville", frete: 900 },
    { ...base, ...norte, id: 7, tipo: "Entrega", status: "Cancelado", data: dia(-1), plataforma: "WTE16R070", transportadora: "Trans A", frete: 50 }
];

const transportadoras = [{ id: 1, nome: "Trans A" }, { id: 2, nome: "Trans B" }, { id: 3, nome: "Trans C" }];

// 2026-11-20 -> 20/11/2026
const br = (iso) => iso.split("-").reverse().join("/");

abrirPagina("agenda.html", { agendamentos: linhas, transportadoras }, async ({ pagina, confere, visivel, linhaDe }) => {

    const dica = async () => (await visivel("#sugestaoFreteLocal")) ? pagina.innerText("#sugestaoFreteLocal") : "";
    const esperar = () => pagina.waitForTimeout(150);

    // ---------- a coleta do ↩️ da transferência ----------
    await linhaDe("WAE18R030").locator(".btn-coleta").click();
    await pagina.waitForSelector(".modal-overlay.aberto");
    await esperar();
    confere("a coleta abre com o frete em branco", (await pagina.inputValue("#agFrete")) === "" && (await pagina.inputValue("#agOrigemEndereco")) === "Rua Y, 20, Gaspar/SC");
    let texto = await dica();
    confere("a dica traz o último frete da obra com a mesma transportadora (não o da transferência, o da troca, o de Joinville nem o cancelado)",
        texto.includes("Último frete para este local: R$ 300,00") && texto.includes(`Entrega em ${br(dia(-20))}, Trans A`) && !texto.includes("outra transportadora"), texto);
    await pagina.locator("#sugestaoFreteLocal").scrollIntoViewIfNeeded();
    await pagina.screenshot({ path: captura("agenda-frete-local.png") });

    await pagina.click("#sugestaoFreteLocal .btn-usar-frete");
    await esperar();
    confere("Usar põe o frete no campo e a dica some", (await pagina.inputValue("#agFrete")) === "300,00" && !(await visivel("#sugestaoFreteLocal")));
    confere("o Usar conta como mudança (rascunho)", await pagina.evaluate(() => formularioAlterado === true));

    await pagina.selectOption("#agTransportadora", "Trans B");
    await esperar();
    texto = await dica();
    confere("trocando a transportadora, a dica passa a ser a dela", texto.includes("R$ 320,00") && texto.includes(`Entrega em ${br(dia(-10))}, Trans B`), texto);

    await pagina.selectOption("#agTransportadora", "");
    await pagina.fill("#agFrete", "");
    await esperar();
    texto = await dica();
    confere("sem transportadora: o mais recente do local, sem falar em outra transportadora", texto.includes("R$ 320,00") && !texto.includes("outra transportadora"), texto);

    // ---------- agendamento novo: endereço que nunca foi usado ----------
    await pagina.evaluate(() => { fecharModalAgenda(); removerRascunho("novo"); });
    await esperar();
    await pagina.evaluate(() => abrirModalAgenda());
    await esperar();
    confere("formulário novo, sem local: sem dica", !(await visivel("#sugestaoFreteLocal")));
    await pagina.evaluate(() => mostrarEtapa("local", true));
    await pagina.fill("#agDestinoEndereco", "Rua Nova, 1, Gaspar/SC");
    await esperar();
    texto = await dica();
    confere("endereço novo: o último frete da mesma cidade, avisando que é outro endereço", texto.includes("Último frete em Gaspar/SC (outro endereço: Obra Beta): R$ 280,00") && texto.includes(`Coleta em ${br(dia(-5))}, Trans A`), texto);

    await pagina.selectOption("#agTransportadora", "Trans C");
    await esperar();
    texto = await dica();
    confere("transportadora que nunca foi lá: o último de qualquer uma, avisando que é de outra", texto.includes("R$ 280,00") && texto.includes("Trans A, outra transportadora"), texto);

    await pagina.selectOption("#agTipo", "Troca técnica");
    await pagina.fill("#agDestinoEndereco", "Rua Y, 20, Gaspar/SC");
    await esperar();
    texto = await dica();
    confere("troca técnica: só o frete das viagens que levam e trazem", texto.includes("R$ 500,00") && texto.includes("Troca técnica em"), texto);

    await pagina.selectOption("#agTipo", "Transferência");
    await esperar();
    confere("transferência entre obras (sem pátio): sem dica", !(await visivel("#sugestaoFreteLocal")));

    await pagina.selectOption("#agTipo", "Entrega");
    await pagina.fill("#agDestinoEndereco", "Rua Longe, 9, Chapecó/SC");
    await esperar();
    confere("cidade onde nunca foi: sem dica", !(await visivel("#sugestaoFreteLocal")));
});
