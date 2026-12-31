// Agenda: 📜 Histórico (só admin). Quem criou, editou, mandou para a lixeira, restaurou e apagou
// de vez cada agendamento (tabela agendamentos_log, gravada pelo banco), por dia, com o que mudou
// ("Status: Confirmado → Concluído"), os campos do criado e do apagado, os filtros (ação, quem,
// período, busca por cliente, máquina ou nº), o "Carregar mais", o "Só este" e o 📜 do
// formulário (só o histórico daquele agendamento, por cima do formulário: o Esc fecha só ele).
// Com o código do aparelho no registro (mais de uma pessoa no mesmo login), o nome do 📱 Aparelhos
// daquele login e o código (sem os nomes, "Aparelho"). Sem o SQL, avisa o que falta; quem não é
// admin não vê o botão.
// Banco simulado: nada aqui toca o Supabase de produção.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

// o "agora" do teste e da página (contexto.clock.install, no abrir): meio-dia de hoje. Os
// registros ficam a minutos e dias dele, então perto da meia-noite nenhum cai em outro dia
// (às 00:02, o de 3 minutos atrás já era ontem e o de 3 dias e 5 minutos, um 4º dia)
const AGORA = (() => { const data = new Date(); data.setHours(12, 0, 0, 0); return data.getTime(); })();

const dia = (n) => {
    const data = new Date(AGORA);
    data.setDate(data.getDate() + n);
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
};
const br = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const atras = (minutos) => new Date(AGORA - minutos * 60000).toISOString();

const base = { status: "Confirmado", horario: "08:00", transportadora: "Trans A", frete_conta: "nossa", prazos_pagamento: [], periodo: "28 dias" };

const linhas = [
    { ...base, id: 1, tipo: "Entrega", data: dia(1), plataforma: "WAE20R011", cliente: "MG Porto Belo", destino_nome: "Obra MG" },
    { ...base, id: 2, tipo: "Coleta", data: dia(2), plataforma: "WTE12R002", cliente: "Beta Ltda", origem_nome: "Obra Beta" }
];

// o histórico (o mais novo primeiro, como o banco devolve)
const LOG = [
    { id: 7, quando: atras(1), acao: "editou", agendamento_id: "1", email: "ana@wrental.com", usuario: "u-ana", codigo_aparelho: "AAA111", tipo: "Entrega", cliente: "MG Porto Belo", plataforma: "WAE20R011", data: dia(2),
        antes: { status: "Confirmado", data: dia(1), horario: "08:00", frete: 1150, updated_at: "x", obs_entrega: null },
        depois: { status: "Concluído", data: dia(2), horario: "", frete: 1200, updated_at: "y", obs_entrega: "" } },
    { id: 6, quando: atras(2), acao: "criou", agendamento_id: "2", email: "bruno@wrental.com", tipo: "Coleta", cliente: "Beta Ltda", plataforma: "WTE12R002", data: dia(2),
        antes: null,
        depois: { id: 2, id_local: "abc", tipo: "Coleta", status: "A confirmar", data: dia(2), cliente: "Beta Ltda", plataforma: "WTE12R002", frete_conta: "cliente",
            pedido_compra: false, prazos_pagamento: [], obs_entrega: "", outros_contratos: [{ cliente: "Beta 2", proposta: "55", periodo: "28 dias", ficha: "4521", referencia: "ORÇAMENTO BETA" }] } },
    { id: 5, quando: atras(3), acao: "editou", agendamento_id: "4", email: "ana@wrental.com", tipo: "Entrega", cliente: "<img src=x onerror=window.__xss=1>Gama", plataforma: "WAE15R004", data: dia(3),
        antes: { obs_expedicao: "<b>velha</b>" }, depois: { obs_expedicao: "<img src=x onerror=window.__xss=1>" } },
    { id: 4, quando: atras(24 * 60), acao: "lixeira", agendamento_id: "3", email: "ana@wrental.com", usuario: "u-ana", codigo_aparelho: "BBB222", tipo: "Entrega", cliente: "Delta", plataforma: "WAE15R003", data: dia(-1),
        antes: { excluido_em: null, excluido_por: null }, depois: { excluido_em: atras(24 * 60), excluido_por: "ana@wrental.com" } },
    { id: 3, quando: atras(3 * 24 * 60), acao: "apagou", agendamento_id: "99", email: "", tipo: "Coleta", cliente: "Antiga", plataforma: "WTE8C15", data: dia(-10),
        antes: { id: 99, tipo: "Coleta", cliente: "Antiga", plataforma: "WTE8C15", data: dia(-10), status: "Concluído", frete: 300, pedido_compra: true }, depois: null },
    { id: 2, quando: atras(3 * 24 * 60 + 5), acao: "editou", agendamento_id: "2", email: "bruno@wrental.com", tipo: "Coleta", cliente: "Beta Ltda", plataforma: "WTE12R002", data: dia(2),
        antes: { pedido_pdf_caminho: "a.pdf" }, depois: { pedido_pdf_caminho: "b.pdf" } },
    // fora dos últimos 30 dias (só com "Tudo" ou no "Só este")
    { id: 1, quando: atras(40 * 24 * 60), acao: "editou", agendamento_id: "1", email: "bruno@wrental.com", tipo: "Entrega", cliente: "MG Porto Belo", plataforma: "WAE20R011", data: dia(1),
        antes: { transportadora: "Trans B" }, depois: { transportadora: "Trans A" } },
    // muitos antigos: para o "Carregar mais" (de 100 em 100)
    ...Array.from({ length: 150 }, (_, i) => ({
        id: 1000 + i, quando: atras((50 * 24 * 60) + i), acao: "editou", agendamento_id: String(500 + i), email: "carla@wrental.com",
        tipo: "Entrega", cliente: `Cliente ${i}`, plataforma: "WTE12C001", data: dia(-50), antes: { status: "A confirmar" }, depois: { status: "Confirmado" }
    }))
];

// o banco simulado aplica os filtros da consulta como o Supabase
function responderLog(filtros, faixa){
    if(window.__semTabela) return { data: null, error: { code: "PGRST205", message: "Could not find the table 'public.agendamentos_log' in the schema cache" } };
    let lista = window.__log.slice().sort((a, b) => b.quando.localeCompare(a.quando) || b.id - a.id);
    for(const [nome, args] of filtros){
        if(nome === "eq") lista = lista.filter(r => String(r[args[0]] ?? "") === String(args[1]));
        if(nome === "gte") lista = lista.filter(r => r[args[0]] >= args[1]);
        if(nome === "or"){
            const texto = /ilike\.\*(.*?)\*/.exec(args[0])[1].toLowerCase();
            lista = lista.filter(r => String(r.cliente || "").toLowerCase().includes(texto) || String(r.plataforma || "").toLowerCase().includes(texto));
        }
    }
    window.__consultasLog.push(filtros.filter(([nome]) => ["eq", "gte", "or"].includes(nome)).map(([nome, args]) => `${nome}:${args.join("=")}`));
    return { data: faixa ? lista.slice(faixa[0], faixa[1] + 1) : lista, error: null };
}

const clienteFalso = `
window.__consultasLog = [];
window.__responderLog = ${responderLog.toString()};
window.supabase = { createClient(){
    const linhas = ${JSON.stringify(linhas)};
    const consulta = (tabela) => {
        const filtros = [];
        let faixa = null;
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then"){
                    let resposta;
                    if(tabela === "agendamentos_log") resposta = window.__responderLog(filtros, faixa);
                    // os aparelhos do 📱 Aparelhos: o BBB222 é de outro login (não vale para a ana)
                    else if(tabela === "dispositivos") resposta = window.__falhaDispositivos ? { data: null, error: { code: "42501", message: "sem permissão" } } : { data: [
                        { usuario: "u-ana", chave_hash: "aaa111" + "0".repeat(58), nome: "Celular do João", aparelho: "Celular: Android (Chrome)" },
                        { usuario: "u-bruno", chave_hash: "bbb222" + "0".repeat(58), nome: "PC do Bruno", aparelho: "Computador: Windows (Chrome)" }
                    ], error: null };
                    else if(tabela === "perfis") resposta = { data: [{ email: "bruno@wrental.com" }, { email: "ana@wrental.com" }, { email: "dani@wrental.com" }], error: null };
                    else {
                        const data = faixa && faixa[0] !== 0 ? [] : tabela === "agendamentos" ? linhas : tabela === "transportadoras" ? [{ id: 1, nome: "Trans A" }] : [];
                        resposta = { data, error: null, count: data.length };
                    }
                    return (ok, falha) => Promise.resolve(resposta).then(ok, falha);
                }
                if(nome === "range") return (a, b) => { faixa = [a, b]; return q; };
                return (...args) => { filtros.push([nome, args]); return q; };
            }
        });
        return q;
    };
    return {
        from: consulta,
        rpc: async () => ({ data: [], error: null }),
        channel: () => ({ on(){ return this; }, subscribe(){ return this; }, track: async () => "ok", send: async () => "ok" }),
        auth: {
            getSession: async () => ({ data: { session: { user: { id: "u1", email: "t@t" } } } }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } })
        },
        storage: { from: () => ({}) }
    };
}};`;

const authFalso = `
function ehAdmin(){ return Promise.resolve(!window.__naoAdmin); }
function temAcesso(){ return true; }
function temFilial(){ return true; }
function existeLoginSalvo(){ return true; }
function carregarPerfil(){ return Promise.resolve({}); }
function fazerLogout(){}
function recursoDaPagina(){ return "agenda"; }
function nomeArquivoAtual(){ return "agenda.html"; }
// como o auth-guard.js: o admin vê os itens marcados com class="so-admin"
document.addEventListener("DOMContentLoaded", async () => {
    if(await ehAdmin()) document.querySelectorAll(".so-admin").forEach(elemento => { elemento.style.display = ""; });
});`;

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

let navegador = null;

(async () => {

    navegador = await chromium.launch({ channel: "chrome", headless: true });

    const abrir = async (antes, tela = { width: 1400, height: 1000 }) => {
        const contexto = await navegador.newContext({ viewport: tela });
        await contexto.route("**/*", (rota) => {
            const url = new URL(rota.request().url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
            if(url.hostname !== "agenda.test") return rota.abort();
            if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
            const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
            return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
        });
        // o relógio da página começa no AGORA do teste e anda normalmente
        await contexto.clock.install({ time: AGORA });
        await contexto.addInitScript((log) => { window.__log = log; }, LOG);
        if(antes) await contexto.addInitScript(antes);
        const pagina = await contexto.newPage();
        const erros = [];
        pagina.on("pageerror", e => erros.push(e.message));
        pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED|Valor salvo inválido|Falha ao carregar o histórico/.test(m.text())) erros.push(m.text()); });
        await pagina.goto("http://agenda.test/agenda.html");
        await pagina.waitForSelector("tr.ag-item");
        await pagina.waitForTimeout(100);
        return { contexto, pagina, erros };
    };

    // (sem waitForFunction: a CSP da agenda bloqueia)
    const esperar = async (pagina, condicao) => {
        for(let vez = 0; vez < 80; vez++){
            if(await pagina.evaluate(condicao).catch(() => false)) return true;
            await pagina.waitForTimeout(50);
        }
        return false;
    };

    const carregou = () => !document.getElementById("listaHistorico").textContent.includes("Carregando");

    // [{ dia, itens: [{ acao, quem, agendamento, mudancas, botoes }] }]
    const lerHistorico = (pagina) => pagina.evaluate(() => [...document.querySelectorAll("#listaHistorico .historico-dia")].map(bloco => ({
        dia: bloco.querySelector(".historico-dia-titulo").textContent,
        itens: [...bloco.querySelectorAll(".historico-item")].map(item => ({
            acao: item.querySelector(".historico-acao").textContent,
            quem: item.querySelector(".historico-quem").textContent,
            agendamento: item.querySelector(".historico-agendamento > span").textContent,
            mudancas: [...item.querySelectorAll(".historico-mudancas li")].map(li => li.textContent),
            resumoCampos: item.querySelector(".historico-campos summary")?.textContent || "",
            botoes: [...item.querySelectorAll(".historico-botoes button")].map(b => b.textContent)
        }))
    })));

    const todos = (blocos) => blocos.flatMap(bloco => bloco.itens);

    // ---------- admin: abrir ----------
    {
        const { contexto, pagina, erros } = await abrir();

        confere("botão 📜 Histórico na barra (admin)", await pagina.isVisible("#btnHistorico"));
        await pagina.click("#btnHistorico");
        confere("abre o histórico", await pagina.isVisible("#modalHistorico"));
        await esperar(pagina, carregou);

        const consulta = await pagina.evaluate(() => window.__consultasLog.at(-1));
        confere("começa nos últimos 30 dias", consulta.length === 1 && consulta[0].startsWith("gte:quando="), consulta);

        // os nomes dos aparelhos chegam junto (agenda-historico-dados.js)
        await esperar(pagina, () => document.querySelector("#listaHistorico .historico-quem")?.textContent.includes("Celular"));
        const blocos = await lerHistorico(pagina);
        const ontem = dia(-1);
        confere("um bloco por dia: hoje, ontem e o dia da semana", blocos.length === 3 && blocos[0].dia === `Hoje · ${br(dia(0))}` && blocos[1].dia === `Ontem · ${br(ontem)}` && blocos[2].dia.startsWith(`${br(dia(-3))} · `), blocos.map(b => b.dia));
        const itens = todos(blocos);
        confere("6 registros dos últimos 30 dias, o mais novo primeiro (o de 40 dias fica de fora)", itens.length === 6 && itens[0].acao === "✏️ Editou" && itens[1].acao === "➕ Criou", itens.map(i => i.acao));
        confere("resumo: quantos registros", (await pagina.textContent("#resumoHistorico")) === "6 registros");
        confere("Carregar mais escondido (veio tudo)", await pagina.isHidden("#btnMaisHistorico"));

        // editou: o que mudou, na ordem da tela, sem os campos internos
        const editou = itens[0];
        confere("editou: quem (com o aparelho do login: o nome do 📱 Aparelhos e o código) e o agendamento", editou.quem === "ana@wrental.com · Celular do João · AAA111" && editou.agendamento === `Agendamento #1 · Entrega · ${br(dia(2))} · MG Porto Belo · WAE20R011`, editou);
        confere("editou: o antes e o depois de cada campo que mudou", JSON.stringify(editou.mudancas) === JSON.stringify([
            "Status: Confirmado → Concluído",
            `Data: ${br(dia(1))} → ${br(dia(2))}`,
            "Horário: 08:00 → (vazio)",
            "Frete: R$ 1.150,00 → R$ 1.200,00"
        ]), editou.mudancas);
        confere("editou: Abrir (está na agenda) e Só este", JSON.stringify(editou.botoes) === JSON.stringify(["Abrir", "📜 Só este"]), editou.botoes);

        // criou: os campos preenchidos (sem o id e o id_local)
        const criou = itens[1];
        confere("criou: os campos preenchidos, fechados em 'Ver os campos'", criou.resumoCampos === "Ver os 8 campos preenchidos" && criou.mudancas.includes("Tipo: Coleta") && criou.mudancas.includes("Outros contratos: Beta 2 · proposta 55 · 28 dias · ficha 4521 · referência \"ORÇAMENTO BETA\"") && criou.mudancas.includes("Frete por conta de: Cliente") && criou.mudancas.includes("Pedido de compra: Não") && !criou.mudancas.some(m => /id_local|abc/.test(m)), criou);

        confere("texto de fora não vira HTML", !(await pagina.evaluate(() => window.__xss)) && itens[2].mudancas[0] === "Observação: <b>velha</b> → <img src=x onerror=window.__xss=1>", itens[2].mudancas);

        const lixeira = itens[3];
        confere("lixeira: Excluiu (lixeira), com a hora em que foi excluído", lixeira.acao === "🗑️ Excluiu (lixeira)" && /^Excluído em: \(vazio\) → \d\d\/\d\d\/\d{4} \d\d:\d\d$/.test(lixeira.mudancas[0]) && lixeira.mudancas[1] === "Excluído por: (vazio) → ana@wrental.com", lixeira.mudancas);

        confere("aparelho sem nome no login (o mesmo código em outro login não vale): Aparelho e o código", lixeira.quem === "ana@wrental.com · Aparelho · BBB222", lixeira.quem);
        confere("registro sem o código (de antes, ou sem login): só o login", itens[1].quem === "bruno@wrental.com", itens[1].quem);

        const apagou = itens[4];
        confere("apagou de vez: sem login aparece como SQL/servidor, sem Abrir (não está mais na agenda)", apagou.acao === "❌ Apagou de vez" && apagou.quem === "sem login (SQL ou servidor)" && JSON.stringify(apagou.botoes) === JSON.stringify(["📜 Só este"]) && apagou.mudancas.includes("Frete: R$ 300,00") && apagou.mudancas.includes("Pedido de compra: Sim"), apagou);
        confere("edição só de campo interno: avisa", JSON.stringify(itens[5].mudancas) === JSON.stringify(["Sem mudança visível (só campos internos)."]), itens[5].mudancas);

        await pagina.screenshot({ path: path.join(saida, "agenda-historico.png") });

        // ---------- filtros ----------
        const opcoesQuem = await pagina.evaluate(() => [...document.querySelectorAll("#historicoQuem option")].map(o => o.textContent));
        confere("Quem: os logins do Admin em ordem e o sem login", JSON.stringify(opcoesQuem) === JSON.stringify(["Todos", "ana@wrental.com", "bruno@wrental.com", "dani@wrental.com", "Sem login (SQL ou servidor)"]), opcoesQuem);

        await pagina.selectOption("#historicoAcao", "editou");
        await esperar(pagina, carregou);
        let lidos = todos(await lerHistorico(pagina));
        confere("Ação: só as edições", lidos.length === 3 && lidos.every(i => i.acao === "✏️ Editou"), lidos.map(i => i.acao));
        await pagina.selectOption("#historicoAcao", "");

        await pagina.selectOption("#historicoQuem", "-");
        await esperar(pagina, carregou);
        lidos = todos(await lerHistorico(pagina));
        confere("Quem: sem login", lidos.length === 1 && lidos[0].acao === "❌ Apagou de vez", lidos.map(i => i.acao));
        await pagina.selectOption("#historicoQuem", "ana@wrental.com");
        await esperar(pagina, carregou);
        lidos = todos(await lerHistorico(pagina));
        confere("Quem: um login", lidos.length === 3 && lidos.every(i => i.quem.startsWith("ana@wrental.com")), lidos.map(i => i.quem));
        await pagina.selectOption("#historicoQuem", "");

        await pagina.fill("#historicoBusca", "beta");
        await pagina.waitForTimeout(500);
        await esperar(pagina, carregou);
        lidos = todos(await lerHistorico(pagina));
        confere("Busca: pelo cliente", lidos.length === 2 && lidos.every(i => i.agendamento.includes("Beta Ltda")), lidos.map(i => i.agendamento));
        await pagina.fill("#historicoBusca", "#1");
        await pagina.waitForTimeout(500);
        await esperar(pagina, carregou);
        lidos = todos(await lerHistorico(pagina));
        confere("Busca: pelo nº do agendamento (#1)", lidos.length === 1 && lidos[0].agendamento.startsWith("Agendamento #1 ·"), lidos.map(i => i.agendamento));
        await pagina.fill("#historicoBusca", "wae15r");
        await pagina.waitForTimeout(500);
        await esperar(pagina, carregou);
        lidos = todos(await lerHistorico(pagina));
        confere("Busca: pela máquina", lidos.length === 2, lidos.map(i => i.agendamento));
        await pagina.fill("#historicoBusca", "");
        await pagina.waitForTimeout(500);

        // ---------- Tudo e Carregar mais ----------
        await pagina.selectOption("#historicoPeriodo", "0");
        await esperar(pagina, carregou);
        confere("Tudo: os primeiros 100 e o Carregar mais", (await pagina.locator("#listaHistorico .historico-item").count()) === 100 && await pagina.isVisible("#btnMaisHistorico") && (await pagina.textContent("#resumoHistorico")) === "100+ registros");
        await pagina.click("#btnMaisHistorico");
        await esperar(pagina, () => document.querySelectorAll("#listaHistorico .historico-item").length > 100);
        confere("Carregar mais: os próximos (157 no total) e o botão some", (await pagina.locator("#listaHistorico .historico-item").count()) === 157 && await pagina.isHidden("#btnMaisHistorico"), await pagina.locator("#listaHistorico .historico-item").count());
        await pagina.selectOption("#historicoPeriodo", "30");
        await esperar(pagina, carregou);

        // ---------- Só este ----------
        await pagina.locator(".historico-item").first().locator("button", { hasText: "Só este" }).click();
        await esperar(pagina, carregou);
        lidos = todos(await lerHistorico(pagina));
        confere("Só este: o histórico inteiro do agendamento #1 (o de 40 dias também)", lidos.length === 2 && lidos.every(i => i.agendamento.startsWith("Agendamento #1 ·")) && lidos[1].mudancas[0] === "Transportadora: Trans B → Trans A", lidos.map(i => i.mudancas));
        confere("Só este: o aviso no topo e sem o botão de novo", (await pagina.textContent("#historicoSoUmTexto")) === "Só o agendamento #1" && await pagina.isVisible("#historicoSoUm") && lidos.every(i => !i.botoes.includes("📜 Só este")));
        await pagina.click("#historicoSoUm button");
        await esperar(pagina, carregou);
        confere("Ver todos: volta para todos, no período de antes (30 dias)", (await pagina.locator("#listaHistorico .historico-item").count()) === 6 && await pagina.isHidden("#historicoSoUm") && (await pagina.inputValue("#historicoPeriodo")) === "30", await pagina.locator("#listaHistorico .historico-item").count());

        // ---------- Abrir ----------
        await pagina.locator(".historico-item").first().locator("button", { hasText: "Abrir" }).click();
        confere("Abrir: fecha o histórico e abre o agendamento", await pagina.isHidden("#modalHistorico") && await pagina.isVisible("#modalAgenda") && (await pagina.inputValue("#agCliente")) === "MG Porto Belo");

        // ---------- o 📜 do formulário ----------
        confere("formulário de agendamento salvo: 📜 Histórico à vista", await pagina.isVisible("#btnHistoricoAgenda"));
        await pagina.click("#btnHistoricoAgenda");
        await esperar(pagina, carregou);
        lidos = todos(await lerHistorico(pagina));
        confere("📜 do formulário: só este agendamento, por cima do formulário", await pagina.isVisible("#modalHistorico") && lidos.length === 2 && lidos.every(i => i.agendamento.startsWith("Agendamento #1 ·")), lidos.map(i => i.agendamento));
        await pagina.keyboard.press("Escape");
        confere("Esc fecha só o histórico (o formulário continua aberto)", await pagina.isHidden("#modalHistorico") && await pagina.isVisible("#modalAgenda"));
        await pagina.keyboard.press("Escape");
        await pagina.evaluate(() => abrirModalAgenda());
        confere("agendamento novo: sem o 📜 Histórico", await pagina.isHidden("#btnHistoricoAgenda"));
        await pagina.keyboard.press("Escape");

        confere("sem erros no console", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- celular ----------
    {
        const { contexto, pagina, erros } = await abrir(null, { width: 390, height: 844 });
        await pagina.evaluate(() => abrirHistorico());
        await esperar(pagina, carregou);
        const celular = await pagina.evaluate(() => {
            const caixa = document.querySelector(".modal-historico");
            return { rola: caixa.scrollWidth > caixa.clientWidth + 1, largura: Math.round(caixa.getBoundingClientRect().width), itens: document.querySelectorAll(".historico-item").length };
        });
        confere("celular: cabe na tela, nada rola para o lado", !celular.rola && celular.largura <= 390 && celular.itens === 6, celular);
        await pagina.screenshot({ path: path.join(saida, "agenda-historico-celular.png") });
        confere("celular: sem erros no console", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- sem o SQL ----------
    {
        const { contexto, pagina, erros } = await abrir(() => { window.__semTabela = true; });
        await pagina.click("#btnHistorico");
        await esperar(pagina, carregou);
        const texto = await pagina.textContent("#listaHistorico");
        confere("sem a tabela no banco: avisa que falta rodar o SQL", texto.includes("falta rodar o SQL do histórico"), texto);
        confere("sem a tabela: sem erros além do aviso", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- os nomes dos aparelhos não vieram ----------
    {
        const { contexto, pagina, erros } = await abrir(() => { window.__falhaDispositivos = true; });
        await pagina.click("#btnHistorico");
        await esperar(pagina, carregou);
        await esperar(pagina, () => window.__consultasLog.length > 0);
        const quem = await pagina.evaluate(() => document.querySelector("#listaHistorico .historico-quem").textContent);
        confere("sem os nomes dos aparelhos: o código, e o histórico aparece", quem === "ana@wrental.com · Aparelho · AAA111", quem);
        confere("sem os nomes: só o erro deles no console", erros.length === 1 && erros[0].includes("Falha ao carregar os aparelhos do histórico"), erros);
        await contexto.close();
    }

    // ---------- quem não é admin ----------
    {
        const { contexto, pagina, erros } = await abrir(() => { window.__naoAdmin = true; });
        confere("quem não é admin não vê o 📜 Histórico", await pagina.isHidden("#btnHistorico"));
        await pagina.evaluate(() => abrirModalAgenda(1));
        confere("nem no formulário", await pagina.isHidden("#btnHistoricoAgenda"));
        confere("não-admin: sem erros no console", erros.length === 0, erros);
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
