// A recarga ao vivo da agenda (agenda-tempo-real.js) com duas abas, duas pessoas, e o mesmo banco
// falso (testes/apoio-tempo-real.js): o que uma grava aparece para a outra, quem salvou não
// recarrega à toa, a recarga espera a pessoa terminar (formulário, lupa, coluna arrastada), mantém
// a rolagem e os filtros, junta avisos seguidos, espera a aba voltar, recarrega ao reconectar e não
// volta dado velho. O que cada recarga baixa fica no teste-agenda-sincronizar.js.
// Sem tempo fixo: o "não recarrega" lê o estado da recarga viva: tela ocupada = o timer do aviso
// deu lugar ao do "tenta de novo" (esperarAdiar).
const { abrirDuasAbas, linhasIniciais } = require("./apoio-tempo-real.js");

abrirDuasAbas("agenda.html", linhasIniciais(), async ({ ana, bia, confere, clientes, cargas, espera, estadoRecarga, esperarParada, esperarAdiar, recarregou, chega }) => {

    // ---------- novo ----------
    await ana.evaluate(() => abrirModalAgenda());
    await ana.locator(".ag-plataforma-item").first().fill("WAE18R010");
    await ana.fill("#agCliente", "Cliente Novo");
    await ana.selectOption("#agTipo", "Transferência");
    await ana.evaluate(() => salvarAgendamento());
    await chega("novo agendamento aparece para a outra pessoa", bia, "Cliente Novo");

    // ---------- status na lista ----------
    await ana.locator("tr.ag-item", { hasText: "Cliente Um" }).locator("select.tag-select").selectOption("Em rota");
    await bia.waitForFunction(() => agendamentos.find(a => a.id === 1).status === "Em rota", null, { timeout: 4000 }).then(() => confere("troca de status chega", true)).catch(() => confere("troca de status chega", false));

    // ---------- edição ----------
    await ana.evaluate(() => { encerrarModalAgenda(); abrirModalAgenda(2); });
    await ana.fill("#agCliente", "Cliente Dois Editado");
    await ana.evaluate(() => salvarAgendamento());
    await chega("edição chega", bia, "Cliente Dois Editado");

    // ---------- lixeira ----------
    await ana.evaluate(() => excluirAgendamento(3));
    await chega("exclusão some da outra pessoa", bia, "Cliente Três", false);

    // ---------- quem salvou não recarrega à toa ----------
    await esperarParada(ana);
    await esperarParada(bia);
    const cargasAnaAntes = await cargas(ana);
    await bia.evaluate(() => { encerrarModalAgenda(); abrirModalAgenda(2); });
    await bia.fill("#agObsEntrega", "x").catch(() => {});
    await bia.evaluate(() => salvarAgendamento());
    const cargasBia = await cargas(bia);
    // a outra recarrega ATRASO_RECARGA_VIVA_MS depois do aviso; quem salvou, se recebesse o
    // próprio aviso, estaria nesse tempo com a recarga marcada, andando ou feita
    const outraRecarregou = await recarregou(ana, cargasAnaAntes);
    const quemSalvou = await estadoRecarga(bia);
    confere("quem salvou não recarrega por causa do próprio aviso", quemSalvou.cargas === cargasBia && !quemSalvou.timer && !quemSalvou.andando, quemSalvou);
    confere("a outra recarrega", outraRecarregou);

    // ---------- formulário aberto não é interrompido ----------
    await esperarParada(bia);
    await bia.evaluate(() => { encerrarModalAgenda(); removerRascunho("novo"); abrirModalAgenda(); });
    await bia.fill("#agCliente", "Digitando sem salvar");
    const cargasForm = await cargas(bia);
    await ana.evaluate(() => { encerrarModalAgenda(); abrirModalAgenda(1); });
    await ana.fill("#agCliente", "Cliente Um Mudou");
    await ana.evaluate(() => salvarAgendamento());
    const adiouForm = await esperarAdiar(bia);
    confere("formulário aberto: não recarrega", adiouForm && (await cargas(bia)) === cargasForm, adiouForm);
    confere("formulário aberto: nada se perde", (await bia.inputValue("#agCliente")) === "Digitando sem salvar");
    await bia.evaluate(() => encerrarModalAgenda());
    await chega("ao fechar o formulário, atualiza", bia, "Cliente Um Mudou");

    // ---------- lupa aberta ----------
    await esperarParada(bia);
    await bia.evaluate(() => abrirEstoqueAgenda(agendamentos[0]));
    const cargasLupa = await cargas(bia);
    await ana.evaluate(() => { encerrarModalAgenda(); abrirModalAgenda(1); });
    await ana.fill("#agCliente", "Cliente Um De Novo");
    await ana.evaluate(() => salvarAgendamento());
    const adiouLupa = await esperarAdiar(bia);
    confere("lupa aberta: espera fechar", adiouLupa && (await cargas(bia)) === cargasLupa && await bia.isVisible("#modalEstoque"), adiouLupa);
    await bia.evaluate(() => fecharEstoqueAgenda());
    await chega("ao fechar a lupa, atualiza", bia, "Cliente Um De Novo");

    // ---------- arrastando coluna ----------
    await esperarParada(bia);
    await bia.evaluate(() => { colunaArrastada = "tipo"; });
    const cargasArrasto = await cargas(bia);
    await ana.evaluate(() => { encerrarModalAgenda(); abrirModalAgenda(1); });
    await ana.fill("#agCliente", "Cliente Arrasto");
    await ana.evaluate(() => salvarAgendamento());
    const adiouArrasto = await esperarAdiar(bia);
    confere("arrastando coluna: espera", adiouArrasto && (await cargas(bia)) === cargasArrasto, adiouArrasto);
    await bia.evaluate(() => { colunaArrastada = null; });
    await chega("soltou a coluna, atualiza", bia, "Cliente Arrasto");

    // ---------- rolagem ----------
    // 760: ainda a tabela (até 700px a agenda vira cartões e não rola para o lado)
    await bia.setViewportSize({ width: 760, height: 300 });
    await bia.evaluate(() => { $("listaAgenda").scrollLeft = 200; window.scrollTo(0, 150); });
    const rolagem = await bia.evaluate(() => [$("listaAgenda").scrollLeft, window.scrollY]);
    await ana.evaluate(() => { encerrarModalAgenda(); abrirModalAgenda(1); });
    await ana.fill("#agCliente", "Cliente Rolagem");
    await ana.evaluate(() => salvarAgendamento());
    await espera(bia, "Cliente Rolagem");
    const rolagemDepois = await bia.evaluate(() => [$("listaAgenda").scrollLeft, window.scrollY]);
    confere("mantém a rolagem", rolagem[0] > 0 && rolagem[0] === rolagemDepois[0] && rolagem[1] === rolagemDepois[1], [rolagem, rolagemDepois]);
    await bia.setViewportSize({ width: 1000, height: 600 });

    // ---------- filtros e pesquisa continuam ----------
    await bia.evaluate(() => { filtroTransportadora = "__sem__"; statusOcultos.add("Cancelado"); renderizarAgenda(); });
    await ana.evaluate(() => { encerrarModalAgenda(); abrirModalAgenda(1); });
    await ana.fill("#agCliente", "Cliente Filtro");
    await ana.evaluate(() => salvarAgendamento());
    await espera(bia, "Cliente Filtro");
    confere("filtros continuam ativos", await bia.evaluate(() => filtroTransportadora === "__sem__" && statusOcultos.has("Cancelado")));
    await bia.evaluate(() => { filtroTransportadora = ""; statusOcultos.clear(); renderizarAgenda(); });

    // ---------- salvar não mexe nos filtros de quem salvou ----------
    const statusAntes = await ana.evaluate(() => agendamentos.find(a => a.id === 1).status);
    await ana.evaluate(() => { encerrarModalAgenda(); statusOcultos.add("Concluído"); renderizarAgenda(); abrirModalAgenda(1); });
    await ana.selectOption("#agStatus", "Concluído");
    await ana.evaluate(() => salvarAgendamento());
    confere("salvar como Concluído não volta a mostrar os concluídos", await ana.evaluate(() => statusOcultos.has("Concluído")));
    confere("o salvo escondido sai da lista", !(await clientes(ana)).includes("Cliente Filtro"));
    const avisoEscondido = await ana.innerText("#toast");
    confere("o aviso diz por que ele não aparece", avisoEscondido.includes('status "Concluído" desmarcado'), avisoEscondido);
    await ana.evaluate(() => abrirModalAgenda(1));
    await ana.selectOption("#agStatus", statusAntes);
    await ana.evaluate(() => salvarAgendamento());
    await ana.evaluate(() => { statusOcultos.clear(); renderizarAgenda(); });
    await bia.waitForFunction((s) => agendamentos.find(a => a.id === 1).status === s, statusAntes, { timeout: 4000 }).catch(() => {});

    // ---------- vários avisos seguidos ----------
    await esperarParada(bia);
    const cargasRajada = await cargas(bia);
    await ana.evaluate(async () => { for(let i = 0; i < 5; i++){ await atualizarAgendamento(1, { obsEntrega: "r" + i }); } });
    await recarregou(bia, cargasRajada);
    await esperarParada(bia);
    const novasCargas = (await cargas(bia)) - cargasRajada;
    confere("5 avisos seguidos viram poucas recargas", novasCargas >= 1 && novasCargas <= 2, novasCargas);

    // ---------- aba escondida ----------
    await bia.evaluate(() => {
        window.__escondida = true;
        Object.defineProperty(document, "hidden", { configurable: true, get: () => window.__escondida });
    });
    const cargasAba = await cargas(bia);
    await ana.evaluate(() => { encerrarModalAgenda(); abrirModalAgenda(1); });
    await ana.fill("#agCliente", "Cliente Aba");
    await ana.evaluate(() => salvarAgendamento());
    // escondida: o aviso chega e só marca que falta recarregar
    const marcouPendente = await bia.waitForFunction(() => recargaAgenda.pendente === true, null, { timeout: 4000 }).then(() => true, () => false);
    confere("aba escondida não gasta recarga", marcouPendente && (await cargas(bia)) === cargasAba, marcouPendente);
    await bia.evaluate(() => { window.__escondida = false; document.dispatchEvent(new Event("visibilitychange")); });
    await chega("voltou para a aba, atualiza", bia, "Cliente Aba");

    // ---------- reconexão ----------
    await esperarParada(bia);
    const cargasRec = await cargas(bia);
    await bia.evaluate(() => window.__estadoCanal("SUBSCRIBED"));
    confere("reconectou: recarrega", await recarregou(bia, cargasRec));

    // ---------- gravar durante uma recarga ----------
    await bia.evaluate(() => { window.__atrasoCarga = 1500; });
    await bia.evaluate(() => recargaAgenda.executar());  // volta depois da demora abaixo
    confere("recarga em andamento terminou", true);

    await bia.evaluate(() => { window.__atrasoCarga = 1200; });
    const emAndamento = bia.evaluate(() => recargaAgenda.executar());
    await bia.waitForTimeout(100);
    await bia.evaluate(async () => {
        const salvo = await atualizarAgendamento(2, { cliente: "Gravado Durante" });
        Object.assign(agendamentos.find(a => a.id === 2), salvo);
    });
    await emAndamento;
    await chega("gravar no meio de uma recarga não volta dado velho", bia, "Gravado Durante");

    // ---------- falha ao avisar ----------
    await ana.evaluate(() => { window.__falhaEnvio = true; });
    await ana.evaluate(() => { encerrarModalAgenda(); abrirModalAgenda(1); });
    await ana.fill("#agCliente", "Cliente Sem Rede");
    await ana.evaluate(() => salvarAgendamento());
    const fechouAna = !(await ana.isVisible("#agCliente"));
    confere("aviso falhou: o salvamento segue normal", fechouAna && (await clientes(ana)).includes("Cliente Sem Rede"));
    await ana.evaluate(() => { window.__falhaEnvio = false; });
});
