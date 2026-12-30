// Página WEG (WEG.html, contrato WEG) com o banco simulado (apoio-paginas.js): os equipamentos e
// preços vêm da tabela precos_weg (weg-dados.js; sem ela, a lista avisa e o resto funciona), o que
// foi preenchido volta ao reabrir (weg-cache.js), o documento (weg-documento.js), o texto do e-mail
// com negrito (weg-email.js) e o título do orçamento (weg-titulo.js). Saiu do teste-armazenamento.js.
const fs = require("fs");
const path = require("path");
const { confere, terminar, abrirNavegador } = require("./apoio-paginas.js");

fs.mkdirSync(path.join(__dirname, "capturas"), { recursive: true });

// preços inventados: os do contrato ficam só no banco (o repositório é público). A descrição com
// marcação confere que o texto do banco não vira HTML
const PRECOS_WEG = [
    { modelo: "WME10", descricao: "MASTRO ELÉTRICO 10M", preco: 1000 },
    { modelo: "WAE12", descricao: "ARTICULADA ELÉTRICA 12M", preco: 2000 },
    { modelo: "WTE12", descricao: "TESOURA <i>ELÉTRICA</i> 12M", preco: 1234.56 }
];

// os preços do contrato não voltam para o código
const pastaWEG = path.join(__dirname, "..", "site", "js", "weg");
const codigoWEG = fs.readdirSync(pastaWEG).map(arquivo => fs.readFileSync(path.join(pastaWEG, arquivo), "utf8")).join("\n");
confere("WEG: nenhum preço no código (vêm da tabela precos_weg)", !/preco\s*:\s*\d/.test(codigoWEG) && codigoWEG.includes('"precos_weg"'));

(async () => {

    const { navegador, novoContexto, abrir } = await abrirNavegador();

    const { contexto } = await novoContexto({ admin: true, tabelas: { precos_weg: PRECOS_WEG } });

    const lerSalvo = (pagina, chave) => pagina.evaluate(c => localStorage.getItem(c), chave);

    {
        const { pagina, erros, esperarRede } = await abrir(contexto, "WEG.html");

        // a lista sai do banco, na ordem da tabela, com o preço de cada um
        await pagina.waitForSelector("#qtd-WME10");
        const lista = await pagina.evaluate(() => ({
            ids: [...document.querySelectorAll(".quantidadeEquipamento")].map(campo => campo.id),
            texto: document.querySelector("#listaEquipamentosWEG").innerText,
            consulta: (window.__chamadas || []).filter(([tabela]) => tabela === "precos_weg").map(([, nome, args]) => `${nome}(${args.join(",")})`)
        }));
        confere("WEG: os equipamentos vêm do banco, na ordem dele", lista.ids.join() === "qtd-WME10,qtd-WAE12,qtd-WTE12" && lista.consulta.includes("order(ordem)"), lista);
        confere("WEG: o preço de cada um vem do banco", lista.texto.includes("R$ 1.000,00") && lista.texto.includes("R$ 1.234,56") && !lista.texto.includes("Carregando"), lista.texto);

        // o documento soma pelos preços do banco; a descrição do banco aparece como texto
        await pagina.fill("#qtd-WME10", "2");
        await pagina.fill("#qtd-WTE12", "1");
        const documento = await pagina.evaluate(() => ({
            texto: document.querySelector("#documentoProposta").innerText,
            marcacao: document.querySelectorAll("#documentoProposta i").length
        }));
        confere("WEG documento: o valor da locação sai dos preços do banco", documento.texto.includes("R$ 3.234,56"), documento.texto);
        confere("WEG documento: o texto do banco não vira HTML", documento.texto.includes("TESOURA <i>ELÉTRICA</i> 12M") && documento.marcacao === 0, documento);
        await pagina.fill("#qtd-WME10", "0");
        await pagina.fill("#qtd-WTE12", "0");

        await pagina.fill("#dataInicio", "2026-10-31");
        await pagina.evaluate(() => salvarCacheWEG());
        confere("WEG: grava", JSON.parse(await lerSalvo(pagina, "wegCache")).dataInicio === "2026-10-31");

        await pagina.reload();
        await esperarRede();
        await pagina.waitForSelector("#qtd-WME10");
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
        confere("WEG e-mail: ciclo e máquina no texto", copiado.texto.includes("de 4 ciclos de 28 dias do Mastro Elétrico de 10 metros"), copiado.texto);
        confere("WEG e-mail: texto simples sem HTML", !/[<>]/.test(copiado.texto), copiado.texto);

        // título do orçamento: o padrão da Proposta ZOHO (CLIENTE_MODELOS_PERÍODO)
        const tituloNaTela = () => pagina.innerText("#tituloWEG");
        confere("WEG título: unidade, máquina e períodos", (await tituloNaTela()) === "WEG JARAGUÁ DO SUL_WME10_4 PERIODOS", await tituloNaTela());
        await pagina.fill("#qtd-WAE12", "2");
        await pagina.selectOption("#unidadeWEG", "Blumenau");
        await pagina.fill("#periodos", "1");
        confere("WEG título: acompanha a tela, na ordem do documento, quantidade só acima de 1, 1 período = 28 DIAS", (await tituloNaTela()) === "WEG BLUMENAU_WME10 + 2 WAE12_28 DIAS", await tituloNaTela());
        const tituloCopiado = await pagina.evaluate(async () => {
            let texto = null;
            Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { texto = t; } } });
            copiarTituloWEG();
            await new Promise(pronto => setTimeout(pronto, 50));
            return { texto, toast: document.querySelector("#toast").innerText };
        });
        confere("WEG título: copia o que está na tela", tituloCopiado.texto === "WEG BLUMENAU_WME10 + 2 WAE12_28 DIAS" && tituloCopiado.toast === "Título copiado", tituloCopiado);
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

    // sem os preços (a tabela ainda não existe no banco): avisa no lugar da lista e o resto funciona
    {
        const { contexto: semTabela } = await novoContexto({
            admin: true,
            tabelasComErro: { precos_weg: { code: "PGRST205", message: "Could not find the table 'public.precos_weg' in the schema cache" } }
        });

        const { pagina, erros, esperarRede } = await abrir(semTabela, "WEG.html");

        // o que estava salvo (2 mastros) não se perde enquanto os preços não vêm
        await pagina.evaluate(() => localStorage.setItem("wegCache", JSON.stringify({ quantidades: { WME10: "2" }, valorFrete: "", unidadeWEG: "", periodos: "1", dataInicio: "" })));
        await pagina.reload();
        await esperarRede();
        await pagina.waitForSelector("#listaEquipamentosWEG .aviso-precos-weg:not(.carregando)");

        const lista = await pagina.innerText("#listaEquipamentosWEG");
        confere("WEG sem a tabela: avisa no lugar da lista", lista.includes("Avise o admin") && await pagina.locator(".quantidadeEquipamento").count() === 0, lista);

        await pagina.fill("#valorFrete", "100");
        confere("WEG sem a tabela: o documento segue, sem equipamento", (await pagina.innerText("#documentoProposta")).includes("Nenhum equipamento selecionado"));
        const salvo = JSON.parse(await lerSalvo(pagina, "wegCache"));
        confere("WEG sem a tabela: guarda o frete e não perde as quantidades salvas", salvo.valorFrete === "100" && salvo.quantidades.WME10 === "2", salvo);
        await pagina.screenshot({ path: path.join(__dirname, "capturas", "weg-sem-precos.png") });

        // sem internet: o aviso pede para conferir a conexão
        const semInternet = await pagina.evaluate(async () => {
            Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
            const carregou = await carregarItensWEG();
            montarListaEquipamentos();
            delete navigator.onLine;
            return { carregou, aviso: document.querySelector("#listaEquipamentosWEG").innerText };
        });
        confere("WEG sem internet: o aviso pede para conferir a conexão", semInternet.carregou === false && semInternet.aviso.includes("Confira a internet"), semInternet);

        confere("WEG sem a tabela: sem erros", erros.length === 0, erros);

        await pagina.close();
    }

    await navegador.close();

    terminar();

})().catch(e => { console.error(e); process.exit(1); });
