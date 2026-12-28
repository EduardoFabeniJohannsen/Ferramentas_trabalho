// Apoio do teste da ficha do patrimônio e do 📄 Atualizar folder (estoque.html), o
// teste-estoque-folder: o estoque publicado de Itajaí e Joinville (inventado), o Supabase simulado
// com o folder do cenário, o login falso, a área de transferência de mentira e as funções que leem
// a tela (a ficha, a prévia do folder, o toast) e sobem o PDF. Cada abrirPagina(cenario) é uma aba
// nova no mesmo navegador, com o banco do cenário: { folder (a linha de folder_plataformas ou
// null), erroFolder }. No fim, confere que não houve erro de página, que todos os arquivos do site
// carregaram (o leitor de PDF também) e que não houve erro no console (fora o do arquivo que não é
// PDF), fecha o Chrome e mostra "todos ok" ou quantas falhas. Nada aqui sai para a internet. Uso:
//
//   const { abrirEstoqueFolder, buscar } = require("./apoio-estoque-folder.js");
//   abrirEstoqueFolder(async ({ confere, abrirPagina }) => {
//       const pagina = await abrirPagina({ folder: null });
//       ...
//   });
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const ESTOQUES = {
    1: {
        status: {
            disponivel: {
                WTE8: [
                    { p: "WTE8O079", c: "Pátio Itajaí", m: "GENIE", f: "GS-1930", a: "2019" },
                    { p: "WTE8O081", m: "DINGLI", f: "JCPT0708" },
                    { p: "WTE8O090", m: "LGMG", f: "AS0808" }
                ],
                WTE10: [{ p: "WTE10003" }]
            },
            locado: { WAE12: [{ p: "WAE12005", c: "Obra Alfa", r: "20/12/2026", m: "JLG", f: "E300AJP" }] },
            manutencao: { WAD26: [{ p: "WAD2601" }] }
        },
        totais: { disponivel: 4, locado: 1, manutencao: 1 },
        avisos: []
    },
    2: {
        status: { disponivel: { WQ8: [{ p: "WQ8012", m: "HAULOTTE", f: "QUICK UP 8", a: "2021", e: "PLATAFORMA QUICK UP 8M" }] } },
        totais: { disponivel: 1 },
        avisos: []
    }
};

// cenario = { folder (a linha de folder_plataformas ou null), erroFolder }
const clienteFalso = (cenario) => `
window.__upserts = [];
window.supabase = { createClient(){
    const estoques = ${JSON.stringify(ESTOQUES)};
    let folder = ${JSON.stringify(cenario.folder)};
    const erroFolder = ${JSON.stringify(cenario.erroFolder || null)};
    const responder = (tabela, filtros, gravar, um) => {
        if(tabela === "resumo_estoque"){
            if(filtros.in) return { data: filtros.in.filter(id => estoques[id]).map(id => ({ id, dados: estoques[id] })), error: null };
            const dados = estoques[filtros.eq];
            return { data: dados ? { dados, atualizado_em: "2026-12-09T11:00:00Z", atualizado_por: "ana@exemplo.com" } : null, error: null };
        }
        if(tabela === "folder_plataformas"){
            if(gravar) window.__upserts.push(gravar);
            if(erroFolder) return { data: null, error: erroFolder };
            if(gravar) folder = { dados: gravar.linha.dados, atualizado_em: new Date().toISOString(), atualizado_por: gravar.linha.atualizado_por };
            return { data: folder, error: null };
        }
        return um ? { data: null, error: null } : { data: [], error: null, count: 0 };
    };
    const consulta = (tabela) => {
        const filtros = {};
        let gravar = null;
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok, falhou) => Promise.resolve(responder(tabela, filtros, gravar, false)).then(ok, falhou);
                if(nome === "eq") return (campo, valor) => { filtros.eq = valor; return q; };
                if(nome === "in") return (campo, valores) => { filtros.in = valores; return q; };
                if(nome === "upsert") return (linha, opcoes) => { gravar = { linha, opcoes }; return q; };
                if(nome === "maybeSingle" || nome === "single") return async () => responder(tabela, filtros, gravar, true);
                return () => q;
            }
        });
        return q;
    };
    const sessao = { user: { id: "u1", email: "teste@exemplo.com" } };
    return {
        from: consulta,
        rpc: async () => ({ data: [], error: null }),
        channel: () => ({ on(){ return this; }, subscribe(){ return this; }, track: async () => "ok", untrack: async () => "ok", send: async () => "ok", presenceState: () => ({}) }),
        auth: {
            getSession: async () => ({ data: { session: sessao }, error: null }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } }),
            signOut: async () => ({ error: null })
        },
        storage: { from: () => ({}) },
        functions: { invoke: async () => ({ data: null, error: null }) }
    };
}};`;

const authFalso = `function ehAdmin(){ return Promise.resolve(false); }
function temAcesso(){ return true; }
function temFilial(){ return true; }
function existeLoginSalvo(){ return true; }
function carregarPerfil(){ return Promise.resolve({}); }
function fazerLogout(){}
function sairDoSistema(){}
function recursoDaPagina(){ return "estoque"; }
function nomeArquivoAtual(){ return "estoque.html"; }`;

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

// a CSP da página não deixa o waitForFunction: pergunta de tempos em tempos
const esperar = async (pagina, funcao, argumento, ms = 10000) => {
    const fim = Date.now() + ms;
    let valor;
    while(!(valor = await pagina.evaluate(funcao, argumento)) && Date.now() < fim) await pagina.waitForTimeout(50);
    return valor;
};

const lerFicha = (pagina) => pagina.evaluate(() => {
    const ficha = document.querySelector("#resumoEstoque .ficha");
    if(!ficha) return null;
    const texto = (seletor) => (ficha.querySelector(seletor)?.textContent || "").trim();
    return {
        patrimonio: texto("h3"),
        situacao: texto(".tag-status"),
        maquina: texto(".ficha-maquina"),
        local: texto(".ficha-local"),
        medidas: [...ficha.querySelectorAll(".ficha-medidas dt")].map(dt => `${dt.textContent}: ${dt.nextElementSibling.textContent}`),
        origem: texto(".ficha-origem"),
        copiar: !!ficha.querySelector(".btn-copiar-ficha")
    };
});

const buscar = async (pagina, texto) => {
    await pagina.fill("#buscaModelo", texto);
    return lerFicha(pagina);
};

const lerPrevia = (pagina) => pagina.evaluate(() => ({
    texto: document.querySelector("#textoPreviaFolder").textContent,
    blocos: [...document.querySelectorAll("#detalhesPreviaFolder b")]
        .map(titulo => [titulo.textContent, [...titulo.nextElementSibling.querySelectorAll("li")].map(item => item.textContent)])
}));

const subirPdf = (pagina, name, buffer) =>
    pagina.setInputFiles("#arquivoFolder", { name, mimeType: "application/pdf", buffer });

const esperarToast = (pagina, texto) =>
    esperar(pagina, (esperado) => document.querySelector("#toast").textContent === esperado, texto);

const previaAberta = (pagina) =>
    pagina.evaluate(() => !document.querySelector("#faixaPreviaFolder").classList.contains("oculto"));

// caminho de uma imagem em testes/capturas/
const captura = (nome) => path.join(saida, nome);


// abre o Chrome e roda o corpo do teste. O corpo recebe { confere, abrirPagina, captura }
function abrirEstoqueFolder(corpo){

    let falhas = 0;
    const confere = (nome, ok, extra) => {
        if(!ok) falhas++;
        console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
    };

    return (async () => {

        const navegador = await chromium.launch({ channel: "chrome", headless: true });
        const contexto = await navegador.newContext({ viewport: { width: 1300, height: 900 } });
        await contexto.addInitScript(() => {
            Object.defineProperty(navigator, "clipboard", { value: { writeText: async (texto) => { window.__copiado = texto; } }, configurable: true });
        });

        // o banco da aba que está abrindo (abrirPagina)
        let cenario = null;
        const erros = [];
        const errosConsole = [];
        // arquivos do site que não carregaram (o leitor de PDF também tem que vir)
        const naoCarregou = [];
        const doSite = (url) => new URL(url).hostname === "estoque.test";

        await contexto.route("**/*", (rota) => {
            const url = new URL(rota.request().url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso(cenario) });
            if(url.hostname !== "estoque.test") return rota.abort();
            if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
            const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
            return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
        });

        // uma aba nova com o banco do cenário: { folder (a linha de folder_plataformas ou null), erroFolder }
        const abrirPagina = async (cenarioDaAba) => {
            cenario = cenarioDaAba;
            const pagina = await contexto.newPage();
            pagina.on("pageerror", erro => erros.push(erro.message));
            pagina.on("console", mensagem => { if(mensagem.type() === "error") errosConsole.push(mensagem.text()); });
            pagina.on("requestfailed", pedido => { if(doSite(pedido.url())) naoCarregou.push(pedido.url()); });
            pagina.on("response", resposta => { if(doSite(resposta.url()) && resposta.status() >= 400) naoCarregou.push(resposta.url()); });
            await pagina.goto("http://estoque.test/estoque.html");
            await esperar(pagina, () =>
                !!document.querySelector("#folderAtualizado").textContent.trim() && !!estoqueDasFiliais.JOINVILLE && !!dadosExibidos
            );
            return pagina;
        };

        await corpo({ confere, abrirPagina, captura });

        confere("sem erros de página", erros.length === 0, erros);
        confere("todos os arquivos do site carregam", naoCarregou.length === 0, naoCarregou);
        // os pedidos para fora do site são barrados aqui (net::ERR_FAILED)
        const outros = errosConsole.filter(texto =>
            !texto.startsWith("[estoque] Falha ao ler o folder") && texto !== "Failed to load resource: net::ERR_FAILED"
        );
        confere("sem erros no console (fora o do arquivo que não é PDF)", outros.length === 0, outros);

        await navegador.close();
        console.log(falhas ? `${falhas} falha(s)` : "todos ok");
        process.exitCode = falhas ? 1 : 0;

    })().catch(e => { console.error(e); process.exit(1); });
}


module.exports = { abrirEstoqueFolder, igual, esperar, buscar, lerPrevia, subirPdf, esperarToast, previaAberta };
