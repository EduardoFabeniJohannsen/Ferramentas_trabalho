// Estoque (estoque.html): o 🚚 Quem carrega. Na ficha do patrimônio (a versão da máquina) e na
// busca por um modelo (as maiores medidas das versões dele no folder, também quando o modelo não
// está no estoque): cada veículo das transportadoras, por transportadora, com quem dirige, se carrega
// (o peso na capacidade) ou o que passa (peso, largura, comprimento e altura em cima da prancha), os
// veículos sem medidas numa nota, o aberto e fechado guardados enquanto digita, o 📋 Copiar da ficha
// sem os veículos, sem acesso aos veículos, sem os motoristas e o celular.
// Supabase simulado: nada aqui sai para a internet.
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

// ---------- banco simulado ----------

// o modelo de fábrica escrito como no relatório do estoque (com traço): acha a versão no folder igual
const ESTOQUES = {
    1: {
        status: {
            disponivel: {
                WAD44: [{ p: "WAD44012", m: "ZOOMLION", f: "Z-A42J" }],
                WTE8: [{ p: "WTE8O079", m: "GENIE", f: "GS-1930" }],
                WAE12: [{ p: "WAE12005", m: "JLG", f: "E300AJP" }, { p: "WAE12006", m: "GENIE", f: "Z-33/18" }],
                WZZ10: [{ p: "WZZ10001" }]
            }
        },
        totais: { disponivel: 5 },
        avisos: []
    },
    2: { status: { disponivel: { WTE8: [{ p: "WTE8O200" }] } }, totais: { disponivel: 1 }, avisos: [] }
};

const MAQUINAS = [
    { modelo: "WAD44", fabricante: "ZOOMLION", modeloFabrica: "Z A42J", altura: 43.15, peso: 23200, comprimento: 12.6, largura: 2.49, alturaRetraida: 3.1 },
    { modelo: "WTE8O", fabricante: "GENIE", modeloFabrica: "GS1930", altura: 7.79, peso: 1226, comprimento: 1.83, largura: 0.76, alturaRetraida: 2 },
    { modelo: "WTE8O", fabricante: "LGMG", modeloFabrica: "", altura: 7.8, peso: 1610, comprimento: 1.86, largura: 0.79, alturaRetraida: 2.1 },
    { modelo: "WAE12", fabricante: "GENIE", modeloFabrica: "Z33/18", altura: 12.1, peso: 3665, comprimento: 4.2, largura: 1.5, alturaRetraida: 2 },
    { modelo: "WAE12", fabricante: "JLG", modeloFabrica: "E300A JP", altura: 11.1, peso: 6985, comprimento: 5.3, largura: 1.22, alturaRetraida: 2.01 },
    // não está no estoque
    { modelo: "WAD16", fabricante: "GENIE", modeloFabrica: "Z45/25J", altura: 15.9, peso: 6800, comprimento: 6.8, largura: 2.3, alturaRetraida: 2.4 }
];

const VEICULOS = [
    // 12 t, 8,50 x 2,50 m, o piso a 1,40 m com a patola
    { id: 1, transportadora: "Trans A", tipo: "Prancha", placa: "AAA1A11", capacidade_carga: 12000, comprimento: 8.5, largura: 2.5, altura_com_patola: 1.4, altura_sem_patola: 1.2 },
    { id: 2, transportadora: "Trans A", tipo: "Carreta", placa: "BBB2B22", placa2: "CCC3C33", capacidade_carga: 30000, comprimento: 14, largura: 2.6, altura_com_patola: 1, altura_sem_patola: 0.9 },
    // sem medidas: fica na nota
    { id: 3, transportadora: "Trans B", tipo: "Prancha", placa: "DDD4D44" },
    // o nome com HTML aparece como texto
    { id: 4, transportadora: "Trans <i>C</i>", tipo: "Prancha", placa: "EEE5E55", capacidade_carga: 6000, comprimento: 7, largura: 2.4, altura_com_patola: 1.3, altura_sem_patola: 1.1 },
    { id: 5, transportadora: "Trans B", tipo: "Carreta", placa: "FFF6F66", capacidade_carga: 30000, comprimento: 15, largura: 2.6, altura_com_patola: 1, altura_sem_patola: 0.9 }
];

const MOTORISTAS = [
    { nome: "João", transportadora: "Trans A", veiculo_id: 1 },
    { nome: "Zé", transportadora: "Trans A", veiculo_id: 2 },
    { nome: "Pedro", transportadora: "Trans A", veiculo_id: 2 },
    { nome: "Bia", transportadora: "Trans B", veiculo_id: 5 },
    { nome: "Ana", transportadora: "Trans B", veiculo_id: null }
];

const TABELAS = { resumo_estoque: ESTOQUES, folder_plataformas: { maquinas: MAQUINAS }, veiculos: VEICULOS, motoristas: MOTORISTAS };

// { erro } numa tabela: a leitura dela falha
const clienteFalso = (tabelas) => `
window.supabase = { createClient(){
    const tabelas = ${JSON.stringify(tabelas)};
    const responder = (tabela, filtros, um) => {
        if(tabela === "resumo_estoque"){
            const estoques = tabelas.resumo_estoque;
            if(filtros.in) return { data: filtros.in.filter(id => estoques[id]).map(id => ({ id, dados: estoques[id] })), error: null };
            const dados = estoques[filtros.eq];
            return { data: dados ? { dados, atualizado_em: "2026-12-09T11:00:00Z", atualizado_por: "ana@exemplo.com" } : null, error: null };
        }
        const linhas = tabelas[tabela];
        if(linhas && linhas.erro) return { data: null, error: { message: linhas.erro, code: "42703" } };
        if(tabela === "folder_plataformas") return { data: { dados: linhas, atualizado_em: "2026-12-01T10:00:00Z", atualizado_por: "ana@exemplo.com" }, error: null };
        return um ? { data: null, error: null } : { data: linhas || [], error: null, count: 0 };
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
        functions: { invoke: async () => ({ data: null, error: null }) },
        auth: {
            getSession: async () => ({ data: { session: sessao }, error: null }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } }),
            signOut: async () => ({ error: null })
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

// o 🚚 na tela: [classe, veículo, quem dirige, detalhe] de cada linha, por transportadora
const lerCarga = (pagina) => pagina.evaluate(() => {
    const bloco = document.querySelector(".quem-carrega");
    if(!bloco) return null;
    return {
        aberto: bloco.open,
        resumo: bloco.querySelector("summary").textContent.trim(),
        notas: [...bloco.querySelectorAll(".carga-nota")].map(p => p.textContent.trim()),
        grupos: [...bloco.querySelectorAll(".carga-transportadora")].map(grupo => ({
            nome: grupo.querySelector("h4").textContent,
            comHtml: !!grupo.querySelector("h4 *"),
            linhas: [...grupo.querySelectorAll("li")].map(li => [
                li.className,
                li.querySelector("strong").textContent,
                [...li.childNodes].filter(no => no.nodeType === 3).map(no => no.textContent).join("").trim(),
                li.querySelector(".carga-detalhe")?.textContent || ""
            ])
        }))
    };
});

const buscar = async (pagina, texto) => {
    await pagina.fill("#buscaModelo", texto);
    await pagina.waitForTimeout(80);
};

const ALTURA_AAA = "pesa 23.200 kg (a prancha carrega 12.000 kg), tem 12,60 m de comprimento (a prancha tem 8,50 m) e fica com 4,50 m de altura em cima da prancha (o limite da estrada é 4,40 m)";

(async () => {

    const navegador = await chromium.launch({ channel: "chrome", headless: true });
    const contexto = await navegador.newContext({ viewport: { width: 1300, height: 900 } });
    await contexto.addInitScript(() => {
        Object.defineProperty(navigator, "clipboard", { value: { writeText: async (texto) => { window.__copiado = texto; } }, configurable: true });
    });

    let tabelasDaVez = TABELAS;
    const erros = [];

    await contexto.route("**/*", (rota) => {
        const url = new URL(rota.request().url());
        if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso(tabelasDaVez) });
        if(url.pathname.endsWith("/vendor/xlsx-0.18.5.full.min.js")) return rota.fulfill({ contentType: "text/javascript", body: "window.XLSX = {};" });
        if(url.hostname !== "estoque.test") return rota.abort();
        if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
        const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
        if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
        return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
    });

    // espera = o que da frota precisa ter chegado ("veiculos" ou "motoristas")
    const abrirPagina = async (espera = "veiculos") => {
        const pagina = await contexto.newPage();
        pagina.on("pageerror", erro => erros.push(erro.message));
        // os pedidos para fora do site são barrados aqui (net::ERR_FAILED)
        pagina.on("console", mensagem => { if(mensagem.type() === "error" && !/ERR_FAILED|404/.test(mensagem.text())) erros.push(mensagem.text()); });
        await pagina.goto("http://estoque.test/estoque.html");
        const chegou = await esperar(pagina, (campo) => !!dadosExibidos && !!folderPublicado && frotaEstoque[campo].length > 0, espera);
        if(!chegou) confere(`a página abriu com os ${espera}`, false);
        return pagina;
    };

    let pagina = await abrirPagina();

    // ----- a ficha de um patrimônio que só a carreta leva -----
    await buscar(pagina, "wad44012");
    let carga = await lerCarga(pagina);
    confere("ficha: o 🚚 vem aberto, com quantos carregam", carga?.aberto === true && carga.resumo === "🚚 Carregam 2 de 4 veículos cadastrados", carga);
    confere("primeiro as transportadoras com quem carregue (por nome), depois as outras",
        igual(carga?.grupos.map(grupo => grupo.nome), ["Trans A", "Trans B", "Trans <i>C</i>"]), carga?.grupos.map(grupo => grupo.nome));
    confere("Trans A: a carreta carrega (o peso na capacidade, os dois motoristas); a prancha não, com tudo o que passa (a largura cabe)",
        igual(carga?.grupos[0].linhas, [
            ["carga-sim", "✅ Carreta BBB2B22 + CCC3C33", "· Pedro e Zé", "23.200 de 30.000 kg"],
            ["carga-nao", "❌ Prancha AAA1A11", "· João", ALTURA_AAA]
        ]), carga?.grupos[0].linhas);
    confere("Trans B: a carreta da Bia carrega (a prancha sem medidas não entra)",
        igual(carga?.grupos[1].linhas, [["carga-sim", "✅ Carreta FFF6F66", "· Bia", "23.200 de 30.000 kg"]]), carga?.grupos[1].linhas);
    confere("na prancha da outra: o peso, a largura e o comprimento (a altura dá 4,40 m, cabe); sem motorista",
        igual(carga?.grupos[2].linhas, [["carga-nao", "❌ Prancha EEE5E55", "· sem motorista",
            "pesa 23.200 kg (a prancha carrega 6.000 kg), tem 2,49 m de largura (a prancha tem 2,40 m) e tem 12,60 m de comprimento (a prancha tem 7,00 m)"]]), carga?.grupos[2].linhas);
    confere("o nome da transportadora com HTML aparece como texto", carga?.grupos[2].comHtml === false);
    confere("o veículo sem medidas fica numa nota", igual(carga?.notas, ["Sem as medidas em Transportadoras, ficaram de fora: prancha DDD4D44 (Trans B)."]), carga?.notas);
    const ordem = await pagina.evaluate(() => {
        const ficha = document.querySelector(".card-status.ficha");
        return [...ficha.children].map(filho => filho.className || filho.tagName);
    });
    confere("na ficha, o 🚚 vem por último (depois das medidas e do 📋 Copiar)", ordem.at(-1) === "quem-carrega" && ordem.includes("ficha-medidas"), ordem);
    await pagina.screenshot({ path: path.join(saida, "estoque-quem-carrega.png"), fullPage: true });

    await pagina.click(".btn-copiar-ficha");
    await pagina.waitForTimeout(60);
    const copiado = await pagina.evaluate(() => window.__copiado || "");
    confere("o 📋 Copiar da ficha continua sem os veículos", copiado.startsWith("*WAD44012*") && !/Carreta|Prancha|Trans|🚚/.test(copiado), copiado);

    // ----- uma tesoura pequena: todos carregam -----
    await buscar(pagina, "wte8o079");
    carga = await lerCarga(pagina);
    const transA = carga?.grupos.find(grupo => grupo.nome === "Trans A");
    confere("tesoura (a versão Genie GS-1930, 1.226 kg): os 4 carregam",
        carga?.resumo === "🚚 Os 4 veículos cadastrados carregam" && igual(transA?.linhas[1], ["carga-sim", "✅ Prancha AAA1A11", "· João", "1.226 de 12.000 kg"]) &&
        carga.grupos.every(grupo => grupo.linhas.every(([classe]) => classe === "carga-sim")), carga);

    // ----- fechado fica fechado enquanto digita -----
    await pagina.click(".quem-carrega summary");
    await buscar(pagina, "wad44012");
    carga = await lerCarga(pagina);
    confere("fechou o 🚚 da ficha: a próxima ficha já vem fechada", carga?.aberto === false && carga.resumo === "🚚 Carregam 2 de 4 veículos cadastrados", carga);
    await pagina.click(".quem-carrega summary");
    confere("abriu de novo", (await lerCarga(pagina))?.aberto === true);

    // ----- o modelo: as maiores medidas das versões -----
    await buscar(pagina, "wae12");
    carga = await lerCarga(pagina);
    const posicao = await pagina.evaluate(() => {
        const cartao = document.querySelector(".card-status.busca");
        return { ficha: cartao.classList.contains("ficha"), depoisDosChips: cartao.querySelector(".busca-chips").nextElementSibling?.classList.contains("quem-carrega"), patrimonios: cartao.querySelectorAll(".lista-busca li").length };
    });
    confere("modelo: o cartão do modelo, com o 🚚 fechado antes dos patrimônios", !posicao.ficha && posicao.depoisDosChips && posicao.patrimonios === 2 && carga?.aberto === false, posicao);
    confere("modelo: as maiores medidas das 2 versões (até)",
        carga?.resumo === "🚚 Carregam 3 de 4 veículos cadastrados" &&
        igual(carga.notas.slice(0, 1), ["A conta usa as maiores medidas das 2 versões do WAE12 no folder: 6.985 kg, 5,30 x 1,50 m e 2,01 m de altura retraída."]) &&
        carga.grupos[0].linhas[1]?.[3] === "até 6.985 de 12.000 kg" &&
        igual(carga.grupos[2].linhas[0], ["carga-nao", "❌ Prancha EEE5E55", "· sem motorista", "pesa até 6.985 kg (a prancha carrega 6.000 kg)"]), carga);
    await pagina.click(".quem-carrega summary");
    await pagina.evaluate(() => { document.querySelector(".quem-carrega").__marca = 1; });
    await buscar(pagina, "wae12 ");
    const depois = await pagina.evaluate(() => ({ redesenhou: !document.querySelector(".quem-carrega").__marca, aberto: document.querySelector(".quem-carrega").open }));
    confere("abriu o 🚚 do modelo: continua aberto quando a busca redesenha", depois.redesenhou && depois.aberto, depois);
    await pagina.screenshot({ path: path.join(saida, "estoque-quem-carrega-modelo.png"), fullPage: true });

    // ----- um modelo do folder que não está neste estoque -----
    await buscar(pagina, "wad16");
    carga = await lerCarga(pagina);
    const vazio = await pagina.evaluate(() => document.querySelector(".vazio-estoque")?.textContent.trim());
    confere("modelo fora do estoque: diz que não achou e mostra quem carrega pelo folder",
        vazio === "Nenhum modelo encontrado para \"WAD16\"" && carga?.resumo === "🚚 Carregam 3 de 4 veículos cadastrados" &&
        carga.notas[0] === "A conta usa as medidas do WAD16 no folder: 6.800 kg, 6,80 x 2,30 m e 2,40 m de altura retraída." &&
        carga.grupos[2].linhas[0]?.[3] === "pesa 6.800 kg (a prancha carrega 6.000 kg)", [vazio, carga]);

    // ----- sem o 🚚 -----
    await buscar(pagina, "wa");
    confere("vários modelos na busca: sem o 🚚", (await pagina.locator(".card-status.busca").count()) === 2 && (await lerCarga(pagina)) === null);
    await buscar(pagina, "wzz10001");
    const foraDoFolder = await pagina.evaluate(() => !!document.querySelector(".card-status.ficha") && !document.querySelector(".quem-carrega"));
    confere("patrimônio fora do folder: a ficha sem o 🚚", foraDoFolder);
    await buscar(pagina, "xyz");
    confere("busca que não é modelo do folder: sem o 🚚", (await lerCarga(pagina)) === null);

    const textos = await pagina.evaluate(() => [resumoQuemCarrega(1, 1), resumoQuemCarrega(0, 1), resumoQuemCarrega(0, 3)]);
    confere("o resumo com um veículo só e com nenhum carregando",
        igual(textos, ["🚚 O único veículo cadastrado carrega", "🚚 O único veículo cadastrado não carrega", "🚚 Nenhum dos 3 veículos cadastrados carrega"]), textos);

    // ----- celular -----
    await pagina.setViewportSize({ width: 390, height: 800 });
    await buscar(pagina, "wad44012");
    const celular = await pagina.evaluate(() => ({
        rola: document.documentElement.scrollWidth > window.innerWidth + 1,
        aberto: document.querySelector(".quem-carrega")?.open
    }));
    confere("celular: a ficha com o 🚚 aberto não rola para o lado", !celular.rola && celular.aberto === true, celular);
    await pagina.screenshot({ path: path.join(saida, "estoque-quem-carrega-celular.png"), fullPage: true });
    await pagina.close();

    // ----- quem não vê os veículos -----
    tabelasDaVez = { ...TABELAS, veiculos: [] };
    pagina = await abrirPagina("motoristas");
    await buscar(pagina, "wad44012");
    const semVeiculos = { ficha: await pagina.locator(".card-status.ficha").count(), carga: await lerCarga(pagina) };
    await buscar(pagina, "wae12");
    semVeiculos.modelo = await lerCarga(pagina);
    confere("sem os veículos (sem acesso): a ficha e o modelo sem o 🚚", semVeiculos.ficha === 1 && semVeiculos.carga === null && semVeiculos.modelo === null, semVeiculos);
    await pagina.close();

    // ----- sem os motoristas -----
    tabelasDaVez = { ...TABELAS, motoristas: { erro: "column motoristas.veiculo_id does not exist" } };
    pagina = await abrirPagina();
    await buscar(pagina, "wad44012");
    carga = await lerCarga(pagina);
    confere("sem os motoristas: os veículos aparecem sem quem dirige",
        igual(carga?.grupos[0].linhas.map(linha => linha.slice(1, 3)), [["✅ Carreta BBB2B22 + CCC3C33", ""], ["❌ Prancha AAA1A11", ""]]), carga?.grupos[0].linhas);
    await pagina.close();

    confere("sem erros de página nem no console", erros.length === 0, erros);

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(e => { console.error(e); process.exit(1); });
