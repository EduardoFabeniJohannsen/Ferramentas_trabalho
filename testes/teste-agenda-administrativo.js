// Agenda: o 🗂️ Administrativo (agenda-administrativo*.js): o que o administrativo já fez em cada
// entrega (NF de remessa, checklist e confirmação de entrega) e em cada coleta (só a confirmação
// de coleta, com o ✉️ dela; o da troca técnica abre a confirmação de troca), na coluna tarefas_adm. Pendentes
// (até o próximo dia útil) e Todas, por dia; o checklist espera enquanto o contrato não migrou
// (ficha AGUARDANDO CSC) e o clique pede a ficha; a NF pede o número, que vai no email de
// confirmação; a concluída com a confirmação por marcar fica em destaque (✅ Pronta para confirmar);
// desmarcar pergunta; ✅ Tudo feito marca o dia; o formulário não manda a coluna;
// sem o SQL, avisa e não grava; o 📜 Histórico lê a coluna.
// Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const base = { status: "Confirmado", transportadora: "Trans A", horario: "08:00", frete: 300, frete_conta: "nossa",
    destino_endereco: "Rua X, 10, Brusque/SC", periodo: "28 dias", forma_pagamento: "Boleto", prazos_pagamento: [28] };

const NF_FEITA = { em: "2026-12-01T13:30:00.000Z", por: "ana@empresa.com", numero: "4521" };

const linhas = [
    // já saiu: a NF foi, o checklist espera a migração, falta a confirmação
    { ...base, id: 1, tipo: "Entrega", status: "Concluído", data: dia(-3), plataforma: "WAE18R001", cliente: "Construtora Alfa",
        proposta: "712804", ficha_locacao: "AGUARDANDO CSC", tarefas_adm: { nf: NF_FEITA } },
    // tudo feito: só aparece em Todas
    { ...base, id: 2, tipo: "Troca técnica", status: "Concluído", data: dia(-1), plataforma: "WTE12R060", plataforma_recolha: "WTE12R061",
        cliente: "Obras Beta", ficha_locacao: "4800",
        tarefas_adm: { nf: NF_FEITA, checklist: { em: NF_FEITA.em }, confirmacao: { em: NF_FEITA.em } } },
    // hoje, nada feito
    { ...base, id: 3, tipo: "Entrega", data: dia(0), plataforma: "WTE14R020", cliente: "Gama Engenharia", proposta: "713000", tarefas_adm: {} },
    // daqui a 10 dias: passa do próximo dia útil, só em Todas
    { ...base, id: 4, tipo: "Entrega", data: dia(10), plataforma: "WAD16R005", cliente: "Delta Obras", tarefas_adm: {} },
    // a coleta: só a confirmação de coleta
    { ...base, id: 5, tipo: "Coleta", data: dia(-2), plataforma: "WAE18R002", cliente: "Epsilon", tarefas_adm: {} },
    // fora do painel: cancelada e sem data
    { ...base, id: 6, tipo: "Entrega", status: "Cancelado", data: dia(-2), plataforma: "WAE18R003", cliente: "Zeta", tarefas_adm: {} },
    { ...base, id: 7, tipo: "Entrega", data: null, plataforma: "WAE18R004", cliente: "Eta", tarefas_adm: {} }
];

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere, dialogos, ultimoGravado, quantosGravados }) => {

    const ids = () => pagina.$$eval("#listaAdm .adm-item", itens => itens.map(item => Number(item.dataset.id)));
    const botao = (id, tarefa) => `#listaAdm .adm-item[data-id='${id}'] .adm-tarefa[data-tarefa='${tarefa}']`;
    const estado = (id, tarefa) => pagina.$eval(botao(id, tarefa), b => [b.textContent, b.className.replace("adm-tarefa ", "")]);
    const responder = (resposta) => pagina.evaluate((r) => { window.prompt = () => r; }, resposta);
    const esperar = () => pagina.waitForTimeout(250);
    const tarefasGravadas = async () => (await ultimoGravado())?.dados?.tarefas_adm;

    // ---------- abrir: Pendentes ----------
    await pagina.click("button[data-clique='abrirAdministrativo']");
    confere("o 🗂️ Administrativo abre", await pagina.isVisible("#modalAdministrativo.aberto"));
    confere("abre em Pendentes", await pagina.$eval("[data-clique='mostrarPendentesAdm'][data-arg='pendentes']", b => b.classList.contains("ativo")));
    confere("Pendentes: as que falta algo até o próximo dia útil, em ordem, com a coleta (nem a feita, nem a de daqui a 10 dias, nem cancelada ou sem data)",
        JSON.stringify(await ids()) === "[1,5,3]", await ids());
    const resumo = await pagina.innerText("#resumoAdm");
    confere("o resumo do que falta", resumo === "2 entregas e 1 coleta · faltam 🧾 1 NF · 📝 2 checklists (1 sem migrar) · 📦 2 confirmações · 📸 1 confirmação de coleta", resumo);
    const dica = await pagina.innerText("#dicaAdm");
    confere("a dica diz os tipos (do cadastro) e até quando vai Pendentes",
        dica.includes("Entrega, Troca técnica, Entrega/Coleta e Troca de contrato; Coleta só com a 📸 confirmação de coleta.") && dica.includes("Pendentes vai até"), dica);
    const tarefasDe = (id) => pagina.$$eval(`#listaAdm .adm-item[data-id='${id}'] .adm-tarefa`, bs => bs.map(b => b.dataset.tarefa));
    confere("a entrega tem as três tarefas, sem a da coleta", JSON.stringify(await tarefasDe(1)) === '["nf","checklist","confirmacao"]', await tarefasDe(1));
    confere("a coleta só tem a confirmação de coleta", JSON.stringify(await tarefasDe(5)) === '["confirmacaoColeta"]', await tarefasDe(5));
    confere("a da coleta: tracejado", JSON.stringify(await estado(5, "confirmacaoColeta")) === JSON.stringify(["📸 Confirmação", "adm-pendente"]), await estado(5, "confirmacaoColeta"));
    const contaDia = await pagina.innerText("#listaAdm .adm-dia:has(.adm-item[data-id='5']) .adm-dia-conta");
    confere("o dia conta a coleta", contaDia === "1 coleta", contaDia);
    confere("com a coluna no banco, sem aviso de SQL", (await pagina.innerText("#avisosAdm")) === "");

    confere("NF feita: verde, com o número", JSON.stringify(await estado(1, "nf")) === JSON.stringify(["✅ NF 4521", "adm-feita"]), await estado(1, "nf"));
    const tituloNf = await pagina.getAttribute(botao(1, "nf"), "title");
    confere("o título diz quem marcou e quando", tituloNf.includes("por ana@empresa.com em ") && tituloNf.includes("Clique para desmarcar"), tituloNf);
    confere("contrato não migrou: o checklist espera (amarelo)", JSON.stringify(await estado(1, "checklist")) === JSON.stringify(["⏳ Checklist: não migrou", "adm-aguardando"]), await estado(1, "checklist"));
    confere("o que falta: tracejado", JSON.stringify(await estado(3, "confirmacao")) === JSON.stringify(["📦 Confirmação", "adm-pendente"]), await estado(3, "confirmacao"));
    const detalhes = await pagina.innerText("#listaAdm .adm-item[data-id='1'] .adm-detalhes");
    confere("a entrega mostra máquina, proposta, ficha e status", detalhes === "WAE18R001 · Proposta 712804 · Ficha Aguardando CSC · 08:00 · Concluído", detalhes);
    const prontas = await pagina.$$eval("#listaAdm .adm-item.pronta", itens => itens.map(item =>
        [Number(item.dataset.id), item.querySelector(".adm-pronta")?.textContent, item.querySelector(".adm-email").classList.contains("pronta")]));
    confere("✅ Pronta para confirmar: a concluída com a confirmação por marcar, com o ✉️ em destaque (a de hoje, sem concluir, e a coleta, não)",
        JSON.stringify(prontas) === '[[1,"✅ Pronta para confirmar",true]]' && (await pagina.locator("#listaAdm .adm-pronta").count()) === 1, prontas);
    await pagina.screenshot({ path: captura("agenda-administrativo.png") });

    // ---------- marcar ----------
    const antes = await quantosGravados();
    await pagina.click(botao(3, "confirmacao"));
    await esperar();
    let gravado = await ultimoGravado();
    confere("marcar a confirmação grava só a coluna tarefas_adm", gravado?.modo === "update" && JSON.stringify(Object.keys(gravado.dados)) === '["tarefas_adm"]', gravado?.dados);
    confere("com quando e quem (o e-mail do login)", gravado?.dados.tarefas_adm.confirmacao?.por === "t@t" && !isNaN(Date.parse(gravado?.dados.tarefas_adm.confirmacao?.em)), gravado?.dados.tarefas_adm);
    confere("o botão fica verde", JSON.stringify(await estado(3, "confirmacao")) === JSON.stringify(["✅ Confirmação", "adm-feita"]), await estado(3, "confirmacao"));
    confere("avisa que marcou", (await pagina.innerText("#toast")).includes("Confirmação de entrega: feito"));

    await responder(null);
    await pagina.click(botao(3, "nf"));
    await esperar();
    confere("NF: cancelar a pergunta do número não marca", (await quantosGravados()) === antes + 1);

    await responder(" 9876 ");
    await pagina.click(botao(3, "nf"));
    await esperar();
    let tarefas = await tarefasGravadas();
    confere("NF com o número, e a confirmação marcada antes continua", tarefas?.nf?.numero === "9876" && !!tarefas?.confirmacao, tarefas);
    confere("o botão mostra o número", (await estado(3, "nf"))[0] === "✅ NF 9876");

    await pagina.click(botao(3, "nf"));
    await esperar();
    tarefas = await tarefasGravadas();
    confere("desmarcar pergunta antes", dialogos.some(texto => texto.startsWith("Desmarcar NF de remessa de Gama Engenharia?")), dialogos);
    confere("desmarcar tira só ela", !tarefas?.nf && !!tarefas?.confirmacao, tarefas);

    await pagina.evaluate(() => { window.__confirm = window.confirm; window.confirm = () => false; });
    await pagina.click(botao(3, "confirmacao"));
    await esperar();
    confere("desmarcar e responder Cancelar não grava", (await quantosGravados()) === antes + 3);
    await pagina.evaluate(() => { window.confirm = window.__confirm; });

    // ---------- a coleta: a confirmação de coleta ----------
    await pagina.click(botao(5, "confirmacaoColeta"));
    await esperar();
    gravado = await ultimoGravado();
    confere("marcar a confirmação de coleta grava só a coluna tarefas_adm, com quem",
        gravado?.modo === "update" && JSON.stringify(Object.keys(gravado.dados)) === '["tarefas_adm"]' && gravado.dados.tarefas_adm.confirmacaoColeta?.por === "t@t", gravado?.dados);
    confere("avisa que marcou a da coleta", (await pagina.innerText("#toast")).includes("Confirmação de coleta: feito"));
    confere("a coleta feita sai de Pendentes", JSON.stringify(await ids()) === "[1,3]", await ids());

    // ---------- o checklist que espera a migração ----------
    await responder("Ficha nº 5001");
    await pagina.click(botao(1, "checklist"));
    await esperar();
    gravado = await ultimoGravado();
    confere("checklist ⏳: o clique pede a ficha e grava ela (sem marcar o checklist)", gravado?.dados.ficha_locacao === "5001" && !("tarefas_adm" in gravado.dados), gravado?.dados);
    confere("com a ficha, o checklist fica liberado", JSON.stringify(await estado(1, "checklist")) === JSON.stringify(["📝 Checklist", "adm-pendente"]), await estado(1, "checklist"));
    confere("a coluna Ficha da agenda acompanha", await pagina.evaluate(() => agendamentos.find(item => item.id === 1).fichaLocacao === "5001"));

    // ---------- ✅ Tudo feito do dia ----------
    await pagina.click("#listaAdm .adm-dia:has(.adm-item[data-id='1']) .adm-dia-tudo");
    await esperar();
    tarefas = await tarefasGravadas();
    confere("Tudo feito pergunta antes", dialogos.some(texto => texto.startsWith("Marcar como feito tudo da entrega de ")), dialogos);
    confere("Tudo feito marca o que faltava e mantém a NF (com o número)", tarefas?.nf?.numero === "4521" && !!tarefas?.checklist && tarefas?.confirmacao?.por === "t@t", tarefas);
    confere("a entrega com tudo feito sai de Pendentes", JSON.stringify(await ids()) === "[3]", await ids());

    // ---------- Todas e a pesquisa ----------
    await pagina.click("[data-clique='mostrarPendentesAdm'][data-arg='todas']");
    confere("Todas: as feitas e as de depois também", JSON.stringify(await ids()) === "[1,5,2,3,4]", await ids());
    confere("com a confirmação marcada, sai o ✅ Pronta para confirmar (e a troca concluída com tudo feito nunca teve)",
        (await pagina.locator("#listaAdm .adm-item.pronta, #listaAdm .adm-pronta, #listaAdm .adm-email.pronta").count()) === 0);
    // o banco de mentira responde na hora: o login demora 300 ms, como a gravação de verdade
    await pagina.evaluate(() => {
        const sessao = supabaseClient.auth.getSession;
        window.__sessao = sessao;
        supabaseClient.auth.getSession = () => new Promise(ok => setTimeout(() => ok(sessao()), 300));
    });
    const antesDuplo = await quantosGravados();
    await pagina.dblclick(botao(4, "checklist"));
    await pagina.waitForTimeout(600);
    confere("clique duplo grava uma vez só", (await quantosGravados()) === antesDuplo + 1, (await quantosGravados()) - antesDuplo);
    confere("e fica marcado", (await estado(4, "checklist"))[1] === "adm-feita", await estado(4, "checklist"));
    await pagina.evaluate(() => { supabaseClient.auth.getSession = window.__sessao; });
    await pagina.fill("#buscaAdm", "beta");
    confere("pesquisa pelo cliente", JSON.stringify(await ids()) === "[2]", await ids());
    await pagina.fill("#buscaAdm", "4521");
    confere("pesquisa pelo nº da NF", JSON.stringify(await ids()) === "[1,2]", await ids());
    await pagina.fill("#buscaAdm", "");

    // ---------- o ✉️: o email de confirmação, já com a NF ----------
    await pagina.click("#listaAdm .adm-item[data-id='1'] .adm-email");
    confere("o ✉️ abre o email de confirmação de entrega com o nº da NF marcado", (await pagina.inputValue("#confirmacaoNf")) === "4521");
    const emCima = await pagina.evaluate(() => {
        const caixa = document.querySelector("#modalConfirmacao .modal-agenda").getBoundingClientRect();
        return !!document.elementFromPoint(caixa.left + caixa.width / 2, caixa.top + 20)?.closest("#modalConfirmacao");
    });
    confere("o email abre por cima do Administrativo", emCima);
    await pagina.evaluate(() => fecharConfirmacaoAgenda());
    await pagina.click("#listaAdm .adm-item[data-id='5'] .adm-email");
    const daColeta = await pagina.evaluate(() => [tipoConfirmacao, document.getElementById("blocoConfirmacaoNf").style.display]);
    confere("o ✉️ da coleta abre o email de confirmação de coleta (sem a NF)", JSON.stringify(daColeta) === '["coleta","none"]', daColeta);
    await pagina.evaluate(() => fecharConfirmacaoAgenda());
    const tituloTroca = await pagina.getAttribute("#listaAdm .adm-item[data-id='2'] .adm-email", "title");
    await pagina.click("#listaAdm .adm-item[data-id='2'] .adm-email");
    const daTroca = await pagina.evaluate(() => [tipoConfirmacao, document.getElementById("confirmacaoRecolha").value, document.getElementById("confirmacaoNf").value]);
    confere("o ✉️ da troca técnica abre o email de confirmação de troca (com a máquina que volta e a NF)", JSON.stringify(daTroca) === '["troca","WTE12R061","4521"]' &&
        tituloTroca.startsWith("Abrir o email de confirmação de troca"), [daTroca, tituloTroca]);
    await pagina.evaluate(() => fecharConfirmacaoAgenda());

    // ---------- a agenda muda (outra pessoa marcou): a janela acompanha ----------
    await pagina.click("[data-clique='mostrarPendentesAdm'][data-arg='pendentes']");
    await pagina.evaluate(() => {
        const item = agendamentos.find(ag => ag.id === 3);
        item.tarefasAdm = { nf: { em: "2026-12-01T10:00:00Z" }, checklist: { em: "2026-12-01T10:00:00Z" }, confirmacao: { em: "2026-12-01T10:00:00Z" } };
        renderizarAgenda();
    });
    confere("renderizarAgenda redesenha a janela aberta", (await pagina.innerText("#listaAdm")).includes("Nada pendente até"), await pagina.innerText("#listaAdm"));

    // ---------- o formulário não manda a coluna ----------
    await pagina.evaluate(() => fecharAdministrativo());
    await pagina.evaluate(() => abrirModalAgenda(4));
    await pagina.click("#btnSalvarAgenda");
    await esperar();
    gravado = await ultimoGravado();
    confere("salvar pelo formulário não manda tarefas_adm", gravado?.modo === "update" && gravado.dados.cliente === "Delta Obras" && !("tarefas_adm" in gravado.dados), gravado?.dados);

    // ---------- banco e 📜 Histórico ----------
    const banco = await pagina.evaluate(() => ({
        semColuna: "tarefasAdm" in doBanco({ id: 9, tipo: "Entrega" }),
        nula: JSON.stringify(doBanco({ id: 9, tarefas_adm: null }).tarefasAdm),
        semInventar: "tarefas_adm" in paraBanco({ cliente: "X", tarefasAdm: undefined })
    }));
    confere("banco sem a coluna: o agendamento fica sem ela; nula vira {}; não inventa uma vazia ao gravar", !banco.semColuna && banco.nula === "{}" && !banco.semInventar, banco);
    const historico = await pagina.evaluate(() => [
        nomeCampoHistorico("tarefas_adm"),
        valorHistorico("tarefas_adm", { nf: { numero: "4521" }, checklist: { em: "x" } }),
        valorHistorico("tarefas_adm", {}),
        valorHistorico("tarefas_adm", { confirmacaoColeta: { em: "x" } }),
        vazioHistorico({}),
        vazioHistorico([]),
        vazioHistorico(["a"])
    ]);
    confere("📜 Histórico: o nome e o valor da coluna", JSON.stringify(historico) === JSON.stringify(["Administrativo", "🧾 NF de remessa (nº 4521), 📝 Checklist", "(vazio)", "📸 Confirmação de coleta", true, true, false]), historico);
    const diasUteis = await pagina.evaluate(() => [
        ultimoDiaPendentesAdm(new Date(2026, 11, 9)),
        ultimoDiaPendentesAdm(new Date(2026, 11, 11)),
        ultimoDiaPendentesAdm(new Date(2026, 11, 12))
    ]);
    confere("Pendentes até o próximo dia útil (quarta -> quinta; sexta e sábado -> segunda)", JSON.stringify(diasUteis) === JSON.stringify(["2026-12-10", "2026-12-14", "2026-12-14"]), diasUteis);

    // ---------- sem o SQL da coluna ----------
    await pagina.evaluate(() => { agendamentos.forEach(item => delete item.tarefasAdm); abrirAdministrativo(); });
    confere("sem a coluna: avisa que falta o SQL", (await pagina.innerText("#avisosAdm")).includes("Falta rodar no Supabase o SQL do 🗂️ Administrativo"));
    const semSql = await quantosGravados();
    await pagina.click(botao(3, "confirmacao"));
    await esperar();
    confere("sem a coluna: marcar não grava e avisa", (await quantosGravados()) === semSql && (await pagina.innerText("#toast")).includes("Falta rodar no Supabase"));
});
