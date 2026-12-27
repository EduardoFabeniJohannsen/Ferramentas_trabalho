// Apoio dos testes de duas abas da agenda (duas pessoas) com o mesmo banco falso: o
// teste-tempo-real.js (a recarga ao vivo: quando recarrega e quando espera) e o
// teste-agenda-sincronizar.js (o que cada recarga baixa). Os avisos usam a supabase-js de
// verdade até o socket não dá: aqui o canal é simulado com BroadcastChannel, que também não
// entrega para quem enviou (como self: false). Nada aqui toca o Supabase de produção. Uso:
//
//   const { abrirDuasAbas, linhasIniciais } = require("./apoio-tempo-real.js");
//   abrirDuasAbas("agenda.html", linhasIniciais(), async ({ ana, bia, confere, chega }) => {
//       ...
//   });
//
// O banco falso (localStorage, o mesmo nas duas abas) faz o que o gatilho agendamentos_atualizado
// faz: cada gravação ganha um updated_at novo (carimbo, único entre as abas). __leituras guarda as
// leituras da agenda ({ colunas, ids }): a carga inteira (colunas "*"), o índice do "só o que
// mudou" (colunas "id, updated_at") e a leitura dos que mudaram (ids). __cargas conta as recargas
// da lista (a inteira e o índice), não a leitura dos que mudaram. Para simular: __atrasoCarga (ms
// de demora na próxima carga ou índice), __falhaIndice, __aoLerIds (mexe no banco entre o índice e
// a leitura dos que mudaram) e __falhaEnvio (o aviso não sai).
//
// Sem tempo fixo: o "não recarrega" lê o estado da recarga viva (agenda-tempo-real.js). No fim,
// confere que não houve erro de página, fecha o Chrome e mostra "todos ok" ou quantas falhas.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const hoje = new Date().toLocaleDateString("en-CA");

// updated_at: no banco a coluna é obrigatória (now() ao criar, o gatilho a cada gravação)
const base = { data: hoje, horario: "08:00", tipo: "Transferência", status: "Confirmado", prazos_pagamento: [], frete_conta: "nossa", updated_at: "2025-12-31T12:00:00.000Z" };

const linhasIniciais = () => [
    { ...base, id: 1, plataforma: "WAE18R001", cliente: "Cliente Um" },
    { ...base, id: 2, plataforma: "WAE18R002", cliente: "Cliente Dois" },
    { ...base, id: 3, plataforma: "WAE18R003", cliente: "Cliente Três" }
];

const clienteFalso = `
window.__enviados = 0;
window.__falhaEnvio = false;
window.__leituras = [];
const lerDb = () => JSON.parse(localStorage.getItem("__db"));
const gravarDb = (d) => localStorage.setItem("__db", JSON.stringify(d));
const carimbo = () => {
    const n = Number(localStorage.getItem("__carimbo") || 0) + 1;
    localStorage.setItem("__carimbo", String(n));
    return new Date(Date.UTC(2026, 0, 1) + n).toISOString();
};
window.supabase = { createClient(){
    const consulta = (tabela) => {
        let inicio = 0, gravando = null, novo = null, idAlvo = null, unica = false, soExcluidos = false, colunas = "*", soIds = null;
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then"){
                    return (ok) => {
                        const db = lerDb();
                        let data = [];
                        if(novo){
                            const linha = { ...novo, id: Math.max(...db.map(l => l.id)) + 1, updated_at: carimbo() };
                            db.push(linha); gravarDb(db);
                            data = unica ? linha : [linha];
                        }else if(gravando){
                            const atual = db.find(l => l.id === idAlvo);
                            Object.assign(atual, gravando, { updated_at: carimbo() }); gravarDb(db);
                            data = [atual];
                        }else if(tabela === "agendamentos" && soIds){
                            if(window.__aoLerIds){
                                const mexer = window.__aoLerIds;
                                window.__aoLerIds = null;
                                mexer();
                                db.splice(0, db.length, ...lerDb());
                            }
                            data = db.filter(l => soIds.includes(l.id) && !l.excluido_em);
                            window.__leituras.push({ colunas, ids: soIds });
                        }else if(tabela === "agendamentos" && inicio === 0){
                            if(colunas === "id, updated_at" && window.__falhaIndice){
                                ok({ data: null, error: { message: "Failed to fetch" } });
                                return;
                            }
                            data = db.filter(l => soExcluidos ? l.excluido_em : !l.excluido_em);
                            window.__cargas = (window.__cargas || 0) + 1;
                            window.__leituras.push({ colunas });
                            if(window.__atrasoCarga){
                                const copia = data, atraso = window.__atrasoCarga;
                                window.__atrasoCarga = 0;
                                setTimeout(() => ok({ data: copia, error: null, count: 0 }), atraso);
                                return;
                            }
                        }
                        ok({ data, error: null, count: 0 });
                    };
                }
                if(nome === "range") return (a) => { inicio = a; return q; };
                if(nome === "select") return (c) => { if(c !== undefined) colunas = c; return q; };
                if(nome === "in") return (c, v) => { if(c === "id") soIds = v; return q; };
                if(nome === "insert") return (d) => { novo = d; return q; };
                if(nome === "update") return (d) => { gravando = d; return q; };
                if(nome === "eq") return (c, v) => { if(c === "id") idAlvo = v; return q; };
                if(nome === "not") return () => { soExcluidos = true; return q; };
                if(nome === "single") return () => { unica = true; return q; };
                return () => q;
            }
        });
        return q;
    };
    return {
        from: consulta,
        rpc: async (nome, args) => {
            if(nome === "mover_agendamento_lixeira"){
                const db = lerDb();
                Object.assign(db.find(l => l.id === args.p_id), { excluido_em: "2026-10-31T10:00:00Z", updated_at: carimbo() });
                gravarDb(db);
                return { data: true, error: null };
            }
            return { data: [], error: null };
        },
        channel(nome){
            const bc = new BroadcastChannel(nome);
            return {
                track: async () => "ok",
                presenceState: () => ({}),
                on(tipo, filtro, cb){ bc.onmessage = (e) => { if(e.data.event === filtro.event) cb({}); }; return this; },
                subscribe(cb){ if(nome === "agenda-mudancas") window.__estadoCanal = cb; setTimeout(() => cb("SUBSCRIBED"), 0); return this; },
                send(m){
                    window.__enviados++;
                    if(window.__falhaEnvio) return Promise.reject(new Error("sem rede"));
                    bc.postMessage(m);
                    return Promise.resolve("ok");
                }
            };
        },
        auth: {
            getSession: async () => ({ data: { session: { user: { id: "u1", email: "t@t" } } } }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } })
        },
        storage: { from: () => ({}) }
    };
}};`;

const authFalso = `function ehAdmin(){ return Promise.resolve(false); }
function temAcesso(){ return true; }
function temFilial(){ return true; }
function existeLoginSalvo(){ return true; }
function carregarPerfil(){ return Promise.resolve({}); }
function fazerLogout(){}
function recursoDaPagina(){ return "agenda"; }
function nomeArquivoAtual(){ return "agenda.html"; }`;

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

const dormir = (ms) => new Promise(pronto => setTimeout(pronto, ms));

// abre a página em duas abas (ana e bia) e roda testar({ ana, bia, confere, ...ajudantes })
const abrirDuasAbas = (pagina, linhas, testar) => (async () => {

    let falhas = 0;
    const confere = (nome, ok, extra) => {
        if(!ok) falhas++;
        console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
    };

    const navegador = await chromium.launch({ channel: "chrome", headless: true });
    // bypassCSP: o waitForFunction do Playwright avalia texto como código, o que a CSP
    // das páginas bloqueia (a CSP em si é conferida no teste-paginas.js)
    const contexto = await navegador.newContext({ viewport: { width: 1000, height: 600 }, bypassCSP: true });
    const erros = [];

    await contexto.route("**/*", (rota) => {
        const url = new URL(rota.request().url());
        if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
        if(url.hostname !== "agenda.test") return rota.abort();
        if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
        const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
        if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
        return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
    });

    await contexto.addInitScript((db) => {
        if(!localStorage.getItem("__db")) localStorage.setItem("__db", JSON.stringify(db));
        localStorage.setItem("agendaModo", "transportador");
    }, linhas);

    const abrirAba = async () => {
        const p = await contexto.newPage();
        p.on("pageerror", e => erros.push(e.message));
        p.on("dialog", d => d.accept());
        await p.goto(`http://agenda.test/${pagina}`);
        await p.waitForSelector(".ag-tabela");
        await p.waitForTimeout(100);
        return p;
    };

    const ana = await abrirAba();
    const bia = await abrirAba();

    const clientes = (p) => p.$$eval("tr.ag-item", l => l.map(t => t.innerText).join("|"));
    const cargas = (p) => p.evaluate(() => window.__cargas || 0);
    const espera = async (p, texto, presente = true) => {
        await p.waitForFunction(([t, pres]) => {
            const achou = [...document.querySelectorAll("tr.ag-item")].some(l => l.innerText.includes(t));
            return achou === pres;
        }, [texto, presente], { timeout: 4000 });
    };
    const estadoRecarga = (p) => p.evaluate(() => ({ timer: recargaAgenda.timer, andando: recargaAgenda.andando, pendente: recargaAgenda.pendente, cargas: window.__cargas || 0 }));
    // sem recarga marcada nem andando, duas vezes seguidas (um aviso pode estar a caminho)
    const esperarParada = async (p) => {
        const fim = Date.now() + 8000;
        for(let seguidas = 0; seguidas < 2 && Date.now() < fim; await dormir(100)){
            const estado = await estadoRecarga(p);
            seguidas = !estado.timer && !estado.andando ? seguidas + 1 : 0;
        }
    };
    // tela ocupada: o aviso chegou e a recarga ficou para depois (o timer do aviso deu lugar ao
    // do RETENTAR_RECARGA_VIVA_MS), sem esperar esse tempo passar
    const esperarAdiar = async (p) => {
        const vistos = new Set();
        const fim = Date.now() + 6000;
        while(vistos.size < 2 && Date.now() < fim){
            const { timer } = await estadoRecarga(p);
            if(timer) vistos.add(timer);
            await dormir(25);
        }
        return vistos.size >= 2;
    };
    const recarregou = (p, antes) => p.waitForFunction((n) => (window.__cargas || 0) > n, antes, { timeout: 4000 }).then(() => true, () => false);
    const chega = async (nome, p, texto, presente = true) => {
        const inicio = Date.now();
        try{
            await espera(p, texto, presente);
            confere(nome, true, `${Date.now() - inicio} ms`);
        }catch(e){
            confere(nome, false, await clientes(p));
        }
    };
    // as leituras da agenda desde a última vez (e começa de novo)
    const leituras = (p) => p.evaluate(() => { const lidas = window.__leituras; window.__leituras = []; return lidas; });
    const zerarLeituras = (p) => p.evaluate(() => { window.__leituras = []; });
    // o índice e, inteiros, só estes ids: nada da agenda inteira
    const soEstes = (lidas, ids) => {
        const baixados = [...new Set(lidas.filter(l => l.ids).flatMap(l => l.ids))].sort((a, b) => a - b);
        return lidas.some(l => l.colunas === "id, updated_at") &&
            lidas.every(l => l.ids || l.colunas === "id, updated_at") &&
            JSON.stringify(baixados) === JSON.stringify(ids);
    };
    // a lista da tela igual à que a carga inteira traria (o banco falso fora da lixeira, por id)
    const igualAoBanco = (p) => p.evaluate(() => {
        const banco = lerDb().filter(l => !l.excluido_em).sort((a, b) => a.id - b.id).map(doBanco);
        const campos = (a) => JSON.stringify(Object.keys(a).sort().map(k => [k, a[k]]));
        return agendamentos.length === banco.length && agendamentos.every((a, i) => campos(a) === campos(banco[i]));
    });

    await testar({
        ana, bia, confere, clientes, cargas, espera, estadoRecarga, esperarParada, esperarAdiar,
        recarregou, chega, leituras, zerarLeituras, soEstes, igualAoBanco
    });

    confere("sem erros de página", erros.length === 0, erros);

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(e => { console.error(e); process.exit(1); });

module.exports = { abrirDuasAbas, linhasIniciais };
