// Apoio dos testes do 📍 Nos clientes do estoque (estoque.html), que eram um arquivo só, o
// teste-estoque-obras.js (e o teste-estoque-mapa.js): o estoque publicado com os endereços das obras
// (inventados), o Supabase e o Google Maps simulados, o login falso, a área de transferência e o
// window.open de mentira e as funções que leem a tela (as obras, o cartão, a barra das marcadas, a
// lista do mapa). Cada abrirPagina() é uma aba nova no mesmo navegador; usarEstoques troca o estoque
// que as próximas abas recebem. No fim, confere que não houve erro de página nem no console, fecha o
// Chrome e mostra "todos ok" ou quantas falhas. Nada aqui sai para a internet. Uso:
//
//   const { abrirEstoqueObras, lerObras } = require("./apoio-estoque-obras.js");
//   abrirEstoqueObras(async ({ confere, abrirPagina }) => {
//       const pagina = await abrirPagina();
//       ...
//   });
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const FUSO = "America/Sao_Paulo";

// hoje + n dias no fuso da página: AAAA-MM-DD, dd/mm/aaaa e o curto da tela (dd/mm; dd/mm/aa em outro ano)
const iso = (n) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(new Date(Date.now() + n * 86400000));
const br = (n) => iso(n).split("-").reverse().join("/");
const curta = (n) => {
    const [ano, mes, dia] = iso(n).split("-");
    return ano === iso(0).slice(0, 4) ? `${dia}/${mes}` : `${dia}/${mes}/${ano.slice(2)}`;
};

const mapsBusca = (texto) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(texto);

// ---------- estoque publicado e banco simulado ----------

// como vêm no relatório (inventados)
const ENDERECO = {
    alfa: "Av. Brasil, 1500 - * CENTRO BALNEARIO CAMBORIU SC",
    beta: "Rua das Palmeiras, 200 - * TABULEIRO CAMBORIU SC",
    gama: "Rodovia SC 486, S/N - * ITOUPAVA CENTRAL BLUEMENAU SC",
    delta: "Rua Um, 10 - * CENTRO BRUSQUE SC",
    zeta: "Galpão 3, Distrito Industrial"
};

const XSS = "<img src=x onerror=window.__xss=1>Delta";

const ESTOQUES = {
    1: {
        status: {
            disponivel: { WTE8: [{ p: "WTE8O079", c: "Pátio Itajaí" }] },
            locado: {
                WTE14: [
                    { p: "WTE14047", c: "CONSTRUTORA ALFA LTDA", o: "Residencial Mar Azul", en: ENDERECO.alfa, nf: "Alfa", d: br(-30), r: br(40) },
                    { p: "WTE14046", c: "CONSTRUTORA ALFA LTDA", o: "Residencial Mar Azul", en: ENDERECO.alfa, ct: "004843-01/2026", nf: "Alfa", d: br(-2), r: br(3) }
                ],
                WAE12: [{ p: "WAE12005", c: "BETA ENGENHARIA", o: "BETA ENGENHARIA", en: ENDERECO.beta, ct: "1001", d: br(-60), r: br(-2) }],
                WAD16: [
                    { p: "WAD16010", c: "GAMA LTDA", o: "Galpão Norte", en: ENDERECO.gama, d: br(-10), r: "Sem previsão" },
                    { p: "WAD16011", c: XSS, o: "Obra <b>Delta</b>", en: ENDERECO.delta, d: br(-1) }
                ],
                WTE10: [
                    { p: "WTE10003", c: "EPSILON" },
                    { p: "WTE10004", c: "ZETA", o: "Galpão 3", en: ENDERECO.zeta }
                ]
            },
            locado_manutencao: { WAE12: [{ p: "WAE12009", c: "BETA ENGENHARIA", o: "Torre B", en: ENDERECO.beta, d: br(-20), r: br(10) }] },
            manutencao: { WAD26: [{ p: "WAD2601" }] }
        },
        totais: { disponivel: 1, locado: 7, locado_manutencao: 1, manutencao: 1 },
        avisos: []
    },
    // 13 obras (mais de 12: as cidades começam fechadas)
    2: {
        status: { locado: { WTE8: Array.from({ length: 13 }, (_, i) => ({
            p: `WTE8O${100 + i}`, c: `CLIENTE ${String.fromCharCode(65 + i)}`,
            en: `Rua ${i + 1}, ${10 * (i + 1)} - CENTRO ${i < 11 ? "JOINVILLE" : "ARAQUARI"} SC`, d: br(-5), r: br(30)
        })) } },
        totais: { locado: 13 },
        avisos: []
    }
};

// publicado antes de o site guardar os endereços (Itajaí) e sem máquina locada (Joinville)
const ESTOQUES_ANTIGOS = {
    1: { status: { locado: { WTE14: [{ p: "WTE14046", c: "CONSTRUTORA ALFA LTDA", r: br(3) }] } }, totais: { locado: 1 }, avisos: [] },
    2: { status: { disponivel: { WTE8: [{ p: "WTE8O200" }] } }, totais: { disponivel: 1 }, avisos: [] }
};

// o que a busca de endereços do Google acha (o resto: ZERO_RESULTS)
const ENDERECOS = {
    "Av. Brasil, 1500 - CENTRO, Balneário Camboriú - SC": { lat: -26.99, lng: -48.63 },
    "Rua das Palmeiras, 200 - TABULEIRO, Camboriú - SC": { lat: -27.02, lng: -48.65 },
    "Rodovia SC 486, S/N - ITOUPAVA CENTRAL, Blumenau - SC": { lat: -26.85, lng: -49.07, tipo: "GEOMETRIC_CENTER" },
    "Rua Um, 10 - CENTRO, Brusque - SC": { lat: -27.098, lng: -48.917 },
    "Av. Vereador Abrahão João Francisco, 3455, Itajaí - SC": { lat: -26.93, lng: -48.70 }
};

const clienteFalso = (estoques) => `
window.__funcoes = [];
window.supabase = { createClient(){
    const estoques = ${JSON.stringify(estoques)};
    const responder = (tabela, filtros, um) => {
        if(tabela === "resumo_estoque"){
            if(filtros.in) return { data: filtros.in.filter(id => estoques[id]).map(id => ({ id, dados: estoques[id] })), error: null };
            const dados = estoques[filtros.eq];
            return { data: dados ? { dados, atualizado_em: "2026-12-09T11:00:00Z", atualizado_por: "ana@exemplo.com" } : null, error: null };
        }
        return um ? { data: null, error: null } : { data: [], error: null, count: 0 };
    };
    const consulta = (tabela) => {
        const filtros = {};
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok, falhou) => Promise.resolve(responder(tabela, filtros, false)).then(ok, falhou);
                if(nome === "eq") return (campo, valor) => { filtros.eq = valor; return q; };
                if(nome === "in") return (campo, valores) => { filtros.in = valores; return q; };
                if(nome === "maybeSingle" || nome === "single") return async () => responder(tabela, filtros, true);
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
        removeChannel: async () => "ok",
        functions: { invoke: async (nome, opcoes) => {
            window.__funcoes.push({ nome, ...opcoes.body });
            return opcoes.body.acao === "chave" ? { data: { chave: "chave-teste" }, error: null } : { data: null, error: null };
        } },
        auth: {
            getSession: async () => ({ data: { session: sessao }, error: null }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } }),
            signOut: async () => ({ error: null })
        },
        storage: { from: () => ({}) }
    };
}};`;

// Google Maps de mentira: guarda o que o site pediu (pinos, buscas, enquadramento)
const googleFalso = `
window.__marcadores = [];
window.__buscas = [];
const ENDERECOS = ${JSON.stringify(ENDERECOS)};
class LatLngFalso { constructor(lat, lng){ this.a = lat; this.b = lng; } lat(){ return this.a; } lng(){ return this.b; } }
window.google = { maps: {
    SymbolPath: { CIRCLE: 0 },
    Map: class { constructor(elemento, opcoes){ this.elemento = elemento; this.zoom = opcoes.zoom; this.centro = opcoes.center; this.limites = null; window.__mapa = this; }
        setCenter(c){ this.centro = c; } setZoom(z){ this.zoom = z; } getZoom(){ return this.zoom; } panTo(c){ this.centro = c; } fitBounds(l){ this.limites = l.pontos; } },
    Marker: class { constructor(opcoes){ this.opcoes = opcoes; this.mapa = opcoes.map; this.ouvintes = {}; window.__marcadores.push(this); }
        setMap(m){ this.mapa = m; } addListener(nome, f){ this.ouvintes[nome] = f; } },
    InfoWindow: class { setContent(c){ this.conteudo = c; window.__janela = this; } open(o){ this.aberta = o; } close(){ this.aberta = null; } },
    LatLngBounds: class { constructor(){ this.pontos = []; } extend(p){ this.pontos.push(p); } },
    Geocoder: class { async geocode(pedido){
        window.__buscas.push(pedido.address);
        const r = ENDERECOS[pedido.address];
        if(!r){ const e = new Error("nada"); e.code = "ZERO_RESULTS"; throw e; }
        return { results: [{ geometry: { location: new LatLngFalso(r.lat, r.lng), location_type: r.tipo || "ROOFTOP" }, partial_match: false,
            types: ["street_address"], address_components: [] }] };
    } }
} };
window[new URL(document.currentScript.src).searchParams.get("callback")]();`;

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
    while(!(valor = await pagina.evaluate(funcao, argumento).catch(() => false)) && Date.now() < fim) await pagina.waitForTimeout(50);
    return valor;
};

const esperarToast = (pagina, texto) =>
    esperar(pagina, (esperado) => document.querySelector("#toast").textContent === esperado, texto);

// as cidades e as obras na tela
const lerObras = (pagina) => pagina.evaluate(() => ({
    resumo: document.getElementById("resumoObras").textContent,
    cidades: [...document.querySelectorAll("#resumoEstoque .cidade-obras")].map(cidade => ({
        nome: cidade.querySelector(".cidade-nome").textContent,
        total: cidade.querySelector(".cidade-total").textContent,
        aberta: cidade.open,
        obras: [...cidade.querySelectorAll(".obra-cliente")].map(titulo => titulo.textContent.trim())
    })),
    vazio: document.querySelector("#resumoEstoque .vazio-estoque, #resumoEstoque .aviso-obras")?.textContent.trim() || ""
}));

const lerCard = (pagina, cliente) => pagina.evaluate((cliente) => {
    const card = [...document.querySelectorAll(".obra-card")].find(c => c.querySelector(".obra-cliente").textContent.trim().startsWith(cliente));
    if(!card) return null;
    return {
        cliente: card.querySelector(".obra-cliente").textContent.trim(),
        nomes: [...card.querySelectorAll(".obra-nome")].map(p => p.textContent.trim()),
        endereco: card.querySelector(".obra-endereco").textContent.replace(/\s+/g, " ").trim(),
        maps: card.querySelector(".obra-endereco a")?.href || "",
        maquinas: [...card.querySelectorAll(".obra-maquinas li")].map(li => [...li.querySelectorAll("span")].map(s => s.textContent.trim()).join(" | ")),
        prazos: [...card.querySelectorAll(".obra-maquinas .ret")].map(s => s.className),
        marcada: card.classList.contains("marcada"),
        caixa: card.querySelector("input[data-obra]").checked
    };
}, cliente);

const lerBarra = (pagina) => pagina.evaluate(() => ({
    visivel: !document.getElementById("barraMarcadas").classList.contains("oculto"),
    texto: document.getElementById("textoMarcadas").textContent,
    comMarcadas: document.querySelector(".estoque-pagina").classList.contains("com-marcadas")
}));

const lerLista = (pagina) => pagina.evaluate(() => [...document.querySelectorAll("#listaMapa .mapa-dia")].map(bloco => ({
    dia: bloco.querySelector(".mapa-dia-topo strong").textContent,
    itens: [...bloco.querySelectorAll(".mapa-parada")].map(li => li.querySelector(".mapa-num").textContent + " " + li.querySelector(".mapa-parada-titulo").textContent + " | " + li.querySelector(".mapa-parada-situacao").textContent)
})));

// o mapa acabou: nada procurando, enquadrado e a unidade W desenhada
const mapaPronto = () =>
    !document.getElementById("resumoMapa").textContent.includes("procurando") &&
    !!window.__mapa?.limites &&
    (window.__marcadores || []).some(m => m.opcoes.label.text === "W");

const caixa = (pagina, cliente) =>
    pagina.locator(".obra-card", { has: pagina.locator(".obra-cliente", { hasText: cliente }) }).locator("input[data-obra]");

const clicarBarra = (pagina, acao) => pagina.click(`#barraMarcadas [data-clique='${acao}']`);

// caminho de uma imagem em testes/capturas/
const captura = (nome) => path.join(saida, nome);


// abre o Chrome e roda o corpo do teste. O corpo recebe { confere, abrirPagina, usarEstoques, captura }
function abrirEstoqueObras(corpo){

    let falhas = 0;
    const confere = (nome, ok, extra) => {
        if(!ok) falhas++;
        console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
    };

    return (async () => {

        const navegador = await chromium.launch({ channel: "chrome", headless: true });
        const contexto = await navegador.newContext({ viewport: { width: 1300, height: 900 }, timezoneId: FUSO });
        await contexto.addInitScript(() => {
            Object.defineProperty(navigator, "clipboard", { value: { writeText: async (texto) => { window.__copiado = texto; } }, configurable: true });
            window.__abertos = [];
            window.open = (url) => { window.__abertos.push(url); return null; };
        });

        let estoquesDaVez = ESTOQUES;
        const erros = [];

        await contexto.route("**/*", (rota) => {
            const url = new URL(rota.request().url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso(estoquesDaVez) });
            if(url.hostname === "maps.googleapis.com" && url.pathname === "/maps/api/js") return rota.fulfill({ contentType: "text/javascript", body: googleFalso });
            if(url.hostname !== "estoque.test") return rota.abort();
            if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
            const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
            return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
        });

        const abrirPagina = async () => {
            const pagina = await contexto.newPage();
            pagina.on("pageerror", erro => erros.push(erro.message));
            // os pedidos para fora do site são barrados aqui (net::ERR_FAILED)
            pagina.on("console", mensagem => { if(mensagem.type() === "error" && !/ERR_FAILED|404/.test(mensagem.text())) erros.push(mensagem.text()); });
            await pagina.goto("http://estoque.test/estoque.html");
            await esperar(pagina, () => !!dadosExibidos && !!estoqueDasFiliais.JOINVILLE);
            return pagina;
        };

        // o estoque que as próximas abas recebem
        const usarEstoques = (estoques) => { estoquesDaVez = estoques; };

        await corpo({ confere, abrirPagina, usarEstoques, captura });

        confere("sem erros de página nem no console", erros.length === 0, erros);

        await navegador.close();
        console.log(falhas ? `${falhas} falha(s)` : "todos ok");
        process.exitCode = falhas ? 1 : 0;

    })().catch(e => { console.error(e); process.exit(1); });
}


module.exports = { abrirEstoqueObras, igual, br, curta, mapsBusca, XSS, ESTOQUES_ANTIGOS, esperar, esperarToast, lerObras, lerCard, lerBarra, lerLista, mapaPronto, caixa, clicarBarra };
