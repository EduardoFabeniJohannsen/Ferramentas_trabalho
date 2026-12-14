// Página WEG (WEG.html, contrato WEG com preços fixos) com o banco simulado (apoio-paginas.js):
// o que foi preenchido volta ao reabrir (weg-cache.js), o texto do e-mail com negrito
// (weg-email.js) e o título do orçamento (weg-titulo.js). Saiu do teste-armazenamento.js.
const fs = require("fs");
const path = require("path");
const { confere, terminar, abrirNavegador } = require("./apoio-paginas.js");

fs.mkdirSync(path.join(__dirname, "capturas"), { recursive: true });

(async () => {

    const { navegador, novoContexto, abrir } = await abrirNavegador();

    const { contexto } = await novoContexto({ admin: true });

    const lerSalvo = (pagina, chave) => pagina.evaluate(c => localStorage.getItem(c), chave);

    {
        const { pagina, erros } = await abrir(contexto, "WEG.html");

        await pagina.fill("#dataInicio", "2026-10-31");
        await pagina.evaluate(() => salvarCacheWEG());
        confere("WEG: grava", JSON.parse(await lerSalvo(pagina, "wegCache")).dataInicio === "2026-10-31");

        await pagina.reload();
        await pagina.waitForLoadState("networkidle");
        confere("WEG: volta", (await pagina.inputValue("#dataInicio")) === "2026-10-31");

        // texto do e-mail: copia formatado (negrito no Outlook) e o texto simples junto
        await pagina.fill("#qtd-WME10", "1");
        await pagina.fill("#periodos", "4");
        const copiado = await pagina.evaluate(async () => {
            let itens = null;
            // o site de teste é http: o navegador não dá o clipboard nem o ClipboardItem
            window.ClipboardItem = window.ClipboardItem || class { constructor(dados){ this.dados = dados; } async getType(tipo){ return this.dados[tipo]; } };
            Object.defineProperty(navigator, "clipboard", { configurable: true, value: { write: async (lista) => { itens = lista; } } });
            copiarParaEmail();
            await new Promise(pronto => setTimeout(pronto, 50));
            const ler = async (tipo) => (await itens[0].getType(tipo)).text();
            return { html: await ler("text/html"), texto: await ler("text/plain") };
        });
        confere("WEG e-mail: campos em negrito", copiado.html.includes("<b>Data da entrega:</b>") && copiado.html.includes("<b>CNPJ de faturamento:</b>"), copiado.html);
        confere("WEG e-mail: exemplo da data é o início da tela", copiado.html.includes("Exemplo: 31/10/2026") && copiado.texto.includes("Exemplo: 31/10/2026"), copiado.texto);
        confere("WEG e-mail: ciclo e máquina no texto", copiado.texto.includes("de 4 ciclos de 30 dias do Mastro Elétrico de 10 metros"), copiado.texto);
        confere("WEG e-mail: texto simples sem HTML", !/[<>]/.test(copiado.texto), copiado.texto);

        // título do orçamento: o padrão da Proposta ZOHO (CLIENTE_MODELOS_PERÍODO)
        const tituloNaTela = () => pagina.innerText("#tituloWEG");
        confere("WEG título: unidade, máquina e períodos", (await tituloNaTela()) === "WEG JARAGUÁ DO SUL_WME10_4 PERIODOS", await tituloNaTela());
        await pagina.fill("#qtd-WAE12", "2");
        await pagina.selectOption("#unidadeWEG", "Blumenau");
        await pagina.fill("#periodos", "1");
        confere("WEG título: acompanha a tela, na ordem do documento, quantidade só acima de 1, 1 período = 30 DIAS", (await tituloNaTela()) === "WEG BLUMENAU_WME10 + 2 WAE12_30 DIAS", await tituloNaTela());
        const tituloCopiado = await pagina.evaluate(async () => {
            let texto = null;
            Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { texto = t; } } });
            copiarTituloWEG();
            await new Promise(pronto => setTimeout(pronto, 50));
            return { texto, toast: document.querySelector("#toast").innerText };
        });
        confere("WEG título: copia o que está na tela", tituloCopiado.texto === "WEG BLUMENAU_WME10 + 2 WAE12_30 DIAS" && tituloCopiado.toast === "Título copiado", tituloCopiado);
        await pagina.screenshot({ path: path.join(__dirname, "capturas", "weg-titulo.png") });
        await pagina.fill("#qtd-WME10", "0");
        await pagina.fill("#qtd-WAE12", "0");
        confere("WEG título: sem equipamento, avisa na tela", (await tituloNaTela()).includes("Escolha um equipamento") && await pagina.locator("#tituloWEG.vazio").count() === 1, await tituloNaTela());
        const semTitulo = await pagina.evaluate(async () => {
            let texto = null;
            Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { texto = t; } } });
            copiarTituloWEG();
            await new Promise(pronto => setTimeout(pronto, 50));
            return { texto, toast: document.querySelector("#toast").innerText, erro: document.querySelector("#toast").classList.contains("erro") };
        });
        confere("WEG título: sem equipamento não copia e avisa", semTitulo.texto === null && semTitulo.toast === "Escolha pelo menos um equipamento" && semTitulo.erro, semTitulo);

        // como fica colado no e-mail
        await pagina.setContent(`<body style="background:#fff;padding:20px">${copiado.html}</body>`);
        await pagina.screenshot({ path: path.join(__dirname, "capturas", "weg-email.png") });

        confere("WEG: sem erros", erros.length === 0, erros);

        await pagina.close();
    }

    await navegador.close();

    terminar();

})().catch(e => { console.error(e); process.exit(1); });
