// Fila "Gerar no Zoho": o 📤 Mandar para gerar da propostas.html (o que pede, o que grava, mandar
// de novo, sem a tabela) e a gerar-propostas.html (cartões, 📋 Copiar, ✅ Gerada e ↩️ Voltar, proposta
// nova chegando na hora, sem a tabela, celular). O contador do link 📝 Gerar no Zoho no menu.
// Banco simulado: nada aqui toca o Supabase de produção.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

// window.__fila: a tabela propostas_gerar; window.__inseridos, __updates e __exclusoes: o que o site gravou;
// __erroInsert e __erroFila: o erro que o banco devolve. O canal repete o aviso para quem
// escuta (como o self: true), e guarda em __avisos.
const clienteFalso = `
window.supabase = { createClient(){
    window.__fila = window.__fila || [];
    window.__inseridos = [];
    window.__updates = [];
    window.__exclusoes = [];
    window.__avisos = [];
    const consulta = (tabela) => {
        const estado = {};
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok) => {
                    if(estado.insert){
                        window.__inseridos.push({ tabela, linha: estado.insert });
                        if(window.__erroInsert) return ok({ data: null, error: window.__erroInsert });
                        if(tabela === "propostas_gerar") window.__fila.push({ ...estado.insert, id: 100 + window.__inseridos.length, criado_em: new Date().toISOString(), usuario_email: "eu@t", gerada_em: null });
                        return ok({ data: null, error: null });
                    }
                    if(estado.excluir){
                        window.__exclusoes.push({ tabela, id: estado.id });
                        // __semExcluir: sem a policy de excluir, o banco não apaga nada (e não dá erro)
                        const indice = window.__semExcluir ? -1 : window.__fila.findIndex(item => item.id === estado.id);
                        if(indice >= 0) window.__fila.splice(indice, 1);
                        return ok({ data: indice >= 0 ? [{ id: estado.id }] : [], error: null });
                    }
                    if(estado.update){
                        window.__updates.push({ tabela, valores: estado.update, id: estado.id });
                        const linha = window.__fila.find(item => item.id === estado.id);
                        if(linha){ linha.gerada_em = estado.update.gerada_em ? "2026-12-09T18:00:00Z" : null; linha.gerada_por = estado.update.gerada_em ? "eu@t" : null; }
                        return ok({ data: null, error: null });
                    }
                    if(tabela !== "propostas_gerar") return ok({ data: [], error: null, count: 0 });
                    if(window.__erroFila) return ok({ data: null, error: window.__erroFila, count: null });
                    return ok({ data: JSON.parse(JSON.stringify(window.__fila)), error: null, count: window.__fila.filter(item => !item.gerada_em).length });
                };
                if(nome === "insert") return (valor) => { estado.insert = valor; return q; };
                if(nome === "update") return (valor) => { estado.update = valor; return q; };
                if(nome === "delete") return () => { estado.excluir = true; return q; };
                if(nome === "eq") return (coluna, valor) => { estado.id = valor; return q; };
                return () => q;
            }
        });
        return q;
    };
    const canais = {};
    return {
        from: consulta,
        rpc: async () => ({ data: null, error: null }),
        channel: (nome) => {
            const ouvintes = [];
            const canal = {
                on(tipo, filtro, funcao){ ouvintes.push([filtro.event, funcao]); return this; },
                subscribe(aviso){ if(aviso) aviso("SUBSCRIBED"); return this; },
                send: async (mensagem) => { window.__avisos.push([nome, mensagem.event]); ouvintes.filter(([evento]) => evento === mensagem.event).forEach(([, funcao]) => funcao()); return "ok"; },
                track: async () => "ok", untrack: async () => "ok", presenceState: () => ({})
            };
            return canais[nome] = canal;
        },
        auth: {
            getSession: async () => ({ data: { session: { user: { id: "u1", email: "eu@t" } } } }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } })
        },
        storage: { from: () => ({}) }
    };
}};`;

const authFalso = `
function ehAdmin(){ return Promise.resolve(false); }
function temAcesso(){ return true; }
function temFilial(){ return true; }
function existeLoginSalvo(){ return true; }
function carregarPerfil(){ return Promise.resolve({}); }
function fazerLogout(){}
function recursoDaPagina(arquivo){ return String(arquivo || "").replace(/\\.html$/i, "").toLowerCase(); }
function nomeArquivoAtual(){ return location.pathname.split("/").pop(); }`;

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

const proposta = (id, cliente, criado, extra = {}) => ({
    id, criado_em: criado, usuario_email: "ana@exemplo.com", cliente, cidade: "Brusque", valor_total: 1070, gerada_em: null, gerada_por: null,
    textos: { oportunidade: `${cliente.toUpperCase()}_09/12/2026`, propostaZoho: `${cliente.toUpperCase()}_WAE18_28 DIAS`, frete: "- Frete entrega: R$ 500,00 - ITAJAI x BRUSQUE", faturamento: "Boleto, prazo de 28 dias.", zap: `*🟡 Modelo: WAE18*\nProposta de ${cliente}` },
    dados: { dias: 28, multiplicador: 1, frete: 500, cidadeSaida: "Itajaí", configuracoes: {}, equipamentos: [{ modelo: "WAE18", quantidade: 1, valorTabela: 1100, valorFinal: 1000 }] },
    ...extra
});

const FILA = [
    proposta(2, "Beta Ltda", "2026-12-09T13:00:00Z", { dados: { dias: 28, multiplicador: 3, frete: 300, freteBonificado: "entrega", cidadeSaida: "Joinville", configuracoes: { locacaoComplementar: true, bitributacao: true }, equipamentos: [{ modelo: "WTE12", quantidade: 2, valorTabela: 1000, valorFinal: 1050 }] } }),
    proposta(1, "Construtora Alfa", "2026-12-09T12:00:00Z"),
    proposta(3, "Gama", "2026-12-08T10:00:00Z", { gerada_em: "2026-12-08T11:00:00Z", gerada_por: "bia@exemplo.com" })
];

// a Alfa veio com o nome da pessoa e uma observação
Object.assign(FILA[1].dados, { contato: "Maria Souza", observacao: "Cliente quer para segunda.\nLigar antes." });

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

let navegador = null;

(async () => {

    navegador = await chromium.launch({ channel: "chrome", headless: true });

    const abrir = async (arquivo, fila, tela = { width: 1400, height: 900 }, extra = {}) => {
        const contexto = await navegador.newContext({ viewport: tela, timezoneId: "America/Sao_Paulo" });
        await contexto.route("**/*", (rota) => {
            const url = new URL(rota.request().url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
            if(url.hostname !== "gerar.test") return rota.abort();
            if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
            const caminho = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(caminho)) return rota.fulfill({ status: 404, body: "" });
            return rota.fulfill({ contentType: tipos[path.extname(caminho)] || "text/plain", body: fs.readFileSync(caminho) });
        });
        await contexto.addInitScript(([fila, extra]) => {
            window.__fila = fila;
            Object.assign(window, extra);
            window.__copiado = null;
            Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (texto) => { window.__copiado = texto; } } });
        }, [fila, extra]);
        const pagina = await contexto.newPage();
        const erros = [];
        pagina.on("pageerror", e => erros.push(e.message));
        pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED|Falha ao (mandar|carregar a fila)/.test(m.text())) erros.push(m.text()); });
        await pagina.goto(`http://gerar.test/${arquivo}`);
        return { contexto, pagina, erros };
    };

    // espera a página (sem waitForFunction: a CSP bloqueia)
    const esperar = async (pagina, condicao, argumento) => {
        for(let vez = 0; vez < 60; vez++){
            if(await pagina.evaluate(condicao, argumento)) return true;
            await pagina.waitForTimeout(50);
        }
        return false;
    };

    const toast = (pagina) => pagina.innerText("#toast");

    // =============== propostas.html: 📤 Mandar para gerar ===============
    {
        const { contexto, pagina, erros } = await abrir("propostas.html", JSON.parse(JSON.stringify(FILA)));
        await pagina.waitForSelector("#formaPagamento", { state: "attached" });
        await pagina.waitForTimeout(150);

        const link = 'a.botao-topbar[href="gerar-propostas.html"]';
        await esperar(pagina, (seletor) => document.querySelector(seletor)?.innerText.includes("(2)"), link);
        confere("menu: o link 📝 Gerar no Zoho mostra quantas faltam gerar", (await pagina.innerText(link)) === "📝 Gerar no Zoho (2)" && await pagina.evaluate((seletor) => document.querySelector(seletor).classList.contains("tem-pendentes"), link), await pagina.innerText(link));
        confere("botão 📤 Mandar para gerar depois do Copiar faturamento", await pagina.evaluate(() => {
            const botoes = [...document.querySelectorAll("button")];
            return botoes.indexOf(document.getElementById("btnMandarGerar")) === botoes.indexOf(document.getElementById("btnCopiarFaturamento")) + 1;
        }));

        await pagina.click("#btnMandarGerar");
        confere("sem o cliente: pede o nome e não manda", (await toast(pagina)) === "Informe o nome do cliente" && (await pagina.evaluate(() => window.__inseridos.length)) === 0, await toast(pagina));
        await pagina.fill("#nomeCliente", "Construtora Delta");
        await pagina.click("#btnMandarGerar");
        confere("sem o equipamento: pede como o Copiar Proposta Zap", (await toast(pagina)) === "Informe o modelo" && (await pagina.evaluate(() => window.__inseridos.length)) === 0, await toast(pagina));

        await pagina.fill(".equipamento-linha .equipamento", "WAE18");
        await pagina.fill("#periodo", "28");
        await pagina.fill("#cidade", "Brusque");
        await pagina.fill("#valorFrete", "500,00");
        await pagina.evaluate(() => {
            if(!document.querySelector(".desconto-item")) gerarTextos();
            const bloco = document.querySelector(".desconto-item");
            bloco.dataset.valorFinal = "1000";
            bloco.dataset.valorTabela = "1100";
        });

        // o que cada botão de copiar copia
        const copiado = async (seletor) => { await pagina.evaluate(() => { window.__copiado = null; }); await pagina.click(seletor); await pagina.waitForTimeout(60); return pagina.evaluate(() => window.__copiado); };
        const esperado = {
            oportunidade: await copiado("[data-arg=textoOportunidade]"),
            propostaZoho: await copiado("[data-arg=textoOrcamento]"),
            frete: await copiado("#btnCopiarFrete"),
            faturamento: await copiado("#btnCopiarFaturamento"),
            zap: await copiado("[data-clique=copiarPropostaZap]")
        };
        await pagina.evaluate(() => { window.__inseridos = []; window.__avisos = []; });

        // os dois campos em cima do botão
        confere("nome da pessoa e observação logo acima do botão", await pagina.evaluate(() => {
            const botao = document.getElementById("btnMandarGerar");
            const campos = [...document.querySelectorAll("#contatoGerar, #observacaoGerar")];
            return campos.length === 2 && campos.every(campo => campo.compareDocumentPosition(botao) & Node.DOCUMENT_POSITION_FOLLOWING) && document.getElementById("observacaoGerar").tagName === "TEXTAREA";
        }));
        await pagina.fill("#contatoGerar", "  Maria Souza ");
        await pagina.fill("#observacaoGerar", "Cliente quer para segunda.\nLigar antes.");

        await pagina.click("#btnMandarGerar");
        await esperar(pagina, () => window.__inseridos.length === 1);
        const mandada = await pagina.evaluate(() => window.__inseridos[0]);
        const linha = mandada?.linha || {};
        const hoje = await pagina.evaluate(() => formatarData(new Date()));
        confere("grava na propostas_gerar o cliente, a cidade e o total", mandada?.tabela === "propostas_gerar" && linha.cliente === "Construtora Delta" && linha.cidade === "Brusque" && linha.valor_total === 1070, linha);
        confere("os textos são os mesmos dos botões de copiar", JSON.stringify(linha.textos) === JSON.stringify(esperado) && linha.textos.oportunidade === `CONSTRUTORA DELTA_${hoje}` && linha.textos.frete.includes("Frete entrega: R$ 500,00"), linha.textos);
        confere("os dados da proposta: equipamento com tabela e valor, período e frete", linha.dados?.equipamentos?.[0]?.modelo === "WAE18" && linha.dados.equipamentos[0].valorTabela === 1100 && linha.dados.equipamentos[0].valorFinal === 1000 && linha.dados.diasTotal === 28 && linha.dados.frete === 500, linha.dados);
        confere("o nome da pessoa e a observação vão nos dados", linha.dados?.contato === "Maria Souza" && linha.dados.observacao === "Cliente quer para segunda.\nLigar antes.", [linha.dados?.contato, linha.dados?.observacao]);
        confere("quem mandou o banco preenche (não vai do navegador)", !("usuario_email" in linha) && !("usuario_id" in linha) && !("aparelho" in linha), Object.keys(linha));
        confere("avisa que mandou e avisa a fila", (await toast(pagina)) === "Proposta mandada para gerar no Zoho" && JSON.stringify(await pagina.evaluate(() => window.__avisos)) === JSON.stringify([["propostas-gerar", "mudou"]]), await pagina.evaluate(() => window.__avisos));
        await esperar(pagina, (seletor) => document.querySelector(seletor)?.innerText.includes("(3)"), link);
        confere("o contador do menu sobe na hora", (await pagina.innerText(link)) === "📝 Gerar no Zoho (3)", await pagina.innerText(link));

        // mandar de novo a mesma proposta: pergunta antes
        let pergunta = "";
        pagina.once("dialog", d => { pergunta = d.message(); d.dismiss(); });
        await pagina.click("#btnMandarGerar");
        await pagina.waitForTimeout(100);
        confere("mandar de novo a mesma: pergunta, e cancelar não manda", pergunta.includes("já foi mandada") && (await pagina.evaluate(() => window.__inseridos.length)) === 1, pergunta);
        pagina.once("dialog", d => d.accept());
        await pagina.click("#btnMandarGerar");
        await esperar(pagina, () => window.__inseridos.length === 2);
        confere("confirmar manda de novo", (await pagina.evaluate(() => window.__inseridos.length)) === 2);
        let perguntou = false;
        const perguntaObservacao = () => { perguntou = true; };
        pagina.once("dialog", perguntaObservacao);
        await pagina.fill("#observacaoGerar", "Cliente quer para terça.");
        await pagina.click("#btnMandarGerar");
        await esperar(pagina, () => window.__inseridos.length === 3);
        pagina.off("dialog", perguntaObservacao);
        confere("outra observação: manda sem perguntar", !perguntou && (await pagina.evaluate(() => window.__inseridos[2].linha.dados.observacao)) === "Cliente quer para terça.");

        // sem a tabela (SQL não rodado)
        await pagina.fill("#nomeCliente", "Construtora Épsilon");
        await pagina.evaluate(() => {
            // trocar o cliente redesenha o Calcular Desconto
            if(!document.querySelector(".desconto-item")) gerarTextos();
            document.querySelector(".desconto-item").dataset.valorFinal = "1000";
            window.__erroInsert = { code: "PGRST205", message: "tabela não existe" };
        });
        await pagina.click("#btnMandarGerar");
        await esperar(pagina, () => window.__inseridos.length === 4);
        await pagina.waitForTimeout(60);
        confere("sem a tabela: avisa para rodar o SQL e o botão volta", (await toast(pagina)).includes("rode o SQL") && !(await pagina.isDisabled("#btnMandarGerar")), await toast(pagina));

        // os dois campos ficam guardados com a proposta; o Limpar tudo apaga
        await pagina.reload();
        await pagina.waitForSelector("#formaPagamento", { state: "attached" });
        await pagina.waitForTimeout(150);
        confere("recarregar: o nome da pessoa e a observação continuam", (await pagina.inputValue("#contatoGerar")) === "  Maria Souza " && (await pagina.inputValue("#observacaoGerar")) === "Cliente quer para terça.", [await pagina.inputValue("#contatoGerar"), await pagina.inputValue("#observacaoGerar")]);
        pagina.once("dialog", d => d.accept());
        await pagina.click(".btn-limpar-tudo");
        await pagina.waitForTimeout(60);
        confere("🗑️ Limpar tudo apaga os dois", (await pagina.inputValue("#contatoGerar")) === "" && (await pagina.inputValue("#observacaoGerar")) === "");

        confere("propostas.html: sem erros na página", erros.length === 0, erros);
        await contexto.close();
    }

    // =============== gerar-propostas.html: a fila ===============
    {
        const { contexto, pagina, erros } = await abrir("gerar-propostas.html", JSON.parse(JSON.stringify(FILA)));
        await pagina.waitForSelector(".cartao-gerar");

        const clientes = () => pagina.$$eval(".cartao-gerar .cliente-gerar", l => l.map(c => c.innerText));
        const abas = () => pagina.$$eval(".abas-gerar button", l => l.map(b => b.innerText));

        confere("Para gerar: só as que faltam, a mais antiga primeiro", JSON.stringify(await clientes()) === JSON.stringify(["Construtora Alfa", "Beta Ltda"]), await clientes());
        confere("abas com quantas e o título com quantas faltam", JSON.stringify((await abas()).slice(0, 2)) === JSON.stringify(["Para gerar (2)", "Geradas (1)"]) && (await pagina.title()) === "(2) Gerar no Zoho", [await abas(), await pagina.title()]);

        const alfa = pagina.locator(".cartao-gerar", { hasText: "Construtora Alfa" });
        const beta = pagina.locator(".cartao-gerar", { hasText: "Beta Ltda" });
        confere("cartão: quem mandou, equipamento com tabela, valor e desconto", (await alfa.innerText()).includes("Mandada por ana@exemplo.com em 09/12/2026 09:00") && (await alfa.locator(".tabela-gerar tbody td").allInnerTexts()).join("|") === "WAE18|1|R$ 1.100,00|R$ 1.000,00|−9,09%", await alfa.locator(".tabela-gerar tbody td").allInnerTexts());
        confere("cartão: período, frete e total", (await alfa.locator(".resumo-gerar").innerText()) === "Período: 28 dias · Frete: R$ 500,00, saindo de Itajaí · Total: R$ 1.070,00", await alfa.locator(".resumo-gerar").innerText());
        confere("acréscimo, períodos, bonificada e locação complementar", (await beta.locator(".tabela-gerar tbody td").last().innerText()) === "+5,00% (acréscimo)" && (await beta.locator(".resumo-gerar").innerText()) === "Período: 28 dias (3 períodos) · Frete: R$ 300,00, entrega bonificada, locação complementar +20%, saindo de Joinville · Total: R$ 1.070,00", await beta.locator(".resumo-gerar").innerText());

        // 📋 Copiar
        const rotulos = await alfa.locator(".texto-gerar .rotulo-gerar").allTextContents();
        confere("os textos na ordem do Zoho, a Proposta Zap fechada", JSON.stringify(rotulos) === JSON.stringify(["Nome da pessoa", "Oportunidade ZOHO", "Proposta ZOHO", "Frete", "Faturamento", "Proposta Zap"]) && !(await alfa.locator(".zap-gerar pre").isVisible()), rotulos);
        confere("observação em destaque, antes dos equipamentos; sem ela, nada", (await alfa.locator(".observacao-gerar").innerText()) === "📝 Cliente quer para segunda.\nLigar antes." && await alfa.evaluate(cartao => cartao.querySelector(".observacao-gerar").compareDocumentPosition(cartao.querySelector(".tabela-gerar")) === Node.DOCUMENT_POSITION_FOLLOWING) && (await beta.locator(".observacao-gerar").count()) === 0 && (await beta.locator(".rotulo-gerar", { hasText: "Nome da pessoa" }).count()) === 0, await alfa.locator(".observacao-gerar").innerText());
        await alfa.locator(".texto-gerar", { hasText: "Nome da pessoa" }).locator("button").click();
        await pagina.waitForTimeout(60);
        confere("📋 copia o nome da pessoa", (await pagina.evaluate(() => window.__copiado)) === "Maria Souza" && (await toast(pagina)) === "Copiado: Nome da pessoa", await pagina.evaluate(() => window.__copiado));
        await alfa.locator(".texto-gerar", { hasText: "Oportunidade ZOHO" }).locator("button").click();
        await pagina.waitForTimeout(60);
        confere("📋 copia a Oportunidade ZOHO", (await pagina.evaluate(() => window.__copiado)) === "CONSTRUTORA ALFA_09/12/2026" && (await toast(pagina)) === "Copiado: Oportunidade ZOHO", await pagina.evaluate(() => window.__copiado));
        await alfa.locator(".zap-gerar summary").click();
        await alfa.locator(".zap-gerar button").click();
        await pagina.waitForTimeout(60);
        confere("▸ abre a Proposta Zap e 📋 copia ela inteira", (await pagina.evaluate(() => window.__copiado)) === "*🟡 Modelo: WAE18*\nProposta de Construtora Alfa", await pagina.evaluate(() => window.__copiado));
        await pagina.screenshot({ path: path.join(saida, "gerar-propostas.png"), fullPage: true });

        // ✅ Gerada
        await pagina.evaluate(() => { window.__avisos = []; });
        await alfa.locator(".btn-gerada").click();
        await esperar(pagina, () => document.querySelectorAll(".cartao-gerar").length === 1);
        const update = await pagina.evaluate(() => window.__updates[0]);
        confere("✅ Gerada: muda só a gerada_em, da proposta certa", update?.tabela === "propostas_gerar" && update.id === 1 && JSON.stringify(Object.keys(update.valores)) === JSON.stringify(["gerada_em"]) && !!update.valores.gerada_em, update);
        confere("sai da fila, avisa e conta de novo", JSON.stringify(await clientes()) === JSON.stringify(["Beta Ltda"]) && JSON.stringify((await abas()).slice(0, 2)) === JSON.stringify(["Para gerar (1)", "Geradas (2)"]) && (await pagina.title()) === "(1) Gerar no Zoho" && (await pagina.evaluate(() => window.__avisos)).some(([canal]) => canal === "propostas-gerar"), await abas());

        // Geradas e ↩️ Voltar
        await pagina.click("#abaGerarGeradas");
        confere("Geradas: a mais recente primeiro, com quem gerou", JSON.stringify(await clientes()) === JSON.stringify(["Construtora Alfa", "Gama"]) && (await pagina.locator(".cartao-gerar").first().locator(".gerada-gerar").innerText()) === "✅ Gerada por eu@t em 09/12/2026 15:00", [await clientes(), await pagina.locator(".gerada-gerar").first().innerText()]);
        await pagina.locator(".cartao-gerar", { hasText: "Gama" }).locator(".btn-voltar-gerar").click();
        await esperar(pagina, () => document.querySelectorAll(".cartao-gerar").length === 1);
        const volta = await pagina.evaluate(() => window.__updates[1]);
        confere("↩️ Voltar para gerar: gerada_em vazia e volta para a fila", volta?.id === 3 && volta.valores.gerada_em === null && JSON.stringify((await abas()).slice(0, 2)) === JSON.stringify(["Para gerar (2)", "Geradas (1)"]), volta);
        await pagina.click("#abaGerarPendentes");

        // proposta nova chegando
        await pagina.evaluate(() => {
            window.__fila.push({ id: 9, criado_em: "2026-12-09T19:00:00Z", usuario_email: "bia@exemplo.com", cliente: "Delta Obras", cidade: "Itajaí", valor_total: 500, gerada_em: null, textos: {}, dados: {} });
            avisarPropostasGerarMudou();
        });
        await esperar(pagina, () => document.querySelectorAll(".cartao-gerar").length === 3);
        confere("proposta mandada chega na hora, com aviso", (await clientes()).at(-1) === "Delta Obras" && (await toast(pagina)) === "📝 Nova proposta para gerar: Delta Obras" && (await pagina.title()) === "(3) Gerar no Zoho", [await clientes(), await toast(pagina)]);
        confere("sem texto: 📋 desligado e um traço", await pagina.locator(".cartao-gerar", { hasText: "Delta Obras" }).locator(".texto-gerar button").first().isDisabled());

        // 🗑️ Excluir
        const delta = pagina.locator(".cartao-gerar", { hasText: "Delta Obras" });
        let pergunta = "";
        pagina.once("dialog", d => { pergunta = d.message(); d.dismiss(); });
        await delta.locator(".btn-excluir-gerar").click();
        await pagina.waitForTimeout(100);
        confere("🗑️ pergunta antes, e cancelar não exclui", pergunta === "Excluir a proposta de Delta Obras? Não dá para desfazer." && (await pagina.evaluate(() => window.__exclusoes.length)) === 0 && (await delta.count()) === 1, pergunta);
        confere("🗑️ à esquerda e ✅ à direita", await delta.evaluate(cartao => { const a = cartao.querySelector(".btn-excluir-gerar").getBoundingClientRect(); const b = cartao.querySelector(".btn-gerada").getBoundingClientRect(); return a.right < b.left && Math.abs(a.top - b.top) < 4; }));
        await pagina.evaluate(() => { window.__avisos = []; });
        pagina.once("dialog", d => d.accept());
        await delta.locator(".btn-excluir-gerar").click();
        await esperar(pagina, () => document.querySelectorAll(".cartao-gerar").length === 2);
        confere("confirmar exclui a proposta certa, avisa e tira da fila", JSON.stringify(await pagina.evaluate(() => window.__exclusoes)) === JSON.stringify([{ tabela: "propostas_gerar", id: 9 }]) && (await toast(pagina)) === "Proposta excluída" && (await delta.count()) === 0 && (await pagina.title()) === "(2) Gerar no Zoho" && (await pagina.evaluate(() => window.__avisos)).some(([canal]) => canal === "propostas-gerar"), await toast(pagina));
        // sem a policy de excluir (SQL não rodado): o banco não apaga e o site avisa
        await pagina.evaluate(() => { window.__semExcluir = true; });
        pagina.once("dialog", d => d.accept());
        await pagina.locator(".cartao-gerar", { hasText: "Gama" }).locator(".btn-excluir-gerar").click();
        await esperar(pagina, () => window.__exclusoes.length === 2);
        await pagina.waitForTimeout(100);
        confere("sem a permissão no banco: avisa para rodar o SQL e a proposta fica", (await toast(pagina)).includes("falta rodar o SQL") && (await pagina.locator(".cartao-gerar", { hasText: "Gama" }).count()) === 1, await toast(pagina));

        confere("gerar-propostas.html: sem erros na página", erros.length === 0, erros);
        await contexto.close();
    }

    // =============== sem a tabela, fila vazia e celular ===============
    {
        const { contexto, pagina, erros } = await abrir("gerar-propostas.html", [], { width: 1400, height: 900 }, { __erroFila: { code: "PGRST205", message: "tabela não existe" } });
        await esperar(pagina, () => document.querySelector(".vazio-gerar")?.innerText.includes("SQL"));
        confere("sem a tabela: avisa para rodar o SQL", (await pagina.innerText(".vazio-gerar")).includes("rode o SQL"), await pagina.innerText(".vazio-gerar"));
        confere("sem a tabela: sem erros na página", erros.length === 0, erros);
        await contexto.close();
    }
    {
        const { contexto, pagina, erros } = await abrir("gerar-propostas.html", []);
        await esperar(pagina, () => document.querySelector(".vazio-gerar")?.innerText.includes("Nenhuma"));
        confere("fila vazia: avisa", (await pagina.innerText(".vazio-gerar")) === "Nenhuma proposta esperando 🎉" && (await pagina.title()) === "Gerar no Zoho", await pagina.innerText(".vazio-gerar"));
        confere("fila vazia: sem erros na página", erros.length === 0, erros);
        await contexto.close();
    }
    {
        const { contexto, pagina, erros } = await abrir("gerar-propostas.html", JSON.parse(JSON.stringify(FILA)), { width: 390, height: 800 });
        await pagina.waitForSelector(".cartao-gerar");
        const largura = await pagina.evaluate(() => ({ pagina: document.documentElement.scrollWidth, tela: window.innerWidth }));
        confere("celular: cabe na tela, sem rolar para o lado", largura.pagina <= largura.tela, largura);
        await pagina.screenshot({ path: path.join(saida, "gerar-propostas-celular.png"), fullPage: true });
        confere("celular: sem erros na página", erros.length === 0, erros);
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
