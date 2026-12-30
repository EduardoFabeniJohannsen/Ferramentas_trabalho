// Página WEG (WEG.html, contrato WEG) com o banco simulado (apoio-paginas.js): os termos do contrato
// (tabela contrato_weg) e os equipamentos e preços (tabela precos_weg) vêm do banco (weg-dados.js;
// sem eles, a lista e o documento avisam e o resto funciona), a bitributação do frete das regras
// comerciais (as de mentira do dados-regras-comerciais.js; sem elas, só o documento e os botões de
// copiar avisam), o que foi preenchido volta ao reabrir (weg-cache.js), o documento
// (weg-documento.js), o texto do e-mail com negrito (weg-email.js) e o título do orçamento
// (weg-titulo.js). Saiu do teste-armazenamento.js.
const fs = require("fs");
const path = require("path");
const { confere, terminar, abrirNavegador } = require("./apoio-paginas.js");
const { LINHAS_REGRAS_COMERCIAIS } = require("./dados-regras-comerciais.js");

fs.mkdirSync(path.join(__dirname, "capturas"), { recursive: true });

// preços e termos inventados: os do contrato ficam só no banco (o repositório é público). A
// descrição com marcação confere que o texto do banco não vira HTML
const PRECOS_WEG = [
    { modelo: "WME10", descricao: "MASTRO ELÉTRICO 10M", preco: 1000 },
    { modelo: "WAE12", descricao: "ARTICULADA ELÉTRICA 12M", preco: 2000 },
    { modelo: "WTE12", descricao: "TESOURA <i>ELÉTRICA</i> 12M", preco: 1234.56 }
];
const CONTRATO_WEG = { periodo_dias: 28, periodos_frete_bonificado: 3 };

// os preços e os termos do contrato não voltam para o código, para a página nem para o cadastro das
// decisões (configuracoes.js, que é público)
const pastaWEG = path.join(__dirname, "..", "site", "js", "weg");
const codigoWEG = fs.readdirSync(pastaWEG).map(arquivo => fs.readFileSync(path.join(pastaWEG, arquivo), "utf8")).join("\n");
const paginaWEG = fs.readFileSync(path.join(__dirname, "..", "site", "WEG.html"), "utf8");
const cadastro = fs.readFileSync(path.join(__dirname, "..", "site", "js", "configuracoes.js"), "utf8");
confere("WEG: nenhum preço no código (vêm da tabela precos_weg)", !/preco\s*:\s*\d/.test(codigoWEG) && codigoWEG.includes('"precos_weg"'));
confere("WEG: nenhum termo do contrato no código, na página nem no cadastro (vêm da tabela contrato_weg)",
    codigoWEG.includes('"contrato_weg"') && !/\d\s*dias\b|a partir de \d|configuracao(\(|=)"\w*_WEG"/i.test(codigoWEG + paginaWEG) && !/constante:\s*"\w*_WEG"/.test(cadastro));
confere("WEG: a bitributação vem das regras comerciais do banco, não do cadastro",
    codigoWEG.includes('regraComercial("ACRESCIMO_BITRIBUTACAO")') && !/configuracao\("ACRESCIMO_BITRIBUTACAO"\)/.test(codigoWEG) && paginaWEG.includes('src="js/regras-comerciais.js"'));

(async () => {

    const { navegador, novoContexto, abrir } = await abrirNavegador();

    const { contexto } = await novoContexto({ admin: true, tabelas: { precos_weg: PRECOS_WEG, contrato_weg: CONTRATO_WEG, regras_comerciais: LINHAS_REGRAS_COMERCIAIS } });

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

        // os termos do banco: o texto em cima da lista e o rótulo dos períodos
        const termos = await pagina.evaluate(() => ({
            texto: document.querySelector("#termosWEG").innerText,
            rotulo: document.querySelector("#rotuloPeriodosWEG").innerText
        }));
        confere("WEG: os termos do contrato vêm do banco", termos.texto === "Preços fixos em contrato. Cada período = 28 dias. Frete bonificado a partir de 3 períodos." && termos.rotulo === "Períodos (28 dias):", termos);

        // o documento soma pelos preços do banco; a descrição do banco aparece como texto
        await pagina.fill("#qtd-WME10", "2");
        await pagina.fill("#qtd-WTE12", "1");
        const documento = await pagina.evaluate(() => ({
            texto: document.querySelector("#documentoProposta").innerText,
            marcacao: document.querySelectorAll("#documentoProposta i").length
        }));
        confere("WEG documento: o valor da locação sai dos preços do banco", documento.texto.includes("R$ 3.234,56"), documento.texto);
        confere("WEG documento: o texto do banco não vira HTML", documento.texto.includes("TESOURA <i>ELÉTRICA</i> 12M") && documento.marcacao === 0, documento);

        // o período, o fim e o frete bonificado saem dos termos do banco
        await pagina.fill("#dataInicio", "2026-10-31");
        await pagina.fill("#valorFrete", "100");
        await pagina.fill("#periodos", "2");
        const doisPeriodos = await pagina.innerText("#documentoProposta");
        await pagina.fill("#periodos", "3");
        const tresPeriodos = await pagina.innerText("#documentoProposta");
        confere("WEG documento: o período e o fim saem dos dias do banco", doisPeriodos.includes("31/10/2026 a 25/12/2026 (2 períodos = 56 dias)") && doisPeriodos.includes("Valor por período (28 dias)"), doisPeriodos);
        confere("WEG documento: o frete fica bonificado a partir dos períodos do banco", !doisPeriodos.includes("BONIFICADO") && tresPeriodos.includes("BONIFICADO"), { doisPeriodos, tresPeriodos });
        // a locação complementar: o frete de 100,00 x 2 com a bitributação de mentira (50%) = 300,00;
        // o total: 3.234,56 x 2 períodos + 300,00 = 6.769,12
        confere("WEG documento: o frete com a bitributação das regras comerciais", doisPeriodos.includes("R$ 300,00") && doisPeriodos.includes("R$ 6.769,12"), doisPeriodos);
        await pagina.fill("#periodos", "1");
        await pagina.fill("#valorFrete", "");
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
        confere("WEG e-mail: ciclo (os dias do banco) e máquina no texto", copiado.texto.includes("de 4 ciclos de 28 dias do Mastro Elétrico de 10 metros"), copiado.texto);
        confere("WEG e-mail: texto simples sem HTML", !/[<>]/.test(copiado.texto), copiado.texto);

        // título do orçamento: o padrão da Proposta ZOHO (CLIENTE_MODELOS_PERÍODO)
        const tituloNaTela = () => pagina.innerText("#tituloWEG");
        confere("WEG título: unidade, máquina e períodos", (await tituloNaTela()) === "WEG JARAGUÁ DO SUL_WME10_4 PERIODOS", await tituloNaTela());
        await pagina.fill("#qtd-WAE12", "2");
        await pagina.selectOption("#unidadeWEG", "Blumenau");
        await pagina.fill("#periodos", "1");
        confere("WEG título: acompanha a tela, na ordem do documento, quantidade só acima de 1, 1 período = os dias do banco", (await tituloNaTela()) === "WEG BLUMENAU_WME10 + 2 WAE12_28 DIAS", await tituloNaTela());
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

    // sem os termos (a tabela contrato_weg ainda não existe no banco): o documento precisa dos termos
    // e dos preços, então nem os preços aparecem; a lista e o documento avisam e o resto funciona
    {
        const { contexto: semTabela } = await novoContexto({
            admin: true,
            tabelas: { precos_weg: PRECOS_WEG, regras_comerciais: LINHAS_REGRAS_COMERCIAIS },
            tabelasComErro: { contrato_weg: { code: "PGRST205", message: "Could not find the table 'public.contrato_weg' in the schema cache" } }
        });

        const { pagina, erros, esperarRede } = await abrir(semTabela, "WEG.html");

        // o que estava salvo (2 mastros) não se perde enquanto o contrato não vem
        await pagina.evaluate(() => localStorage.setItem("wegCache", JSON.stringify({ quantidades: { WME10: "2" }, valorFrete: "", unidadeWEG: "", periodos: "1", dataInicio: "" })));
        await pagina.reload();
        await esperarRede();
        await pagina.waitForSelector("#listaEquipamentosWEG .aviso-precos-weg:not(.carregando)");

        const tela = await pagina.evaluate(() => ({
            lista: document.querySelector("#listaEquipamentosWEG").innerText,
            campos: document.querySelectorAll(".quantidadeEquipamento").length,
            termos: document.querySelector("#termosWEG").innerText,
            rotulo: document.querySelector("#rotuloPeriodosWEG").innerText
        }));
        confere("WEG sem os termos: avisa no lugar da lista, sem os preços", tela.lista.includes("Avise o admin") && !tela.lista.includes("R$") && tela.campos === 0, tela);
        confere("WEG sem os termos: a página não diz o período nem o bonificado", tela.termos === "Preços fixos em contrato." && tela.rotulo === "Períodos:", tela);

        await pagina.fill("#valorFrete", "100");
        const documento = await pagina.innerText("#documentoProposta");
        confere("WEG sem os termos: o documento avisa em vez de sair errado", documento.includes("Avise o admin") && !documento.includes("R$") && !documento.includes("Período"), documento);
        const salvo = JSON.parse(await lerSalvo(pagina, "wegCache"));
        confere("WEG sem os termos: guarda o frete e não perde as quantidades salvas", salvo.valorFrete === "100" && salvo.quantidades.WME10 === "2", salvo);
        await pagina.screenshot({ path: path.join(__dirname, "capturas", "weg-sem-contrato.png") });

        // os botões de copiar não copiam um texto sem os termos: avisam
        const copiar = await pagina.evaluate(async () => {
            const copiados = [];
            Object.defineProperty(navigator, "clipboard", { configurable: true, value: { write: async (lista) => { copiados.push(lista); }, writeText: async (texto) => { copiados.push(texto); } } });
            copiarParaEmail();
            await new Promise(pronto => setTimeout(pronto, 50));
            const toastEmail = document.querySelector("#toast").innerText;
            copiarTituloWEG();
            await new Promise(pronto => setTimeout(pronto, 50));
            return { copiados: copiados.length, toastEmail, toastTitulo: document.querySelector("#toast").innerText };
        });
        confere("WEG sem os termos: os botões de copiar não copiam e avisam", copiar.copiados === 0 && copiar.toastEmail.includes("Avise o admin") && copiar.toastTitulo.includes("Avise o admin"), copiar);

        // sem internet: o aviso pede para conferir a conexão, na lista e no documento
        const semInternet = await pagina.evaluate(async () => {
            Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
            const carregou = await carregarContratoWEG();
            montarListaEquipamentos();
            gerarDocumento();
            delete navigator.onLine;
            return { carregou, aviso: document.querySelector("#listaEquipamentosWEG").innerText, documento: document.querySelector("#documentoProposta").innerText };
        });
        confere("WEG sem internet: o aviso pede para conferir a conexão", semInternet.carregou === false && semInternet.aviso.includes("Confira a internet") && semInternet.documento.includes("Confira a internet"), semInternet);

        confere("WEG sem os termos: sem erros", erros.length === 0, erros);

        await pagina.close();
    }

    // sem as regras comerciais (a tabela vazia): a lista e os termos aparecem (não precisam delas);
    // o documento e os botões de copiar avisam, sem a conta do frete
    {
        const { contexto: semRegras } = await novoContexto({ admin: true, tabelas: { precos_weg: PRECOS_WEG, contrato_weg: CONTRATO_WEG } });

        const { pagina, erros } = await abrir(semRegras, "WEG.html");

        await pagina.waitForSelector("#qtd-WME10");
        await pagina.fill("#qtd-WME10", "1");
        await pagina.fill("#valorFrete", "100");
        const tela = await pagina.evaluate(async () => {
            const copiados = [];
            Object.defineProperty(navigator, "clipboard", { configurable: true, value: { write: async (lista) => { copiados.push(lista); }, writeText: async (texto) => { copiados.push(texto); } } });
            copiarParaEmail();
            await new Promise(pronto => setTimeout(pronto, 50));
            return {
                lista: document.querySelector("#listaEquipamentosWEG").innerText,
                termos: document.querySelector("#termosWEG").innerText,
                documento: document.querySelector("#documentoProposta").innerText,
                copiados: copiados.length,
                toast: document.querySelector("#toast").innerText
            };
        });
        confere("WEG sem as regras: a lista e os termos aparecem", tela.lista.includes("R$ 1.000,00") && tela.termos.includes("Cada período = 28 dias"), tela);
        confere("WEG sem as regras: o documento avisa, sem conta", tela.documento.includes("regras comerciais") && tela.documento.includes("Avise o admin") && !tela.documento.includes("R$"), tela.documento);
        confere("WEG sem as regras: o e-mail não copia e avisa", tela.copiados === 0 && tela.toast.includes("regras comerciais"), tela);
        confere("WEG sem as regras: sem erros", erros.length === 0, erros);

        await pagina.close();
    }

    await navegador.close();

    terminar();

})().catch(e => { console.error(e); process.exit(1); });
