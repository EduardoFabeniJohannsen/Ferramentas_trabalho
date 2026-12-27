// Estoque (estoque.html): todas as filiais e os 🔎 Filtros. A caixa Filial (só as filiais que a
// pessoa vê, com "Todas as filiais"), o "Todas" (o estoque de cada filial junto, cada máquina com a
// dela, a hora de cada uma, a ficha com a filial certa), os filtros (filial, situação, tipo, modelo,
// marca, ano, cidade da obra e cliente: as contas de cada opção, vários juntos, as etiquetas com o
// ✕, o Limpar, a busca e o 📍 Nos clientes filtrados, a troca de filial), a planilha com todas as
// filiais (a prévia em "Todas", cada filial publicada na linha dela, a que a pessoa não vê fica de
// fora, a que o banco recusa avisa) e o celular (o envio fechado, a barra da pesquisa no alto ao
// rolar, o painel dos filtros de baixo para cima). Supabase simulado: nada sai para a internet.
const { chromium } = require("playwright-core");
const fs = require("fs");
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

// o estoque publicado de cada filial (id da linha): Itajaí, Joinville e Curitiba
const m = (p, extra = {}) => ({ p, ...extra });
const ESTOQUES = {
    1: {
        status: {
            disponivel: {
                WTE14: [m("WTE14001", { m: "JLG", f: "1930ES", a: "2022" }), m("WTE14002", { m: "Genie", a: "2019" })],
                WAE18: [m("WAE18R001", { m: "GENIE", f: "Z45", a: "2022" })]
            },
            locado: {
                WTE14: [m("WTE14003", { m: "JLG", a: "2021", c: "CONSTRUTORA ALFA", en: "Av. Brasil, 1500 - * CENTRO BALNEARIO CAMBORIU SC", r: "10/01/2027" })],
                WAD26: [m("WAD2601", { m: "Haulotte", a: "2018", c: "BETA LTDA", en: "Rua Um, 10 - * CENTRO BRUSQUE SC" })]
            }
        },
        totais: { disponivel: 3, locado: 2 },
        avisos: ["aviso da planilha de Itajaí"]
    },
    2: {
        status: { disponivel: { WTE14: [m("WTE14100", { m: "JLG", a: "2022" })] }, manutencao: { WAE18: [m("WAE18R100", { m: "Genie" })] } },
        totais: { disponivel: 1, manutencao: 1 },
        avisos: []
    },
    4: {
        status: { locado: { WTE14: [m("WTE14400", { m: "JLG", a: "2020", c: "GAMA SA", en: "Rua X, 5 - * CENTRO JOINVILLE SC" })] } },
        totais: { locado: 1 },
        avisos: []
    }
};

const HORAS = { 1: "2026-12-22T21:26:00Z", 2: "2026-12-22T16:01:00Z", 4: "2026-12-20T12:00:00Z" };

// o resumo_estoque: select (eq/maybeSingle e in) e o upsert (.select().single()); o id em
// window.__recusar dá o erro da regra do banco (antes do SQL das filiais)
const clienteFalso = `
window.__gravados = [];
window.__recusar = [];
window.supabase = { createClient(){
    const estoques = ${JSON.stringify(ESTOQUES)};
    const horas = ${JSON.stringify(HORAS)};
    const linha = (id) => ({ id, dados: estoques[id], atualizado_em: horas[id] || "2026-12-23T12:00:00Z", atualizado_por: "ana@exemplo.com" });
    const consulta = (tabela) => {
        const pedido = {};
        const responder = (um) => {
            if(tabela !== "resumo_estoque") return um ? { data: null, error: null } : { data: [], error: null };
            if(pedido.upsert){
                const id = pedido.upsert.id;
                window.__gravados.push(JSON.parse(JSON.stringify(pedido.upsert)));
                if(window.__recusar.includes(id)) return { data: null, error: { code: "23514", message: "new row violates check constraint resumo_estoque_id_check" } };
                estoques[id] = pedido.upsert.dados;
                horas[id] = "2026-12-23T12:00:00Z";
                return { data: linha(id), error: null };
            }
            if(pedido.in) return { data: pedido.in.filter(id => estoques[id]).map(linha), error: null };
            return { data: estoques[pedido.eq] ? linha(pedido.eq) : null, error: null };
        };
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok, falhou) => Promise.resolve(responder(false)).then(ok, falhou);
                if(nome === "eq") return (campo, valor) => { pedido.eq = valor; return q; };
                if(nome === "in") return (campo, valores) => { pedido.in = valores; return q; };
                if(nome === "upsert") return (dados) => { pedido.upsert = dados; return q; };
                if(nome === "maybeSingle" || nome === "single") return async () => responder(true);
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
        functions: { invoke: async () => ({ data: null, error: null }) },
        auth: {
            getSession: async () => ({ data: { session: sessao }, error: null }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } }),
            signOut: async () => ({ error: null })
        },
        storage: { from: () => ({}) }
    };
}};`;

// a pessoa vê Itajaí, Joinville e Curitiba (não as outras)
const authFalso = `function ehAdmin(){ return Promise.resolve(false); }
function temAcesso(){ return true; }
function temFilial(filial){ return ["ITAJAI", "JOINVILLE", "CURITIBA"].includes(filial); }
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

// os cards na tela: { status: { total, maquinas: ["WTE14001 Itajaí | JLG 1930ES · 2022"] } }
const lerCards = (pagina) => pagina.evaluate(() => {
    document.querySelectorAll("details.modelo-linha").forEach(item => { item.open = true; });
    return Object.fromEntries([...document.querySelectorAll("#resumoEstoque .card-status")].map(card => [
        card.querySelector("h3").textContent,
        {
            total: card.querySelector(".total").textContent,
            maquinas: [...card.querySelectorAll(".lista-maquinas li")].map(li =>
                [li.querySelector(".pat").textContent, li.querySelector(".tag-filial")?.textContent, li.querySelector(".info")?.textContent].filter(Boolean).join(" | "))
        }
    ]));
});

// os grupos do painel dos filtros: { Marca: ["JLG 4", ...] }
const lerGrupos = (pagina) => pagina.evaluate(() => Object.fromEntries([...document.querySelectorAll("#gruposFiltros .grupo-filtro")].map(grupo => [
    grupo.querySelector("summary").firstChild.textContent,
    [...grupo.querySelectorAll(".opcao-filtro")].map(linha => `${linha.querySelector("span").textContent} ${linha.querySelector("small").textContent}${linha.querySelector("input").checked ? " ✓" : ""}`)
])));

const marcar = (pagina, filtro, rotulo) => pagina.locator(`#gruposFiltros .grupo-filtro[data-filtro="${filtro}"] .opcao-filtro`, { hasText: rotulo }).first().locator("input").click();

const etiquetas = (pagina) => pagina.evaluate(() => [...document.querySelectorAll("#etiquetasFiltros > *")].map(item => item.textContent));

let navegador = null;

(async () => {

    navegador = await chromium.launch({ channel: "chrome", headless: true });
    const contexto = await navegador.newContext({ viewport: { width: 1400, height: 1000 } });
    await contexto.route("**/*", (rota) => {
        const url = new URL(rota.request().url());
        if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
        if(url.hostname !== "site.test") return rota.abort();
        if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
        const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
        if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
        return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
    });

    const pagina = await contexto.newPage();
    const erros = [];
    pagina.on("pageerror", e => erros.push(e.message));
    pagina.on("console", msg => { if(msg.type() === "error" && !/404|ERR_FAILED|Falha ao publicar/.test(msg.text())) erros.push(msg.text()); });
    pagina.on("dialog", dialogo => dialogo.accept());
    await pagina.goto("http://site.test/estoque.html");
    await esperar(pagina, () => document.querySelectorAll("#resumoEstoque .card-status").length > 0);
    confere("abrir o estoque não baixa a biblioteca da planilha (só ao escolher o arquivo)", await pagina.evaluate(() => !window.XLSX && !document.querySelector('script[src*="xlsx"]')));

    // ---------- a caixa Filial ----------
    const opcoes = await pagina.$$eval("#escolhaFilial option", lista => lista.map(opcao => [opcao.value, opcao.textContent]));
    confere("a caixa Filial: Todas as filiais e só as que a pessoa vê, na ordem das unidades",
        igual(opcoes, [["TODAS", "Todas as filiais"], ["ITAJAI", "Itajaí"], ["JOINVILLE", "Joinville"], ["CURITIBA", "Curitiba"]]), opcoes);
    confere("começa na 1ª filial (sem nada guardado)", (await pagina.inputValue("#escolhaFilial")) === "ITAJAI" && (await pagina.textContent("#tituloEstoque")) === "Estoque de plataformas - Itajaí");
    let cards = await lerCards(pagina);
    confere("uma filial: cada máquina com a marca, o modelo de fábrica e o ano; sem a etiqueta da filial",
        cards["Disponível"].maquinas.includes("WTE14001 | JLG 1930ES · 2022") && cards["Disponível"].maquinas.includes("WTE14002 | Genie · 2019") && !(await pagina.$(".tag-filial")), cards["Disponível"]);

    // ---------- Todas as filiais ----------
    await pagina.selectOption("#escolhaFilial", "TODAS");
    await esperar(pagina, () => document.getElementById("estoqueAtualizado").textContent.includes("Curitiba"));
    cards = await lerCards(pagina);
    confere("Todas: o título, os totais somados e cada máquina com a filial dela",
        (await pagina.textContent("#tituloEstoque")) === "Estoque de plataformas - Todas as filiais" &&
        cards["Disponível"].total === "4" && cards["Locado"].total === "3" && cards["Manutenção"].total === "1" &&
        cards["Locado"].maquinas.includes("WTE14400 | Curitiba | JLG · 2020") && cards["Disponível"].maquinas.includes("WTE14100 | Joinville | JLG · 2022"), cards);
    const atualizado = await pagina.textContent("#estoqueAtualizado");
    confere("Todas: a hora de cada filial", atualizado.startsWith("ATUALIZADO: Itajaí: 22/12/2026 - 18:26 · Joinville: 22/12/2026 - 13:01 · Curitiba: 20/12/2026 - 09:00"), atualizado);
    confere("Todas: o aviso de cada filial diz de qual é", (await pagina.textContent("#avisosEstoque")).includes("Itajaí: aviso da planilha de Itajaí"));
    confere("a escolha fica guardada", (await pagina.evaluate(() => localStorage.getItem("estoqueFilial"))).includes("TODAS"));
    await pagina.fill("#buscaModelo", "WTE14400");
    await esperar(pagina, () => !!document.querySelector(".card-status.ficha"));
    confere("Todas: a ficha do patrimônio diz a filial da máquina", (await pagina.textContent(".card-status.ficha")).includes("Curitiba"));
    await pagina.fill("#buscaModelo", "");
    await pagina.evaluate(() => buscarNoEstoque());

    // ---------- 🔎 Filtros ----------
    await pagina.click("#btnFiltros");
    let grupos = await lerGrupos(pagina);
    confere("o painel: um grupo por filtro, só os que escolhem algo, na ordem",
        igual(Object.keys(grupos), ["Filial", "Situação", "Tipo", "Modelo", "Marca", "Ano de fabricação", "Cidade da obra", "Cliente"]), Object.keys(grupos));
    confere("as opções com quantas máquinas: filial na ordem, marca com ou sem maiúscula junta, ano do mais novo, sem ano no fim",
        igual(grupos["Filial"], ["Itajaí 5", "Joinville 2", "Curitiba 1"]) && igual(grupos["Marca"], ["Genie 3", "Haulotte 1", "JLG 4"]) &&
        igual(grupos["Ano de fabricação"], ["2022 3", "2021 1", "2020 1", "2019 1", "2018 1", "Sem ano 1"]), grupos);
    confere("o tipo e a cidade da obra (do endereço)", igual(grupos["Tipo"], ["Tesouras elétricas 5", "Articuladas elétricas 2", "Articuladas a diesel 1"]) &&
        igual(grupos["Cidade da obra"], ["Balneário Camboriú/SC 1", "Brusque/SC 1", "Joinville/SC 1", "Sem obra (ou sem cidade) 5"]), [grupos["Tipo"], grupos["Cidade da obra"]]);
    await marcar(pagina, "marca", "JLG");
    cards = await lerCards(pagina);
    confere("marcar a marca: só as máquinas dela, sem os status vazios",
        igual(Object.keys(cards), ["Disponível", "Locado"]) && cards["Disponível"].total === "2" && cards["Locado"].total === "2", cards);
    grupos = await lerGrupos(pagina);
    confere("as contas dos outros filtros passam a contar só a marca; a da marca continua com todas",
        igual(grupos["Ano de fabricação"], ["2022 2", "2021 1", "2020 1"]) && igual(grupos["Marca"], ["Genie 3", "Haulotte 1", "JLG 4 ✓"]), grupos);
    await marcar(pagina, "ano", "2022");
    await marcar(pagina, "ano", "2020");
    cards = await lerCards(pagina);
    confere("dois anos (vale qualquer um) e a marca (valem juntos)",
        igual(cards["Disponível"].maquinas, ["WTE14001 | Itajaí | JLG 1930ES · 2022", "WTE14100 | Joinville | JLG · 2022"]) && igual(cards["Locado"].maquinas, ["WTE14400 | Curitiba | JLG · 2020"]), cards);
    confere("o botão conta os marcados; as etiquetas dizem o que está marcado e quantas sobraram",
        (await pagina.textContent("#numeroFiltros")) === "3" && igual(await etiquetas(pagina), ["3 de 8 máquinas", "Marca: JLG ✕", "Ano de fabricação: 2022, 2020 ✕", "Limpar"]) &&
        (await pagina.textContent("#btnVerFiltrados")) === "Ver 3 máquinas", await etiquetas(pagina));
    await pagina.screenshot({ path: path.join(saida, "estoque-filtros.png"), fullPage: true });
    await pagina.click("#btnVerFiltrados");
    confere("Ver as máquinas fecha o painel", await pagina.isHidden("#painelFiltros"));
    await pagina.click(".etiqueta-filtro:has-text('Ano de fabricação')");
    confere("o ✕ da etiqueta tira só aquele filtro", igual(await etiquetas(pagina), ["4 de 8 máquinas", "Marca: JLG ✕", "Limpar"]), await etiquetas(pagina));
    await pagina.fill("#buscaModelo", "WTE14");
    await pagina.evaluate(() => buscarNoEstoque());
    const busca = await pagina.$$eval(".lista-busca .pat", lista => lista.map(item => item.textContent));
    confere("a busca por modelo também filtra", igual(busca.sort(), ["WTE14001", "WTE14003", "WTE14100", "WTE14400"]), busca);
    await pagina.fill("#buscaModelo", "");
    await pagina.evaluate(() => buscarNoEstoque());
    await pagina.click("#btnFiltros");
    await marcar(pagina, "cidade", "Joinville/SC");
    await pagina.click("#btnVerFiltrados");
    await pagina.click(".btn-vista[data-vista='obras']");
    const obras = await pagina.$$eval(".obra-cliente", lista => lista.map(item => item.textContent.trim()));
    confere("o 📍 Nos clientes também filtra (cidade da obra e marca)", obras.length === 1 && obras[0].startsWith("GAMA SA"), obras);
    await pagina.click(".btn-vista[data-vista='resumo']");
    await pagina.click(".limpar-filtros");
    confere("Limpar tira todos", await pagina.isHidden("#etiquetasFiltros") && (await pagina.textContent("#numeroFiltros")) === "" && Object.keys(await lerCards(pagina)).length === await pagina.evaluate(() => STATUS_ESTOQUE.length));

    // trocar de filial: o filtro de filial some (só existe no Todas)
    await pagina.click("#btnFiltros");
    await marcar(pagina, "filial", "Joinville");
    await marcar(pagina, "marca", "Genie");
    await pagina.click("#btnVerFiltrados");
    await pagina.selectOption("#escolhaFilial", "JOINVILLE");
    await esperar(pagina, () => document.getElementById("tituloEstoque").textContent.endsWith("Joinville") && document.querySelectorAll("#resumoEstoque .card-status").length > 0);
    confere("trocar de filial tira o filtro da filial e mantém os outros", igual(await etiquetas(pagina), ["1 de 2 máquinas", "Marca: Genie ✕", "Limpar"]), await etiquetas(pagina));
    await pagina.click(".limpar-filtros");

    // ---------- a planilha com todas as filiais ----------
    const planilha = async (linhas, nome) => {
        // a planilha de teste é feita com a mesma biblioteca, baixada como o site baixa
        const bytes = await pagina.evaluate(async (linhas) => {
            await carregarSheetJS();
            const livro = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(livro, XLSX.utils.aoa_to_sheet(linhas), "Estoque");
            return Array.from(new Uint8Array(XLSX.write(livro, { type: "array", bookType: "xlsx" })));
        }, linhas);
        await pagina.setInputFiles("#arquivoEstoque", { name: nome, mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: Buffer.from(bytes) });
        await pagina.waitForTimeout(300);
    };
    const TODAS = [
        ["Patrimônio", "Status", "Localização", "Marca", "Ano", "Filial"],
        ["WTE14001", "Disponível", "", "JLG", 2022, "W RENTAL ITAJAI"],
        ["WTE14009", "Locado - Locação", "CLIENTE NOVO", "JLG", 2023, "W RENTAL ITAJAI"],
        ["WTE14100", "Disponível", "", "JLG", 2022, "W RENTAL JOINVILLE"],
        ["WAE18R400", "Disponível", "", "Genie", 2021, "W RENTAL CURITIBA"],
        ["WAE18R300", "Disponível", "", "Genie", 2021, "W RENTAL IÇARA"]
    ];
    confere("na Joinville (uma filial só), antes de enviar", (await pagina.inputValue("#escolhaFilial")) === "JOINVILLE");
    await pagina.evaluate(() => { window.__recusar = [4]; });
    await planilha(TODAS, "todas.xlsx");
    const previa = await pagina.textContent("#textoPrevia");
    confere("a prévia diz as filiais da planilha e a que fica de fora (sem acesso)",
        previa.startsWith("Arquivo: todas.xlsx, com 4 filiais: Itajaí (2), Joinville (1), Içara (1), Curitiba (1).") && previa.includes("Você não tem acesso a Içara: fica de fora."), previa);
    cards = await lerCards(pagina);
    confere("a prévia aparece em Todas as filiais, cada máquina com a filial da planilha",
        (await pagina.inputValue("#escolhaFilial")) === "TODAS" && cards["Disponível"].maquinas.includes("WAE18R300 | Içara | Genie · 2021") && cards["Locado"].maquinas.includes("WTE14009 | Itajaí | JLG · 2023"), cards);
    await pagina.click("#btnPublicar");
    await esperar(pagina, () => document.getElementById("toast").textContent.startsWith("Publicado"));
    const gravados = await pagina.evaluate(() => window.__gravados.map(g => [g.id, Object.values(g.dados.totais).reduce((a, b) => a + b, 0), JSON.stringify(g.dados).includes('"fi"')]));
    confere("publica cada filial na linha dela, sem a filial nas máquinas; a sem acesso não vai", igual(gravados, [[1, 2, false], [2, 1, false], [4, 1, false]]), gravados);
    confere("a filial que o banco recusa (antes do SQL) avisa, as outras ficam publicadas",
        (await pagina.textContent("#toast")) === "Publicado: Itajaí, Joinville. Não publicado: Curitiba (o banco ainda não aceita esta filial: falta o SQL das filiais).", await pagina.textContent("#toast"));
    await esperar(pagina, () => document.getElementById("faixaPrevia").classList.contains("oculto"));
    cards = await lerCards(pagina);
    confere("depois de publicar, Todas mostra o que ficou no banco (Curitiba com o de antes)",
        cards["Locado"].maquinas.includes("WTE14009 | Itajaí | JLG · 2023") && cards["Locado"].maquinas.includes("WTE14400 | Curitiba | JLG · 2020") && !cards["Disponível"].maquinas.some(item => item.startsWith("WAE18R400")), cards);
    await planilha([["Patrimônio", "Status"], ["WTE14001", "Disponível"]], "uma.xlsx");
    confere("em Todas, planilha sem a coluna da filial: pede para escolher a filial (sem prévia)",
        (await pagina.textContent("#toast")).startsWith("Esta planilha não diz a filial de cada máquina") && (await pagina.evaluate(() => document.getElementById("faixaPrevia").classList.contains("oculto"))), await pagina.textContent("#toast"));

    // ---------- celular ----------
    await pagina.setViewportSize({ width: 390, height: 844 });
    await pagina.reload();
    await esperar(pagina, () => document.querySelectorAll("#resumoEstoque .card-status").length > 0);
    const celular = await pagina.evaluate(() => ({
        envio: document.getElementById("dobraEnvio").open,
        rolaDoLado: document.documentElement.scrollWidth > window.innerWidth + 1,
        vazios: [...document.querySelectorAll(".card-status.sem-maquina")].filter(card => card.offsetParent).length
    }));
    confere("celular: o envio começa fechado, nada rola para o lado e os status sem máquina somem", !celular.envio && !celular.rolaDoLado && celular.vazios === 0, celular);
    await pagina.screenshot({ path: path.join(saida, "estoque-celular.png") });
    // com os modelos abertos, a página fica comprida para rolar além da barra
    await lerCards(pagina);
    await pagina.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await pagina.waitForTimeout(100);
    const barra = await pagina.evaluate(() => {
        const caixa = document.getElementById("ferramentasEstoque").getBoundingClientRect();
        const menu = document.querySelector(".topbar").getBoundingClientRect();
        return { topo: Math.round(caixa.top), menu: Math.round(menu.bottom) };
    });
    confere("celular: a pesquisa e os filtros ficam no alto ao rolar, logo abaixo do menu", Math.abs(barra.topo - barra.menu) <= 2, barra);
    await pagina.click("#btnFiltros");
    const painel = await pagina.evaluate(() => {
        const caixa = document.getElementById("painelFiltros").getBoundingClientRect();
        return { baixo: Math.round(caixa.bottom), alto: Math.round(caixa.top), largura: Math.round(caixa.width), fundo: !document.getElementById("fundoFiltros").hidden,
            abertos: [...document.querySelectorAll(".grupo-filtro")].filter(grupo => grupo.open).length };
    });
    confere("celular: o painel sobe de baixo, na largura da tela, com o fundo escuro e os grupos fechados",
        painel.baixo === 844 && painel.alto > 100 && painel.largura === 390 && painel.fundo && painel.abertos === 0, painel);
    await pagina.click(".grupo-filtro[data-filtro='marca'] summary");
    await marcar(pagina, "marca", "Genie");
    await pagina.screenshot({ path: path.join(saida, "estoque-celular-filtros.png") });
    confere("celular: o grupo aberto continua aberto depois de marcar", await pagina.evaluate(() => document.querySelector(".grupo-filtro[data-filtro='marca']").open));
    await pagina.click("#fundoFiltros", { position: { x: 200, y: 50 } });
    confere("celular: tocar no fundo fecha o painel", await pagina.isHidden("#painelFiltros"));

    confere("sem erros na página", erros.length === 0, erros);

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(async erro => {
    console.error(erro);
    await navegador?.close();
    process.exitCode = 1;
});
