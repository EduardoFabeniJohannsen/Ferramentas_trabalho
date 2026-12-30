// Propostas (propostas.html): as regras comerciais (o seguro, a bitributação, a validade, o boleto do
// frete, os prazos de pagamento e os limites de desconto) vêm do banco (tabela regras_comerciais,
// regras-comerciais.js), não do código nem do cadastro das decisões (o repositório é público). Com
// elas, o botão e as dicas da bitributação dizem o % da regra e a cópia fica no aparelho; sem
// internet, vale a cópia (com o aviso de dados salvos); sem elas (tabela vazia, regra faltando ou
// fora do formato, sem internet e sem cópia), a faixa vermelha diz o motivo e a Proposta Zap, o
// Copiar frete, o Copiar faturamento, o Resumo, a dica do cliente novo e o Total com seguro avisam
// em vez de sair errado. Banco simulado: nada aqui toca o Supabase de produção.
const fs = require("fs");
const path = require("path");
const { abrirPropostas } = require("./apoio-propostas.js");
const { REGRAS_COMERCIAIS, LINHAS_REGRAS_COMERCIAIS } = require("./dados-regras-comerciais.js");

const site = path.join(__dirname, "..", "site");

// os .js do site (sem os de fora, da vendor)
const arquivosJs = (pasta) => fs.readdirSync(pasta, { withFileTypes: true }).flatMap(item =>
    item.isDirectory()
        ? (item.name === "vendor" ? [] : arquivosJs(path.join(pasta, item.name)))
        : (item.name.endsWith(".js") ? [path.join(pasta, item.name)] : []));

abrirPropostas(async ({ pagina, confere, captura, abrirConfig, fecharConfig, escolher, preencher, usarTabela, zapAtual, resumo, desejado, resultadoBloco, copiarFreteCom }) => {

    // ---------- fora do código ----------
    const codigo = arquivosJs(path.join(site, "js")).map(arquivo => fs.readFileSync(arquivo, "utf8")).join("\n");
    const cadastro = fs.readFileSync(path.join(site, "js", "configuracoes.js"), "utf8");
    const paginaHtml = fs.readFileSync(path.join(site, "propostas.html"), "utf8");
    const chaves = Object.keys(REGRAS_COMERCIAIS).sort();
    const doSite = [...fs.readFileSync(path.join(site, "js", "regras-comerciais.js"), "utf8").matchAll(/^ {4}([A-Z_]+): \{ (?:unidade|vale)/gm)].map(achou => achou[1]).sort();
    confere("as regras de mentira do teste são as mesmas que o site lê (REGRAS_COMERCIAIS_INFO)", JSON.stringify(doSite) === JSON.stringify(chaves), doSite);
    confere("nenhuma regra comercial no cadastro das decisões nem lida pelo configuracao()", chaves.every(chave => !cadastro.includes(`"${chave}"`) && !codigo.includes(`configuracao("${chave}")`) && !codigo.includes(`textoConfiguracao("${chave}")`)));
    confere("a página marca o trecho que diz a regra com data-regra-comercial (não com data-configuracao)", paginaHtml.includes('data-regra-comercial="ACRESCIMO_BITRIBUTACAO"') && !paginaHtml.includes('data-configuracao="ACRESCIMO_BITRIBUTACAO"'));

    // ---------- com as regras do banco ----------
    await escolher("Boleto");
    await fecharConfig();
    await usarTabela();
    await preencher();
    // textContent: o botão das Configurações fica no modal fechado
    const botoes = () => pagina.$$eval("#btnBitributacao, #btnBitributacaoDesconto", lista => lista.map(botao => botao.textContent.trim()));
    const dicas = () => pagina.$$eval('[data-regra-comercial="ACRESCIMO_BITRIBUTACAO"]', lista => lista.map(dica => dica.textContent));
    confere("com as regras: o botão da bitributação diz o % da regra (nos dois lugares)", JSON.stringify(await botoes()) === JSON.stringify(["Bitributação (+50%): Ativada", "Bitributação (+50%): Ativada"]), await botoes());
    confere("com as regras: as dicas da bitributação dizem o % da regra", JSON.stringify(await dicas()) === JSON.stringify(["50%", "50%"]), await dicas());
    confere("com as regras: sem a faixa vermelha", !(await pagina.isVisible("#avisoSemRegras")));
    const copia = await pagina.evaluate(() => JSON.parse(localStorage.getItem("cacheRegrasComerciais") || "null"));
    confere("guarda a cópia das regras no aparelho (o Sair apaga)", copia?.linhas?.length === LINHAS_REGRAS_COMERCIAIS.length && !Number.isNaN(Date.parse(copia.salvoEm)), copia);
    // a dica do cliente novo sai das faixas; acima da última com o mesmo prazo, junta ("ou mais")
    const juntando = await pagina.evaluate(() => {
        const antes = regrasComerciais.PRAZO_CLIENTE_NOVO_ACIMA;
        regrasComerciais.PRAZO_CLIENTE_NOVO_ACIMA = 25;
        const texto = textoRegraClienteNovo();
        regrasComerciais.PRAZO_CLIENTE_NOVO_ACIMA = antes;
        return texto;
    });
    confere("cliente novo: acima da última faixa com o mesmo prazo, a dica junta (ou mais)", juntando === "Até 10 dias de locação: 9 dias; até 20: 18; até 30 ou mais: 25.", juntando);

    // ---------- sem internet: a cópia do aparelho ----------
    const semInternet = await pagina.evaluate(async () => {
        // com internet, o banco responderia sem as regras
        supabaseClient.from = () => ({ select: async () => ({ data: [], error: null }), insert: async () => ({ error: null }) });
        Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
        const carregou = await carregarRegrasComerciais();
        mostrarAvisoDadosSalvos();
        delete navigator.onLine;
        return { carregou, salvas: regrasComerciaisSalvasEm, aviso: document.getElementById("avisoDadosSalvos")?.innerText || "" };
    });
    confere("sem internet: usa a cópia do aparelho e avisa de quando ela é", semInternet.carregou && !!semInternet.salvas && semInternet.aviso.includes("regras comerciais ("), semInternet);
    confere("sem internet, com a cópia: a Proposta Zap copia", (await zapAtual()).includes("Seguro"));

    // o banco responde de novo, com a resposta dada; a tela se refaz como no init
    const recarregarRegras = (resposta) => pagina.evaluate(async (resposta) => {
        supabaseClient.from = () => ({ select: async () => resposta, insert: async () => ({ error: null }) });
        const carregou = await carregarRegrasComerciais();
        mostrarRegrasComerciais();
        atualizarBotaoBitributacao();
        mostrarAvisoDadosSalvos();
        mostrarAvisoSemRegras();
        gerarTextos();
        return carregou;
    }, resposta);
    const faixa = () => pagina.evaluate(() => document.getElementById("avisoSemRegras")?.innerText || "");
    const toast = () => pagina.innerText("#toast");

    // ---------- sem as regras: a tabela vazia ----------
    confere("a tabela vazia: não carrega", (await recarregarRegras({ data: [], error: null })) === false);
    confere("sem as regras: a faixa vermelha manda avisar o admin", (await faixa()).includes("regras comerciais") && (await faixa()).includes("Avise o admin"), await faixa());
    confere("sem as regras: o banco respondeu, então não usa a cópia (nem o aviso de dados salvos)", !(await pagina.isVisible("#avisoDadosSalvos")));
    confere("sem as regras: o botão fica sem o %", JSON.stringify(await botoes()) === JSON.stringify(["Bitributação: Ativada", "Bitributação: Ativada"]), await botoes());
    confere("sem as regras: as dicas não inventam valor", JSON.stringify(await dicas()) === JSON.stringify(["…", "…"]), await dicas());
    const zap = await zapAtual();
    confere("sem as regras: a Proposta Zap não copia e avisa", zap === "" && (await toast()).includes("regras comerciais"), [zap, await toast()]);
    for(const locacaoComplementar of [false, true]){
        const frete = await copiarFreteCom(locacaoComplementar);
        confere(`sem as regras: o Copiar frete ${locacaoComplementar ? "da locação complementar" : "terceirizado"} não copia e avisa`, frete === null && (await toast()).includes("regras comerciais"), [frete, await toast()]);
    }
    await pagina.evaluate(() => { window.__copiado = null; });
    await pagina.click("#btnCopiarFaturamento");
    await pagina.waitForTimeout(60);
    confere("sem as regras: o Copiar faturamento não copia e avisa", (await pagina.evaluate(() => window.__copiado)) === null && (await toast()).includes("regras comerciais"), await toast());
    const textoResumo = await pagina.innerText("#conteudoResumo");
    confere("sem as regras: o Resumo avisa, sem as contas", textoResumo.includes("regras comerciais") && !textoResumo.includes("R$") && (await resumo()).eq.length === 0, textoResumo);
    await escolher("Cliente novo");
    const dicaClienteNovo = await pagina.innerText("#dicaClienteNovo");
    confere("sem as regras: a dica do cliente novo avisa (sem as faixas)", dicaClienteNovo.includes("regras comerciais") && !/\d+ dias/.test(dicaClienteNovo), dicaClienteNovo);
    // o prazo do Boleto lá de cima (o padrão da regra) sai: o Depósito sugeriria outro
    await pagina.evaluate(() => { document.getElementById("prazoPagamento").value = ""; });
    await escolher("Depósito");
    confere("sem as regras: o Depósito não sugere o prazo padrão", (await pagina.inputValue("#prazoPagamento")) === "", await pagina.inputValue("#prazoPagamento"));
    await fecharConfig();
    await pagina.fill(".descTotalSeguro", "5.000,00");
    confere("sem as regras: o Total com seguro avisa e não preenche o valor desejado", (await desejado()) === "" && (await resultadoBloco()).includes("regras comerciais"), [await desejado(), await resultadoBloco()]);
    await pagina.screenshot({ path: captura("29-propostas-sem-regras.png"), fullPage: true });

    // ---------- regra faltando ou fora do formato ----------
    const semUma = LINHAS_REGRAS_COMERCIAIS.filter(linha => linha.chave !== "LIMITES_DESCONTO_RESUMO");
    confere("faltando uma regra: não carrega nenhuma (só vale o conjunto inteiro)", (await recarregarRegras({ data: semUma, error: null })) === false && (await faixa()).includes("Avise o admin"), await faixa());
    const foraDoFormato = [
        ["TAXA_SEGURO", 7],
        ["DIAS_VALIDADE_PROPOSTA", 2.5],
        ["PRAZO_PAGAMENTO_PADRAO", "35"],
        ["PRAZOS_CLIENTE_NOVO", [{ ate: 20, prazo: 18 }, { ate: 10, prazo: 9 }]],
        ["LIMITES_DESCONTO_RESUMO", [[1, 250]]]
    ];
    const carregouErrada = [];
    for(const [chave, valor] of foraDoFormato){
        carregouErrada.push(await recarregarRegras({ data: LINHAS_REGRAS_COMERCIAIS.map(linha => linha.chave === chave ? { chave, valor } : linha), error: null }));
    }
    confere("regra fora do formato (fração acima de 1, dias quebrados, número em texto, faixas fora de ordem, limite acima de 100%): não carrega", carregouErrada.every(carregou => carregou === false), carregouErrada);

    // ---------- sem internet e sem a cópia ----------
    const semNada = await pagina.evaluate(async () => {
        localStorage.removeItem("cacheRegrasComerciais");
        Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
        const carregou = await carregarRegrasComerciais();
        mostrarAvisoSemRegras();
        delete navigator.onLine;
        return { carregou, faixa: document.getElementById("avisoSemRegras")?.innerText || "" };
    });
    confere("sem internet e sem a cópia: a faixa pede para conferir a internet", semNada.carregou === false && semNada.faixa.includes("Confira a internet"), semNada);

    // ---------- as regras de volta ----------
    confere("as regras de volta: carrega", (await recarregarRegras({ data: LINHAS_REGRAS_COMERCIAIS, error: null })) === true);
    confere("as regras de volta: a faixa some e o botão volta a dizer o %", !(await pagina.isVisible("#avisoSemRegras")) && (await botoes())[0] === "Bitributação (+50%): Ativada", await botoes());
    await abrirConfig();
    await escolher("Boleto");
    await fecharConfig();
    await pagina.fill(".descTotalSeguro", "");
    confere("as regras de volta: a Proposta Zap copia", (await zapAtual()).includes("Forma de pagamento: Boleto"));
});
