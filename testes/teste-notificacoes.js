// O 🔔 das notificações na barra do menu (notificacoes.js), da página inicial à agenda. Conta só as
// abertas que valem (o agendamento ainda Concluído, fora da lixeira; tipo que esta versão não
// conhece também não), fica laranja com alguma, e o painel mostra cada uma (a 📦 entrega e a 📸
// coleta prontas para confirmar: a máquina, o cliente, quem concluiu e quando), da mais nova para a
// mais antiga; Esc e o toque fora fecham. ✉️ Abrir confirmação: fora da agenda, vai para
// agenda.html?confirmar=id&qual=..., que abre o email certo depois de carregar e limpa o endereço;
// na agenda, abre ali mesmo. Lê de novo no aviso de outra tela e no que a própria página manda;
// vazio, diz que não tem nenhuma. No celular fica do lado do ☰ Menu e o painel abre embaixo da barra;
// com a barra escondida, fica na faixa. A 💲 Tabela de fretes atualizada (a transportadora mudou a
// dela): quantos valores, quem e quando, o Ver as mudanças com cada valor de antes e de agora (aberto
// continua aberto ao ler de novo; a sem mudança não conta) e o ✓ Ciente (o banco tira; sem dar certo,
// avisa e ela fica). Antes do SQL (sem a tabela), nem aparece. Banco simulado: nada aqui toca o
// Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const base = { status: "Concluído", transportadora: "Trans A", horario: "08:00", frete: 300, frete_conta: "nossa", tarefas_adm: {} };

const AGENDAMENTOS = [
    { ...base, id: 1, tipo: "Entrega", data: dia(0), plataforma: "WAE18R001", cliente: "Construtora Alfa", destino_nome: "Obra Alfa", destino_endereco: "Rua X, 10, Brusque/SC" },
    { ...base, id: 2, tipo: "Coleta", data: dia(0), plataforma: "WTE14L039", cliente: "Obras Beta", origem_nome: "Obra Beta", origem_endereco: "Rua Y, 20, Gaspar/SC" }
];

// o agendamento como vem junto da notificação
const doBanco = (id, extra = {}) => ({ id, plataforma: `WAE18R00${id}`, cliente: `Cliente ${id}`, status: "Concluído", excluido_em: null, ...extra });

const pronta = (id, agendamento, qual, por, hora, extra = {}) => ({ id, tipo: "confirmacao_pronta", agendamento_id: agendamento.id,
    dados: { chave: qual === "coleta" ? "confirmacaoColeta" : "confirmacao", qual, por }, criada_em: `${dia(0)}T${hora}:00Z`, agendamento, ...extra });

// a 10 voltou para Em rota, a 9 foi para a lixeira, a 8 não tem mais o agendamento e a 7 é de um
// tipo que esta versão não conhece: nenhuma delas aparece nem conta
const NOTIFICACOES = [
    pronta(12, doBanco(2, { plataforma: "WTE14L039", cliente: "Obras Beta" }), "coleta", "Pedro Souza", "16:40"),
    pronta(11, doBanco(1, { plataforma: "WAE18R001", cliente: "Construtora Alfa" }), "entrega", "João Silva", "15:05"),
    pronta(10, doBanco(3, { status: "Em rota" }), "troca", "João Silva", "14:00"),
    pronta(9, doBanco(4, { excluido_em: `${dia(0)}T10:00:00Z` }), "entrega", "João Silva", "13:00"),
    { ...pronta(8, doBanco(5), "entrega", "João Silva", "12:00"), agendamento: null },
    { ...pronta(7, doBanco(1), "entrega", "", "11:00"), tipo: "tipo_de_depois" }
];

// a 💲 tabela de fretes que a transportadora mudou (valores inventados); a 21 ficou sem mudança
const fretes = (id, mudancas) => ({ id, tipo: "fretes_atualizados", agendamento_id: null, agendamento: null, criada_em: `${dia(0)}T17:30:00Z`,
    dados: { transportadora_id: 1, transportadora: "Trans A", por: "admin.trans@transportadora.test", mudancas } });
const NOTIFICACOES_FRETES = [
    fretes(20, [
        { modelo: "WAE14", cidade: "CIDADE ALFA", antes: "300", depois: "350" },
        { modelo: "WTE10", cidade: "CIDADE BETA", antes: null, depois: "NÃO CARREGA" }
    ]),
    fretes(21, []),
    NOTIFICACOES[0]
];

// (a CSP barra o waitForFunction: confere de tempo em tempo)
const esperar = async (pagina, teste, arg, tempo = 6000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

abrirPagina("index.html", {
    agendamentos: AGENDAMENTOS,
    notificacoes: NOTIFICACOES,
    // as que o banco devolve depois: o Administrativo marcou a da entrega / nenhuma aberta
    notificacoes_depois: [NOTIFICACOES[0]],
    notificacoes_nenhuma: [],
    notificacoes_fretes: NOTIFICACOES_FRETES
}, async ({ pagina, confere, erros }) => {

    const sino = () => pagina.evaluate(() => {
        const botao = document.querySelector(".topbar .sino-notificacoes");
        return botao && { visivel: !!botao.offsetParent, texto: botao.innerText.replace(/\s+/g, ""), laranja: botao.classList.contains("tem-notificacoes"),
            rotulo: botao.getAttribute("aria-label"), aberto: botao.getAttribute("aria-expanded") };
    });
    // (o painel é fixo na tela: não tem offsetParent)
    const painelAberto = () => pagina.evaluate(() => {
        const painel = document.querySelector("#painelNotificacoes");
        return !!painel && !painel.hidden && painel.getBoundingClientRect().width > 0;
    });
    const cartoes = () => pagina.$$eval("#painelNotificacoes .notificacao", lista => lista.map(cartao => ({
        id: cartao.dataset.id, titulo: cartao.querySelector(".titulo-notificacao").textContent,
        linhas: [...cartao.querySelectorAll(".linha-notificacao")].map(linha => linha.textContent), botao: cartao.querySelector(".acao-notificacao").textContent
    })));
    // a leitura das notificações passa a vir de outra tabela do banco simulado
    const bancoDevolve = (tabela) => pagina.evaluate((tabela) => {
        window.__fromDeVerdade = window.__fromDeVerdade || supabaseClient.from;
        supabaseClient.from = (nome) => window.__fromDeVerdade(nome === "notificacoes" ? tabela : nome);
    }, tabela);
    const avisoDeOutraTela = () => pagina.evaluate(() => window.__ouvintes.filter(o => o.canal === "agenda-mudancas").forEach(o => o.aviso()));

    // ---------- na página inicial ----------
    await esperar(pagina, () => !!document.querySelector(".sino-notificacoes")?.offsetParent);
    const noComeco = await sino();
    confere("o 🔔 aparece na barra com quantas valem (a que voltou de Concluído, a da lixeira, a sem agendamento e a de tipo desconhecido não contam)",
        noComeco?.visivel && noComeco.texto === "🔔2" && noComeco.laranja && noComeco.rotulo === "Notificações: 2 abertas" && noComeco.aberto === "false", noComeco);
    const lugar = await pagina.evaluate(() => {
        const sino = document.querySelector(".sino-notificacoes").getBoundingClientRect();
        const esconder = document.querySelector(".btn-esconder-barra").getBoundingClientRect();
        return { naLinhaDoEsconder: Math.abs(sino.top - esconder.top) < 6, depoisDele: sino.left > esconder.right, dentroDaBarra: sino.right <= 200 };
    });
    confere("no computador, no canto de cima da barra, na linha do « Esconder", Object.values(lugar).every(Boolean), lugar);

    await pagina.click(".sino-notificacoes");
    confere("tocar no 🔔 abre o painel", await painelAberto() && (await sino()).aberto === "true");
    const lista = await cartoes();
    confere("o painel: só as que valem, da mais nova para a mais antiga", JSON.stringify(lista.map(c => c.id)) === '["12","11"]', lista.map(c => c.id));
    confere("a da coleta: o título, a máquina e o cliente, quem concluiu e quando, e o ✉️",
        lista[0]?.titulo === "📸 Coleta pronta para ser confirmada" && lista[0].linhas[0] === "WTE14L039 · Obras Beta" &&
        /^✅ Concluído por Pedro Souza em \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/.test(lista[0].linhas[1]) && lista[0].botao === "✉️ Abrir confirmação", lista[0]);
    confere("a da entrega", lista[1]?.titulo === "📦 Entrega pronta para ser confirmada" && lista[1].linhas[0] === "WAE18R001 · Construtora Alfa" &&
        lista[1].linhas[1].startsWith("✅ Concluído por João Silva em "), lista[1]);
    await pagina.screenshot({ path: captura("notificacoes-painel.png") });

    await pagina.keyboard.press("Escape");
    const fechouEsc = !(await painelAberto());
    await pagina.click(".sino-notificacoes");
    await pagina.mouse.click(1200, 600);
    confere("Esc e o toque fora fecham o painel", fechouEsc && !(await painelAberto()) && (await sino()).aberto === "false");

    // ---------- ✉️ Abrir confirmação: fora da agenda, vai para ela ----------
    await pagina.click(".sino-notificacoes");
    await Promise.all([
        pagina.waitForURL(/agenda\.html/),
        pagina.click('#painelNotificacoes .notificacao[data-id="11"] .acao-notificacao')
    ]);
    const abriu = await esperar(pagina, () => !!document.querySelector("#modalConfirmacao.aberto"), undefined, 10000);
    const naAgenda = await pagina.evaluate(() => ({ titulo: document.getElementById("tituloConfirmacao")?.innerText, resumo: document.getElementById("resumoConfirmacao")?.innerText,
        endereco: location.pathname + location.search }));
    confere("✉️ fora da agenda: vai para a agenda, que abre o email de confirmação da entrega e limpa o endereço",
        abriu && naAgenda.titulo === "📦 Email de confirmação de entrega" && naAgenda.resumo.includes("WAE18R001") && naAgenda.endereco === "/agenda.html", naAgenda);

    // ---------- na agenda: abre ali mesmo ----------
    await pagina.click("#modalConfirmacao .btn-fechar");
    await esperar(pagina, () => !!document.querySelector(".sino-notificacoes")?.offsetParent);
    await pagina.evaluate(() => { window.__mesmaPagina = true; });
    await pagina.click(".sino-notificacoes");
    await pagina.click('#painelNotificacoes .notificacao[data-id="12"] .acao-notificacao');
    const coleta = await pagina.evaluate(() => ({ mesma: window.__mesmaPagina === true, aberta: !!document.querySelector("#modalConfirmacao.aberto"),
        titulo: document.getElementById("tituloConfirmacao").innerText }));
    confere("✉️ na agenda: abre o email da coleta ali mesmo e fecha o painel", coleta.mesma && coleta.aberta && coleta.titulo === "📸 Email de confirmação de coleta" && !(await painelAberto()), coleta);
    await pagina.click("#modalConfirmacao .btn-fechar");
    await pagina.evaluate(() => abrirConfirmacaoPorId(999, "entrega"));
    confere("o agendamento fora dos dias carregados: avisa, sem abrir", (await pagina.innerText("#toast")).includes("não está nos dias que a agenda carregou") &&
        !(await pagina.isVisible("#modalConfirmacao.aberto")));

    // ---------- lê de novo ----------
    await bancoDevolve("notificacoes_depois");
    await avisoDeOutraTela();
    confere("o aviso de outra tela (o Administrativo marcou a confirmação da entrega): o 🔔 conta de novo",
        await esperar(pagina, () => document.querySelector(".sino-notificacoes").innerText.replace(/\s+/g, "") === "🔔1"), await sino());
    const leituras = () => pagina.evaluate(() => (window.__consultas || []).filter(c => c.tabela === "notificacoes_nenhuma").length);
    await bancoDevolve("notificacoes_nenhuma");
    await pagina.evaluate(() => avisarAgendaMudou());
    const leuDaqui = await esperar(pagina, () => (window.__consultas || []).some(c => c.tabela === "notificacoes_nenhuma"));
    confere("o aviso que a própria página manda também (o Supabase não devolve a quem mandou)", leuDaqui, await leituras());
    await esperar(pagina, () => !document.querySelector(".sino-notificacoes").classList.contains("tem-notificacoes"));
    await pagina.click(".sino-notificacoes");
    const vazio = { sino: await sino(), texto: await pagina.innerText("#painelNotificacoes .lista-notificacoes") };
    confere("nenhuma aberta: o 🔔 sem a conta, sem o laranja, e o painel diz", vazio.sino.texto === "🔔" && !vazio.sino.laranja &&
        vazio.sino.rotulo === "Notificações: nenhuma agora" && vazio.texto === "Nenhuma notificação agora ✅", vazio);
    await pagina.keyboard.press("Escape");

    // ---------- a barra escondida e o celular ----------
    await bancoDevolve("notificacoes");
    await avisoDeOutraTela();
    await esperar(pagina, () => document.querySelector(".sino-notificacoes").innerText.replace(/\s+/g, "") === "🔔2");
    await pagina.click(".btn-esconder-barra");
    const naFaixa = await pagina.evaluate(() => {
        const caixa = document.querySelector(".sino-notificacoes").getBoundingClientRect();
        return { visivel: !!document.querySelector(".sino-notificacoes").offsetParent, dentro: caixa.left >= 0 && caixa.right <= 44 };
    });
    confere("com a barra escondida, o 🔔 fica na faixa", naFaixa.visivel && naFaixa.dentro, naFaixa);
    await pagina.click(".btn-esconder-barra");

    await pagina.setViewportSize({ width: 390, height: 800 });
    const posicaoCelular = () => {
        const sino = document.querySelector(".sino-notificacoes").getBoundingClientRect();
        const menu = document.querySelector(".btn-menu-celular").getBoundingClientRect();
        return { visivel: !!document.querySelector(".sino-notificacoes").offsetParent, aoLado: Math.abs(sino.top - menu.top) < 6 && sino.left > menu.right };
    };
    // a barra que voltou anda com transição: espera ela parar (com vários navegadores juntos, 100 ms não bastavam)
    const fimCelular = Date.now() + 3000;
    let celular = await pagina.evaluate(posicaoCelular);
    while(!celular.aoLado && Date.now() < fimCelular){
        await pagina.waitForTimeout(50);
        celular = await pagina.evaluate(posicaoCelular);
    }
    confere("no celular, do lado do ☰ Menu (com o menu fechado)", celular.visivel && celular.aoLado, celular);
    await pagina.click(".sino-notificacoes");
    const painelCelular = await pagina.evaluate(() => {
        const painel = document.getElementById("painelNotificacoes").getBoundingClientRect();
        const barra = document.querySelector(".topbar").getBoundingClientRect();
        return { embaixo: painel.top >= barra.bottom - 1, largura: Math.round(painel.width) };
    });
    confere("no celular, o painel abre embaixo da barra, na largura da tela", painelCelular.embaixo && painelCelular.largura === 390, painelCelular);
    await pagina.screenshot({ path: captura("notificacoes-celular.png") });
    await pagina.keyboard.press("Escape");
    await pagina.setViewportSize({ width: 1500, height: 1000 });

    // ---------- 💲 a tabela de fretes que a transportadora mudou (o banco só manda para o admin) ----------
    await bancoDevolve("notificacoes_fretes");
    await pagina.click(".sino-notificacoes");
    await esperar(pagina, () => !!document.querySelector('#painelNotificacoes .notificacao[data-id="20"]'));
    const comFretes = await cartoes();
    confere("💲 tabela de fretes: a transportadora, quantos valores, quem e quando, e o ✓ Ciente (a sem mudança não conta)",
        JSON.stringify(comFretes.map(c => c.id)) === '["20","12"]' && comFretes[0].titulo === "💲 Tabela de fretes atualizada" &&
        comFretes[0].linhas[0] === "Trans A · 2 valores mudaram" && /^✏️ Por admin\.trans em \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/.test(comFretes[0].linhas[1]) &&
        comFretes[0].botao === "✓ Ciente" && (await sino()).texto === "🔔2", comFretes);
    const ver = () => pagina.evaluate(() => {
        const caixa = document.querySelector('#painelNotificacoes .notificacao[data-id="20"] details');
        return caixa && { resumo: caixa.querySelector("summary").textContent, itens: [...caixa.querySelectorAll("li")].map(item => item.textContent), aberto: caixa.open };
    });
    confere("a confirmação pronta não tem o Ver", !(await pagina.$('#painelNotificacoes .notificacao[data-id="12"] details')));
    await pagina.click('#painelNotificacoes .notificacao[data-id="20"] summary');
    const aberto = await ver();
    confere("o Ver as mudanças: cada valor de antes e de agora (sem valor e NÃO CARREGA escritos)", aberto?.resumo === "Ver as 2 mudanças" && aberto.aberto &&
        JSON.stringify(aberto.itens) === JSON.stringify(["WAE14 · CIDADE ALFA: R$ 300 → R$ 350", "WTE10 · CIDADE BETA: sem valor → NÃO CARREGA"]) && await painelAberto(), aberto);
    await pagina.screenshot({ path: captura("notificacoes-fretes.png") });
    await pagina.evaluate(() => { document.querySelector('#painelNotificacoes .notificacao[data-id="20"]').dataset.velho = "1"; });
    await avisoDeOutraTela();
    await esperar(pagina, () => !document.querySelector('#painelNotificacoes .notificacao[data-id="20"]')?.dataset.velho);
    confere("lida de novo, o Ver aberto continua aberto", (await ver())?.aberto === true, await ver());

    const cientes = () => pagina.evaluate(() => (window.__rpcs || []).filter(([nome]) => nome === "resolver_notificacao_fretes").map(([, args]) => args));
    await pagina.evaluate(() => {
        window.__rpcFalso = supabaseClient.rpc;
        supabaseClient.rpc = async (nome, args) => {
            (window.__rpcs = window.__rpcs || []).push([nome, args]);
            return { data: null, error: { code: "42501", message: "Só o admin marca a tabela de fretes como vista" } };
        };
    });
    await pagina.click('#painelNotificacoes .notificacao[data-id="20"] .acao-notificacao');
    await esperar(pagina, () => document.getElementById("toast").innerText.includes("Não deu para marcar como visto"));
    confere("✓ Ciente sem dar certo: avisa e ela fica", (await pagina.innerText("#toast")).includes("Não deu para marcar como visto") &&
        (await cartoes()).some(c => c.id === "20") && (await sino()).texto === "🔔2", await pagina.innerText("#toast"));
    await pagina.evaluate(() => { supabaseClient.rpc = window.__rpcFalso; });
    await pagina.click('#painelNotificacoes .notificacao[data-id="20"] .acao-notificacao');
    await esperar(pagina, () => !document.querySelector('#painelNotificacoes .notificacao[data-id="20"]'));
    confere("✓ Ciente: o banco tira (para todos) e ela sai do painel e da conta, com o painel aberto",
        JSON.stringify((await cientes()).slice(-1)) === '[{"p_id":20}]' && (await sino()).texto === "🔔1" && await painelAberto(), [await cientes(), await sino()]);
    await pagina.keyboard.press("Escape");

    // ---------- antes do SQL: sem a tabela, nem aparece ----------
    const avisos = [];
    pagina.on("console", m => { if(m.type() === "warning") avisos.push(m.text()); });
    const semSql = await pagina.evaluate(async () => {
        supabaseClient.from = (nome) => nome === "notificacoes"
            ? { select: () => ({ is: () => ({ order: () => ({ range: async () => ({ data: null, error: { code: "PGRST205", message: "Could not find the table 'public.notificacoes' in the schema cache" } }) }) }) }) }
            : window.__fromDeVerdade(nome);
        sinoNotificacoes.style.display = "none";
        await atualizarNotificacoes();
        return { escondido: sinoNotificacoes.style.display === "none" };
    });
    confere("antes do SQL (sem a tabela): o 🔔 não aparece e não avisa no console", semSql.escondido && !avisos.some(texto => texto.includes("[notificações]")), [semSql, avisos]);
    confere("a página segue sem erro", erros.length === 0, erros);

}, { esperar: ".topbar" });
