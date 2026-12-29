// Estoque (estoque.html): o 🚚 Quem carrega. Na ficha do patrimônio (a versão da máquina) e na
// busca por um modelo (as maiores medidas das versões dele no folder, também quando o modelo não
// está no estoque), em duas tabelas: as medidas do equipamento e os caminhões das transportadoras,
// um por linha (transportadora e quem dirige), com as medidas deles (a altura total), a que não dá
// em vermelho (com o porquê ao parar o mouse) e o Check, quem carrega primeiro; os caminhões sem
// medidas numa nota, o aberto e fechado guardados enquanto digita, o 📋 Copiar da ficha sem os
// caminhões, o 🔎 Filtrar caminhões (um caminhão, a transportadora inteira, várias, o resumo e a
// nota com o filtro, o filtro que fica ao trocar de patrimônio e no modelo fechado, o foco e o ✕
// Mostrar todos), sem acesso aos veículos, sem os motoristas e o celular.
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

// o 🚚 na tela: o resumo, a tabela do equipamento e, de cada caminhão, [classe, caminhão,
// transportadora · quem dirige, as 4 medidas (a que não dá com "!"), o Check]; as dicas das
// vermelhas
const lerCarga = (pagina) => pagina.evaluate(() => {
    const bloco = document.querySelector(".quem-carrega");
    if(!bloco) return null;
    return {
        aberto: bloco.open,
        resumo: bloco.querySelector("summary").textContent.trim(),
        titulo: bloco.querySelector(".carga-titulo")?.textContent.trim(),
        equipamento: [...bloco.querySelectorAll(".tabela-equipamento th, .tabela-equipamento td")].map(celula => celula.textContent),
        colunas: [...bloco.querySelectorAll(".tabela-veiculos th")].map(th => th.textContent),
        caminhoes: [...bloco.querySelectorAll(".tabela-veiculos tbody tr")].map(linha => {
            const celulas = [...linha.children];
            return [
                linha.className,
                // o espaço antes do + não quebra (no celular)
                celulas[0].querySelector("strong").textContent.replace(/ /g, " "),
                celulas[0].querySelector("span").textContent,
                ...celulas.slice(1, 5).map(celula => celula.textContent + (celula.classList.contains("nao-cabe") ? "!" : "")),
                celulas[5].textContent
            ];
        }),
        dicas: [...bloco.querySelectorAll(".tabela-veiculos td.nao-cabe")].map(celula => celula.title),
        comHtml: !!bloco.querySelector(".carga-caminhao *:not(strong):not(span)"),
        notas: [...bloco.querySelectorAll(".carga-nota")].map(p => p.textContent.trim())
    };
});

// o 🔎 Filtrar caminhões: o botão, aberto ou não, o ✕ Mostrar todos e, aberta, cada transportadora
// com as linhas "☑ nome · quantos (ou quem dirige)"
const lerFiltro = (pagina) => pagina.evaluate(() => {
    const filtro = document.querySelector(".quem-carrega .filtro-carga");
    if(!filtro) return null;
    const botao = filtro.querySelector(".btn-filtro-carga");
    return {
        botao: botao.textContent.trim(),
        aberto: botao.getAttribute("aria-expanded"),
        limpar: filtro.querySelector(".limpar-filtro-carga")?.textContent.trim() || null,
        grupos: [...filtro.querySelectorAll(".grupo-filtro-carga")].map(grupo => [...grupo.querySelectorAll(".opcao-filtro")].map(linha => {
            const detalhe = linha.querySelector("small");
            return `${linha.querySelector("input").checked ? "☑" : "☐"} ${linha.querySelector("span").textContent}${detalhe ? " · " + detalhe.textContent : ""}`;
        }))
    };
});

const marcarNoFiltro = async (pagina, nome) => {
    await pagina.locator(".lista-filtro-carga .opcao-filtro", { hasText: nome }).first().locator("input").click();
    await pagina.waitForTimeout(60);
};

const FILTRO_FECHADO = { botao: "🔎 Filtrar caminhões", aberto: "false", limpar: null, grupos: [] };

const NOTA_ALTURA = "Alt. = a altura da prancha mais a do equipamento; na estrada, até 4,40 m.";

const buscar = async (pagina, texto) => {
    await pagina.fill("#buscaModelo", texto);
    await pagina.waitForTimeout(80);
};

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
    confere("em cima, as medidas do equipamento (a versão Zoomlion), com a unidade",
        carga?.titulo === "Equipamento: WAD44012" &&
        igual(carga.equipamento, ["Peso", "Largura", "Comprimento", "Altura retraída", "23.200 kg", "2,49 m", "12,60 m", "3,10 m"]), carga);
    confere("embaixo, os caminhões: as colunas curtas, para caber no celular",
        igual(carga?.colunas, ["Caminhão", "Peso", "Larg.", "Compr.", "Alt.", "Check"]), carga?.colunas);
    confere("as carretas carregam e vêm primeiro (a altura é a da prancha mais a do equipamento); depois as pranchas, com o que não dá em vermelho",
        igual(carga?.caminhoes, [
            ["carga-sim", "Carreta BBB2B22 + CCC3C33", "Trans A · Pedro e Zé", "30.000", "2,60", "14,00", "4,10", "✅"],
            ["carga-sim", "Carreta FFF6F66", "Trans B · Bia", "30.000", "2,60", "15,00", "4,10", "✅"],
            // a altura dá 4,40 m em cima dela: cabe
            ["carga-nao", "Prancha EEE5E55", "Trans <i>C</i>", "6.000!", "2,40!", "7,00!", "4,40", "❌"],
            // a largura cabe
            ["carga-nao", "Prancha AAA1A11", "Trans A · João", "12.000!", "2,50", "8,50!", "4,50!", "❌"]
        ]), carga?.caminhoes);
    confere("o porquê da medida em vermelho, ao parar o mouse",
        igual(carga?.dicas.slice(3), [
            "Pesa 23.200 kg (a prancha carrega 12.000 kg)",
            "Tem 12,60 m de comprimento (a prancha tem 8,50 m)",
            "Fica com 4,50 m de altura em cima da prancha (o limite da estrada é 4,40 m)"
        ]), carga?.dicas);
    const dicaAltura = await pagina.evaluate(() => document.querySelector(".tabela-veiculos tbody tr td:nth-child(5)").title);
    confere("a altura que cabe mostra a conta ao parar o mouse", dicaAltura === "Prancha 1,00 m + equipamento 3,10 m", dicaAltura);
    confere("o nome da transportadora com HTML aparece como texto", carga?.comHtml === false);
    confere("a nota da altura e o caminhão sem medidas numa nota",
        igual(carga?.notas, [NOTA_ALTURA, "Sem as medidas em Transportadoras, ficaram de fora: prancha DDD4D44 (Trans B)."]), carga?.notas);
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

    // ----- 🔎 Filtrar caminhões -----
    let filtro = await lerFiltro(pagina);
    const lugarDoFiltro = await pagina.evaluate(() => document.querySelector(".quem-carrega .filtro-carga").nextElementSibling.querySelector(".tabela-veiculos") !== null);
    confere("filtro: o 🔎 fica em cima da tabela dos caminhões, fechado e sem filtro", igual(filtro, FILTRO_FECHADO) && lugarDoFiltro, filtro);
    await pagina.click(".btn-filtro-carga");
    filtro = await lerFiltro(pagina);
    const comTag = await pagina.evaluate(() => !!document.querySelector(".lista-filtro-carga i"));
    confere("filtro: abre a lista por transportadora (com quantos caminhões) e os caminhões dela (com quem dirige), o nome com HTML como texto",
        filtro?.aberto === "true" && !comTag && igual(filtro.grupos, [
            ["☐ Trans <i>C</i> · 1", "☐ Prancha EEE5E55"],
            ["☐ Trans A · 2", "☐ Carreta BBB2B22 + CCC3C33 · Pedro e Zé", "☐ Prancha AAA1A11 · João"],
            ["☐ Trans B · 1", "☐ Carreta FFF6F66 · Bia"]
        ]), filtro);
    await pagina.screenshot({ path: path.join(saida, "estoque-quem-carrega-filtro.png"), fullPage: true });

    await marcarNoFiltro(pagina, "Prancha AAA1A11");
    carga = await lerCarga(pagina);
    filtro = await lerFiltro(pagina);
    confere("filtro: marcar um caminhão mostra só ele, e o resumo diz se ele carrega",
        carga?.resumo === "🚚 Prancha AAA1A11 (Trans A) não carrega" &&
        igual(carga.caminhoes.map(linha => linha[1]), ["Prancha AAA1A11"]) &&
        filtro?.botao === "🔎 Filtrando: 1 de 4 caminhões" && filtro.limpar === "✕ Mostrar todos" &&
        igual(filtro.grupos[1], ["☐ Trans A · 2", "☐ Carreta BBB2B22 + CCC3C33 · Pedro e Zé", "☑ Prancha AAA1A11 · João"]), [carga, filtro]);
    confere("filtro: a nota dos sem medidas fica só com os da transportadora do filtro (a Trans A não tem)", igual(carga?.notas, [NOTA_ALTURA]), carga?.notas);
    const focoNaCaixinha = await pagina.evaluate(() => !!document.activeElement?.matches('.lista-filtro-carga input[data-veiculo="1"]'));
    confere("filtro: o foco continua na caixinha (dá para seguir pelo teclado)", focoNaCaixinha);

    await buscar(pagina, "wte8o079");
    carga = await lerCarga(pagina);
    filtro = await lerFiltro(pagina);
    confere("filtro: fica ao trocar de patrimônio, com a lista aberta",
        carga?.resumo === "🚚 Prancha AAA1A11 (Trans A) carrega" && carga.caminhoes.length === 1 && filtro?.aberto === "true", [carga?.resumo, filtro]);
    await buscar(pagina, "wad44012");

    await marcarNoFiltro(pagina, "Trans A");
    carga = await lerCarga(pagina);
    filtro = await lerFiltro(pagina);
    confere("filtro: a caixinha da transportadora marca os caminhões dela, e o resumo diz o nome dela",
        carga?.resumo === "🚚 Carregam 1 de 2 veículos da Trans A" &&
        igual(carga.caminhoes.map(linha => linha[1]), ["Carreta BBB2B22 + CCC3C33", "Prancha AAA1A11"]) &&
        igual(filtro?.grupos[1], ["☑ Trans A · 2", "☑ Carreta BBB2B22 + CCC3C33 · Pedro e Zé", "☑ Prancha AAA1A11 · João"]) &&
        filtro.botao === "🔎 Filtrando: 2 de 4 caminhões", [carga, filtro]);

    await marcarNoFiltro(pagina, "Carreta FFF6F66");
    carga = await lerCarga(pagina);
    confere("filtro: caminhões de duas transportadoras são os filtrados, e a nota fica com os sem medidas delas",
        carga?.resumo === "🚚 Carregam 2 de 3 veículos filtrados" &&
        igual(carga.notas, [NOTA_ALTURA, "Sem as medidas em Transportadoras, ficaram de fora: prancha DDD4D44 (Trans B)."]), carga);

    await marcarNoFiltro(pagina, "Trans A");
    carga = await lerCarga(pagina);
    confere("filtro: desmarcar a transportadora tira os caminhões dela", carga?.resumo === "🚚 Carreta FFF6F66 (Trans B) carrega" && carga.caminhoes.length === 1, carga?.resumo);

    await pagina.click(".limpar-filtro-carga");
    await pagina.waitForTimeout(60);
    carga = await lerCarga(pagina);
    filtro = await lerFiltro(pagina);
    const focoNoBotao = await pagina.evaluate(() => !!document.activeElement?.classList.contains("btn-filtro-carga"));
    confere("filtro: o ✕ Mostrar todos volta todos, sem nada marcado (o foco no 🔎)",
        carga?.resumo === "🚚 Carregam 2 de 4 veículos cadastrados" && carga.caminhoes.length === 4 &&
        filtro?.botao === "🔎 Filtrar caminhões" && filtro.limpar === null && filtro.grupos.flat().every(linha => linha.startsWith("☐")) && focoNoBotao,
        [carga?.resumo, filtro, focoNoBotao]);

    // o cartão do modelo traz o 🚚 fechado: o resumo já diz o do filtro
    await marcarNoFiltro(pagina, "Trans <i>C</i>");
    await buscar(pagina, "wae12");
    carga = await lerCarga(pagina);
    confere("filtro: vale no cartão do modelo, também com o 🚚 fechado (o nome com HTML como texto)",
        carga?.aberto === false && carga.resumo === "🚚 Prancha EEE5E55 (Trans <i>C</i>) não carrega" && carga.caminhoes.length === 1, carga);

    const semMarcadoNaTabela = await pagina.evaluate(() => {
        caminhoesFiltroCarga.clear();
        caminhoesFiltroCarga.add("999");
        desenharResumo(dadosExibidos);
        const resumo = document.querySelector(".quem-carrega summary").textContent.trim();
        limparFiltroCarga();
        return resumo;
    });
    confere("filtro: o caminhão marcado que saiu da tabela não conta (aparecem todos)", semMarcadoNaTabela === "🚚 Carregam 3 de 4 veículos cadastrados", semMarcadoNaTabela);

    await buscar(pagina, "wad44012");
    await pagina.click(".btn-filtro-carga");
    confere("filtro: tocar no 🔎 de novo fecha a lista", igual(await lerFiltro(pagina), FILTRO_FECHADO), await lerFiltro(pagina));
    const umCaminhao = await pagina.evaluate(() => htmlFiltroCarga(filtroDaCarga([{ id: "1", nome: "Prancha X", transportadora: "T", quem: "", carrega: true }])));
    confere("filtro: com um caminhão só, sem o 🔎", umCaminhao === "", umCaminhao);

    // ----- uma tesoura pequena: todos carregam -----
    await buscar(pagina, "wte8o079");
    carga = await lerCarga(pagina);
    confere("tesoura (a versão Genie GS-1930, 1.226 kg): os 4 carregam, pela transportadora",
        carga?.resumo === "🚚 Os 4 veículos cadastrados carregam" &&
        igual(carga.equipamento.slice(4), ["1.226 kg", "0,76 m", "1,83 m", "2,00 m"]) &&
        igual(carga.caminhoes.map(linha => linha[1]), ["Prancha EEE5E55", "Carreta BBB2B22 + CCC3C33", "Prancha AAA1A11", "Carreta FFF6F66"]) &&
        igual(carga.caminhoes[2], ["carga-sim", "Prancha AAA1A11", "Trans A · João", "12.000", "2,50", "8,50", "3,40", "✅"]) &&
        carga.caminhoes.every(linha => linha[0] === "carga-sim" && linha.at(-1) === "✅" && !linha.join("").includes("!")), carga);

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
    confere("modelo: as maiores medidas das 2 versões; a prancha pequena não carrega pelo peso",
        carga?.resumo === "🚚 Carregam 3 de 4 veículos cadastrados" &&
        carga.titulo === "Equipamento: WAE12 (as maiores medidas das 2 versões no folder)" &&
        igual(carga.equipamento.slice(4), ["6.985 kg", "1,50 m", "5,30 m", "2,01 m"]) &&
        igual(carga.caminhoes.at(-1), ["carga-nao", "Prancha EEE5E55", "Trans <i>C</i>", "6.000!", "2,40", "7,00", "3,31", "❌"]) &&
        igual(carga.dicas, ["Pesa até 6.985 kg (a prancha carrega 6.000 kg)"]), carga);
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
        carga.titulo === "Equipamento: WAD16" &&
        igual(carga.equipamento.slice(4), ["6.800 kg", "2,30 m", "6,80 m", "2,40 m"]) &&
        igual(carga.dicas, ["Pesa 6.800 kg (a prancha carrega 6.000 kg)"]), [vazio, carga]);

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

    // um caminhão só com a capacidade e uma máquina sem o peso: nada para comparar
    const semConta = await pagina.evaluate(() => {
        const linha = linhaDoVeiculo(
            { id: 9, transportadora: "Trans D", tipo: "Prancha", placa: "GGG7G77", capacidade_carga: 9000 },
            { nome: "WXX1", peso: null, largura: 1, comprimento: 2, alturaRetraida: 2 });
        const corpo = document.createElement("tbody");
        corpo.innerHTML = htmlLinhaVeiculo(linha);
        const celulas = [...corpo.querySelectorAll("td")];
        return [linha.carrega, celulas.map(celula => celula.textContent), celulas.at(-1).title];
    });
    confere("nenhuma medida para comparar: o Check com ? (não conta como carrega)",
        igual(semConta, [null, ["Prancha GGG7G77Trans D", "9.000", "—", "—", "—", "?"], "Nenhuma medida para comparar"]), semConta);

    // ----- celular -----
    await pagina.setViewportSize({ width: 390, height: 800 });
    await buscar(pagina, "wad44012");
    const celular = await pagina.evaluate(() => ({
        rola: document.documentElement.scrollWidth > window.innerWidth + 1,
        aberto: document.querySelector(".quem-carrega")?.open,
        tabelasRolam: [...document.querySelectorAll(".rolagem-carga")].map(caixa => caixa.scrollWidth > caixa.clientWidth + 1)
    }));
    confere("celular: a ficha com o 🚚 aberto não rola para o lado, e as duas tabelas cabem",
        !celular.rola && celular.aberto === true && igual(celular.tabelasRolam, [false, false]), celular);
    await pagina.screenshot({ path: path.join(saida, "estoque-quem-carrega-celular.png"), fullPage: true });
    await pagina.click(".btn-filtro-carga");
    await marcarNoFiltro(pagina, "Trans A");
    const celularFiltro = await pagina.evaluate(() => {
        const grupos = [...document.querySelectorAll(".grupo-filtro-carga")].map(grupo => grupo.getBoundingClientRect());
        return {
            rola: document.documentElement.scrollWidth > window.innerWidth + 1,
            umEmbaixoDoOutro: grupos.length === 3 && grupos.every((grupo, i) => i === 0 || grupo.top >= grupos[i - 1].bottom - 1)
        };
    });
    confere("celular: com a lista do filtro aberta e marcada, nada rola para o lado, uma transportadora embaixo da outra",
        !celularFiltro.rola && celularFiltro.umEmbaixoDoOutro, celularFiltro);
    await pagina.screenshot({ path: path.join(saida, "estoque-quem-carrega-filtro-celular.png"), fullPage: true });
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
    confere("sem os motoristas: os caminhões aparecem só com a transportadora",
        igual(carga?.caminhoes.map(linha => linha.slice(1, 3)), [
            ["Carreta BBB2B22 + CCC3C33", "Trans A"], ["Carreta FFF6F66", "Trans B"], ["Prancha EEE5E55", "Trans <i>C</i>"], ["Prancha AAA1A11", "Trans A"]
        ]), carga?.caminhoes);
    await pagina.close();

    confere("sem erros de página nem no console", erros.length === 0, erros);

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(e => { console.error(e); process.exit(1); });
