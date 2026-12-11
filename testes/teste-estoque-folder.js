// Ficha do patrimônio e 📄 Atualizar folder (estoque.html). Primeiro a leitura das tabelas do
// folder, sem navegador, num folder de mentira com os casos do folder de verdade (nome do modelo
// no meio do grupo, linha fora dos grupos, máquina sem nome, número escrito diferente, espaço no
// meio do nome). Depois a página: a ficha de cada caso (versão pelo modelo de fábrica, pela marca,
// faixa do modelo, outra filial, fora do estoque, fora do folder), o 📋 Copiar e o folder novo em
// PDF (gerado aqui) lido pelo pdf.js de verdade: prévia, publicar, PDF sem tabelas, arquivo que
// não é PDF, sem folder publicado e sem o SQL.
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

// ---------- folder de mentira ----------

// centro de cada coluna (página deitada, 842 de largura)
const X = {
    modelo: 60, altura: 120, comprimento: 180, largura: 240, alturaRetraida: 300, carga: 360,
    pessoas: 410, alcance: 460, peso: 520, modeloFabrica: 610, fabricante: 720
};

// pedaço de texto centrado em x (largura aproximada da Helvetica); h = tamanho da letra
const pedaco = (s, centro, y, h = 6) => {
    const w = s.length * h * 0.5;
    return { s, x: centro - w / 2, y, w, h };
};

// cabeçalho em duas linhas, como no folder
const CABECALHO = {
    modelo: ["Modelo", "W Rental"], altura: ["Altura de", "trabalho"], comprimento: ["Comprimento", "(m)"],
    largura: ["Largura", "(m)"], alturaRetraida: ["Altura", "retraída"], carga: ["Carga", "(kg)"],
    pessoas: ["Pessoas", ""], alcance: ["Alcance", "horizontal"], peso: ["Peso do", "equipamento"],
    modeloFabrica: ["Modelo do", "fabricante"], fabricante: ["Fabricante", ""]
};

const MEDIDAS = ["altura", "comprimento", "largura", "alturaRetraida", "carga", "pessoas", "alcance", "peso"];

// m = os valores na ordem de MEDIDAS ("" = célula vazia)
const linha = (modeloFabrica, fabricante, m) =>
    ({ modeloFabrica, fabricante, ...Object.fromEntries(MEDIDAS.map((campo, i) => [campo, m[i] || ""])) });

// grupos = [[nome do modelo W Rental (null = linha sem nome), [linhas]]]. O nome fica no meio
// das linhas do grupo (ou na 1ª, com alinhar "topo"). sem = colunas que a tabela não tem
function tabela(topo, grupos, { sem = [], alinhar = "centro" } = {}){
    const itens = [];
    Object.entries(CABECALHO).filter(([campo]) => !sem.includes(campo)).forEach(([campo, [cima, baixo]]) => {
        itens.push(pedaco(cima, X[campo], topo));
        if(baixo) itens.push(pedaco(baixo, X[campo], topo - 8));
    });
    let y = topo - 20;
    grupos.forEach(([nome, linhas]) => {
        const ys = linhas.map(() => (y -= 12) + 12);
        linhas.forEach((dados, i) => Object.entries(dados).forEach(([campo, texto]) => {
            if(texto) itens.push(pedaco(texto, X[campo], ys[i]));
        }));
        if(nome) itens.push(pedaco(nome, X.modelo, alinhar === "topo" ? ys[0] : (ys[0] + ys[ys.length - 1]) / 2, 7));
    });
    return itens;
}

const TESOURAS = (novo) => [
    ["WTE8O", [
        linha("GS1930", "GENIE", ["7,79", "1,83", "0,76", "2,13", "227", "2", "", novo ? "1.250" : "1.226"]),
        linha("1930ES", "JLG", ["7,72", "1,83", "0,76", "2,15", "230", "2", "", "1.270"]),
        linha("", "LGMG", ["7,80", "1,85", "0,81", "2,20", "230", "2", "", "1.350"])
    ]],
    ["WTE10", [
        linha("COMPACT 10", "HAULOT TE", ["10,00", "2,46", "0,81", "2,39", "450", "3", "", "2.500"]),
        linha("GS2646", "GENIE", ["9.92", "2,44", "1,17", "2,26", "454", "3", "", "2.267"])
    ]],
    // o folder esqueceu de juntar esta célula com a de um modelo
    [null, [linha("", "LGMG", ["12,00", "2,48", "1,17", "2,40", "320", "2", "", "2.700"])]],
    ["W TE12R", [linha("COMPACT 12RTE", "HAULOTTE", ["12,00", "3,80", "2,30", "2,60", "450", "4", "", "4.900"])]]
];

// capa, tesouras, articuladas (duas tabelas) e quick up (com nota no pé). O novo: o peso da
// GS1930 mudou, o WAE16R saiu e o WQ9 entrou
function paginasFolder(novo){
    const capa = [pedaco("FOLDER DE PLATAFORMAS", 420, 400, 24), pedaco("Plataformas elevatórias para locação", 420, 360, 12)];
    const tesouras = [pedaco("TESOURAS", 30, 470, 14), ...tabela(540, TESOURAS(novo), { sem: ["alcance"] })];
    const articuladas = [
        ...tabela(540, [["WAE12", [
            linha("Z34/22N", "GENIE", ["12,52", "4,01", "1,52", "2,00", "227", "2", "6,71", "4.990"]),
            linha("E300A JP", "JLG", ["11,00", "3,94", "1,50", "2,00", "200", "2", "6,50", "7,300"])
        ]]]),
        ...(novo ? [] : [
            pedaco("ARTICULADAS COM JIB", 60, 460, 10),
            ...tabela(430, [["W AE16R", [linha("A16JE", "LGMG", ["16,00", "5,50", "1,80", "2,10", "230", "2", "8,00", "6.600"])]]])
        ])
    ];
    const quickUp = [
        ...tabela(540, [
            ["WQ8", [linha("QUICK UP 8", "HAULOTTE", ["8,00", "1,40", "0,74", "1,98", "136", "", "", "450"])]],
            ...(novo ? [["WQ9", [
                linha("QUICK UP 9", "HAULOTTE", ["9,00", "1,45", "0,74", "2,00", "136", "", "", "480"]),
                linha("QS-9", "GENIE", ["9,10", "1,40", "0,76", "1,99", "130", "", "", "470"])
            ]]] : [])
        ], { sem: ["pessoas", "alcance"] }),
        pedaco("* Medidas do fabricante. Podem mudar sem aviso.", 200, 80, 5)
    ];
    return [capa, tesouras, articuladas, quickUp];
}

// PDF de verdade (Helvetica, um texto por pedaço) para o pdf.js do navegador ler
function gerarPdf(paginas){
    const escapar = (texto) => texto.replace(/[\\()]/g, (letra) => "\\" + letra);
    const corpos = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        `<< /Type /Pages /Kids [${paginas.map((_, i) => `${4 + 2 * i} 0 R`).join(" ")}] /Count ${paginas.length} >>`,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
    ];
    paginas.forEach((itens, i) => {
        const conteudo = itens
            .map(item => `BT /F1 ${item.h} Tf 1 0 0 1 ${item.x.toFixed(2)} ${item.y.toFixed(2)} Tm (${escapar(item.s)}) Tj ET`)
            .join("\n");
        corpos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + 2 * i} 0 R >>`);
        corpos.push(`<< /Length ${Buffer.byteLength(conteudo, "latin1")} >>\nstream\n${conteudo}\nendstream`);
    });
    let pdf = "%PDF-1.4\n";
    const posicoes = corpos.map((corpo, i) => {
        const posicao = Buffer.byteLength(pdf, "latin1");
        pdf += `${i + 1} 0 obj\n${corpo}\nendobj\n`;
        return posicao;
    });
    const xref = Buffer.byteLength(pdf, "latin1");
    pdf += `xref\n0 ${corpos.length + 1}\n0000000000 65535 f \n` + posicoes.map(p => `${String(p).padStart(10, "0")} 00000 n \n`).join("");
    pdf += `trailer\n<< /Size ${corpos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Buffer.from(pdf, "latin1");
}

// ---------- estoque publicado e banco simulado ----------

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

(async () => {

    // ---------- leitura das tabelas, sem navegador ----------

    const ctx = { document: { querySelectorAll: () => [] } };
    vm.createContext(ctx);
    for(const arquivo of ["helpers.js", "folder-plataformas.js", "estoque/estoque-folder-leitura.js"]){
        vm.runInContext(fs.readFileSync(path.join(raiz, "js", arquivo), "utf8"), ctx);
    }
    const ler = (paginas) => { ctx.__paginas = paginas; return JSON.parse(vm.runInContext("JSON.stringify(lerFolder(__paginas))", ctx)); };
    const chamar = (funcao, texto) => JSON.parse(vm.runInContext(`JSON.stringify(${funcao}(${JSON.stringify(texto)}))`, ctx));
    const resumo = (maquina) => [maquina.modelo, maquina.fabricante, maquina.modeloFabrica, ...MEDIDAS.map(campo => maquina[campo])].join("|");

    const lido = ler(paginasFolder(false));
    confere("lê as máquinas de todas as tabelas (fabricante sem espaço, nome do modelo sem espaço)", igual(lido.maquinas.map(resumo), [
        "WTE8O|GENIE|GS1930|7.79|1.83|0.76|2.13|227|2||1226",
        "WTE8O|JLG|1930ES|7.72|1.83|0.76|2.15|230|2||1270",
        "WTE8O|LGMG||7.8|1.85|0.81|2.2|230|2||1350",
        "WTE10|HAULOTTE|COMPACT 10|10|2.46|0.81|2.39|450|3||2500",
        "WTE10|GENIE|GS2646|9.92|2.44|1.17|2.26|454|3||2267",
        "WTE10|LGMG||12|2.48|1.17|2.4|320|2||2700",
        "WTE12R|HAULOTTE|COMPACT 12RTE|12|3.8|2.3|2.6|450|4||4900",
        "WAE12|GENIE|Z34/22N|12.52|4.01|1.52|2|227|2|6.71|4990",
        "WAE12|JLG|E300A JP|11|3.94|1.5|2|200|2|6.5|7300",
        "WAE16R|LGMG|A16JE|16|5.5|1.8|2.1|230|2|8|6600",
        "WQ8|HAULOTTE|QUICK UP 8|8|1.4|0.74|1.98|136|||450"
    ]), lido.maquinas.map(resumo));
    confere("avisos: linha fora dos grupos, máquina sem nome e número escrito diferente", igual(lido.avisos, [
        "Linha(s) fora dos grupos de modelo no folder (ficaram no modelo de cima, confira): WTE10 LGMG",
        "2 máquina(s) sem o nome do modelo do fabricante no folder (a ficha acha pela marca): WTE8O LGMG, WTE10 LGMG",
        "Número(s) escrito(s) diferente no folder (o site entendeu como medida normal): WTE10 GENIE GS2646: altura de trabalho \"9.92\", WAE12 JLG E300A JP: peso \"7,300\""
    ]), lido.avisos);

    const semFora = TESOURAS(false).filter(([nome]) => nome);
    const topo = ler([tabela(540, semFora, { sem: ["alcance"], alinhar: "topo" })]);
    confere("nome do modelo no topo do grupo também vale", igual(topo.maquinas.map(maquina => maquina.modelo), ["WTE8O", "WTE8O", "WTE8O", "WTE10", "WTE10", "WTE12R"]) && !topo.avisos.some(aviso => aviso.startsWith("Linha(s) fora")), topo);

    const semFabricante = ler([[], tabela(540, semFora, { sem: ["modeloFabrica", "fabricante"] })]);
    confere("tabela sem coluna obrigatória fica de fora, com aviso", !semFabricante.maquinas.length && igual(semFabricante.avisos, ["Página 2: tabela sem a coluna modelo do fabricante, fabricante (ficou de fora)"]), semFabricante.avisos);

    const semNomes = ler([tabela(540, [[null, semFora[1][1]]], { sem: ["alcance"] })]);
    confere("linhas sem nenhum modelo W Rental ficam de fora, com aviso", !semNomes.maquinas.length && semNomes.avisos[0] === "Página 1: 2 linha(s) sem o modelo W Rental (ficaram de fora)", semNomes.avisos);

    const estranho = ler([tabela(540, [["WQ8", [linha("QUICK UP 8", "HAULOTTE", ["8,00", "1,40", "0,74", "1,98", "200/120", "-", "—", "450"])]]])]);
    confere(
        "número que não entende fica em branco, com aviso; traço é célula vazia",
        estranho.maquinas[0].carga === null && estranho.maquinas[0].pessoas === null && estranho.maquinas[0].alcance === null &&
            igual(estranho.avisos, ["Número(s) que o site não entendeu (ficaram em branco): WQ8 HAULOTTE QUICK UP 8: carga \"200/120\""]),
        estranho
    );

    const casos = [
        ["metrosFolder", "7,79", { valor: 7.79, diferente: false }],
        ["metrosFolder", "17.70", { valor: 17.7, diferente: true }],
        ["metrosFolder", " 9 ", { valor: 9, diferente: false }],
        ["metrosFolder", "", { valor: null }],
        ["metrosFolder", "–", { valor: null }],
        ["metrosFolder", "7,795", { valor: null, erro: true }],
        ["metrosFolder", "123,4", { valor: null, erro: true }],
        ["quilosFolder", "1.226", { valor: 1226, diferente: false }],
        ["quilosFolder", "7,300", { valor: 7300, diferente: true }],
        ["quilosFolder", "12500", { valor: 12500, diferente: false }],
        ["quilosFolder", "1.2", { valor: null, erro: true }],
        ["pessoasFolder", "2", { valor: 2 }],
        ["pessoasFolder", "2 a 3", { valor: null, erro: true }]
    ];
    for(const [funcao, texto, esperado] of casos){
        const obtido = chamar(funcao, texto);
        confere(`${funcao}("${texto}")`, igual(obtido, esperado), obtido);
    }

    // ---------- a página ----------

    const FOLDER = {
        dados: { arquivo: "folder.pdf", maquinas: lido.maquinas, avisos: lido.avisos },
        atualizado_em: "2026-12-08T13:30:00Z",
        atualizado_por: "ana@exemplo.com"
    };
    const PDF_NOVO = gerarPdf(paginasFolder(true));
    const lidoNovo = ler(paginasFolder(true));

    const navegador = await chromium.launch({ channel: "chrome", headless: true });
    const contexto = await navegador.newContext({ viewport: { width: 1300, height: 900 } });
    await contexto.addInitScript(() => {
        Object.defineProperty(navigator, "clipboard", { value: { writeText: async (texto) => { window.__copiado = texto; } }, configurable: true });
    });

    let cenario = { folder: FOLDER };
    const erros = [];
    const errosConsole = [];
    // arquivos do site que não carregaram (o leitor de PDF também tem que vir)
    const naoCarregou = [];
    const doSite = (url) => new URL(url).hostname === "estoque.test";

    await contexto.route("**/*", (rota) => {
        const url = new URL(rota.request().url());
        if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso(cenario) });
        if(url.pathname.endsWith("/vendor/xlsx-0.18.5.full.min.js")) return rota.fulfill({ contentType: "text/javascript", body: "window.XLSX = {};" });
        if(url.hostname !== "estoque.test") return rota.abort();
        if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
        const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
        if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
        return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
    });

    const abrirPagina = async () => {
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

    const DATA = "(folder publicado em 08/12/2026)";

    // ----- com o folder publicado -----
    let pagina = await abrirPagina();

    confere("mostra quando e por quem o folder foi publicado",
        (await pagina.textContent("#folderAtualizado")) === "📄 Folder publicado em 08/12/2026 - 10:30 por ana@exemplo.com: 11 máquinas em 6 modelos.",
        await pagina.textContent("#folderAtualizado"));

    await pagina.fill("#buscaModelo", "WAD26");
    const cartao = await pagina.evaluate(() => ({
        ficha: !!document.querySelector("#resumoEstoque .ficha"),
        titulo: document.querySelector("#resumoEstoque .card-status.busca h3")?.textContent,
        patrimonios: [...document.querySelectorAll("#resumoEstoque .lista-busca .pat")].map(item => item.textContent)
    }));
    confere("a busca de modelo volta a filtrar enquanto digita", !cartao.ficha && cartao.titulo === "WAD26" && igual(cartao.patrimonios, ["WAD2601"]), cartao);

    const fichas = [
        ["versão pelo modelo de fábrica (GS-1930 = GS1930)", "wte8o079", {
            patrimonio: "WTE8O079", situacao: "Disponível", maquina: "Tesoura elétrica WTE8O · GENIE GS-1930 (2019)", local: "Itajaí · Pátio Itajaí",
            medidas: ["Altura de trabalho: 7,79 m", "Capacidade: 227 kg, 2 pessoas", "Comprimento x largura: 1,83 x 0,76 m", "Altura retraída: 2,13 m", "Peso: 1.226 kg"],
            origem: `Medidas da GENIE GS1930 no folder ${DATA}.`, copiar: true
        }],
        ["versão que não está no folder: faixa do modelo", "WTE8O081", {
            patrimonio: "WTE8O081", situacao: "Disponível", maquina: "Tesoura elétrica WTE8O · DINGLI JCPT0708", local: "Itajaí",
            medidas: ["Altura de trabalho: 7,72 a 7,80 m", "Capacidade: 227 a 230 kg, 2 pessoas", "Comprimento x largura: 1,83 a 1,85 x 0,76 a 0,81 m", "Altura retraída: 2,13 a 2,20 m", "Peso: 1.226 a 1.350 kg"],
            origem: `A versão DINGLI JCPT0708 não está no folder: medidas das 3 versões do WTE8O ${DATA}.`, copiar: true
        }],
        ["versão pela marca (a linha sem nome da LGMG)", "WTE8O090", {
            patrimonio: "WTE8O090", situacao: "Disponível", maquina: "Tesoura elétrica WTE8O · LGMG AS0808", local: "Itajaí",
            medidas: ["Altura de trabalho: 7,80 m", "Capacidade: 230 kg, 2 pessoas", "Comprimento x largura: 1,85 x 0,81 m", "Altura retraída: 2,20 m", "Peso: 1.350 kg"],
            origem: `Medidas da LGMG do WTE8O no folder (pela marca) ${DATA}.`, copiar: true
        }],
        ["sem marca nem modelo de fábrica: faixa do modelo", "WTE10003", {
            patrimonio: "WTE10003", situacao: "Disponível", maquina: "Tesoura elétrica WTE10", local: "Itajaí",
            medidas: ["Altura de trabalho: 9,92 a 12,00 m", "Capacidade: 320 a 454 kg, 2 a 3 pessoas", "Comprimento x largura: 2,44 a 2,48 x 0,81 a 1,17 m", "Altura retraída: 2,26 a 2,40 m", "Peso: 2.267 a 2.700 kg"],
            origem: `Medidas das 3 versões do WTE10 no folder ${DATA}.`, copiar: true
        }],
        ["locada: cliente, retorno e alcance", "WAE12005", {
            patrimonio: "WAE12005", situacao: "Locado", maquina: "Articulada elétrica WAE12 · JLG E300AJP", local: "Itajaí · Obra Alfa · Retorno: 20/12/2026",
            medidas: ["Altura de trabalho: 11,00 m", "Alcance horizontal: 6,50 m", "Capacidade: 200 kg, 2 pessoas", "Comprimento x largura: 3,94 x 1,50 m", "Altura retraída: 2,00 m", "Peso: 7.300 kg"],
            origem: `Medidas da JLG E300A JP no folder ${DATA}.`, copiar: true
        }],
        ["modelo fora do folder: sem medidas e sem copiar", "WAD2601", {
            patrimonio: "WAD2601", situacao: "Manutenção", maquina: "Articulada diesel WAD26", local: "Itajaí",
            medidas: [], origem: `O modelo deste patrimônio não está no folder ${DATA}.`, copiar: false
        }],
        ["da outra filial", "WQ8012", {
            patrimonio: "WQ8012", situacao: "Disponível", maquina: "Plataforma individual WQ8 · HAULOTTE QUICK UP 8 (2021)", local: "Joinville",
            medidas: ["Altura de trabalho: 8,00 m", "Capacidade: 136 kg", "Comprimento x largura: 1,40 x 0,74 m", "Altura retraída: 1,98 m", "Peso: 450 kg"],
            origem: `Medidas da HAULOTTE QUICK UP 8 no folder ${DATA}.`, copiar: true
        }],
        ["fora do estoque publicado: só o folder", "WTE12R999", {
            patrimonio: "WTE12R999", situacao: "", maquina: "Tesoura elétrica WTE12R", local: "Não está no último estoque publicado.",
            medidas: ["Altura de trabalho: 12,00 m", "Capacidade: 450 kg, 4 pessoas", "Comprimento x largura: 3,80 x 2,30 m", "Altura retraída: 2,60 m", "Peso: 4.900 kg"],
            origem: `Medidas do WTE12R no folder ${DATA}.`, copiar: true
        }]
    ];
    for(const [nome, busca, esperado] of fichas){
        const ficha = await buscar(pagina, busca);
        confere(`ficha: ${nome}`, igual(ficha, esperado), ficha);
    }

    confere("modelo do folder sem número não é ficha", (await buscar(pagina, "WTE12R")) === null);

    await buscar(pagina, "WTE8O079");
    await pagina.screenshot({ path: path.join(saida, "42-estoque-ficha.png") });
    await pagina.click(".btn-copiar-ficha");
    const copiado = await esperar(pagina, () => window.__copiado);
    confere("📋 Copiar: patrimônio, máquina e medidas (sem cliente)", copiado === [
        "*WTE8O079* - Tesoura elétrica WTE8O", "GENIE GS-1930 (2019)", "Altura de trabalho: 7,79 m", "Capacidade: 227 kg, 2 pessoas",
        "Comprimento x largura: 1,83 x 0,76 m", "Altura retraída: 2,13 m", "Peso: 1.226 kg"
    ].join("\n"), copiado);
    confere("📋 Copiar avisa", await esperarToast(pagina, "Ficha copiada"));

    await pagina.fill("#buscaModelo", "");
    confere("busca vazia volta ao estoque inteiro", await pagina.evaluate(() => !!document.querySelector("#resumoEstoque .card-status.disponivel") && !document.querySelector("#resumoEstoque .ficha")));

    // o folder novo, em PDF
    await subirPdf(pagina, "folder-novo.pdf", PDF_NOVO);
    confere("PDF do folder abre a prévia", await esperar(pagina, () => !document.querySelector("#faixaPreviaFolder").classList.contains("oculto")));
    const previa = await lerPrevia(pagina);
    confere("prévia: quantas máquinas e modelos",
        previa.texto === "PRÉVIA DO FOLDER (folder-novo.pdf): 12 máquinas em 6 modelos. Confira e clique em Publicar para a ficha do patrimônio usar (substitui o folder atual).",
        previa.texto);
    confere("prévia: o que muda, estoque x folder e avisos", igual(previa.blocos, [
        ["O que muda", [
            "Novas no folder (2): WQ9 HAULOTTE QUICK UP 9, WQ9 GENIE QS-9",
            "Saíram do folder (1): WAE16R LGMG A16JE",
            "Medidas que mudaram (1): WTE8O GENIE GS1930: peso 1.226 kg → 1.250 kg"
        ]],
        ["Estoque x folder", [
            "Estoque de Itajaí e Joinville: 7 máquinas. 3 acham a versão pelo modelo de fábrica e 1 pela marca.",
            "Sem a versão no folder (a ficha mostra as medidas do modelo, de ... a ...): DINGLI JCPT0708 (1), WTE10 sem marca (1)",
            "Modelo que não está no folder: WAD26 (1)"
        ]],
        ["Avisos da leitura", lidoNovo.avisos]
    ]), previa.blocos);
    await pagina.screenshot({ path: path.join(saida, "43-estoque-folder-previa.png") });

    await pagina.click("#btnPublicarFolder");
    confere("publicar fecha a prévia", await esperar(pagina, () => document.querySelector("#faixaPreviaFolder").classList.contains("oculto")));
    const gravado = await pagina.evaluate(() => window.__upserts);
    confere("publicar grava a linha 1 com quem publicou", gravado.length === 1 && gravado[0].linha.id === 1 && gravado[0].opcoes.onConflict === "id" &&
        gravado[0].linha.atualizado_por === "teste@exemplo.com" && gravado[0].linha.dados.arquivo === "folder-novo.pdf", gravado.map(g => ({ ...g.linha, dados: undefined, opcoes: g.opcoes })));
    confere("o PDF lido no navegador dá as mesmas máquinas e avisos da leitura direta",
        igual(gravado[0].linha.dados.maquinas, lidoNovo.maquinas) && igual(gravado[0].linha.dados.avisos, lidoNovo.avisos),
        (gravado[0].linha.dados.maquinas || []).map(resumo));
    confere("publicar avisa", await esperarToast(pagina, "Folder publicado"));
    const linhaFolder = await pagina.textContent("#folderAtualizado");
    confere("depois de publicar mostra o folder novo",
        /^📄 Folder publicado em \d{2}\/\d{2}\/\d{4} - \d{2}:\d{2} por teste@exemplo\.com: 12 máquinas em 6 modelos\.$/.test(linhaFolder), linhaFolder);
    confere("a ficha já usa o folder novo", (await buscar(pagina, "WTE8O079")).medidas.includes("Peso: 1.250 kg"));

    await subirPdf(pagina, "proposta.pdf", gerarPdf([[pedaco("Proposta de locação", 300, 500, 12)]]));
    confere("PDF sem as tabelas avisa", await esperarToast(pagina, "Não achei as tabelas de máquinas nesse PDF. É o folder das plataformas?"));
    await subirPdf(pagina, "quebrado.pdf", Buffer.from("isto não é um PDF"));
    confere("arquivo que não é PDF avisa (em português)", await esperarToast(pagina, "Não foi possível ler esse PDF. É o folder das plataformas?"));
    confere("PDF errado não abre prévia", !(await previaAberta(pagina)));

    await pagina.setViewportSize({ width: 390, height: 800 });
    await buscar(pagina, "WAE12005");
    confere("no celular a ficha cabe na tela", await pagina.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await pagina.screenshot({ path: path.join(saida, "44-estoque-ficha-celular.png"), fullPage: true });
    await pagina.close();

    // ----- nenhum folder publicado ainda -----
    cenario = { folder: null };
    pagina = await abrirPagina();
    confere("sem folder: avisa para subir o PDF",
        (await pagina.textContent("#folderAtualizado")) === "📄 Nenhum folder publicado: suba o PDF para a ficha do patrimônio mostrar as medidas.");
    let ficha = await buscar(pagina, "WTE8O079");
    confere("sem folder: a ficha mostra o estoque e explica",
        ficha && ficha.maquina === "Tesoura elétrica WTE8 · GENIE GS-1930 (2019)" && !ficha.medidas.length && !ficha.copiar &&
            ficha.origem === "As medidas vêm do folder: suba o PDF dele em 📄 Atualizar folder.", ficha);
    await subirPdf(pagina, "folder.pdf", PDF_NOVO);
    await esperar(pagina, () => !document.querySelector("#faixaPreviaFolder").classList.contains("oculto"));
    confere("sem folder: a prévia diz que é o primeiro", igual((await lerPrevia(pagina)).blocos[0], ["O que muda", ["Primeiro folder publicado."]]));
    await pagina.click("#faixaPreviaFolder .btn-cancelar");
    confere("Cancelar fecha a prévia sem gravar",
        !(await previaAberta(pagina)) && (await pagina.evaluate(() => window.__upserts.length)) === 0);
    await pagina.close();

    // ----- sem o SQL do folder -----
    cenario = { folder: null, erroFolder: { code: "PGRST205", message: "Could not find the table 'public.folder_plataformas' in the schema cache" } };
    pagina = await abrirPagina();
    confere("sem o SQL: avisa e a página funciona",
        (await pagina.textContent("#folderAtualizado")) === "📄 Folder: falta rodar o SQL do folder no Supabase.");
    ficha = await buscar(pagina, "WTE8O079");
    confere("sem o SQL: a ficha explica", ficha && !ficha.medidas.length && ficha.origem === "As medidas vêm do folder: falta rodar o SQL do folder no Supabase.", ficha);
    await subirPdf(pagina, "folder.pdf", PDF_NOVO);
    await esperar(pagina, () => !document.querySelector("#faixaPreviaFolder").classList.contains("oculto"));
    await pagina.click("#btnPublicarFolder");
    confere("sem o SQL: publicar avisa para rodar o SQL", await esperarToast(pagina, "O folder precisa do SQL novo: rode o SQL no Supabase"));
    confere("sem o SQL: a prévia continua aberta", await previaAberta(pagina));
    await pagina.close();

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
