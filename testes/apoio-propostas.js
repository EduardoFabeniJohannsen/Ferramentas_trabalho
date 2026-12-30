// Apoio dos testes da tela de propostas que eram um arquivo só, o teste-propostas.js (a abertura,
// o layout, o 📅 Contar os dias, o registro e o Limpar tudo; e os teste-propostas-pagamento,
// -total-seguro, -bonificado, -resumo e -regras): o Supabase simulado (as tabelas vêm vazias, menos
// a regras_comerciais, com as regras de mentira do dados-regras-comerciais.js; com
// window.__segurarBanco, o banco só responde quando o teste soltar), o login falso, o servidor das
// páginas de site/, a área de transferência de mentira e os atalhos das seções. Abre a página com
// o navegador limpo, roda o corpo do teste e, no fim, confere que não houve erro no console, fecha
// o Chrome e mostra "todos ok" ou quantas falhas. Nada aqui toca o Supabase de produção. Uso:
//
//   const { abrirPropostas } = require("./apoio-propostas.js");
//   abrirPropostas(async ({ pagina, confere, preencher, mensagem }) => {
//       ...
//   });
//
// O nome da página fica escrito no teste ("propostas.html"), num comentário: o
// `npm test -- --mudados` liga o teste à página por ele.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");
const { REGRAS_COMERCIAIS, LINHAS_REGRAS_COMERCIAIS } = require("./dados-regras-comerciais.js");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

// a regras_comerciais devolve as regras de mentira; as outras tabelas, nada
const clienteFalso = `
window.supabase = { createClient(){
    const consulta = (tabela) => {
        const resposta = tabela === "regras_comerciais"
            ? { data: ${JSON.stringify(LINHAS_REGRAS_COMERCIAIS)}, error: null }
            : { data: [], error: null, count: 0 };
        const q = new Proxy(function(){}, {
            get(_, nome){
                // window.__segurarBanco: o banco só responde quando o teste soltar
                if(nome === "then") return (ok) => Promise.resolve(window.__segurarBanco).then(() => ok(resposta));
                return () => q;
            }
        });
        return q;
    };
    return {
        from: consulta,
        rpc: async () => ({ data: null, error: null }),
        channel: () => ({ on(){ return this; }, subscribe(){ return this; }, track: async () => "ok", send: async () => "ok" }),
        auth: {
            getSession: async () => ({ data: { session: { user: { id: "u1", email: "t@t" } } } }),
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
function recursoDaPagina(){ return "propostas"; }
function nomeArquivoAtual(){ return "propostas.html"; }`;

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };


// caminho de uma imagem em testes/capturas/
const captura = (nome) => path.join(saida, nome);


// abre a tela de propostas com o navegador limpo e roda o corpo do teste. O corpo recebe
// { pagina, contexto, confere, erros, captura } e os atalhos (ver abaixo)
function abrirPropostas(corpo){

    let navegador = null;

    let falhas = 0;

    const confere = (nome, ok, extra) => {
        if(!ok) falhas++;
        console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
    };

    return (async () => {

        navegador = await chromium.launch({ channel: "chrome", headless: true });
        const contexto = await navegador.newContext({ viewport: { width: 1400, height: 900 } });
        const erros = [];

        await contexto.route("**/*", (rota) => {
            const url = new URL(rota.request().url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
            if(url.hostname !== "agenda.test") return rota.abort();
            if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
            const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
            return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
        });

        const pagina = await contexto.newPage();
        pagina.on("pageerror", e => erros.push(e.message));
        pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED/.test(m.text())) erros.push(m.text()); });
        pagina.on("dialog", d => d.accept());

        // abre a página de novo (o que foi salvo no navegador continua), com a área de transferência de mentira
        const abrir = async () => {
            await pagina.goto("http://agenda.test/propostas.html");
            await pagina.waitForSelector("#formaPagamento", { state: "attached" });
            await pagina.waitForTimeout(150);
            await pagina.evaluate(() => {
                window.__copiado = null;
                Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { window.__copiado = t; } } });
            });
        };

        const preencher = async () => {
            await pagina.fill(".equipamento-linha .equipamento", "WAE18");
            await pagina.fill("#periodo", "28");
            await pagina.fill("#cidade", "Brusque");
            await pagina.fill("#valorFrete", "500,00");
        };

        // o ⚙️ Configurações (a forma de pagamento e o prazo ficam nele)
        const abrirConfig = async () => { if(!(await pagina.isVisible("#formaPagamento"))) await pagina.click("[data-clique='abrirConfiguracoes']"); };
        const fecharConfig = async () => { if(await pagina.isVisible("#formaPagamento")) await pagina.click("#modalConfig .btn-fechar"); };
        const escolher = async (forma) => { await abrirConfig(); await pagina.selectOption("#formaPagamento", forma); };
        const prazo = async (valor) => { await abrirConfig(); await pagina.fill("#prazoPagamento", valor); };

        // o texto do Copiar Proposta Zap, com o valor final de 1000 no primeiro equipamento
        const mensagem = async () => {
            await pagina.evaluate(() => {
                window.__copiado = null;
                if(!document.querySelector(".desconto-item")) gerarTextos();
                document.querySelector(".desconto-item").dataset.valorFinal = "1000";
            });
            await fecharConfig();
            await pagina.click("button:has-text('Copiar Proposta Zap')");
            await pagina.waitForTimeout(60);
            const texto = await pagina.evaluate(() => window.__copiado);
            if(!texto) console.log("   toast:", await pagina.innerText("#toast"));
            return texto || "";
        };
        const linhaPagamento = (texto) => (texto.split("\n").find(l => l.includes("Forma de pagamento")) || "").trim();

        // a tabela de preços de mentira (o WAE18 e o WTE12) e o registro das cópias sem banco
        const usarTabela = () => pagina.evaluate(() => {
            tabelaPrecos = { WAE18: { "28": 5500, "30": 6000 }, WTE12: { "28": 3000, "30": 3200 } };
            erroTabelaPrecos = "";
            supabaseClient.from = () => ({ insert: async () => ({ error: null }) });
            gerarTextos();
        });

        // o texto do Copiar Proposta Zap como está na tela
        const zapAtual = async () => {
            await pagina.evaluate(() => { window.__copiado = null; });
            await pagina.click("button:has-text('Copiar Proposta Zap')");
            await pagina.waitForTimeout(60);
            return (await pagina.evaluate(() => window.__copiado)) || "";
        };
        const linhaZap = (texto, trecho) => (texto.split("\n").find(l => l.includes(trecho)) || "").trim();

        // Resumo da proposta lido por seção: { periodo, vazio, eq: [...], frete, total },
        // cada seção com o título, as linhas { rótulo: valor } e as notas juntas
        const resumo = () => pagina.evaluate(() => {
            const limpar = (t) => (t || "").replace(/ /g, " ").trim();
            const secoes = Array.from(document.querySelectorAll("#conteudoResumo .resumo-secao")).map(secao => ({
                tipo: secao.classList.contains("resumo-frete") ? "frete" : secao.classList.contains("resumo-total") ? "total" : "eq",
                titulo: limpar(secao.querySelector(".resumo-titulo")?.innerText),
                linhas: Object.fromEntries(Array.from(secao.querySelectorAll(".resumo-linha")).map(l => [limpar(l.querySelector(".resumo-rotulo").innerText), limpar(l.querySelector(".resumo-valor").innerText)])),
                notas: Array.from(secao.querySelectorAll(".resumo-nota")).map(n => limpar(n.innerText)).join(" | "),
                descontoAlto: !!secao.querySelector(".resumo-desconto-alto")
            }));
            return {
                periodo: limpar(document.querySelector("#conteudoResumo .resumo-periodo")?.innerText),
                vazio: !!document.querySelector("#conteudoResumo .resumo-vazio"),
                eq: secoes.filter(s => s.tipo === "eq"),
                frete: secoes.find(s => s.tipo === "frete") || {},
                total: secoes.find(s => s.tipo === "total") || {}
            };
        });

        // o valor desejado e o resultado do bloco de desconto do equipamento n
        const desejado = (n = 0) => pagina.locator(".descValorDesejado").nth(n).inputValue();
        const resultadoBloco = (n = 0) => pagina.locator(".desconto-item-resultado").nth(n).innerText();

        // botão "Copiar frete": segue a locação complementar do ⚙️ (ligada: o frete vai
        // no item, só a rota da entrega e da retirada; desligada: o frete à parte)
        const copiarFreteCom = async (locacaoComplementar) => {
            await pagina.evaluate((ligada) => {
                window.__copiado = null;
                window.__locacaoAntes = locacaoComplementarAtiva;
                locacaoComplementarAtiva = ligada;
            }, locacaoComplementar);
            await fecharConfig();
            await pagina.click("#btnCopiarFrete");
            await pagina.waitForTimeout(60);
            return pagina.evaluate(() => { locacaoComplementarAtiva = window.__locacaoAntes; return window.__copiado; });
        };
        const freteLocComp = () => copiarFreteCom(true);

        await pagina.goto("http://agenda.test/propostas.html");
        await pagina.evaluate(() => localStorage.clear());
        await abrir();

        // as observações do fim do Copiar frete: o valor sujeito a alterações e a validade, os dias
        // da regra de mentira depois de hoje
        const validade = await pagina.evaluate((dias) => { const data = new Date(); data.setDate(data.getDate() + dias); return data.toLocaleDateString("pt-BR"); }, REGRAS_COMERCIAIS.DIAS_VALIDADE_PROPOSTA);
        const OBS = `\n- Valor sujeito a alterações conforme mercado, impostos etc.\n- Proposta válida até ${validade}`;

        await corpo({
            pagina, contexto, confere, erros, captura,
            abrir, preencher, abrirConfig, fecharConfig, escolher, prazo, mensagem, linhaPagamento,
            usarTabela, zapAtual, linhaZap, resumo, desejado, resultadoBloco, copiarFreteCom, freteLocComp, OBS,
            REGRAS: REGRAS_COMERCIAIS
        });

        confere("sem erros no console", erros.length === 0, erros);

        await navegador.close();
        console.log(falhas ? `${falhas} falha(s)` : "todos ok");
        process.exitCode = falhas ? 1 : 0;

    })().catch(async erro => {
        console.error(erro);
        await navegador?.close();
        process.exit(1);
    });
}


module.exports = { abrirPropostas };
