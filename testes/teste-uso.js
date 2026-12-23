// Histórico de uso: a coleta (uso-registro.js, em toda página: tempo usando, botões clicados,
// envio a cada minuto e ao sair da aba, sem a função no banco para de mandar) e a seção do
// Admin (admin.html: por usuário, por página, botões, dia a dia, período, o nome no Online
// agora). O relógio do navegador é controlado pelo teste (minutos sem esperar). Banco
// simulado: nada aqui toca o Supabase de produção.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

const SUPABASE = "https://qhneylwmrzuesaloqetr.supabase.co";

// cada consulta guarda as chamadas; uso_site responde filtrando por usuario (eq) e
// aberta_em (gte), como o banco; o resto vem de window.__tabelas
const clienteFalso = `
window.__consultas = [];
window.__rpcs = [];
window.supabase = { createClient(){
    const consulta = (tabela) => {
        const chamadas = [];
        window.__consultas.push({ tabela, chamadas });
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok) => {
                    const falha = (window.__falhas || {})[tabela];
                    if(falha) return ok({ data: null, error: falha });
                    let linhas = (window.__tabelas || {})[tabela] || [];
                    chamadas.filter(c => c[0] === "eq").forEach(([, coluna, valor]) => { linhas = linhas.filter(l => l[coluna] === valor); });
                    chamadas.filter(c => c[0] === "gte").forEach(([, coluna, valor]) => { linhas = linhas.filter(l => Date.parse(l[coluna]) >= Date.parse(valor)); });
                    const faixa = chamadas.find(c => c[0] === "range");
                    return ok({ data: faixa ? linhas.slice(faixa[1], faixa[2] + 1) : linhas, error: null });
                };
                return (...argumentos) => { chamadas.push([nome, ...argumentos]); return q; };
            }
        });
        return q;
    };
    return {
        from: consulta,
        rpc: async (nome) => { window.__rpcs.push(nome); return { data: null, error: null }; },
        channel: () => ({ on(){ return this; }, subscribe(){ return this; }, track: async () => "ok", send: async () => "ok", presenceState: () => window.__online || {} }),
        auth: {
            getSession: async () => ({ data: { session: window.__semSessao ? null : { access_token: "tok-123", user: { id: "admin1", email: "chefe@t" } } } }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } })
        },
        functions: { invoke: async () => ({ data: null, error: null }) },
        storage: { from: () => ({}) }
    };
}};`;

const authFalso = (pagina) => `
function ehAdmin(){ return Promise.resolve(true); }
function temAcesso(){ return true; }
function temFilial(){ return true; }
function existeLoginSalvo(){ return true; }
function carregarPerfil(){ return Promise.resolve({}); }
function fazerLogout(){}
function recursoDaPagina(){ return "${pagina}"; }
function nomeArquivoAtual(){ return "${pagina}.html"; }`;

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

// ---------- dados do Admin (14/12/2026 é segunda; horário de São Paulo = UTC-3) ----------
const PERFIS = [
    { id: "ana", email: "ana@exemplo.com", acessos: ["agenda"], filiais: [], ativo: true },
    { id: "bia", email: "<b>bia</b>@exemplo.com", acessos: [], filiais: [], ativo: true },
    { id: "caio", email: "caio@exemplo.com", acessos: [], filiais: [], ativo: true },
    { id: "dani", email: "dani@exemplo.com", acessos: [], filiais: [], ativo: false }
];

const visita = (id, usuario, pagina, aberta, ate, segundos, cliques = [], aparelho = "") => ({
    id, usuario, email: PERFIS.find(p => p.id === usuario)?.email || "", pagina,
    aberta_em: aberta, atualizado_em: ate, segundos_ativo: segundos,
    cliques, total_cliques: cliques.reduce((t, c) => t + c.vezes, 0), aparelho
});

// do mais recente para o mais antigo, como o banco devolve
const USO = [
    visita("v5", "bia", "estoque", "2026-12-14T14:00:00Z", "2026-12-14T14:05:00Z", 240),
    visita("v2", "ana", "propostas", "2026-12-14T13:00:00Z", "2026-12-14T13:10:00Z", 600, [{ funcao: "copiarPropostaZap", rotulo: "Copiar Proposta Zap", vezes: 2 }]),
    visita("v1", "ana", "agenda", "2026-12-14T12:00:00Z", "2026-12-14T12:40:00Z", 1800, [
        { funcao: "abrirNovoAgendamento", rotulo: "➕ Novo", vezes: 3 },
        { funcao: "salvarAgendamento", rotulo: "Salvar", vezes: 3 }
    ], "💻 Computador: Windows (Chrome) · Itajaí/Santa Catarina"),
    visita("v3", "ana", "agenda", "2026-12-10T17:00:00Z", "2026-12-10T17:20:00Z", 900, [{ funcao: "abrirNovoAgendamento", rotulo: "➕ Novo", vezes: 1 }]),
    visita("v4", "ana", "agenda", "2026-11-20T12:00:00Z", "2026-11-20T12:05:00Z", 300)
];

let navegador = null;

(async () => {

    navegador = await chromium.launch({ channel: "chrome", headless: true });

    // opcoes: { tabelas, falhas, semSessao, respostaUso (status do registrar_uso_site), hora }
    const abrir = async (pagina, opcoes = {}) => {
        const contexto = await navegador.newContext({ viewport: { width: 1400, height: 900 }, timezoneId: "America/Sao_Paulo" });
        const envios = [];
        await contexto.route("**/*", (rota) => {
            const pedido = rota.request();
            const url = new URL(pedido.url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
            if(url.origin === SUPABASE && url.pathname === "/rest/v1/rpc/registrar_uso_site"){
                envios.push({ corpo: pedido.postDataJSON(), cabecalhos: pedido.headers() });
                const status = opcoes.respostaUso || 204;
                return rota.fulfill({ status, contentType: "application/json", body: status === 204 ? "" : JSON.stringify({ code: "PGRST202", message: "Função não existe" }) });
            }
            if(url.hostname !== "site.test") return rota.abort();
            if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso(pagina) });
            const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
            return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
        });
        await contexto.addInitScript((opcoes) => {
            window.__tabelas = opcoes.tabelas || {};
            window.__falhas = opcoes.falhas || {};
            window.__semSessao = !!opcoes.semSessao;
        }, opcoes);
        await contexto.clock.install({ time: new Date(opcoes.hora || "2026-12-14T15:00:00-03:00") });
        const pagina_ = await contexto.newPage();
        const erros = [];
        pagina_.on("pageerror", e => erros.push(e.message));
        pagina_.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED/.test(m.text())) erros.push(m.text()); });
        await pagina_.goto(`http://site.test/${pagina}.html`);
        return { contexto, pagina: pagina_, erros, envios };
    };

    // espera algo acontecer na página (o relógio dela está parado: espera de verdade aqui fora)
    const esperar = async (condicao) => {
        for(let vez = 0; vez < 60; vez++){
            if(await condicao()) return true;
            await new Promise(pronto => setTimeout(pronto, 50));
        }
        return false;
    };

    const ocultarAba = (pagina) => pagina.evaluate(() => {
        Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
        document.dispatchEvent(new Event("visibilitychange"));
    });

    // =====================================================================
    // COLETA (Análise de fretes)
    // =====================================================================
    {
        const { contexto, pagina, erros, envios } = await abrir("analise-fretes");
        await pagina.waitForSelector("#resumoFretes .cartao-resumo");
        // relógio parado 10 s depois de abrir
        await pagina.clock.pauseAt(new Date("2026-12-14T15:00:10-03:00"));

        await pagina.click('[data-arg="90"]');
        await pagina.click('[data-arg="90"]');
        await pagina.click('[data-arg="30"]');
        await pagina.selectOption("#analiseTipo", "Coleta");
        // digitar não conta (data-entrada); botão desligado também não
        await pagina.evaluate(() => { const b = document.querySelector('[data-arg="ano"]'); b.disabled = true; b.click(); });

        confere("antes de 1 minuto não manda nada", envios.length === 0, envios.length);
        await pagina.clock.runFor(60000);
        await esperar(() => envios.length >= 1);
        const primeiro = envios[0];
        const corpo = primeiro?.corpo || {};
        confere("manda 1 vez por minuto, pela função registrar_uso_site", envios.length === 1, envios.length);
        confere("vai o token do login, a chave do site e a do aparelho", primeiro?.cabecalhos.authorization === "Bearer tok-123" && /^eyJ/.test(primeiro?.cabecalhos.apikey || "") && /^[0-9a-f]{64}$/.test(primeiro?.cabecalhos["x-dispositivo"] || ""), primeiro?.cabecalhos);
        confere("a página, o id da página aberta (uuid) e quando abriu", corpo.p_pagina === "analise-fretes" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(corpo.p_id) && corpo.p_aberta_em?.startsWith("2026-12-14T18:00:0"), [corpo.p_pagina, corpo.p_id, corpo.p_aberta_em]);
        confere("o tempo usando até o envio (1 min depois de abrir, mexendo)", corpo.p_segundos_ativo >= 55 && corpo.p_segundos_ativo <= 65, corpo.p_segundos_ativo);
        confere("os botões: função, texto e vezes (o mesmo botão soma; o data-arg não vai; a caixa vai pelo título)", JSON.stringify(corpo.p_cliques) === JSON.stringify([
            { funcao: "escolherPeriodoAnalise", rotulo: "90 dias", vezes: 2 },
            { funcao: "escolherPeriodoAnalise", rotulo: "30 dias", vezes: 1 },
            { funcao: "desenharAnaliseFretes", rotulo: "Tipo de agendamento", vezes: 1 }
        ]), corpo.p_cliques);
        confere("o aparelho e a versão", /Computador/.test(corpo.p_aparelho) && corpo.p_versao === await pagina.evaluate(() => VERSAO_SISTEMA), [corpo.p_aparelho, corpo.p_versao]);

        // parado: depois de 2 min sem mexer o tempo para de contar
        await pagina.clock.runFor(10 * 60000);
        await esperar(() => false);
        const ultimo = envios[envios.length - 1].corpo;
        confere("parado não conta: o tempo para 2 min depois do último clique", ultimo.p_segundos_ativo >= 125 && ultimo.p_segundos_ativo <= 140, ultimo.p_segundos_ativo);
        const quantos = envios.length;
        await pagina.clock.runFor(5 * 60000);
        await esperar(() => false);
        confere("sem nada novo, não manda de novo", envios.length === quantos, [quantos, envios.length]);

        await pagina.click('[data-arg="mes"]');
        await ocultarAba(pagina);
        await esperar(() => envios.length > quantos);
        const saida_ = envios[envios.length - 1]?.corpo || {};
        confere("saindo da aba manda na hora, com o clique novo e o mesmo id", envios.length === quantos + 1 && saida_.p_id === corpo.p_id && saida_.p_cliques.some(c => c.rotulo === "Este mês" && c.vezes === 1), saida_.p_cliques);
        confere("coleta: sem erros e sem registrar erro", erros.length === 0 && !(await pagina.evaluate(() => window.__rpcs.includes("registrar_erro_site"))), erros);
        await contexto.close();
    }

    // ---------- antes do SQL: a função não existe ----------
    {
        const { contexto, pagina, erros, envios } = await abrir("analise-fretes", { respostaUso: 404 });
        await pagina.waitForSelector("#resumoFretes .cartao-resumo");
        await pagina.clock.pauseAt(new Date("2026-12-14T15:00:10-03:00"));
        await pagina.click('[data-arg="90"]');
        await pagina.clock.runFor(60000);
        await esperar(() => envios.length >= 1);
        await pagina.click('[data-arg="30"]');
        await pagina.clock.runFor(3 * 60000);
        await ocultarAba(pagina);
        await esperar(() => false);
        confere("sem a função no banco: tenta 1 vez e para (nesta página)", envios.length === 1, envios.length);
        confere("sem a função: a página segue sem erro e sem registrar erro", erros.length === 0 && !(await pagina.evaluate(() => window.__rpcs.includes("registrar_erro_site"))), erros);
        await contexto.close();
    }

    // ---------- sem login ----------
    {
        const { contexto, pagina, envios } = await abrir("analise-fretes", { semSessao: true });
        await pagina.waitForSelector("#resumoFretes .cartao-resumo");
        await pagina.clock.pauseAt(new Date("2026-12-14T15:00:10-03:00"));
        await pagina.click('[data-arg="90"]');
        await pagina.clock.runFor(2 * 60000);
        await ocultarAba(pagina);
        await esperar(() => false);
        confere("sem login não manda", envios.length === 0, envios.length);
        await contexto.close();
    }

    // =====================================================================
    // ADMIN
    // =====================================================================
    {
        const { contexto, pagina, erros } = await abrir("admin", { tabelas: { perfis: PERFIS, uso_site: USO } });
        const tabela = (id) => pagina.$$eval(`#${id} tr`, linhas => linhas.map(linha => [...linha.cells].map(celula => celula.innerText.trim())));
        const ultimaBusca = () => pagina.evaluate(() => window.__consultas.filter(c => c.tabela === "uso_site").pop().chamadas);
        const carregado = () => esperar(() => pagina.evaluate(() => !carregandoUso));
        await carregado();
        await pagina.click("#abasAdmin button[data-arg=uso]");

        let linhas = await tabela("corpoUsoUsuarios");
        confere("hoje: uma linha por usuário, mais tempo primeiro; quem não usou no fim (o desativado não aparece)", JSON.stringify(linhas) === JSON.stringify([
            ["ana@exemplo.com", "1", "40 min", "2", "8", "Agenda", "14/12/2026 10:10"],
            ["<b>bia</b>@exemplo.com", "1", "4 min", "1", "0", "Estoque", "14/12/2026 11:05"],
            ["caio@exemplo.com", "—", "sem uso no período", "—", "—", "—", "—"]
        ]), linhas);
        let busca = await ultimaBusca();
        const select = busca.find(c => c[0] === "select")[1];
        confere("todos os usuários: busca só as colunas leves (sem os botões), desde a meia-noite", !select.includes("cliques,") && !select.includes("aparelho") && JSON.stringify(busca.find(c => c[0] === "gte")) === JSON.stringify(["gte", "aberta_em", "2026-12-14T03:00:00.000Z"]), [select, busca.find(c => c[0] === "gte")]);
        confere("e-mail vira texto, não HTML", (await pagina.locator("#secaoUso b").count()) === 0);
        confere("a contagem de páginas abertas", (await pagina.innerText("#contagemUso")) === "3 páginas abertas", await pagina.innerText("#contagemUso"));

        await pagina.click('[data-clique="escolherPeriodoUso"][data-arg="7"]');
        await carregado();
        confere("7 dias: entra o uso de quinta", JSON.stringify((await tabela("corpoUsoUsuarios"))[0]) === JSON.stringify(["ana@exemplo.com", "2", "55 min", "3", "9", "Agenda", "14/12/2026 10:10"]) && await pagina.evaluate(() => document.querySelector('[data-arg="7"]').classList.contains("ativo") && !document.querySelector('[data-arg="hoje"]').classList.contains("ativo")), (await tabela("corpoUsoUsuarios"))[0]);
        await pagina.click('[data-clique="escolherPeriodoUso"][data-arg="30"]');
        await carregado();
        confere("30 dias: hora e minuto quando passa de 1 h", (await tabela("corpoUsoUsuarios"))[0][2] === "1 h 00 min" && (await tabela("corpoUsoUsuarios"))[0][1] === "3", (await tabela("corpoUsoUsuarios"))[0]);

        await pagina.click('#corpoUsoUsuarios button[data-arg="ana"]');
        await carregado();
        busca = await ultimaBusca();
        confere("clicar no nome: busca tudo só dela", JSON.stringify(busca.find(c => c[0] === "eq")) === JSON.stringify(["eq", "usuario", "ana"]) && busca.find(c => c[0] === "select")[1].includes("cliques") && (await pagina.inputValue("#filtroUsoUsuario")) === "ana", busca);
        confere("um usuário: a tabela de todos dá lugar ao detalhe", !(await pagina.isVisible("#usoTodos")) && await pagina.isVisible("#usoUsuario"));
        const resumo = await pagina.innerText("#resumoUsoUsuario");
        confere("resumo da pessoa", resumo === "ana@exemplo.com: 3 dias com uso · 1 h 00 min usando · 4 páginas abertas · 9 cliques · último uso 14/12/2026 10:10", resumo);
        linhas = await tabela("corpoUsoPaginas");
        confere("tempo por página: vezes, tempo, parte do tempo e cliques", JSON.stringify(linhas) === JSON.stringify([["Agenda", "3", "50 min", "83%", "7"], ["Propostas", "1", "10 min", "17%", "2"]]), linhas);
        linhas = await tabela("corpoUsoBotoes");
        confere("botões mais usados: o mesmo botão soma entre as visitas (com o nome da função embaixo)", linhas.length === 3 && linhas[0][0].startsWith("➕ Novo") && linhas[0][0].includes("abrirNovoAgendamento") && JSON.stringify(linhas[0].slice(1)) === JSON.stringify(["Agenda", "4"]) && linhas[2][0].startsWith("Copiar Proposta Zap") && linhas[2][2] === "2", linhas);
        linhas = await tabela("corpoUsoDias");
        confere("dia a dia: o dia mais recente primeiro, com o total do dia", linhas.filter(l => l.length === 1).map(l => l[0]).join(" | ") === "seg, 14/12/2026 · 40 min usando · 2 páginas abertas | qui, 10/12/2026 · 15 min usando · 1 página aberta | sex, 20/11/2026 · 5 min usando · 1 página aberta", linhas.filter(l => l.length === 1));
        confere("dia a dia: horário, página, tempo, cliques e aparelho", JSON.stringify(linhas[1]) === JSON.stringify(["10:00–10:10", "Propostas", "10 min", "2", ""]) && JSON.stringify(linhas[2]) === JSON.stringify(["09:00–09:40", "Agenda", "30 min", "6", "💻 Computador: Windows (Chrome) · Itajaí/Santa Catarina"]), linhas.slice(1, 3));
        confere("os botões de cada visita ao parar o mouse nos cliques", (await pagina.$eval("#corpoUsoDias tr:nth-child(3) td:nth-child(4)", td => td.title)) === "➕ Novo ×3\nSalvar ×3");
        await pagina.screenshot({ path: path.join(saida, "admin-uso.png"), fullPage: true });

        await pagina.selectOption("#filtroUsoPagina", "agenda");
        confere("filtro de página: só ela (sem buscar de novo)", JSON.stringify(await tabela("corpoUsoPaginas")) === JSON.stringify([["Agenda", "3", "50 min", "100%", "7"]]) && JSON.stringify(await pagina.$$eval("#filtroUsoPagina option", o => o.map(x => x.text))) === JSON.stringify(["Todas as páginas", "Agenda", "Propostas"]));
        await pagina.selectOption("#filtroUsoPagina", "");

        // o nome no Online agora abre a pessoa
        await pagina.selectOption("#filtroUsoUsuario", "");
        await carregado();
        await pagina.evaluate(() => { window.__online = { bia: [{ pagina: "estoque", estado: "usando", desde: Date.now() }] }; desenharUsuariosOnline(); });
        await pagina.click("#abasAdmin button[data-arg=usuarios]");
        await pagina.click("#listaOnline button.link-uso");
        await carregado();
        confere("Online agora (aba dos 👥 Usuários): clicar no nome abre a aba do 📊 Histórico de uso com a pessoa",
            (await pagina.inputValue("#filtroUsoUsuario")) === "bia" && (await pagina.innerText("#resumoUsoUsuario")).startsWith("<b>bia</b>@exemplo.com: 1 dia com uso") &&
            await pagina.isVisible("#secaoUso") && await pagina.isHidden("#secaoUsuarios"), await pagina.innerText("#resumoUsoUsuario"));

        confere("admin: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- Admin antes do SQL ----------
    {
        const { contexto, pagina, erros } = await abrir("admin", { tabelas: { perfis: PERFIS }, falhas: { uso_site: { code: "PGRST205", message: "Tabela não existe" } } });
        await esperar(() => pagina.evaluate(() => !carregandoUso));
        confere("sem a tabela: avisa para rodar o SQL", (await pagina.innerText("#corpoUsoUsuarios")).includes("O histórico de uso ainda não existe: rode o SQL no Supabase."), await pagina.innerText("#corpoUsoUsuarios"));
        confere("sem a tabela: não registra erro (é o esperado até o SQL rodar)", erros.length === 0 && !(await pagina.evaluate(() => window.__rpcs.includes("registrar_erro_site"))), erros);
        await contexto.close();
    }

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(async erro => {
    console.error(erro);
    await navegador?.close();
    process.exitCode = 1;
});
