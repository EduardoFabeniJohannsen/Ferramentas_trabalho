// Estoque (estoque.html): 📍 Nos clientes, onde estão as máquinas locadas, para o consultor
// visitar. Primeiro, sem navegador, a cidade que sai do endereço do relatório
// (estoque-cidades.js), nos formatos do relatório de verdade (endereços inventados). Depois a
// página: a troca de vista (guardada no navegador), as obras por cidade, o cartão da obra, a
// pesquisa, os filtros de prazo, as cidades fechadas quando são muitas obras, o ☐ Visitar com a
// 🚗 Rota, o 📋 Copiar e o Limpar, o 🗺️ Mapa das obras, a ficha do patrimônio com a obra, o
// estoque publicado antes dos endereços e o celular.
// Google Maps e Supabase simulados: nada aqui sai para a internet.
const { chromium } = require("playwright-core");
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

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

(async () => {

    // ---------- a cidade do endereço, sem navegador ----------

    const ctx = { document: { querySelectorAll: () => [] } };
    vm.createContext(ctx);
    for(const arquivo of ["helpers.js", "estoque/estoque-cidades.js"]){
        vm.runInContext(fs.readFileSync(path.join(raiz, "js", arquivo), "utf8"), ctx);
    }
    const partes = (texto) => JSON.parse(vm.runInContext(`JSON.stringify(partesEnderecoObra(${JSON.stringify(texto)}))`, ctx));

    // [endereço do relatório, cidade, UF, o texto arrumado]
    const casos = [
        ["Av. Brasil, 1500 - * CENTRO BALNEARIO CAMBORIU SC", "Balneário Camboriú", "SC", "Av. Brasil, 1500 - CENTRO, Balneário Camboriú/SC"],
        ["Rua das Palmeiras, 200 - * TABULEIRO CAMBORIU SC", "Camboriú", "SC", "Rua das Palmeiras, 200 - TABULEIRO, Camboriú/SC"],
        ["Rua Dois,, 55 - . ITAIPAVA ITAJAI SC", "Itajaí", "SC", "Rua Dois, 55 - ITAIPAVA, Itajaí/SC"],
        ["Rua Seis, 6 - * KOBRASOL SAO JOSE SC", "São José", "SC", "Rua Seis, 6 - KOBRASOL, São José/SC"],
        ["Rua Tres, 3 - CENTRO HERVAL D'OESTE SC", "Herval d'Oeste", "SC", "Rua Tres, 3 - CENTRO, Herval d'Oeste/SC"],
        ["Rodovia SC 486, S/N - * ITOUPAVA CENTRAL BLUEMENAU SC", "Blumenau", "SC", "Rodovia SC 486, S/N - ITOUPAVA CENTRAL, Blumenau/SC"],
        ["Av. Mauá, 300 - * CENTRO SAPUCAIA DO SUL SC", "Sapucaia do Sul", "RS", "Av. Mauá, 300 - CENTRO, Sapucaia do Sul/RS"],
        ["Rua Cinco, 5 - * CENTRO CURITIBA PR", "Curitiba", "PR", "Rua Cinco, 5 - CENTRO, Curitiba/PR"],
        ["Rua Quatro, 4 - CENTRO NOVACIDADE SP", "Novacidade", "SP", "Rua Quatro, 4 - CENTRO, Novacidade/SP"],
        ["Galpão 3, Distrito Industrial", "", "", "Galpão 3, Distrito Industrial"],
        ["", "", "", ""]
    ];
    const nomesCasos = [
        "com duas palavras (e não o Camboriú)", "Camboriú", "vírgula dobrada e o ponto do complemento vazio", "com acento",
        "com apóstrofo", "escrita errada no relatório (uma letra a mais)", "UF errada no relatório: acha na lista do RS", "do Paraná",
        "UF sem a lista: a última palavra", "sem UF: sem cidade", "vazio"
    ];
    casos.forEach(([endereco, cidade, uf, texto], i) => {
        const obtido = partes(endereco);
        confere(`cidade: ${nomesCasos[i]}`, obtido.cidade === cidade && obtido.uf === uf && obtido.texto === texto, obtido);
    });

    // ---------- a página ----------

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
        if(url.pathname.endsWith("/vendor/xlsx-0.18.5.full.min.js")) return rota.fulfill({ contentType: "text/javascript", body: "window.XLSX = {};" });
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

    let pagina = await abrirPagina();

    // ----- a troca de vista -----
    const inicio = await pagina.evaluate(() => ({
        vista: document.querySelector(".btn-vista.ativo")?.dataset.vista,
        barra: !document.getElementById("barraObras").classList.contains("oculto"),
        cards: !!document.querySelector("#resumoEstoque .card-status.locado")
    }));
    confere("começa no 📦 Resumo, com os cards de status", inicio.vista === "resumo" && !inicio.barra && inicio.cards, inicio);

    await pagina.click(".btn-vista[data-vista='obras']");
    const trocou = await pagina.evaluate(() => ({
        vista: document.querySelector(".btn-vista.ativo")?.dataset.vista,
        apertado: document.querySelector(".btn-vista[data-vista='obras']").getAttribute("aria-pressed"),
        barra: !document.getElementById("barraObras").classList.contains("oculto"),
        cards: !!document.querySelector("#resumoEstoque .card-status"),
        dica: document.getElementById("buscaModelo").placeholder,
        guardada: localStorage.getItem("estoqueVista")
    }));
    confere("📍 Nos clientes: no lugar dos cards, com o filtro e o 🗺️ Mapa; a vista fica guardada",
        trocou.vista === "obras" && trocou.apertado === "true" && trocou.barra && !trocou.cards &&
            trocou.dica === "🔍 Cidade, cliente, obra ou patrimônio (ex: Brusque)" && trocou.guardada === "obras", trocou);

    // ----- as obras por cidade -----
    const vista = await lerObras(pagina);
    confere("cidades: a com mais máquinas primeiro, Sem cidade no fim", igual(vista.cidades.map(c => [c.nome, c.total]), [
        ["📍 Balneário Camboriú/SC", "1 obra · 2 máquinas"],
        ["📍 Camboriú/SC", "1 obra · 2 máquinas"],
        ["📍 Blumenau/SC", "1 obra · 1 máquina"],
        ["📍 Brusque/SC", "1 obra · 1 máquina"],
        ["📍 Sem cidade", "2 obras · 2 máquinas"]
    ]), vista.cidades);
    confere("quantas obras, máquinas e cidades (só as nos clientes)", vista.resumo === "6 de 6 obras · 8 máquinas · 5 cidades", vista.resumo);
    confere("com poucas obras as cidades vêm abertas", vista.cidades.every(c => c.aberta));
    const larguras = await pagina.evaluate(() => [...document.querySelectorAll("#resumoEstoque .cidade-obras")]
        .map(cidade => Math.round(cidade.getBoundingClientRect().width) === Math.round(document.getElementById("resumoEstoque").getBoundingClientRect().width)));
    confere("cada cidade ocupa a largura toda (as obras lado a lado)", larguras.every(Boolean), larguras);
    confere("na cidade, as obras pelo nome do cliente", igual(vista.cidades[4].obras, ["EPSILON", "ZETA"]), vista.cidades[4].obras);

    const alfa = await lerCard(pagina, "CONSTRUTORA ALFA");
    confere("obra: cliente (fantasia), nome da obra, endereço arrumado e o 📍 Maps",
        alfa.cliente === "CONSTRUTORA ALFA LTDA (Alfa)" && igual(alfa.nomes, ["🏗️ Residencial Mar Azul"]) &&
            alfa.endereco === "Av. Brasil, 1500 - CENTRO, Balneário Camboriú/SC 📍 Maps" && alfa.maps === mapsBusca("Av. Brasil, 1500 - CENTRO, Balneário Camboriú - SC"), alfa);
    confere("obra: as máquinas na ordem do patrimônio, com desde, retorno perto e referência", igual(alfa.maquinas, [
        `WTE14046 | WTE14 | desde ${curta(-2)} | ⏰ retorno ${curta(3)} | Ref. 004843-01/2026`,
        `WTE14047 | WTE14 | desde ${curta(-30)} | retorno ${curta(40)}`
    ]) && igual(alfa.prazos, ["ret prazo-perto", "ret"]), alfa);

    const beta = await lerCard(pagina, "BETA");
    confere("obra: o nome igual ao do cliente não repete; a locada em manutenção entra na mesma obra",
        beta.cliente === "BETA ENGENHARIA" && igual(beta.nomes, ["🏗️ Torre B"]) && igual(beta.maquinas, [
            `WAE12005 | WAE12 | desde ${curta(-60)} | ⚠️ retorno ${curta(-2)} (passou) | Ref. 1001`,
            `WAE12009 | WAE12 | desde ${curta(-20)} | retorno ${curta(10)} | 🔧 em manutenção`
        ]) && igual(beta.prazos, ["ret prazo-passou", "ret"]), beta);

    const gama = await lerCard(pagina, "GAMA");
    confere("obra: a cidade escrita errada (BLUEMENAU) vai para Blumenau; retorno sem data",
        gama.endereco === "Rodovia SC 486, S/N - ITOUPAVA CENTRAL, Blumenau/SC 📍 Maps" &&
            igual(gama.maquinas, [`WAD16010 | WAD16 | desde ${curta(-10)} | retorno: Sem previsão`]), gama);

    const delta = await lerCard(pagina, "<img");
    confere("texto do relatório não vira HTML", delta?.cliente === XSS && igual(delta.nomes, ["🏗️ Obra <b>Delta</b>"]) && !(await pagina.evaluate(() => window.__xss)), delta);

    const epsilon = await lerCard(pagina, "EPSILON");
    confere("sem endereço: avisa, sem 📍 Maps", epsilon.endereco === "Sem endereço no estoque" && !epsilon.maps && igual(epsilon.maquinas, ["WTE10003 | WTE10"]), epsilon);
    const zeta = await lerCard(pagina, "ZETA");
    confere("endereço sem cidade: em Sem cidade, com o 📍 Maps", zeta.endereco === "Galpão 3, Distrito Industrial 📍 Maps" && zeta.maps === mapsBusca("Galpão 3, Distrito Industrial"), zeta);
    await pagina.screenshot({ path: path.join(saida, "estoque-obras.png"), fullPage: true });

    // ----- a pesquisa e os filtros de prazo -----
    const ALFA = "CONSTRUTORA ALFA LTDA (Alfa)";
    const pesquisas = [
        ["cidade", "brusque", "1 de 6 obras · 1 máquina · 1 cidade", [["📍 Brusque/SC", [XSS]]]],
        ["cidade sem acento, nas duas Camboriú", "camboriu", "2 de 6 obras · 4 máquinas · 2 cidades", [["📍 Balneário Camboriú/SC", [ALFA]], ["📍 Camboriú/SC", ["BETA ENGENHARIA"]]]],
        ["patrimônio (a obra vem com todas as máquinas)", "wae12009", "1 de 6 obras · 2 máquinas · 1 cidade", [["📍 Camboriú/SC", ["BETA ENGENHARIA"]]]],
        ["nome da obra", "torre", "1 de 6 obras · 2 máquinas · 1 cidade", [["📍 Camboriú/SC", ["BETA ENGENHARIA"]]]],
        ["referência", "004843", "1 de 6 obras · 2 máquinas · 1 cidade", [["📍 Balneário Camboriú/SC", [ALFA]]]],
        ["modelo", "WAD16", "2 de 6 obras · 2 máquinas · 2 cidades", [["📍 Blumenau/SC", ["GAMA LTDA"]], ["📍 Brusque/SC", [XSS]]]],
        ["todas as palavras", "mar azul", "1 de 6 obras · 2 máquinas · 1 cidade", [["📍 Balneário Camboriú/SC", [ALFA]]]]
    ];
    for(const [nome, texto, resumo, cidades] of pesquisas){
        await pagina.fill("#buscaModelo", texto);
        const achou = await lerObras(pagina);
        confere(`pesquisa: ${nome}`, achou.resumo === resumo && igual(achou.cidades.map(c => [c.nome, c.obras]), cidades), achou);
    }
    await pagina.fill("#buscaModelo", "alfa brusque");
    const nada = await lerObras(pagina);
    confere("pesquisa sem obra: avisa", nada.vazio === "Nenhuma obra com esta pesquisa." && nada.resumo === "0 de 6 obras · 0 máquinas · 0 cidades", nada);
    await pagina.fill("#buscaModelo", "");

    await pagina.selectOption("#filtroPrazoObras", "retorno");
    const retorno = await lerObras(pagina);
    confere("⏰ retorno em até 7 dias ou que já passou", igual(retorno.cidades.map(c => c.obras), [[ALFA], ["BETA ENGENHARIA"]]), retorno.cidades);
    await pagina.selectOption("#filtroPrazoObras", "chegaram");
    const chegaram = await lerObras(pagina);
    confere("🆕 chegaram nos últimos 7 dias", igual(chegaram.cidades.map(c => c.obras), [[ALFA], [XSS]]), chegaram.cidades);
    await pagina.fill("#buscaModelo", "delta");
    confere("o filtro e a pesquisa juntos", igual((await lerObras(pagina)).cidades.map(c => c.obras), [[XSS]]));
    await pagina.fill("#buscaModelo", "");
    await pagina.selectOption("#filtroPrazoObras", "");

    // ----- ☐ Visitar, 🚗 Rota, 📋 Copiar e Limpar -----
    confere("sem marcadas, sem a barra de baixo", !(await lerBarra(pagina)).visivel);
    await caixa(pagina, "<img").check();
    await caixa(pagina, "CONSTRUTORA ALFA").check();
    await caixa(pagina, "EPSILON").check();
    const barra = await lerBarra(pagina);
    confere("☐ Visitar: a barra de baixo diz quantas", barra.visivel && barra.texto === "3 obras marcadas" && barra.comMarcadas, barra);
    confere("a obra marcada fica destacada", (await lerCard(pagina, "<img")).marcada);
    await pagina.fill("#buscaModelo", "camboriu");
    confere("a pesquisa não desmarca as que sumiram da lista", (await lerBarra(pagina)).texto === "3 obras marcadas" && (await lerCard(pagina, "CONSTRUTORA ALFA")).caixa);
    await pagina.fill("#buscaModelo", "");
    confere("de volta à lista, continuam marcadas", (await lerCard(pagina, "<img")).caixa && (await lerCard(pagina, "EPSILON")).caixa);
    await pagina.screenshot({ path: path.join(saida, "estoque-obras-marcadas.png") });

    await clicarBarra(pagina, "abrirRotaObras");
    const rota = await pagina.evaluate(() => window.__abertos.pop());
    const rotaParametros = rota ? Object.fromEntries(new URL(rota).searchParams) : {};
    confere("🚗 Rota: sai de onde a pessoa está, na ordem em que marcou, sem a obra sem endereço",
        rota?.startsWith("https://www.google.com/maps/dir/?") && igual(rotaParametros, {
            api: "1", destination: "Av. Brasil, 1500 - CENTRO, Balneário Camboriú - SC", travelmode: "driving", waypoints: "Rua Um, 10 - CENTRO, Brusque - SC"
        }), rotaParametros);

    await clicarBarra(pagina, "copiarObrasMarcadas");
    const copiado = await esperar(pagina, () => window.__copiado);
    confere("📋 Copiar: as marcadas na ordem, com o endereço, o link do Maps e as máquinas", copiado === [
        "📍 Visitas: 3 obras",
        "",
        `*${XSS}*`, "Obra: Obra <b>Delta</b>", "Rua Um, 10 - CENTRO, Brusque/SC", mapsBusca("Rua Um, 10 - CENTRO, Brusque - SC"),
        `- WAD16011 (WAD16) · desde ${curta(-1)}`,
        "",
        "*CONSTRUTORA ALFA LTDA* (Alfa)", "Obra: Residencial Mar Azul", "Av. Brasil, 1500 - CENTRO, Balneário Camboriú/SC",
        mapsBusca("Av. Brasil, 1500 - CENTRO, Balneário Camboriú - SC"),
        `- WTE14046 (WTE14) · desde ${curta(-2)} · ⏰ retorno ${curta(3)} · Ref. 004843-01/2026`,
        `- WTE14047 (WTE14) · desde ${curta(-30)} · retorno ${curta(40)}`,
        "",
        "*EPSILON*", "Sem endereço no estoque", "- WTE10003 (WTE10)"
    ].join("\n"), copiado);
    confere("📋 Copiar avisa", await esperarToast(pagina, "Obras copiadas"));

    await caixa(pagina, "EPSILON").uncheck();
    confere("desmarcar tira da barra", (await lerBarra(pagina)).texto === "2 obras marcadas");
    await clicarBarra(pagina, "limparObrasMarcadas");
    const limpo = await pagina.evaluate(() => ({
        barra: !document.getElementById("barraMarcadas").classList.contains("oculto"),
        marcadas: document.querySelectorAll(".obra-card input[data-obra]:checked").length,
        destacadas: document.querySelectorAll(".obra-card.marcada").length
    }));
    confere("Limpar desmarca tudo e tira a barra", !limpo.barra && !limpo.marcadas && !limpo.destacadas, limpo);

    await caixa(pagina, "EPSILON").check();
    await clicarBarra(pagina, "abrirRotaObras");
    confere("🚗 Rota só com obra sem endereço: avisa e não abre nada",
        await esperarToast(pagina, "As obras marcadas não têm endereço no estoque") && (await pagina.evaluate(() => window.__abertos.length)) === 0);
    await clicarBarra(pagina, "limparObrasMarcadas");

    // ----- o 🗺️ Mapa -----
    await pagina.click("#btnMapaObras");
    const tela = await pagina.evaluate(() => {
        const caixa = document.getElementById("painelMapaObras").getBoundingClientRect();
        return { x: caixa.x, y: caixa.y, largura: caixa.width, altura: caixa.height, janela: [innerWidth, innerHeight], trava: document.body.classList.contains("mapa-aberto") };
    });
    confere("🗺️ Mapa em tela cheia; a página de trás não rola", tela.x === 0 && tela.y === 0 && tela.largura === tela.janela[0] && tela.altura === tela.janela[1] && tela.trava, tela);
    confere("o mapa termina de procurar", await esperar(pagina, mapaPronto));
    await pagina.waitForTimeout(100);

    const funcoes = await pagina.evaluate(() => window.__funcoes);
    confere("a chave do mapa vem da função mapa-agenda (a mesma da agenda)", funcoes.length === 1 && funcoes[0].nome === "mapa-agenda" && funcoes[0].acao === "chave", funcoes);
    confere("o mapa fica no #mapaObras", await pagina.evaluate(() => window.__mapa.elemento.id === "mapaObras"));
    const pinos = await pagina.evaluate(() => window.__marcadores.filter(m => m.mapa && m.opcoes.label.text !== "W")
        .map(m => [m.opcoes.label.text, m.opcoes.icon.fillColor, m.opcoes.icon.fillOpacity, m.opcoes.title])
        .sort((a, b) => a[0] - b[0]));
    confere("um pino por obra achada, na cor da cidade (o aproximado apagado)", igual(pinos, [
        ["1", "#60a5fa", 1, "1. CONSTRUTORA ALFA LTDA · 2 máquinas"],
        ["2", "#f472b6", 1, "2. BETA ENGENHARIA · 2 máquinas"],
        ["3", "#34d399", 0.55, "3. GAMA LTDA · 1 máquina"],
        ["4", "#fbbf24", 1, `4. ${XSS} · 1 máquina`]
    ]), pinos);
    const unidades = await pagina.evaluate(() => window.__marcadores.filter(m => m.opcoes.label.text === "W").map(m => m.opcoes.title));
    confere("a unidade de Itajaí aparece como W", igual(unidades, ["W Rental Itajaí"]), unidades);

    const lista = await lerLista(pagina);
    confere("a lista do mapa por cidade, na ordem da lista (a obra sem endereço não entra)", igual(lista, [
        { dia: "📍 Balneário Camboriú/SC", itens: ["1 CONSTRUTORA ALFA LTDA · 2 máquinas | Av. Brasil, 1500 - CENTRO, Balneário Camboriú/SC"] },
        { dia: "📍 Camboriú/SC", itens: ["2 BETA ENGENHARIA · 2 máquinas | Rua das Palmeiras, 200 - TABULEIRO, Camboriú/SC"] },
        { dia: "📍 Blumenau/SC", itens: ["3 GAMA LTDA · 1 máquina | ≈ aproximado · Rodovia SC 486, S/N - ITOUPAVA CENTRAL, Blumenau/SC"] },
        { dia: "📍 Brusque/SC", itens: [`4 ${XSS} · 1 máquina | Rua Um, 10 - CENTRO, Brusque/SC`] },
        { dia: "📍 Sem cidade", itens: ["5 ZETA · 1 máquina | ⚠️ Sem local: não achei o endereço"] }
    ]), lista);
    const resumoMapa = await pagina.textContent("#resumoMapa");
    confere("resumo do mapa", resumoMapa === "4 de 5 no mapa · 1 aproximado(s) · 1 sem local", resumoMapa);
    await pagina.screenshot({ path: path.join(saida, "estoque-obras-mapa.png") });

    const rotas = await pagina.evaluate(() => [...document.querySelectorAll("#listaMapa .btn-rota-mapa")].map(b => [!b.disabled, b.title]));
    confere("Rota ↗ de cada cidade (desligada na que não achou nenhum local)",
        igual(rotas.map(r => r[0]), [true, true, true, true, false]) &&
            rotas[0][1] === "Abre no Google Maps a rota pelas obras de Balneário Camboriú/SC, saindo de onde você está (na ordem da lista, até 10)", rotas);
    await pagina.locator("#listaMapa .mapa-dia").nth(1).locator(".btn-rota-mapa").click();
    const rotaCidade = Object.fromEntries(new URL(await pagina.evaluate(() => window.__abertos.pop())).searchParams);
    confere("Rota ↗ da cidade: sai de onde a pessoa está (sem origin)", igual(rotaCidade, { api: "1", destination: "-27.02,-48.65", travelmode: "driving" }), rotaCidade);

    await pagina.click("#listaMapa .mapa-parada[data-numero='2']");
    const janela = await pagina.evaluate(() => {
        const conteudo = window.__janela?.conteudo;
        return {
            aberta: !!window.__janela?.aberta,
            titulo: conteudo?.querySelector("strong")?.textContent,
            cliente: conteudo?.querySelector(".mapa-info-cliente")?.textContent,
            linhas: [...(conteudo?.querySelectorAll(".mapa-info-linha") || [])].map(linha => linha.textContent),
            precisao: conteudo?.querySelector(".mapa-info-precisao")?.textContent,
            link: conteudo?.querySelector("a")?.href,
            botao: conteudo?.querySelector("button")?.textContent
        };
    });
    confere("janela do pino: cidade, cliente, obra, endereço e as máquinas", janela.aberta && janela.titulo === "2 · Camboriú/SC" && janela.cliente === "BETA ENGENHARIA" && igual(janela.linhas, [
        "Obra: Torre B",
        "Endereço: Rua das Palmeiras, 200 - TABULEIRO, Camboriú/SC",
        `Máquina: WAE12005 (WAE12) · desde ${curta(-60)} · ⚠️ retorno ${curta(-2)} (passou) · Ref. 1001`,
        `Máquina: WAE12009 (WAE12) · desde ${curta(-20)} · retorno ${curta(10)} · 🔧 em manutenção`
    ]), janela);
    confere("janela do pino: o Abrir no Google Maps no ponto achado e o ☐ Visitar",
        janela.link === "https://www.google.com/maps/search/?api=1&query=-27.02,-48.65" && janela.precisao === "📍 Achado pelo endereço" && janela.botao === "☐ Visitar", janela);
    await pagina.evaluate(() => window.__janela.conteudo.querySelector("button").click());
    confere("o ☐ Visitar do pino marca a obra (a mesma da lista)",
        (await pagina.evaluate(() => window.__janela.conteudo.querySelector("button").textContent)) === "✅ Marcada para visitar" && (await lerCard(pagina, "BETA")).caixa);

    await pagina.keyboard.press("Escape");
    const fechado = await pagina.evaluate(() => ({
        painel: document.getElementById("painelMapaObras").hidden,
        trava: document.body.classList.contains("mapa-aberto"),
        janela: !!window.__janela.aberta
    }));
    confere("Esc fecha o mapa e a janela do pino", fechado.painel && !fechado.trava && !fechado.janela, fechado);
    confere("fechado o mapa, a barra mostra a marcada no pino", (await lerBarra(pagina)).texto === "1 obra marcada");
    await clicarBarra(pagina, "limparObrasMarcadas");

    await pagina.fill("#buscaModelo", "brusque");
    await pagina.click("#btnMapaObras");
    await esperar(pagina, () => !document.getElementById("resumoMapa").textContent.includes("procurando") && document.querySelectorAll("#listaMapa .mapa-parada").length === 1);
    const soBrusque = await lerLista(pagina);
    const corBrusque = await pagina.evaluate(() => window.__marcadores.filter(m => m.mapa && m.opcoes.label.text !== "W").map(m => m.opcoes.icon.fillColor));
    confere("o mapa segue a pesquisa da lista (e a cor, a ordem do mapa aberto)",
        soBrusque.length === 1 && soBrusque[0].dia === "📍 Brusque/SC" && soBrusque[0].itens[0].startsWith("1 ") && igual(corBrusque, ["#60a5fa"]), { soBrusque, corBrusque });
    confere("abrir de novo não pede a chave de novo", (await pagina.evaluate(() => window.__funcoes.length)) === 1);
    await pagina.click(".btn-fechar-mapa");
    confere("× fecha o mapa", !(await pagina.isVisible("#painelMapaObras")) && !(await pagina.evaluate(() => document.body.classList.contains("mapa-aberto"))));

    await pagina.fill("#buscaModelo", "epsilon");
    await pagina.click("#btnMapaObras");
    confere("sem obra com endereço na lista: o mapa avisa", (await pagina.textContent("#listaMapa")) === "Nenhuma obra com endereço na lista para mostrar no mapa.");
    await pagina.keyboard.press("Escape");
    await pagina.fill("#buscaModelo", "");

    // ----- a ficha do patrimônio (📦 Resumo) -----
    await pagina.click(".btn-vista[data-vista='resumo']");
    const voltou = await pagina.evaluate(() => ({
        barra: !document.getElementById("barraObras").classList.contains("oculto"),
        dica: document.getElementById("buscaModelo").placeholder,
        cards: !!document.querySelector("#resumoEstoque .card-status.locado")
    }));
    confere("de volta ao 📦 Resumo: os cards, sem o filtro das obras", !voltou.barra && voltou.cards && voltou.dica === "🔍 Buscar modelo ou patrimônio (ex: WAD26 ou WTE14046)", voltou);
    await pagina.fill("#buscaModelo", "WTE14046");
    const fichaObra = await pagina.evaluate(() => {
        const linha = document.querySelector("#resumoEstoque .ficha .ficha-obra");
        return linha ? { texto: linha.textContent.replace(/\s+/g, " ").trim(), link: linha.querySelector("a")?.href } : null;
    });
    confere("ficha da máquina locada: a obra, o endereço, desde quando e o Maps",
        fichaObra?.texto === `📍 Residencial Mar Azul — Av. Brasil, 1500 - CENTRO, Balneário Camboriú/SC · desde ${br(-2)} Abrir no Maps ↗` &&
            fichaObra.link === mapsBusca("Av. Brasil, 1500 - CENTRO, Balneário Camboriú - SC"), fichaObra);
    await pagina.fill("#buscaModelo", "WTE8O079");
    confere("ficha da máquina no pátio: sem a obra", await pagina.evaluate(() => !!document.querySelector("#resumoEstoque .ficha") && !document.querySelector("#resumoEstoque .ficha-obra")));
    await pagina.fill("#buscaModelo", "");
    await pagina.click(".btn-vista[data-vista='obras']");

    // ----- muitas obras: as cidades fechadas -----
    await pagina.click(".btn-filial[data-filial='JOINVILLE']");
    await esperar(pagina, () => document.getElementById("resumoObras").textContent.startsWith("13 de 13"));
    let jlle = await lerObras(pagina);
    confere("muitas obras (13): as cidades começam fechadas", igual(jlle.cidades.map(c => [c.nome, c.total, c.aberta]), [
        ["📍 Joinville/SC", "11 obras · 11 máquinas", false], ["📍 Araquari/SC", "2 obras · 2 máquinas", false]
    ]), jlle.cidades);
    await pagina.click(".cidade-obras[data-cidade='Araquari/SC'] > summary");
    await pagina.fill("#buscaModelo", "cliente");
    jlle = await lerObras(pagina);
    confere("com pesquisa, as cidades abrem", jlle.cidades.every(c => c.aberta), jlle.cidades.map(c => c.aberta));
    await pagina.fill("#buscaModelo", "");
    jlle = await lerObras(pagina);
    confere("sem a pesquisa, a cidade que a pessoa abriu continua aberta", igual(jlle.cidades.map(c => c.aberta), [false, true]), jlle.cidades.map(c => c.aberta));

    await pagina.click(".cidade-obras[data-cidade='Joinville/SC'] > summary");
    for(const letra of "ABCDEFGHIJK") await caixa(pagina, `CLIENTE ${letra}`).check();
    confere("mais de 10 marcadas: a barra avisa", (await lerBarra(pagina)).texto === "11 obras marcadas (a rota leva as 10 primeiras)");
    await clicarBarra(pagina, "abrirRotaObras");
    confere("🚗 Rota com mais de 10: avisa", await esperarToast(pagina, "O Google Maps abre até 10 paradas: foram as 10 primeiras marcadas"));
    const rotaLonga = Object.fromEntries(new URL(await pagina.evaluate(() => window.__abertos.pop())).searchParams);
    const caminho = (rotaLonga.waypoints || "").split("|");
    confere("🚗 Rota com mais de 10: as 10 primeiras marcadas",
        rotaLonga.destination === "Rua 10, 100 - CENTRO, Joinville - SC" && caminho.length === 9 &&
            caminho[0] === "Rua 1, 10 - CENTRO, Joinville - SC" && caminho[8] === "Rua 9, 90 - CENTRO, Joinville - SC", rotaLonga);
    await clicarBarra(pagina, "limparObrasMarcadas");
    await pagina.click(".btn-filial[data-filial='ITAJAI']");
    await esperar(pagina, () => document.getElementById("resumoObras").textContent.startsWith("6 de 6"));

    // ----- celular -----
    await pagina.setViewportSize({ width: 390, height: 844 });
    await caixa(pagina, "CONSTRUTORA ALFA").check();
    const celular = await pagina.evaluate(() => {
        const barra = document.getElementById("barraMarcadas").getBoundingClientRect();
        return {
            rolaDoLado: document.documentElement.scrollWidth > innerWidth + 1,
            barra: [Math.round(barra.left), Math.round(barra.right), Math.round(barra.bottom)]
        };
    });
    confere("celular: nada rola para o lado e a barra das marcadas cabe na tela", !celular.rolaDoLado && celular.barra[0] >= 0 && celular.barra[1] <= 390 && celular.barra[2] <= 844, celular);
    await pagina.screenshot({ path: path.join(saida, "estoque-obras-celular.png") });
    await clicarBarra(pagina, "limparObrasMarcadas");
    await pagina.close();

    // ----- a vista guardada -----
    pagina = await abrirPagina();
    const guardada = await pagina.evaluate(() => ({
        vista: document.querySelector(".btn-vista.ativo")?.dataset.vista,
        barra: !document.getElementById("barraObras").classList.contains("oculto"),
        obras: document.querySelectorAll(".obra-card").length
    }));
    confere("ao abrir de novo, volta no 📍 Nos clientes", guardada.vista === "obras" && guardada.barra && guardada.obras === 6, guardada);
    await pagina.close();

    // ----- estoque publicado antes dos endereços -----
    estoquesDaVez = ESTOQUES_ANTIGOS;
    pagina = await abrirPagina();
    const antigo = await lerObras(pagina);
    confere("estoque publicado antes dos endereços: avisa para subir a planilha de novo",
        antigo.vazio.startsWith("⚠️ Este estoque foi publicado antes de o site guardar os endereços das obras.") && antigo.resumo === "" && !antigo.cidades.length, antigo);
    await pagina.click(".btn-filial[data-filial='JOINVILLE']");
    await esperar(pagina, () => !!document.querySelector("#resumoEstoque .vazio-estoque"));
    const semLocadas = await lerObras(pagina);
    confere("sem máquina locada: avisa (sem o 0 de 0 obras)", semLocadas.vazio === "Nenhuma máquina locada neste estoque." && semLocadas.resumo === "", semLocadas);
    await pagina.close();

    confere("sem erros de página nem no console", erros.length === 0, erros);

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(e => { console.error(e); process.exit(1); });
