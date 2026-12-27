// Apoio dos testes do Histórico de uso (teste-uso.js e teste-uso-tempos.js): o Supabase
// simulado (as consultas e as RPCs ficam guardadas; uso_site filtra por usuario e aberta_em,
// como o banco), o login falso, o servidor das páginas de site/ e o relógio do navegador
// controlado pelo teste (minutos sem esperar). Nada aqui toca o Supabase de produção. Uso:
//
//   const { testarUso } = require("./apoio-uso.js");
//   testarUso(async ({ abrir, esperar, ocultarAba, confere }) => {
//       const { contexto, pagina, envios } = await abrir("analise-fretes");
//       confere("mandou", envios.length === 1);
//       await contexto.close();
//   });
//
// abrir(página, opções) devolve { contexto, pagina, erros, envios } (envios: cada chamada do
// registrar_uso_site, com o corpo e os cabeçalhos). Opções: tabelas, falhas ({ tabela: erro }),
// semColunas ({ tabela: ["coluna"] }: a consulta que pede a coluna falha com 42703, como o banco
// antes do SQL), semSessao, hora (do relógio), msMostrou (o msPaginaMostrada do login falso),
// escondida (a aba abre em segundo plano; mostrarAba traz para a frente) e respostaUso (o status
// do registrar_uso_site, ou uma função corpo => status). No fim, fecha o Chrome e mostra
// "todos ok" ou quantas falhas.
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
                    const colunas = String((chamadas.find(c => c[0] === "select") || [])[1] || "");
                    const faltando = ((window.__semColunas || {})[tabela] || []).find(coluna => colunas.includes(coluna));
                    if(faltando) return ok({ data: null, error: { code: "42703", message: "column " + tabela + "." + faltando + " does not exist" } });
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

// no lugar do auth-guard.js: admin com todos os acessos, já mostrando a página
const authFalso = (pagina, msMostrou) => `
let msPaginaMostrada = ${Number(msMostrou) || 0};
function ehAdmin(){ return Promise.resolve(true); }
function temAcesso(){ return true; }
function temFilial(){ return true; }
function existeLoginSalvo(){ return true; }
function carregarPerfil(){ return Promise.resolve({}); }
function fazerLogout(){}
function recursoDaPagina(){ return "${pagina}"; }
function nomeArquivoAtual(){ return "${pagina}.html"; }`;


// espera algo acontecer na página (o relógio dela está parado: espera de verdade aqui fora)
const esperar = async (condicao) => {
    for(let vez = 0; vez < 60; vez++){
        if(await condicao()) return true;
        await new Promise(pronto => setTimeout(pronto, 50));
    }
    return false;
};


const trocarAba = (pagina, escondida) => pagina.evaluate((escondida) => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => escondida });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => escondida ? "hidden" : "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
}, escondida);

const ocultarAba = (pagina) => trocarAba(pagina, true);

const mostrarAba = (pagina) => trocarAba(pagina, false);


async function testarUso(corpo){

    let navegador = null;

    let falhas = 0;

    const confere = (nome, ok, extra) => {
        if(!ok) falhas++;
        console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
    };

    const abrir = async (pagina, opcoes = {}) => {
        const contexto = await navegador.newContext({ viewport: { width: 1400, height: 900 }, timezoneId: "America/Sao_Paulo" });
        const envios = [];
        await contexto.route("**/*", (rota) => {
            const pedido = rota.request();
            const url = new URL(pedido.url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
            if(url.origin === SUPABASE && url.pathname === "/rest/v1/rpc/registrar_uso_site"){
                const corpoEnvio = pedido.postDataJSON();
                envios.push({ corpo: corpoEnvio, cabecalhos: pedido.headers() });
                const status = typeof opcoes.respostaUso === "function" ? opcoes.respostaUso(corpoEnvio) : (opcoes.respostaUso || 204);
                return rota.fulfill({ status, contentType: "application/json", body: status === 204 ? "" : JSON.stringify({ code: "PGRST202", message: "Função não existe" }) });
            }
            if(url.hostname !== "site.test") return rota.abort();
            if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso(pagina, opcoes.msMostrou) });
            const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
            return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
        });
        await contexto.addInitScript((dados) => {
            window.__tabelas = dados.tabelas || {};
            window.__falhas = dados.falhas || {};
            window.__semColunas = dados.semColunas || {};
            window.__semSessao = !!dados.semSessao;
            if(dados.escondida){
                Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
                Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
            }
        }, { tabelas: opcoes.tabelas, falhas: opcoes.falhas, semColunas: opcoes.semColunas, semSessao: opcoes.semSessao, escondida: opcoes.escondida });
        await contexto.clock.install({ time: new Date(opcoes.hora || "2026-12-14T15:00:00-03:00") });
        const pagina_ = await contexto.newPage();
        const erros = [];
        pagina_.on("pageerror", e => erros.push(e.message));
        pagina_.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED/.test(m.text())) erros.push(m.text()); });
        await pagina_.goto(`http://site.test/${pagina}.html`);
        return { contexto, pagina: pagina_, erros, envios };
    };

    try{

        navegador = await chromium.launch({ channel: "chrome", headless: true });

        await corpo({ abrir, esperar, ocultarAba, mostrarAba, confere, saida });

        await navegador.close();

        console.log(falhas ? `${falhas} falha(s)` : "todos ok");

        process.exitCode = falhas ? 1 : 0;

    }catch(erro){

        console.error(erro);

        await navegador?.close();

        process.exitCode = 1;
    }
}

module.exports = { testarUso };
