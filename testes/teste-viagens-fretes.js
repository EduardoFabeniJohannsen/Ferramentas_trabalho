// Viagens (viagens.html), aba 💲 Tabela de fretes: a transportadora muda a tabela dela. Abre na aba
// das viagens e só lê a tabela ao tocar na outra (o #fretes no endereço abre nela); as máquinas nas
// linhas (o número em ordem de número) e as cidades nas colunas, o NÃO CARREGA como NC. Digitar: o que
// mudou fica amarelo com o valor de antes no título, o inválido vermelho (e o 💾 Salvar mostra ele em
// vez de mandar), "R$ 1.234,5" vira 1234,50, "nc" vira NC, vazio tira, o que volta ao valor do banco
// sai da conta; Enter e as setas andam entre as máquinas. O 💾 manda só o que mudou, em ordem, e lê
// de novo; o que foi digitado enquanto gravava fica. A Cidade (uma só, com o botão NC), ＋ Cidade e ＋
// Modelo (as sugestões que faltam, o nome como o banco guarda, o inválido avisa), 📈 Reajustar (só os
// números, arredonda para o real), ↻ Recarregar com valor não salvo, Descartar (pergunta), trocar de
// aba sem perder, o aviso da atualização do sistema esperar, os erros ao salvar, os avisos (falta o
// SQL, login sem transportadora, tabela vazia), o admin no "Ver como" (sem escolher, nem pede; trocar
// com valor não salvo pergunta) e o celular. Nada entra como HTML. Dados inventados; banco simulado:
// nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const VIAGENS = { transportadora: { id: 1, nome: "Trans A" }, motoristas: [], viagens: [
    { id: 1, tipo: "Entrega", data: dia(0), horario: "08:00", status: "Confirmado", plataforma: "WAE18R001", cliente: "Construtora Ficticia", frete: 100, frete_conta: "nossa" }
] };

// a tabela da Trans A (valores inventados) e os modelos e as cidades das tabelas de todas
const FRETES = {
    transportadora: { id: 1, nome: "Trans A" },
    linhas: [
        { modelo: "WAE14", cidade: "CIDADE ALFA", valor: "300" },
        { modelo: "WAE14", cidade: "CIDADE BETA", valor: "NÃO CARREGA" },
        { modelo: "WAE8", cidade: "CIDADE BETA", valor: "1000" },
        { modelo: "WTE10", cidade: "CIDADE ALFA", valor: "250,50" }
    ],
    modelos: ["WAE8", "WAE14", "WTE10", "WME12"],
    cidades: ["CIDADE ALFA", "CIDADE BETA", "CIDADE GAMA"]
};

// (a CSP barra o waitForFunction: confere de tempo em tempo)
const esperar = async (pagina, teste, arg, tempo = 4000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

abrirPagina("viagens.html", {
    "rpc:viagens_transportadora": VIAGENS,
    "rpc:fretes_da_transportadora": FRETES,
    "rpc:salvar_fretes_transportadora": { mudou: 4 }
}, async ({ pagina, confere, dialogos }) => {

    const campo = (chave) => pagina.locator(`#tabelaFretes .valor-fretes[data-chave="${chave}"]`);
    // digita e sai do campo (o change arruma o valor)
    const digitar = async (chave, texto) => { await campo(chave).fill(texto); await campo(chave).dispatchEvent("change"); };
    // cada linha: a máquina e cada valor (* mudou, ! inválido)
    const grade = () => pagina.$$eval("#tabelaFretes tbody tr", linhas => linhas.map(linha => [
        linha.querySelector("th").textContent,
        ...[...linha.querySelectorAll("td")].map(td => td.querySelector("input").value + (td.classList.contains("mudou") ? "*" : "") + (td.classList.contains("invalido") ? "!" : ""))
    ]));
    const cabecalho = () => pagina.$$eval("#tabelaFretes thead th", titulos => titulos.map(titulo => titulo.textContent));
    const pedidos = (nome) => pagina.evaluate((nome) => (window.__rpcs || []).filter(([qual]) => qual === nome).map(([, args]) => args), nome);
    const toast = () => pagina.innerText("#toast");
    const focado = () => pagina.evaluate(() => document.activeElement?.dataset?.chave || document.activeElement?.id || "");
    const barra = () => pagina.evaluate(() => $("salvarFretes").hidden ? "" : $("textoSalvarFretes").textContent);
    // a função do banco passa a devolver { data, error } (sem resposta: volta a ser a do banco simulado)
    const bancoDevolve = (nome, resposta) => pagina.evaluate(([nome, resposta]) => {
        window.__rpcDeVerdade = window.__rpcDeVerdade || supabaseClient.rpc;
        window.__respostasRpc = window.__respostasRpc || {};
        if(resposta) window.__respostasRpc[nome] = resposta;
        else delete window.__respostasRpc[nome];
        supabaseClient.rpc = async (qual, args) => {
            if(!window.__respostasRpc[qual]) return window.__rpcDeVerdade(qual, args);
            (window.__rpcs = window.__rpcs || []).push([qual, args]);
            return window.__respostasRpc[qual];
        };
    }, [nome, resposta]);
    const recarregarTabela = () => pagina.evaluate(async () => { reiniciarFretesViagens(); await cargaFretesAndando; });
    // a leitura que sai antes de o "Ver como" trocar e chega depois não vale (e não trava as próximas)
    const lerNoMeio = async () => {
        await pagina.evaluate(() => {
            window.__rpcDeVerdade = window.__rpcDeVerdade || supabaseClient.rpc;
            window.__rpcAntes = supabaseClient.rpc;
            supabaseClient.rpc = (qual, args) => qual === "fretes_da_transportadora" && !window.__soltarVelha
                ? new Promise(pronto => { window.__soltarVelha = () => pronto({ data: { transportadora: { id: 9, nome: "Velha" }, linhas: [], modelos: [], cidades: [] }, error: null }); })
                : window.__rpcAntes(qual, args);
            reiniciarFretesViagens();
        });
        await pagina.evaluate(async () => { supabaseClient.rpc = window.__rpcAntes; reiniciarFretesViagens(); await cargaFretesAndando; });
        await pagina.evaluate(async () => { window.__soltarVelha(); await new Promise(pronto => setTimeout(pronto, 50)); });
        return pagina.evaluate(() => ({ nome: fretesViagens?.transportadora?.nome, andando: !!cargaFretesAndando }));
    };
    const aviso = () => pagina.innerText("#avisoFretes");

    // ---------- abre nas viagens; a tabela só ao tocar na aba ----------
    const abas = await pagina.$$eval(".aba-viagens", botoes => botoes.map(botao => [botao.textContent, botao.getAttribute("aria-pressed")]));
    confere("as duas abas, nas viagens do mês", JSON.stringify(abas) === JSON.stringify([["🛣️ Viagens do mês", "true"], ["💲 Tabela de fretes", "false"]]), abas);
    confere("a tabela nem é pedida antes de abrir a aba", (await pedidos("fretes_da_transportadora")).length === 0 && !(await pagina.isVisible("#parteFretes")) && await pagina.isVisible("#parteViagens"));

    await pagina.click('.aba-viagens[data-arg="fretes"]');
    await esperar(pagina, () => document.querySelectorAll("#tabelaFretes tbody tr").length === 3);
    confere("a aba 💲: esconde as viagens, marca a aba e o endereço (#fretes)", await pagina.isVisible("#parteFretes") && !(await pagina.isVisible("#parteViagens")) &&
        (await pagina.evaluate(() => location.hash)) === "#fretes" &&
        (await pagina.getAttribute('.aba-viagens[data-arg="fretes"]', "aria-pressed")) === "true");
    confere("a transportadora pede a tabela sem dizer qual (o banco usa a do login)", JSON.stringify(await pedidos("fretes_da_transportadora")) === "[{}]", await pedidos("fretes_da_transportadora"));
    confere("as cidades nas colunas", JSON.stringify(await cabecalho()) === JSON.stringify(["Máquina", "CIDADE ALFA", "CIDADE BETA"]), await cabecalho());
    confere("as máquinas nas linhas (WAE8 antes de WAE14), o NÃO CARREGA como NC e o vazio",
        JSON.stringify(await grade()) === JSON.stringify([["WAE8", "", "1000"], ["WAE14", "300", "NC"], ["WTE10", "250,50", ""]]), await grade());
    confere("o NC cinza", await campo("WAE14|CIDADE BETA").evaluate(input => input.parentElement.classList.contains("nao-carrega")));
    confere("cada campo diz a máquina e a cidade", (await campo("WTE10|CIDADE ALFA").getAttribute("aria-label")) === "WTE10 em CIDADE ALFA");
    confere("sem nada mudado, sem a barra do 💾", (await barra()) === "");

    // ---------- digitar ----------
    await digitar("WAE14|CIDADE ALFA", "350");
    confere("o que mudou: amarelo, com o de antes no título, e a barra conta",
        (await grade())[1][1] === "350*" && (await campo("WAE14|CIDADE ALFA").getAttribute("title")) === "Antes: R$ 300" && (await barra()) === "1 valor ainda sem salvar", [await grade(), await barra()]);

    await digitar("WAE8|CIDADE ALFA", "abc");
    confere("o inválido: vermelho e contado", (await grade())[0][1] === "abc!" && (await barra()) === "1 valor ainda sem salvar · ⚠️ 1 inválido" &&
        (await campo("WAE8|CIDADE ALFA").getAttribute("aria-invalid")) === "true", [await grade(), await barra()]);
    await pagina.click("#btnSalvarFretes");
    confere("💾 com valor inválido: não manda, avisa e vai para ele", (await pedidos("salvar_fretes_transportadora")).length === 0 &&
        (await toast()).includes("Arrume o valor em vermelho antes de salvar") && (await focado()) === "WAE8|CIDADE ALFA", [await toast(), await focado()]);

    await digitar("WAE8|CIDADE ALFA", "R$ 1.234,5");
    confere("R$ 1.234,5 vira 1234,50 ao sair do campo", (await grade())[0][1] === "1234,50*", await grade());

    await campo("WTE10|CIDADE BETA").click();
    await pagina.keyboard.type("nc");
    await pagina.keyboard.press("Tab");
    confere("nc (pelo teclado) vira NC, cinza e amarelo", (await grade())[2][2] === "NC*" &&
        await campo("WTE10|CIDADE BETA").evaluate(input => input.parentElement.classList.contains("nao-carrega")), await grade());

    await digitar("WTE10|CIDADE ALFA", "");
    confere("vazio tira o valor (conta como mudança)", (await grade())[2][1] === "*" && (await campo("WTE10|CIDADE ALFA").getAttribute("title")) === "Antes: R$ 250,50", await grade());

    await digitar("WAE14|CIDADE ALFA", "300,00");
    confere("voltar ao valor do banco sai da conta", (await grade())[1][1] === "300" && (await barra()) === "3 valores ainda sem salvar", [await grade(), await barra()]);
    await digitar("WAE14|CIDADE ALFA", "350");

    // Enter e ↓ descem, Shift+Enter e ↑ sobem (na mesma cidade)
    await campo("WAE8|CIDADE BETA").focus();
    const caminho = [];
    for(const tecla of ["Enter", "ArrowDown", "ArrowDown", "ArrowUp", "Shift+Enter"]){
        await pagina.keyboard.press(tecla);
        caminho.push(await focado());
    }
    confere("Enter e as setas andam entre as máquinas", JSON.stringify(caminho) === JSON.stringify(["WAE14|CIDADE BETA", "WTE10|CIDADE BETA", "WTE10|CIDADE BETA", "WAE14|CIDADE BETA", "WAE8|CIDADE BETA"]), caminho);

    confere("com valor não salvo, a atualização do sistema espera", await pagina.evaluate(() => temTrabalhoAberto()));
    await pagina.screenshot({ path: captura("viagens-fretes.png") });

    // ---------- 💾 Salvar ----------
    await pagina.click("#btnSalvarFretes");
    await esperar(pagina, () => !salvandoFretes && $("salvarFretes").hidden);
    confere("💾 manda só o que mudou, na ordem das máquinas e das cidades", JSON.stringify(await pedidos("salvar_fretes_transportadora")) === JSON.stringify([{ p_mudancas: [
        { modelo: "WAE8", cidade: "CIDADE ALFA", valor: "1234,50" },
        { modelo: "WAE14", cidade: "CIDADE ALFA", valor: "350" },
        { modelo: "WTE10", cidade: "CIDADE ALFA", valor: "" },
        { modelo: "WTE10", cidade: "CIDADE BETA", valor: "NÃO CARREGA" }
    ] }]), await pedidos("salvar_fretes_transportadora"));
    confere("salvou: avisa, lê a tabela de novo e a barra some", (await toast()).includes("✅ Tabela de fretes salva (4 valores)") &&
        (await pedidos("fretes_da_transportadora")).length === 2 && (await barra()) === "", [await toast(), (await pedidos("fretes_da_transportadora")).length]);
    confere("sem valor não salvo, a atualização do sistema não espera", !(await pagina.evaluate(() => temTrabalhoAberto())));

    // o gravado vai para a tabela da tela na hora; o que foi digitado enquanto gravava fica
    const digitadoGravando = await pagina.evaluate(() => {
        const gravadas = [{ modelo: "WAE14", cidade: "CIDADE ALFA", valor: "350" }, { modelo: "WAE8", cidade: "CIDADE ALFA", valor: "700" },
            { modelo: "WTE10", cidade: "CIDADE ALFA", valor: "" }, { modelo: "WME12", cidade: "CIDADE GAMA", valor: "50" }];
        rascunhoFretes = new Map([["WAE14|CIDADE ALFA", "350"], ["WAE8|CIDADE ALFA", "777"]]);
        extrasFretes = { modelos: ["WME12"], cidades: ["CIDADE GAMA", "CIDADE DELTA"] };
        // o "Ver como" trocou no meio: a tabela e o rascunho de agora não são os da gravação
        tirarSalvosFretes(gravadas, { valores: new Map() });
        const outra = rascunhoFretes.size;
        tirarSalvosFretes(gravadas, fretesViagens.tabela);
        const tabela = fretesViagens.tabela;
        return { outra, rascunho: [...rascunhoFretes], extras: extrasFretes, modelos: tabela.modelos, cidades: tabela.cidades,
            valores: ["WAE14|CIDADE ALFA", "WAE8|CIDADE ALFA", "WTE10|CIDADE ALFA", "WME12|CIDADE GAMA"].map(chave => tabela.valores.get(chave) ?? null) };
    });
    confere("salvou: o gravado vai para a tabela da tela na hora (sem voltar ao de antes até ler de novo); o digitado enquanto gravava fica; com o Ver como trocado, nada muda",
        JSON.stringify(digitadoGravando) === JSON.stringify({ outra: 2, rascunho: [["WAE8|CIDADE ALFA", "777"]], extras: { modelos: [], cidades: [] },
            modelos: ["WAE8", "WAE14", "WME12", "WTE10"], cidades: ["CIDADE ALFA", "CIDADE BETA", "CIDADE GAMA"], valores: ["350", "700", null, "50"] }), digitadoGravando);
    await recarregarTabela();

    // ---------- uma cidade só, com o NC ----------
    await pagina.selectOption("#cidadeFretes", "CIDADE BETA");
    const opcoes = await pagina.$$eval("#cidadeFretes option", lista => lista.map(opcao => opcao.textContent));
    confere("a Cidade: Todas e cada cidade", JSON.stringify(opcoes) === JSON.stringify(["Todas (2)", "CIDADE ALFA", "CIDADE BETA"]), opcoes);
    confere("uma cidade só: a coluna dela, com o botão NC em cada máquina", JSON.stringify(await cabecalho()) === JSON.stringify(["Máquina", "CIDADE BETA"]) &&
        (await pagina.locator("#tabelaFretes .nc-fretes").count()) === 3 && (await pagina.getAttribute('.nc-fretes[data-chave="WAE14|CIDADE BETA"]', "aria-pressed")) === "true", await cabecalho());
    await pagina.click('.nc-fretes[data-chave="WAE8|CIDADE BETA"]');
    const ligou = [(await grade())[0][1], await pagina.getAttribute('.nc-fretes[data-chave="WAE8|CIDADE BETA"]', "aria-pressed")];
    await pagina.click('.nc-fretes[data-chave="WAE8|CIDADE BETA"]');
    confere("o NC liga o NÃO CARREGA e, de novo, volta ao valor do banco", JSON.stringify(ligou) === '["NC*","true"]' && (await grade())[0][1] === "1000" && (await barra()) === "", [ligou, await grade()]);

    // ---------- ＋ Cidade e ＋ Modelo ----------
    await pagina.click('[data-clique="abrirFormFretes"][data-arg="cidade"]');
    const sugestoesCidade = await pagina.$$eval("#sugestoesFretes option", lista => lista.map(opcao => opcao.value));
    confere("＋ Cidade: o formulário, com as cidades das outras tabelas que faltam nesta", await pagina.isVisible("#formFretes") &&
        (await pagina.innerText("#rotuloFormFretes")) === "Cidade nova" && JSON.stringify(sugestoesCidade) === '["CIDADE GAMA"]' && (await focado()) === "campoFormFretes", sugestoesCidade);
    await pagina.fill("#campoFormFretes", "123");
    await pagina.click("#btnConfirmarFormFretes");
    confere("cidade inválida: avisa e o formulário fica", (await toast()).includes("Cidade inválida") && await pagina.isVisible("#formFretes"));
    await pagina.fill("#campoFormFretes", "  cidade  délta ");
    await pagina.press("#campoFormFretes", "Enter");
    confere("Enter põe a cidade como o banco guarda e, com uma só na tela, passa para ela", !(await pagina.isVisible("#formFretes")) &&
        (await pagina.inputValue("#cidadeFretes")) === "CIDADE DELTA" && JSON.stringify(await cabecalho()) === JSON.stringify(["Máquina", "CIDADE DELTA"]) &&
        (await focado()) === "WAE8|CIDADE DELTA" && (await toast()).includes("CIDADE DELTA na tabela"), [await cabecalho(), await focado(), await toast()]);

    await pagina.selectOption("#cidadeFretes", "");
    await pagina.click('[data-clique="abrirFormFretes"][data-arg="modelo"]');
    const sugestoesModelo = await pagina.$$eval("#sugestoesFretes option", lista => lista.map(opcao => opcao.value));
    await pagina.fill("#campoFormFretes", "xyz");
    await pagina.click("#btnConfirmarFormFretes");
    const modeloInvalido = await toast();
    await pagina.fill("#campoFormFretes", "wme 12");
    await pagina.click("#btnConfirmarFormFretes");
    confere("＋ Modelo: a sugestão que falta, o inválido avisa e o novo entra na ordem", JSON.stringify(sugestoesModelo) === '["WME12"]' && modeloInvalido.includes("Modelo inválido") &&
        JSON.stringify((await grade()).map(linha => linha[0])) === '["WAE8","WAE14","WME12","WTE10"]' &&
        JSON.stringify(await cabecalho()) === JSON.stringify(["Máquina", "CIDADE ALFA", "CIDADE BETA", "CIDADE DELTA"]) && (await focado()) === "WME12|CIDADE ALFA",
        [sugestoesModelo, modeloInvalido, await grade(), await cabecalho()]);

    // ---------- 📈 Reajustar ----------
    await pagina.click('[data-clique="abrirFormFretes"][data-arg="reajuste"]');
    await pagina.fill("#campoFormFretes", "0");
    await pagina.click("#btnConfirmarFormFretes");
    const percentualInvalido = await toast();
    await pagina.fill("#campoFormFretes", "10");
    await pagina.click("#btnConfirmarFormFretes");
    confere("📈 +10%: só os números, arredondando para o real (o NC e o vazio ficam)", percentualInvalido.includes("Percentual inválido") &&
        JSON.stringify(await grade()) === JSON.stringify([["WAE8", "", "1100*", ""], ["WAE14", "330*", "NC", ""], ["WME12", "", "", ""], ["WTE10", "276*", "", ""]]) &&
        (await toast()).includes("📈 +10% em 3 valores") && (await barra()) === "3 valores ainda sem salvar", [percentualInvalido, await grade(), await toast()]);

    // ---------- ↻ Recarregar, trocar de aba e Descartar ----------
    const lidas = (await pedidos("fretes_da_transportadora")).length;
    await pagina.click(".btn-recarregar-fretes");
    confere("↻ com valor não salvo: pede para salvar ou descartar antes (e não lê)", (await toast()).includes("Salve ou descarte") && (await pedidos("fretes_da_transportadora")).length === lidas);

    await pagina.click('.aba-viagens[data-arg="viagens"]');
    const nasViagens = { ...await pagina.evaluate(() => ({ viagens: !$("parteViagens").hidden, fretes: !$("parteFretes").hidden, hash: location.hash })),
        barra: await pagina.isVisible("#salvarFretes") };
    await pagina.click('.aba-viagens[data-arg="fretes"]');
    confere("trocar de aba: as viagens voltam, o endereço perde o #fretes, e na volta o digitado continua (sem ler de novo)",
        nasViagens.viagens && !nasViagens.fretes && nasViagens.hash === "" && !nasViagens.barra && (await grade())[1][1] === "330*" &&
        (await pedidos("fretes_da_transportadora")).length === lidas, nasViagens);

    await pagina.click(".btn-descartar-fretes");
    confere("Descartar pergunta, volta ao do banco e tira a cidade e o modelo novos", dialogos.includes("Descartar os valores da tabela de fretes que ainda não foram salvos?") &&
        (await toast()).includes("Alterações descartadas") && JSON.stringify(await grade()) === JSON.stringify([["WAE8", "", "1000"], ["WAE14", "300", "NC"], ["WTE10", "250,50", ""]]) &&
        (await barra()) === "", await grade());

    // ---------- os erros ao salvar ----------
    await bancoDevolve("salvar_fretes_transportadora", { data: null, error: { code: "22023", message: "Valor inválido para WAE14 em CIDADE ALFA: 99999999" } });
    await digitar("WAE14|CIDADE ALFA", "99999999");
    await pagina.click("#btnSalvarFretes");
    await esperar(pagina, () => !salvandoFretes);
    confere("o banco recusou o valor: diz qual e o digitado fica", (await toast()).includes("Não salvou: Valor inválido para WAE14 em CIDADE ALFA: 99999999") &&
        (await grade())[1][1] === "99999999*" && (await barra()) === "1 valor ainda sem salvar", [await toast(), await grade()]);
    await bancoDevolve("salvar_fretes_transportadora", { data: null, error: { code: "PGRST202", message: "Could not find the function public.salvar_fretes_transportadora" } });
    await pagina.click("#btnSalvarFretes");
    await esperar(pagina, () => !salvandoFretes);
    confere("sem o SQL: avisa que falta rodar", (await toast()).includes("Falta rodar no Supabase o SQL da tabela de fretes"), await toast());
    await bancoDevolve("salvar_fretes_transportadora", null);
    await pagina.evaluate(() => { rascunhoFretes = new Map(); desenharFretesViagens(); });

    // ---------- os avisos ----------
    await bancoDevolve("fretes_da_transportadora", { data: null, error: { code: "PGRST202", message: "Could not find the function public.fretes_da_transportadora" } });
    await recarregarTabela();
    confere("a tabela sem o SQL: o aviso, sem a barra e sem a tabela", (await aviso()).includes("Falta rodar no Supabase o SQL da tabela de fretes da transportadora") &&
        !(await pagina.isVisible("#barraFretes")) && !(await pagina.isVisible("#rolaFretes")), await aviso());

    await bancoDevolve("fretes_da_transportadora", { data: { transportadora: null, linhas: [], modelos: FRETES.modelos, cidades: FRETES.cidades }, error: null });
    await recarregarTabela();
    confere("login sem transportadora: pede para a W Rental ligar", (await aviso()).includes("Este login ainda não está ligado a uma transportadora") &&
        !(await pagina.isVisible("#rolaFretes")), await aviso());

    await bancoDevolve("fretes_da_transportadora", { data: {
        transportadora: { id: 1, nome: "<img src=x onerror=window.__xss=1>" }, linhas: [], modelos: ["WAE8", "<b>x</b>"], cidades: ["CIDADE ALFA", "<i>y</i>"]
    }, error: null });
    await recarregarTabela();
    confere("tabela vazia: o aviso, com as máquinas e as cidades das outras para preencher", (await aviso()).includes("A tabela de fretes da <img src=x onerror=window.__xss=1> ainda está vazia") &&
        (await grade()).length === 2 && (await grade()).every(linha => linha.slice(1).every(valor => valor === "")), [await aviso(), await grade()]);
    confere("nada entra como HTML", await pagina.evaluate(() => !window.__xss && !document.querySelector("#parteFretes img, #parteFretes b, #parteFretes i")));

    // ---------- celular ----------
    await bancoDevolve("fretes_da_transportadora", null);
    await pagina.setViewportSize({ width: 390, height: 844 });
    await pagina.evaluate(async () => { cidadeFretes = null; reiniciarFretesViagens(); await cargaFretesAndando; });
    const celular = await pagina.evaluate(() => ({
        rola: document.documentElement.scrollWidth > window.innerWidth,
        rolaTabela: $("rolaFretes").scrollWidth > $("rolaFretes").clientWidth,
        cidade: $("cidadeFretes").value,
        nc: document.querySelectorAll("#tabelaFretes .nc-fretes").length,
        campo: Math.round(document.querySelector("#tabelaFretes .valor-fretes").getBoundingClientRect().width)
    }));
    confere("celular: abre na 1ª cidade, com o NC, e nada rola para o lado", !celular.rola && !celular.rolaTabela && celular.cidade === "CIDADE ALFA" && celular.nc === 3, celular);
    await pagina.screenshot({ path: captura("viagens-fretes-celular.png"), fullPage: true });
    await pagina.setViewportSize({ width: 1500, height: 1000 });
    await pagina.evaluate(async () => { cidadeFretes = null; desenharFretesViagens(); });

    // ---------- admin: a tabela da transportadora do "Ver como" ----------
    await pagina.evaluate(async () => {
        adminNaPaginaViagens = true;
        await prepararVerComoViagens();
        reiniciarFretesViagens();
        await cargaFretesAndando;
    });
    let antes = (await pedidos("fretes_da_transportadora")).length;
    confere("admin sem escolher: pede para escolher (e não pede a tabela)", (await aviso()).includes("Escolha uma transportadora acima para ver a tabela de fretes dela") &&
        (await pedidos("fretes_da_transportadora")).length === antes, await aviso());
    await pagina.selectOption("#viagensVerComoSelect", "1");
    await esperar(pagina, () => document.querySelectorAll("#tabelaFretes tbody tr").length === 3);
    confere("admin: a tabela da transportadora escolhida", JSON.stringify((await pedidos("fretes_da_transportadora")).slice(antes)) === '[{"p_transportadora_id":1}]',
        (await pedidos("fretes_da_transportadora")).slice(antes));
    const noMeio = await lerNoMeio();
    confere("a leitura de antes de trocar, chegando depois, não vale nem trava as próximas", noMeio.nome === "Trans A" && !noMeio.andando, noMeio);
    antes = (await pedidos("salvar_fretes_transportadora")).length;
    await digitar("WAE14|CIDADE ALFA", "360");
    await pagina.click("#btnSalvarFretes");
    await esperar(pagina, () => !salvandoFretes && $("salvarFretes").hidden);
    confere("admin: o 💾 diz de qual transportadora", JSON.stringify((await pedidos("salvar_fretes_transportadora")).slice(antes)) ===
        JSON.stringify([{ p_mudancas: [{ modelo: "WAE14", cidade: "CIDADE ALFA", valor: "360" }], p_transportadora_id: 1 }]), (await pedidos("salvar_fretes_transportadora")).slice(antes));

    await digitar("WAE14|CIDADE ALFA", "370");
    await pagina.evaluate(() => { window.__confirmDeVerdade = window.confirm; window.confirm = () => false; });
    await pagina.selectOption("#viagensVerComoSelect", "");
    confere("trocar de transportadora com valor não salvo e desistir: fica tudo", (await pagina.inputValue("#viagensVerComoSelect")) === "1" && (await grade())[1][1] === "370*", await grade());
    await pagina.evaluate(() => { window.confirm = window.__confirmDeVerdade; });
    await pagina.selectOption("#viagensVerComoSelect", "");
    await esperar(pagina, () => $("avisoFretes").innerText.includes("Escolha uma transportadora"));
    confere("trocar e confirmar: descarta e mostra a outra", dialogos.includes("Os valores da tabela de fretes que ainda não foram salvos serão descartados. Trocar de transportadora?") &&
        (await aviso()).includes("Escolha uma transportadora acima") && (await barra()) === "", await aviso());

    // ---------- o #fretes no endereço abre na tabela ----------
    await pagina.click('.aba-viagens[data-arg="fretes"]');
    await pagina.reload();
    await esperar(pagina, () => document.querySelectorAll("#tabelaFretes tbody tr").length === 3, undefined, 8000);
    confere("recarregar com #fretes: abre na tabela de fretes", await pagina.isVisible("#parteFretes") && !(await pagina.isVisible("#parteViagens")) &&
        (await pagina.getAttribute('.aba-viagens[data-arg="fretes"]', "aria-pressed")) === "true");

}, { esperar: ".viagem" });
