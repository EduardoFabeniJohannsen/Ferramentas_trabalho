// A recarga ao vivo e a volta para a aba da agenda trazem só os agendamentos que mudaram
// (agenda-sincronizar.js), com duas abas, duas pessoas, e o mesmo banco falso
// (testes/apoio-tempo-real.js). O banco falso guarda cada leitura da agenda (o índice com o id e o
// updated_at, a leitura dos que mudaram, a carga inteira) e, depois das recargas, a lista tem de
// ser a mesma que a carga inteira traria (igualAoBanco). Também: a falha do índice e muitas
// mudanças carregam tudo, os que sumiram saem sem baixar nada, a leitura atrasada não desfaz a
// mais nova, o que foi para a lixeira entre as duas leituras sai e a 🗑️ Lixeira lista o excluído.
const { abrirDuasAbas, linhasIniciais } = require("./apoio-tempo-real.js");

abrirDuasAbas("agenda.html", linhasIniciais(), async ({ ana, bia, confere, chega, esperarParada, leituras, zerarLeituras, soEstes, igualAoBanco }) => {

    confere("a abertura carrega a agenda inteira", (await leituras(bia)).some(l => l.colunas === "*" && !l.ids));

    // ---------- novo ----------
    await ana.evaluate(() => abrirModalAgenda());
    await ana.locator(".ag-plataforma-item").first().fill("WAE18R010");
    await ana.fill("#agCliente", "Cliente Novo");
    await ana.selectOption("#agTipo", "Transferência");
    await ana.evaluate(() => salvarAgendamento());
    await chega("novo agendamento chega", bia, "Cliente Novo");
    await esperarParada(bia);
    const lidasNovo = await leituras(bia);
    confere("o novo vem sozinho: o índice e só ele, sem a agenda inteira", soEstes(lidasNovo, [4]), lidasNovo);

    // ---------- edição ----------
    await ana.evaluate(() => { encerrarModalAgenda(); abrirModalAgenda(2); });
    await ana.fill("#agCliente", "Cliente Dois Editado");
    await ana.evaluate(() => salvarAgendamento());
    await chega("edição chega", bia, "Cliente Dois Editado");
    await esperarParada(bia);
    const lidasEdicao = await leituras(bia);
    confere("a edição vem sozinha: só o agendamento editado", soEstes(lidasEdicao, [2]), lidasEdicao);

    // ---------- lixeira ----------
    await ana.evaluate(() => excluirAgendamento(3));
    await chega("exclusão some da outra pessoa", bia, "Cliente Três", false);
    await esperarParada(bia);
    const lidasLixeira = await leituras(bia);
    confere("a exclusão sai da lista sem baixar agendamento nenhum", soEstes(lidasLixeira, []), lidasLixeira);
    confere("depois das recargas ao vivo, a lista é a da carga inteira", await igualAoBanco(bia));
    // a 🗑️ Lixeira (de 1000 em 1000, banco.js) lista só o excluído
    const naLixeira = await ana.evaluate(async () => {
        await abrirLixeira();
        const lista = { ids: itensLixeira.map(item => item.id), linhas: document.querySelectorAll("#listaLixeira .item-lixeira").length };
        fecharLixeira();
        return lista;
    });
    confere("a lixeira lista só o excluído", JSON.stringify(naLixeira.ids) === "[3]" && naLixeira.linhas === 1, naLixeira);

    // ---------- voltou para a aba depois de 30 s (agenda-init.js) ----------
    await zerarLeituras(bia);
    await bia.evaluate(() => { ultimoCarregamento = 0; document.dispatchEvent(new Event("visibilitychange")); });
    const voltou = await bia.waitForFunction(() => ultimoCarregamento > 0, null, { timeout: 4000 }).then(() => true, () => false);
    const lidasVolta = await leituras(bia);
    confere("voltou para a aba depois de um tempo: confere só o que mudou (nada)", voltou && soEstes(lidasVolta, []), lidasVolta);

    // ---------- o índice falhou: carrega tudo ----------
    await esperarParada(bia);
    await bia.evaluate(() => { window.__leituras = []; window.__falhaIndice = true; });
    await ana.evaluate(() => { encerrarModalAgenda(); abrirModalAgenda(1); });
    await ana.fill("#agCliente", "Cliente Índice Falhou");
    await ana.evaluate(() => salvarAgendamento());
    await chega("o índice falhou: a mudança chega mesmo assim", bia, "Cliente Índice Falhou");
    await esperarParada(bia);
    const lidasFalha = await leituras(bia);
    confere("o índice falhou: carrega a agenda inteira", lidasFalha.some(l => l.colunas === "*" && !l.ids), lidasFalha);
    confere("o índice falhou: sem aviso de erro", await bia.evaluate(() => !erroAgenda));
    await bia.evaluate(() => { window.__falhaIndice = false; });

    // ---------- muitas mudanças de uma vez: a agenda inteira numa consulta ----------
    await esperarParada(bia);
    await bia.evaluate(() => {
        const db = lerDb();
        for(let i = 1; i <= LIMITE_LINHAS_SINCRONIZAR + 1; i++) db.push({ ...db[0], id: 1000 + i, cliente: "Lote " + i, updated_at: carimbo() });
        gravarDb(db);
        window.__leituras = [];
    });
    await bia.evaluate(() => recargaAgenda.executar());
    const lidasMuitas = await leituras(bia);
    confere("mais de LIMITE_LINHAS_SINCRONIZAR mudaram: carrega tudo, sem ler os ids aos poucos", lidasMuitas.some(l => l.colunas === "*" && !l.ids) && !lidasMuitas.some(l => l.ids), lidasMuitas.map(l => l.colunas));
    confere("muitas mudanças: a lista é a da carga inteira", await igualAoBanco(bia));
    await bia.evaluate(() => { gravarDb(lerDb().filter(l => l.id < 1000)); window.__leituras = []; });
    await bia.evaluate(() => recargaAgenda.executar());
    const lidasSumiram = await leituras(bia);
    confere("os que sumiram do banco saem da lista sem baixar nada", soEstes(lidasSumiram, []), lidasSumiram);
    confere("sumiram: a lista é a da carga inteira", await igualAoBanco(bia));

    // ---------- a leitura que chega atrasada não desfaz a mais nova ----------
    // o índice atrasado (__atrasoCarga) é de antes do agendamento novo no banco
    await esperarParada(bia);
    const novoNoBanco = (id) => bia.evaluate((n) => { const db = lerDb(); db.push({ ...db[0], id: n, cliente: "Atrasado " + n, updated_at: carimbo() }); gravarDb(db); }, id);
    await bia.evaluate(() => { window.__atrasoCarga = 600; window.__sincAtrasada = sincronizarAgenda(); });
    await novoNoBanco(50);
    await bia.evaluate(async () => { await carregarAgenda(); await window.__sincAtrasada; renderizarAgenda(); });
    confere("a sincronização que começou antes de uma carga inteira não desfaz a carga", await igualAoBanco(bia));
    await bia.evaluate(() => { window.__atrasoCarga = 600; window.__sincAtrasada = sincronizarAgenda(); });
    await novoNoBanco(51);
    await bia.evaluate(async () => { await sincronizarAgenda(); await window.__sincAtrasada; renderizarAgenda(); });
    confere("a sincronização mais antiga não desfaz a mais nova", await igualAoBanco(bia));

    // ---------- mudou e foi para a lixeira entre o índice e a leitura dos que mudaram ----------
    await esperarParada(bia);
    await bia.evaluate(() => {
        const db = lerDb();
        db.push({ ...db[0], id: 52, cliente: "Atrasado 52", updated_at: carimbo() });
        Object.assign(db.find(l => l.id === 4), { cliente: "Cliente Novo Mudou", updated_at: carimbo() });
        gravarDb(db);
        window.__aoLerIds = () => {
            const agora = lerDb();
            agora.filter(l => l.id === 4 || l.id === 52).forEach(l => { l.excluido_em = "2026-10-31T10:00:00Z"; });
            gravarDb(agora);
        };
    });
    const semErroLixeira = await bia.evaluate(() => recargaAgenda.executar().then(() => true, () => false));
    confere("mudou e foi para a lixeira entre as duas leituras: sai da lista", semErroLixeira && await igualAoBanco(bia), semErroLixeira);

    // ---------- sem updated_at (no banco não acontece: a coluna é obrigatória) ----------
    await esperarParada(bia);
    await bia.evaluate(() => { const db = lerDb(); db.push({ ...db[0], id: 60, cliente: "Sem Carimbo", updated_at: null }); gravarDb(db); window.__leituras = []; });
    await bia.evaluate(() => recargaAgenda.executar());
    await bia.evaluate(() => recargaAgenda.executar());
    const lidasSemCarimbo = await leituras(bia);
    confere("sem updated_at não dá para comparar: baixa toda vez", lidasSemCarimbo.filter(l => l.ids && l.ids.includes(60)).length === 2 && await igualAoBanco(bia), lidasSemCarimbo);
});
