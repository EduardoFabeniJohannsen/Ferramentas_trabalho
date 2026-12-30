// Agenda sem internet (agenda.html), a fila com a internet ruim: o servidor gravou mas a resposta
// se perdeu (não grava duas vezes, pelo id_local), o navegador que avisa que está sem rede (vai
// direto para a fila e sobe sozinho quando volta), o banco que recusa (fica na fila com o motivo, o
// aviso vermelho, o ⚠️ na linha e o descartar), o banco sem a coluna id_local (o SQL não aplicado:
// grava sem ela) e o Sair com a fila (pergunta; confirmado, apaga a fila e as cópias do aparelho).
// O resto da agenda sem internet fica no teste-agenda-offline. Servidor de verdade em 127.0.0.1 com
// o "Supabase" simulado nele (apoio-agenda-offline): nada aqui sai para a internet.
const { abrirAgendaOffline, banco, rede } = require("./apoio-agenda-offline.js");

abrirAgendaOffline(async ({ confere, contexto, pagina, endereco, dialogos, responder, esperar, aviso, avisoMostra, fila, filaVazia, subirFila, sincronizar }) => {

    // como o teste-agenda-offline deixava: o 2 com o status trocado (A confirmar, pela etiqueta sem
    // internet) e a página aberta com internet
    banco.agendamentos.find(l => l.id === 2).status = "A confirmar";
    await pagina.goto(endereco);
    await pagina.waitForSelector("tr.ag-item");
    let f;

    // ---------- 6. gravou, mas a resposta se perdeu: não grava duas vezes ----------
    banco.perderResposta = true;
    const salvo = await pagina.evaluate(async () => inserirAgendamento({ tipo: "Coleta", status: "Confirmado", plataforma: "WAE18R060", cliente: "Resposta Perdida" }));
    confere("sem resposta do servidor: vai para a fila", typeof salvo.id === "string" && salvo.pendenteOffline, salvo);
    banco.perderResposta = false;
    const tentativas = banco.chamadas.filter(c => c.acao === "insert" && c.valores.cliente === "Resposta Perdida").length;
    confere("e sobe sem duplicar (o id_local já estava no banco)", await sincronizar() && banco.agendamentos.filter(l => l.cliente === "Resposta Perdida").length === 1, banco.agendamentos.filter(l => l.cliente === "Resposta Perdida").length);
    const idsLocais = new Set(banco.chamadas.filter(c => c.acao === "insert" && c.valores.cliente === "Resposta Perdida").map(c => c.valores.id_local));
    confere("todas as tentativas foram com o mesmo id_local", tentativas >= 1 && idsLocais.size === 1, [tentativas, [...idsLocais]]);

    // ---------- 7. navegador avisa que está sem rede: vai direto para a fila ----------
    await contexto.setOffline(true);
    const chamadasOffline = banco.chamadas.length;
    await pagina.evaluate(async () => { const item = agendamentos.find(a => a.id === 2); Object.assign(item, await atualizarAgendamento(2, { status: "Confirmado" })); });
    confere("navegador offline: nem tenta o servidor", banco.chamadas.length === chamadasOffline && (await fila()).length === 1);
    await contexto.setOffline(false);
    confere("navegador online de novo: sobe sozinho", await filaVazia() && banco.agendamentos.find(l => l.id === 2).status === "Confirmado");

    // ---------- 8. o banco recusa (permissão): fica marcado, não trava o resto ----------
    banco.recusar = 3;
    rede.fora = true;
    await pagina.evaluate(async () => {
        for(const [id, dados] of [[3, { horario: "17:00" }], [2, { horario: "11:00" }]]){
            const item = agendamentos.find(a => a.id === id);
            Object.assign(item, await atualizarAgendamento(id, dados));
        }
    });
    rede.fora = false;
    await subirFila();
    f = await fila();
    confere("recusado pelo banco: fica na fila com o motivo; o outro sobe", f.length === 1 && f[0].id === 3 && f[0].erro.includes("Sem permissão") && banco.agendamentos.find(l => l.id === 2).horario === "11:00", f);
    confere("o aviso fica vermelho dizendo que não subiu", (await avisoMostra("1 não subiu")) && await pagina.evaluate(() => $("btnOffline").classList.contains("com-erro")), await aviso());
    await pagina.evaluate(() => renderizarAgenda());
    // a do que subiu perde o ⏳ na recarga logo depois: a recusada não é sempre a primeira marcada
    const marcasOffline = () => pagina.evaluate(() => [...document.querySelectorAll("tr.ag-offline .ag-offline-marca")].map(m => m.innerText));
    confere("a linha recusada mostra ⚠️", await esperar(() => [...document.querySelectorAll("tr.ag-offline .ag-offline-marca")].some(m => m.innerText.includes("não subiu"))), await marcasOffline());
    responder(false, true);
    dialogos.length = 0;
    await pagina.click("#btnOffline");
    await filaVazia();
    confere("tocar no aviso: mostra o motivo e deixa descartar", dialogos[0]?.includes("Sem permissão") && dialogos[1]?.includes("Descartar") && (await fila()).length === 0, dialogos);
    banco.recusar = null;

    // ---------- 9. banco sem a coluna id_local (SQL não aplicado): grava sem ela ----------
    banco.semIdLocal = true;
    const semColuna = await pagina.evaluate(async () => inserirAgendamento({ tipo: "Coleta", status: "Confirmado", plataforma: "WAE18R070", cliente: "Sem Coluna" }));
    const gravadoSemColuna = banco.agendamentos.find(l => l.cliente === "Sem Coluna");
    confere("sem a coluna id_local: grava do mesmo jeito (sem ela)", typeof semColuna.id === "number" && !!gravadoSemColuna && !("id_local" in gravadoSemColuna && gravadoSemColuna.id_local), gravadoSemColuna);
    banco.semIdLocal = false;

    // ---------- 10. Sair com alteração na fila ----------
    rede.fora = true;
    await pagina.evaluate(async () => { const item = agendamentos.find(a => a.id === 2); Object.assign(item, await atualizarAgendamento(2, { horario: "12:00" })); });
    responder(false);
    dialogos.length = 0;
    // os passos do Sair (fazerLogout, auth-guard.js; aqui ele é o falso): a pergunta da fila e a limpeza
    confere("Sair com alteração na fila: pergunta e, sem confirmar, não sai", (await pagina.evaluate(() => confirmarFilaAoSair(usuarioAgenda))) === false && dialogos[0]?.includes("ainda não subiram") && (await fila()).length === 1, dialogos);
    responder(true);
    // todas as cópias guardadas antes (as dos clientes e do cadastro só vêm com o formulário aberto com internet)
    const nomesCopias = ["agenda", "motoristas", "transportadoras", "clientes", "cadastro-clientes"];
    const copias = () => pagina.evaluate((nomes) => Promise.all(nomes.map(nome => lerCopiaOffline(nome).then(copia => !!copia))), nomesCopias);
    await pagina.evaluate((nomes) => Promise.all(nomes.map(nome => guardarCopiaOffline(nome, []))), nomesCopias);
    const antesDeSair = await copias();
    const saiu = await pagina.evaluate(async () => {
        const sai = await confirmarFilaAoSair(usuarioAgenda);
        if(sai) await limparAparelhoAoSair(usuarioAgenda);
        return sai;
    });
    const depoisDeSair = await copias();
    confere("confirmou: apaga a fila e as cópias deste aparelho (agenda, motoristas, transportadoras, clientes e cadastro)",
        saiu === true && (await fila()).length === 0 && antesDeSair.every(Boolean) && !depoisDeSair.some(Boolean), { antesDeSair, depoisDeSair });
    rede.fora = false;

});
