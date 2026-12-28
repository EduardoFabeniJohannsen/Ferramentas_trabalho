// Minhas entregas (motorista.html): 🗺️ Mapa. As entregas do motorista de hoje (sem a
// cancelada, sem os outros dias e sem a de outro dia que ele só carrega hoje na W Rental) no
// Google Maps, em tela cheia: um pino por local, numerado na ordem do horário, a lista do dia
// com o "Rota ↗" (sai da W Rental Itajaí), a janela do pino (máquina, a que volta, status,
// local; sem Editar), × e
// Esc fecham, e no celular o mapa em cima e a lista embaixo. O mapa em si é o mesmo da
// agenda (js/mapa-*.js; os detalhes dos links e da busca estão no teste-agenda-mapa.js).
// Google Maps e Supabase simulados: nada aqui sai para a internet.
const { chromium } = require("playwright-core");
const { acompanharRede } = require("./rede-parada.js");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const FUSO = "America/Sao_Paulo";

// AAAA-MM-DD de hoje + n dias, no fuso da página
const dia = (n) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(new Date(Date.now() + n * 86400000));
const ddmm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

const MOTORISTA = { id: 7, nome: "João Silva", transportadora: "Transportes Alfa" };

// na ordem do mapa, tudo hoje: 08:00 (1), 10:00 (2), 13:00 retirada (3) e entrega (4), 14:00 (5: a rua que o
// Google não entende, só a cidade), CONFIRMAR (6). Fora do mapa: a de ontem, a cancelada, a de amanhã que
// carrega hoje (8) e a de amanhã (9)
const ENTREGAS = [
    { id: 6, data: dia(-1), horario: "09:00", tipo: "Coleta", status: "Concluído", plataforma: "WTE12C090", cliente: "Antiga Ltda",
        origem_nome: "Obra Antiga", origem_endereco: "Rua Velha, 5, Itajaí/SC" },
    { id: 1, data: dia(0), horario: "10:00", tipo: "Entrega", status: "Confirmado", plataforma: "WTE14L039", cliente: "Construtora Alfa",
        destino_nome: "Obra Alfa", destino_endereco: "Rua A, 1, Itajaí/SC",
        link_destino: "https://www.google.com/maps/place/Obra/@-26.80,-48.60,17z/data=!3m1!4b1!4m6!3m5!8m2!3d-26.9011!4d-48.6522" },
    { id: 2, data: dia(0), horario: "08:00", tipo: "Coleta", status: "Em rota", plataforma: "WTE12R002", cliente: "Beta Ltda",
        origem_nome: "Obra Beta", link_origem: "-26.95, -48.70", destino_nome: "" },
    { id: 3, data: dia(0), horario: "CONFIRMAR", tipo: "Troca técnica", status: "A confirmar", plataforma: "WAE18R009", plataforma_recolha: "WTE12C001",
        cliente: "<img src=x onerror=window.__xss=1>Gama", destino_nome: "Obra Gama", destino_endereco: "Rua X, 10, Brusque/SC" },
    { id: 4, data: dia(0), horario: "13:00", tipo: "Transferência", status: "Confirmado", plataforma: "WAD16010", cliente: "Construtora Delta",
        origem_nome: "Obra 1", link_origem: "-27.1, -48.9", destino_nome: "Obra 2", destino_endereco: "Lugar Nenhum, 0, Nada/SC" },
    { id: 5, data: dia(0), horario: "09:00", tipo: "Entrega", status: "Cancelado", plataforma: "WAD16011", cliente: "Epsilon",
        destino_nome: "Obra Epsilon", destino_endereco: "Rua E, 5, Itajaí/SC" },
    { id: 7, data: dia(0), horario: "14:00", tipo: "Entrega", status: "Confirmado", plataforma: "WAE20R011", cliente: "MG Porto Belo",
        destino_nome: "Sertão da Santa Lúzia", destino_endereco: "R. Agenor P. Lino, Porto Belo - SC, 88210-000" },
    { id: 8, data: dia(1), horario: "07:00", tipo: "Entrega", status: "Confirmado", plataforma: "WAD16012", cliente: "Zeta",
        data_carregamento: dia(0) + "T16:00:00", destino_nome: "Obra Zeta", link_destino: "-27.2, -48.6" },
    { id: 9, data: dia(1), horario: "08:00", tipo: "Coleta", status: "Confirmado", plataforma: "WTE12C003", cliente: "Iota",
        origem_nome: "Obra Iota", link_origem: "-27.3, -48.6" }
];

// o que a busca de endereços do Google acha (o resto: ZERO_RESULTS)
const ENDERECOS = {
    "Rua X, 10, Brusque - SC": { lat: -27.098, lng: -48.917, tipo: "GEOMETRIC_CENTER" },
    "Av. Vereador Abrahão João Francisco, 3455, Itajaí - SC": { lat: -26.93, lng: -48.70 },
    // quando não entende a rua, o Google devolve o Brasil inteiro (o meio do país)
    "R. Agenor P. Lino, Porto Belo - SC, 88210-000": { lat: -14.235, lng: -51.9253, tipo: "APPROXIMATE", tipos: ["country", "political"] },
    "Porto Belo - SC": { lat: -27.158, lng: -48.553, tipo: "APPROXIMATE", tipos: ["locality", "political"], uf: "SC" }
};

const clienteFalso = () => `
window.__funcoes = [];
window.supabase = { createClient(){
    const consulta = () => {
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok) => ok({ data: [], error: null, count: 0 });
                return () => q;
            }
        });
        return q;
    };
    const canal = () => ({
        on(){ return this; }, subscribe(aviso){ if(typeof aviso === "function") aviso("SUBSCRIBED"); return this; },
        track: async () => "ok", untrack: async () => "ok", send: async () => "ok",
        unsubscribe: async () => "ok", presenceState: () => ({})
    });
    return {
        from: consulta,
        rpc: async (nome) => {
            if(nome !== "entregas_motorista") return { data: null, error: null };
            return { data: { motorista: window.__motorista, entregas: window.__entregas }, error: null };
        },
        functions: { invoke: async (nome, opcoes) => {
            window.__funcoes.push({ nome, ...opcoes.body });
            if(opcoes.body.acao === "chave") return { data: { chave: "chave-teste" }, error: null };
            return { data: { url: opcoes.body.url }, error: null };
        } },
        channel: canal,
        removeChannel: async () => "ok",
        auth: {
            getSession: async () => ({ data: { session: { user: { id: "u1", email: "joao@motoristas.com", app_metadata: {} } } }, error: null }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } })
        },
        storage: { from: () => ({}) }
    };
}};`;

// Google Maps de mentira: guarda o que o site pediu (pinos, buscas, enquadramento)
const googleFalso = `
window.__srcGoogle = document.currentScript.src;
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
            types: r.tipos || ["street_address"], address_components: r.uf ? [{ short_name: r.uf, long_name: r.uf, types: ["administrative_area_level_1", "political"] }] : [] }] };
    } }
} };
window[new URL(document.currentScript.src).searchParams.get("callback")]();`;

const authFalso = `
function ehAdmin(){ return Promise.resolve(false); }
function temAcesso(){ return true; }
function temFilial(){ return true; }
function existeLoginSalvo(){ return true; }
function carregarPerfil(){ return Promise.resolve({}); }
function fazerLogout(){}
function recursoDaPagina(nome){ return String(nome || "").replace(/\\.html$/i, "").toLowerCase(); }
function nomeArquivoAtual(){ return "motorista.html"; }`;

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

let navegador = null;

// (a CSP barra o waitForFunction: confere de tempo em tempo)
const esperar = async (pagina, teste, tempo = 5000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

// o mapa acabou: nada procurando, enquadrado e a unidade W desenhada
const mapaPronto = () =>
    !document.getElementById("resumoMapa").textContent.includes("procurando") &&
    !!window.__mapa?.limites &&
    (window.__marcadores || []).some(m => m.opcoes.label.text === "W");

(async () => {

    navegador = await chromium.launch({ channel: "chrome", headless: true });

    const abrir = async (entregas, tela = { width: 1300, height: 900 }) => {
        const contexto = await navegador.newContext({ viewport: tela, timezoneId: FUSO });
        await contexto.route("**/*", (rota) => {
            const url = new URL(rota.request().url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso() });
            if(url.hostname === "maps.googleapis.com" && url.pathname === "/maps/api/js") return rota.fulfill({ contentType: "text/javascript", body: googleFalso });
            if(url.hostname !== "motorista.test") return rota.abort();
            if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
            const caminho = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(caminho)) return rota.fulfill({ status: 404, body: "" });
            return rota.fulfill({ contentType: tipos[path.extname(caminho)] || "text/plain", body: fs.readFileSync(caminho) });
        });
        await contexto.addInitScript(({ motorista, entregas }) => {
            window.__motorista = motorista;
            window.__entregas = entregas;
            window.__abertos = [];
            window.open = (url) => { window.__abertos.push(url); return null; };
        }, { motorista: MOTORISTA, entregas });
        const pagina = await contexto.newPage();
        const esperarRede = acompanharRede(pagina);
        const erros = [];
        pagina.on("pageerror", e => erros.push(e.message));
        pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED/.test(m.text())) erros.push(m.text()); });
        await pagina.goto("http://motorista.test/motorista.html");
        await esperarRede();
        await esperar(pagina, () => document.querySelectorAll(".entrega-motorista").length > 0);
        return { contexto, pagina, erros };
    };

    const lerLista = (pagina) => pagina.evaluate(() => [...document.querySelectorAll("#listaMapa .mapa-dia")].map(bloco => ({
        dia: bloco.querySelector(".mapa-dia-topo strong").textContent,
        itens: [...bloco.querySelectorAll(".mapa-parada")].map(li => li.querySelector(".mapa-num").textContent + " " + li.querySelector(".mapa-parada-titulo").textContent + " | " + li.querySelector(".mapa-parada-situacao").textContent)
    })));

    // ---------- computador ----------
    {
        const { contexto, pagina, erros } = await abrir(ENTREGAS);

        const botao = pagina.locator("#btnMapaMotorista");
        confere("botão 🗺️ Mapa ao lado do ↻ Atualizar", (await botao.innerText()).includes("Mapa") && await botao.isVisible());
        confere("o mapa começa fechado", !(await pagina.isVisible("#painelMapaMotorista")));

        await botao.click();
        confere("abre em tela cheia", await pagina.isVisible("#painelMapaMotorista"));
        const tela = await pagina.evaluate(() => {
            const caixa = document.getElementById("painelMapaMotorista").getBoundingClientRect();
            return { x: caixa.x, y: caixa.y, largura: caixa.width, altura: caixa.height, janela: [innerWidth, innerHeight],
                trava: document.body.classList.contains("mapa-aberto"), expandido: document.getElementById("btnMapaMotorista").getAttribute("aria-expanded") };
        });
        confere("o painel cobre a tela, a página de trás não rola e o botão diz que abriu", tela.x === 0 && tela.y === 0 && tela.largura === tela.janela[0] && tela.altura === tela.janela[1] && tela.trava && tela.expandido === "true", tela);

        confere("o mapa termina de procurar", await esperar(pagina, mapaPronto));
        await pagina.waitForTimeout(100);

        const parametros = await pagina.evaluate(() => Object.fromEntries(new URL(window.__srcGoogle).searchParams));
        confere("a chave vem da função mapa-agenda (a mesma da agenda)", parametros.key === "chave-teste" && parametros.callback === "googleMapsAgendaPronto", parametros);
        const funcoes = await pagina.evaluate(() => window.__funcoes);
        confere("função: só a chave (os links têm coordenadas)", funcoes.length === 1 && funcoes[0].nome === "mapa-agenda" && funcoes[0].acao === "chave", funcoes);
        confere("o mapa fica no #mapaMotorista", await pagina.evaluate(() => window.__mapa.elemento.id === "mapaMotorista"));

        const pinos = await pagina.evaluate(() => window.__marcadores.filter(m => m.mapa && m.opcoes.label.text !== "W").map(m => ({
            numero: m.opcoes.label.text, lat: m.opcoes.position.lat, lng: m.opcoes.position.lng, cor: m.opcoes.icon.fillColor, opacidade: m.opcoes.icon.fillOpacity
        })));
        const porNumero = Object.fromEntries(pinos.map(p => [p.numero, p]));
        confere("5 pinos (6 locais: 1 endereço que não existe; sem a de ontem e a cancelada)", pinos.length === 5 && !!porNumero["5"] && !!porNumero["6"] && !porNumero["4"], pinos.map(p => p.numero));
        confere("1: a coleta das 08:00 de hoje (coordenadas no link)", porNumero["1"]?.lat === -26.95 && porNumero["1"]?.lng === -48.70, porNumero["1"]);
        confere("2: a entrega das 10:00 (o ponto do link longo)", porNumero["2"]?.lat === -26.9011 && porNumero["2"]?.lng === -48.6522, porNumero["2"]);
        confere("3: a retirada da transferência das 13:00", porNumero["3"]?.lat === -27.1 && porNumero["3"]?.lng === -48.9, porNumero["3"]);
        confere("5: o Google devolveu o Brasil inteiro: o pino vai para a cidade (Porto Belo), apagado", porNumero["5"]?.lat === -27.158 && porNumero["5"]?.lng === -48.553 && porNumero["5"]?.opacidade === 0.55, porNumero["5"]);
        confere("6: a troca sem horário no fim do dia, pelo endereço (aproximado: pino apagado)", porNumero["6"]?.lat === -27.098 && porNumero["6"]?.opacidade === 0.55, porNumero["6"]);
        const corHoje = await pagina.evaluate((d) => corDoDia(d), dia(0));
        confere("pino na cor do dia", pinos.every(p => p.cor === corHoje), [pinos.map(p => p.cor), corHoje]);
        const unidades = await pagina.evaluate(() => window.__marcadores.filter(m => m.opcoes.label.text === "W").map(m => m.opcoes.title));
        confere("a unidade de Itajaí aparece como W", JSON.stringify(unidades) === JSON.stringify(["W Rental Itajaí"]), unidades);
        const limites = await pagina.evaluate(() => window.__mapa.limites.map(p => p.lat));
        confere("enquadra os 5 locais (nenhum no meio do Brasil)", limites.length === 5 && limites.every(lat => lat < -26), limites);

        // ---------- a lista ----------
        const lista = await lerLista(pagina);
        confere("lista: só hoje, com o título do dia da página", lista.length === 1 && lista[0].dia.startsWith(`Hoje · ${ddmm(dia(0))} · `), lista.map(b => b.dia));
        const hoje = lista[0]?.itens || [];
        confere("lista: na ordem do horário", hoje[0]?.startsWith("1 08:00 · Coleta · Beta Ltda") && hoje[1] === "2 10:00 · Entrega · Construtora Alfa | Rua A, 1, Itajaí/SC", hoje.slice(0, 2));
        confere("lista: transferência com retirada e entrega; o endereço que não existe diz o motivo", hoje[2]?.startsWith("3 13:00 · Transferência entre obras (retirada) · Construtora Delta") && hoje[3]?.includes("(entrega) · Construtora Delta | ⚠️ Sem local: não achei o endereço"), hoje.slice(2, 4));
        confere("lista: a rua não achada avisa que é só a cidade", hoje[4] === "5 14:00 · Entrega · MG Porto Belo | ≈ só a cidade (rua não achada) · R. Agenor P. Lino, Porto Belo - SC, 88210-000", hoje[4]);
        confere("lista: CONFIRMAR vira 'A confirmar' e vai para o fim do dia", hoje[5] === "6 A confirmar · Troca técnica · <img src=x onerror=window.__xss=1>Gama | ≈ aproximado · Rua X, 10, Brusque/SC", hoje[5]);
        const textoTodo = await pagina.innerText("#listaMapa");
        confere("sem a de ontem, a cancelada, a de amanhã que carrega hoje e a de amanhã", !textoTodo.includes("Antiga") && !textoTodo.includes("Epsilon") && !textoTodo.includes("Zeta") && !textoTodo.includes("Iota"), textoTodo);
        const resumo = await pagina.textContent("#resumoMapa");
        confere("resumo do mapa", resumo === "5 de 6 no mapa · 2 aproximado(s) · 1 sem local", resumo);
        await pagina.screenshot({ path: path.join(saida, "motorista-mapa.png") });

        // ---------- a janela do pino ----------
        await pagina.click("#listaMapa .mapa-parada[data-numero='6']");
        const janela = await pagina.evaluate(() => ({
            aberta: !!window.__janela?.aberta,
            texto: window.__janela?.conteudo?.innerText || window.__janela?.conteudo?.textContent,
            link: window.__janela?.conteudo?.querySelector("a")?.href,
            botoes: window.__janela?.conteudo?.querySelectorAll("button").length,
            centro: window.__mapa.centro
        }));
        confere("clicar na lista abre a janela do pino e centraliza", janela.aberta && janela.centro?.lat === -27.098, janela);
        confere("janela: número, tipo, horário, dia, cliente, máquina, a que volta e status", janela.texto?.includes(`6 · Troca técnica · A confirmar · ${ddmm(dia(0))}`) && janela.texto.includes("Máquina: WAE18R009") && janela.texto.includes("Traz de volta: WTE12C001") && janela.texto.includes("Status: A confirmar") && janela.texto.includes("Local: Obra Gama — Rua X, 10, Brusque/SC"), janela.texto);
        confere("janela: sem ✏️ Editar (o motorista só vê)", janela.botoes === 0, janela.botoes);
        confere("janela: sem link, o Abrir no Google Maps vai no ponto achado", janela.link === "https://www.google.com/maps/search/?api=1&query=-27.098,-48.917", janela.link);
        confere("texto de fora não vira HTML", !(await pagina.evaluate(() => window.__xss)));

        await pagina.click("#listaMapa .mapa-parada[data-numero='2']");
        const link2 = await pagina.evaluate(() => window.__janela.conteudo.querySelector("a").href);
        confere("janela: com link, o Abrir no Google Maps é o link da entrega", link2 === ENTREGAS[1].link_destino, link2);

        // ---------- rota do dia ----------
        await pagina.locator("#listaMapa .mapa-dia").nth(0).locator(".btn-rota-mapa").click();
        const rota = await pagina.evaluate(() => window.__abertos.pop());
        const rotaParametros = rota ? Object.fromEntries(new URL(rota).searchParams) : {};
        confere("Rota ↗ de hoje: sai da W Rental Itajaí e passa pelos locais na ordem do horário, pulando o que não achou", rota?.startsWith("https://www.google.com/maps/dir/?") && rotaParametros.origin === "-26.93,-48.7" && rotaParametros.waypoints === "-26.95,-48.7|-26.9011,-48.6522|-27.1,-48.9|-27.158,-48.553" && rotaParametros.destination === "-27.098,-48.917" && rotaParametros.travelmode === "driving", rotaParametros);

        // ---------- fechar ----------
        await pagina.keyboard.press("Escape");
        const fechado = await pagina.evaluate(() => ({
            painel: document.getElementById("painelMapaMotorista").hidden,
            trava: document.body.classList.contains("mapa-aberto"),
            expandido: document.getElementById("btnMapaMotorista").getAttribute("aria-expanded"),
            janela: !!window.__janela.aberta
        }));
        confere("Esc fecha o mapa, a janela do pino e solta a página", fechado.painel && !fechado.trava && fechado.expandido === "false" && !fechado.janela, fechado);

        const antes = await pagina.evaluate(() => ({ funcoes: window.__funcoes.length }));
        await pagina.click("#btnMapaMotorista");
        await esperar(pagina, mapaPronto);
        await pagina.waitForTimeout(100);
        const depois = await pagina.evaluate(() => ({ funcoes: window.__funcoes.length, pinos: window.__marcadores.filter(m => m.mapa && m.opcoes.label.text !== "W").length }));
        confere("abrir de novo: não pede a chave de novo e não repete pino", depois.funcoes === antes.funcoes && depois.pinos === 5, depois);
        await pagina.click(".btn-fechar-mapa");
        confere("× fecha o mapa", !(await pagina.isVisible("#painelMapaMotorista")) && !(await pagina.evaluate(() => document.body.classList.contains("mapa-aberto"))));

        confere("sem erros no console", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- celular ----------
    {
        const { contexto, pagina, erros } = await abrir(ENTREGAS, { width: 390, height: 844 });
        await pagina.click("#btnMapaMotorista");
        await esperar(pagina, mapaPronto);
        await pagina.waitForTimeout(100);
        const celular = await pagina.evaluate(() => {
            const painel = document.getElementById("painelMapaMotorista");
            const mapa = document.getElementById("mapaMotorista").getBoundingClientRect();
            const lista = document.getElementById("listaMapa").getBoundingClientRect();
            const fechar = document.querySelector(".btn-fechar-mapa").getBoundingClientRect();
            return {
                rolaDoLado: painel.scrollWidth > painel.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1,
                mapa: [Math.round(mapa.width), Math.round(mapa.height)],
                listaEmbaixo: lista.top >= mapa.bottom - 1,
                fechar: [Math.round(fechar.right), Math.round(fechar.height)],
                rolaLista: painel.scrollHeight > painel.clientHeight
            };
        });
        confere("celular: nada rola para o lado, o mapa na largura toda e a lista embaixo", !celular.rolaDoLado && celular.mapa[0] === 390 && celular.mapa[1] >= 300 && celular.listaEmbaixo, celular);
        confere("celular: o × à vista e com altura para o dedo", celular.fechar[0] <= 390 && celular.fechar[1] >= 32, celular);
        confere("celular: a tela do mapa rola até a lista", celular.rolaLista, celular);
        await pagina.screenshot({ path: path.join(saida, "motorista-mapa-celular.png") });
        await pagina.evaluate(() => { document.getElementById("painelMapaMotorista").scrollTop = 10000; });
        await pagina.screenshot({ path: path.join(saida, "motorista-mapa-celular-lista.png") });
        confere("celular: sem erros no console", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- sem entregas de hoje no mapa (a cancelada e a de amanhã que carrega hoje ficam só na lista) ----------
    {
        const { contexto, pagina, erros } = await abrir(ENTREGAS.filter(e => e.data < dia(0) || e.status === "Cancelado" || e.id === 8));
        await pagina.click("#btnMapaMotorista");
        await pagina.waitForTimeout(300);
        const texto = await pagina.textContent("#listaMapa");
        confere("sem entregas: o mapa avisa", texto.includes("Nenhuma entrega sua hoje para mostrar no mapa."), texto);
        confere("sem entregas: resumo vazio", (await pagina.textContent("#resumoMapa")) === "");
        confere("sem entregas: sem erros no console", erros.length === 0, erros);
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
