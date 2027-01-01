// Análise de movimentações: o ⚙️ Filtros (tipo de máquina, motor, modelo, tipo de agendamento,
// vendedor e cidade do cliente, cada opção com quantas máquinas tem contando os outros filtros) e a
// busca do cliente (sem acento nem LTDA, com os clientes do período na lista); o botão e a linha
// dizem o que está filtrando e o × Limpar filtros volta a tudo. Também as contas por trás: a família
// e o motor pelo modelo e a cidade do lado do cliente. Agendamentos inventados
// (apoio-analise-movimentacoes.js).
const { abrirAnaliseMovimentos, AGENDAMENTOS_FILTROS } = require("./apoio-analise-movimentacoes.js");

abrirAnaliseMovimentos(async ({ confere, abrir, definirPeriodo, resumo, tabela, captura }) => {

    const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, AGENDAMENTOS_FILTROS);

    // ---------- as contas: família, motor e cidade do cliente ----------
    const familias = await pagina.evaluate(() => ["WTE14", "wad16", "WTLD25", "WTLE18", "WME8", "WQ6", "WQE5", "WT12", "XYZ", "Sem máquina informada", ""]
        .map(modelo => { const { familia, motor } = familiaDoModelo(modelo); return `${familia}${motor}`; }));
    confere("família e motor pelo modelo (a quick up pode vir sem motor; fora do padrão, vazio)", JSON.stringify(familias) === JSON.stringify(["TE", "AD", "TLD", "TLE", "ME", "Q", "QE", "", "", "", ""]), familias);

    const cidades = await pagina.evaluate(() => [
        cidadeDoCliente({ tipo: "Entrega", origem_endereco: "Av. Pátio, Itajaí/SC", destino_endereco: "Rua A, 1, Brusque/SC" }),
        cidadeDoCliente({ tipo: "Coleta", origem_endereco: "Rua B, Gaspar/SC", destino_endereco: "Av. Pátio, Itajaí/SC" }),
        // a volta da manutenção terceirizada: entrega na W Rental, o cliente (a oficina) é a origem
        cidadeDoCliente({ tipo: "Manutenção terceirizada", origem_endereco: "Rua Oficina, Blumenau/SC", destino_nome: "W Rental", destino_endereco: "Av. Pátio, Itajaí/SC" }),
        cidadeDoCliente({ tipo: "Transferência", origem_endereco: "Obra 1, Brusque/SC", destino_endereco: "Obra 2, Gaspar/SC" }),
        cidadeDoCliente({ tipo: "Entrega", destino_endereco: "Rua sem cidade" })
    ]);
    confere("cidade do cliente: o lado que não é o pátio", JSON.stringify(cidades) === JSON.stringify(["Brusque/SC", "Gaspar/SC", "Blumenau/SC", "Gaspar/SC", ""]), cidades);

    // ---------- outubro, sem filtro ----------
    await definirPeriodo(pagina, "2026-10-01", "2026-10-31");

    const botao = () => pagina.$eval("#btnFiltrosMovimentos", b => [b.innerText, b.classList.contains("filtrando")]);
    const filtrando = () => pagina.$eval("#movimentosFiltrando", p => p.hidden ? "" : p.querySelector("span").innerText);
    const numeros = async () => { const r = await resumo(pagina); return [r["Saídas"][0], r["Retornos"][0], r["Saldo"][0]]; };

    confere("sem filtro: o botão cinza e a linha do que filtra escondida", JSON.stringify(await botao()) === JSON.stringify(["⚙️ Filtros ▾", false]) && (await filtrando()) === "");
    confere("sem filtro: todas as máquinas do mês", JSON.stringify(await numeros()) === JSON.stringify(["7", "6", "+1"]), await numeros());

    const sugestoes = await pagina.$$eval("#clientesMovimentos option", opcoes => opcoes.map(opcao => opcao.value));
    confere("a busca do cliente lista os clientes do período, um nome por cliente e sem o (Sem cliente)", JSON.stringify(sugestoes) === JSON.stringify(["Alfa", "Beta Obras", "Construtora Alfa", "Delta", "Gama Metalúrgica", "Oficina Zeta", "W Rental Joinville"]), sugestoes);

    // ---------- o painel ----------
    await pagina.click("#btnFiltrosMovimentos");
    const grupos = await pagina.$$eval("#painelFiltrosMovimentos fieldset", caixas => caixas.map(caixa => caixa.dataset.grupo));
    confere("o ⚙️ Filtros abre com os 6 grupos", JSON.stringify(grupos) === JSON.stringify(["familia", "motor", "modelo", "tipo", "vendedor", "cidade"]) && (await pagina.getAttribute("#btnFiltrosMovimentos", "aria-expanded")) === "true", grupos);

    // [rótulo, quantas] das opções do grupo (sem o Selecionar tudo)
    const opcoes = (grupo) => pagina.$$eval(`#painelFiltrosMovimentos fieldset[data-grupo="${grupo}"] label:not(.opcao-todas-movimentos)`,
        rotulos => rotulos.map(rotulo => `${rotulo.children[1].innerText} ${rotulo.querySelector(".quantas-filtro-movimentos").innerText}`));
    const clicarOpcao = (grupo, texto) => pagina.evaluate(([grupo, texto]) => {
        const rotulo = [...document.querySelectorAll(`#painelFiltrosMovimentos fieldset[data-grupo="${grupo}"] label`)].find(item => item.children[1].innerText === texto);
        rotulo.querySelector("input").click();
    }, [grupo, texto]);
    const iguais = (a, b) => JSON.stringify(a) === JSON.stringify(b);

    let lista = await opcoes("familia");
    confere("tipo de máquina: as famílias com quantas máquinas (transferência e frete frustrado contam)", iguais(lista, ["Tesouras (11)", "Articuladas (5)", "Telescópicas (1)", "Mastros (0)", "Quick Up (0)", "(Não identificado) (1)"]), lista);
    lista = await opcoes("motor");
    confere("motor: elétricas, diesel e o sem motor no modelo", iguais(lista, ["Elétricas (15)", "Diesel (2)", "(Não identificado) (1)"]), lista);
    lista = await opcoes("modelo");
    confere("modelo: os do período em ordem, o sem máquina no fim", iguais(lista, ["WAD16 (1)", "WAE15 (4)", "WTE12 (9)", "WTE14 (2)", "WTLD25 (1)", "(Sem máquina informada) (1)"]), lista);
    lista = await opcoes("tipo");
    const rotulosTipos = await pagina.evaluate(() => TIPOS.map(rotuloTipo));
    const esperadoTipos = { "Entrega": 6, "Coleta": 5, "Transferência entre obras": 1, "Transferência entre unidades": 2, "Troca técnica": 2, "Manutenção terceirizada": 1, "Frete frustrado": 1 };
    confere("tipo de agendamento: todos os tipos do cadastro, na ordem do formulário, com as máquinas de cada um", iguais(lista, rotulosTipos.map(rotulo => `${rotulo} (${esperadoTipos[rotulo] || 0})`)), lista);
    lista = await opcoes("vendedor");
    confere("vendedor: os do período e o (Sem vendedor) no fim", iguais(lista, ["Ana (8)", "Bruno (4)", "Carla (2)", "(Sem vendedor) (4)"]), lista);
    lista = await opcoes("cidade");
    confere("cidade do cliente: as do período e a sem cidade no endereço", iguais(lista, ["Blumenau/SC (2)", "Brusque/SC (8)", "Gaspar/SC (1)", "Itajaí/SC (4)", "(Sem cidade no endereço) (3)"]), lista);

    // ---------- só tesouras ----------
    await pagina.click('#painelFiltrosMovimentos fieldset[data-grupo="familia"] .opcao-todas-movimentos');
    confere("desmarcar tudo: o grupo filtra tudo fora (e diz 'nenhum')", iguais(await numeros(), ["0", "0", "0"]) && (await filtrando()) === "Filtrando: tipo de máquina: nenhum", [await numeros(), await filtrando()]);
    await clicarOpcao("familia", "Tesouras");
    confere("só tesouras: as saídas e os retornos delas", iguais(await numeros(), ["4", "3", "+1"]), await numeros());
    confere("o botão fica âmbar com quantos filtros e a linha diz qual", iguais(await botao(), ["⚙️ Filtros (1) ▾", true]) && (await filtrando()) === "Filtrando: tipo de máquina: Tesouras", [await botao(), await filtrando()]);
    confere("o painel continua aberto depois de marcar", !(await pagina.$eval("#painelFiltrosMovimentos", p => p.hidden)));
    confere("o (Selecionar tudo) fica no meio-termo", await pagina.$eval('fieldset[data-grupo="familia"] .opcao-todas-movimentos input', caixa => caixa.indeterminate && !caixa.checked));
    lista = await opcoes("vendedor");
    confere("as contagens dos outros grupos seguem o filtro (só as tesouras de cada vendedor)", iguais(lista, ["Ana (7)", "Bruno (0)", "Carla (1)", "(Sem vendedor) (3)"]), lista);
    lista = await opcoes("familia");
    confere("as do próprio grupo não (dá para ver quantas teria ao marcar)", iguais(lista.slice(0, 2), ["Tesouras (11)", "Articuladas (5)"]), lista);
    confere("a tabela por modelo fica só com as tesouras", iguais(await tabela(pagina, "corpoModelosMovimentos"), [["WTE12", "4", "3", "+1", "7"]]), await tabela(pagina, "corpoModelosMovimentos"));

    // ---------- articuladas elétricas (dois grupos juntos) ----------
    await clicarOpcao("familia", "Tesouras");
    await clicarOpcao("familia", "Articuladas");
    await clicarOpcao("motor", "Diesel");
    await clicarOpcao("motor", "(Não identificado)");
    confere("articuladas + elétricas: só as articuladas elétricas", iguais(await numeros(), ["2", "1", "+1"]), await numeros());
    confere("o botão conta 2 filtros e a linha diz os dois", iguais(await botao(), ["⚙️ Filtros (2) ▾", true]) && (await filtrando()) === "Filtrando: tipo de máquina: Articuladas · motor: Elétricas", [await botao(), await filtrando()]);
    await pagina.screenshot({ path: captura("analise-movimentacoes-filtros.png") });

    await pagina.click(".btn-limpar-filtros-movimentos");
    confere("× Limpar filtros: tudo de volta e o botão cinza", iguais(await numeros(), ["7", "6", "+1"]) && iguais(await botao(), ["⚙️ Filtros ▾", false]) && (await filtrando()) === "", [await numeros(), await botao()]);

    // ---------- vendedor, cidade, diesel e tipo de agendamento ----------
    const soUma = async (grupo, texto) => {
        await pagina.click(`#painelFiltrosMovimentos fieldset[data-grupo="${grupo}"] .opcao-todas-movimentos`);
        await clicarOpcao(grupo, texto);
    };
    if(await pagina.$eval("#painelFiltrosMovimentos", p => p.hidden)) await pagina.click("#btnFiltrosMovimentos");
    await soUma("vendedor", "Bruno");
    confere("só o vendedor Bruno", iguais(await numeros(), ["1", "2", "−1"]) && (await filtrando()) === "Filtrando: vendedor: Bruno", [await numeros(), await filtrando()]);
    await pagina.click(".btn-limpar-filtros-movimentos");
    if(await pagina.$eval("#painelFiltrosMovimentos", p => p.hidden)) await pagina.click("#btnFiltrosMovimentos");
    await soUma("cidade", "Brusque/SC");
    confere("só a cidade Brusque/SC (o lado do cliente: na coleta, a origem)", iguais(await numeros(), ["5", "3", "+2"]), await numeros());
    await pagina.click(".btn-limpar-filtros-movimentos");
    if(await pagina.$eval("#painelFiltrosMovimentos", p => p.hidden)) await pagina.click("#btnFiltrosMovimentos");
    await soUma("motor", "Diesel");
    confere("só diesel (uma articulada que saiu e uma telescópica que voltou)", iguais(await numeros(), ["1", "1", "0"]), await numeros());
    await pagina.click(".btn-limpar-filtros-movimentos");
    if(await pagina.$eval("#painelFiltrosMovimentos", p => p.hidden)) await pagina.click("#btnFiltrosMovimentos");
    await soUma("tipo", "Transferência entre unidades");
    const transferencias = (await resumo(pagina))["Transferências"][0];
    confere("só a transferência entre unidades: fora do saldo, no cartão dela", iguais(await numeros(), ["0", "0", "0"]) && transferencias === "2", [await numeros(), transferencias]);
    await pagina.click(".btn-limpar-filtros-movimentos");

    // ---------- o modelo marcado continua na lista no período novo ----------
    if(await pagina.$eval("#painelFiltrosMovimentos", p => p.hidden)) await pagina.click("#btnFiltrosMovimentos");
    await soUma("modelo", "WAD16");
    // o banco simulado não filtra a data: um mês sem nenhum agendamento
    await pagina.evaluate(() => { window.__guardados = window.__agendamentos; window.__agendamentos = []; });
    await definirPeriodo(pagina, "2026-08-01", "2026-08-31");
    lista = await opcoes("modelo");
    confere("período sem o modelo marcado: ele continua na lista, marcado (o filtro não some sem avisar)", iguais(lista, ["WAD16 (0)", "(Sem máquina informada) (0)"]) && iguais(await botao(), ["⚙️ Filtros (1) ▾", true]), [lista, await botao()]);
    await pagina.click(".btn-limpar-filtros-movimentos");
    await pagina.evaluate(() => { window.__agendamentos = window.__guardados; });
    await definirPeriodo(pagina, "2026-10-01", "2026-10-31");

    // ---------- clicar fora fecha ----------
    if(await pagina.$eval("#painelFiltrosMovimentos", p => p.hidden)) await pagina.click("#btnFiltrosMovimentos");
    await pagina.click("h2");
    confere("clicar fora do painel fecha", await pagina.$eval("#painelFiltrosMovimentos", p => p.hidden) && (await pagina.getAttribute("#btnFiltrosMovimentos", "aria-expanded")) === "false");

    // ---------- a busca do cliente ----------
    await pagina.fill("#movimentosCliente", "alfa");
    confere("cliente 'alfa': acha a Construtora Alfa escrita de todo jeito (minúsculas, LTDA)", iguais(await numeros(), ["5", "3", "+2"]) && iguais((await tabela(pagina, "corpoClientesMovimentos")).map(linha => linha[0]), ["Construtora Alfa"]), await numeros());
    confere("a busca conta como filtro no botão e na linha", iguais(await botao(), ["⚙️ Filtros (1) ▾", true]) && (await filtrando()) === 'Filtrando: cliente: "alfa"', [await botao(), await filtrando()]);
    await pagina.fill("#movimentosCliente", "metalurgica");
    confere("sem acento acha 'Gama Metalúrgica'", iguais(await tabela(pagina, "corpoClientesMovimentos"), [["Gama Metalúrgica", "1", "0", "+1", "1"]]), await tabela(pagina, "corpoClientesMovimentos"));
    await pagina.fill("#movimentosCliente", "Construtora Alfa Ltda");
    confere("com o LTDA acha também o cliente escrito sem ele", iguais(await numeros(), ["5", "3", "+2"]), await numeros());
    await pagina.fill("#movimentosCliente", "beta");
    await pagina.click("#btnFiltrosMovimentos");
    lista = await opcoes("vendedor");
    confere("cliente 'beta': as contagens do painel seguem a busca", iguais(await numeros(), ["1", "2", "−1"]) && iguais(lista, ["Ana (0)", "Bruno (4)", "Carla (0)", "(Sem vendedor) (0)"]), [await numeros(), lista]);
    await pagina.click(".btn-limpar-filtros-movimentos");
    confere("× Limpar filtros apaga também a busca do cliente", (await pagina.inputValue("#movimentosCliente")) === "" && iguais(await numeros(), ["7", "6", "+1"]));

    confere("sem erros no console", erros.length === 0, erros);
    await contexto.close();

    // ---------- celular: o painel cabe na tela ----------
    {
        const { contexto, pagina, erros } = await abrir({ width: 390, height: 844 }, AGENDAMENTOS_FILTROS, { celular: true });
        await definirPeriodo(pagina, "2026-10-01", "2026-10-31");
        await pagina.tap("#btnFiltrosMovimentos");
        const larguras = await pagina.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
        confere("celular: com o painel aberto a página não passa da largura da tela", larguras[0] <= larguras[1], larguras);
        const altura = await pagina.$eval(".opcao-filtro-movimentos", rotulo => rotulo.getBoundingClientRect().height);
        confere("celular: as opções têm altura para o dedo", altura >= 44, altura);
        await pagina.screenshot({ path: captura("analise-movimentacoes-filtros-celular.png"), fullPage: true });
        confere("celular: sem erros", erros.length === 0, erros);
        await contexto.close();
    }
});
