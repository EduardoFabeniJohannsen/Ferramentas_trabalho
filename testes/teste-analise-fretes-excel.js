// Página Análise de fretes (analise-fretes.html, só admin): o filtro de transportadora e o 📥
// Excel de outubro. A janela do relatório (abas, resumo, ordem, total e as informações em grupos,
// a prévia, o Esc e o Cancelar), o arquivo baixado aberto e conferido (o nome, as abas, o título,
// as colunas, a data e o dinheiro de verdade, o total em fórmula, o filtro), as informações
// escolhidas e na ordem escolhida, a escolha guardada no navegador, uma aba por mês com o resumo
// por tipo, o frete da troca de contrato em duas partes e o aviso de nenhum frete. Banco
// simulado (apoio-analise-fretes): nada aqui toca o Supabase de produção.
const fs = require("fs");
const { abrirAnaliseFretes, AGENDAMENTOS } = require("./apoio-analise-fretes.js");

abrirAnaliseFretes(async ({ confere, abrir, definirPeriodo, resumo, tabela, captura }) => {

    // outubro, como na tela
    const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, AGENDAMENTOS);
    await definirPeriodo(pagina, "2026-10-01", "2026-10-31");

    // ---------- transportadora e 📥 Excel ----------
    confere("transportadoras na caixa: as do período, sem transportadora por último", JSON.stringify(await pagina.$$eval("#analiseTransportadora option", opcoes => opcoes.map(opcao => opcao.value))) === JSON.stringify(["", "Transp A", "Transp B", "(Sem transportadora)"]));
    await pagina.selectOption("#analiseTransportadora", "Transp A");
    confere("transportadora: só os fretes dela", (await resumo(pagina))["Fretes"][0] === "5" && (await tabela(pagina, "corpoTransportadorasAnalise")).length === 1, (await resumo(pagina))["Fretes"]);
    confere("a planilha só é baixada no clique", await pagina.evaluate(() => !window.XLSX && !document.querySelector('script[src*="xlsx"]')));

    // abre a janela do 📥 Excel, faz o que for preciso nela (escolher) e baixa; o arquivo é aberto
    // na própria página (com a biblioteca que ela carregou)
    const abrirRelatorio = async () => {
        await pagina.click("#btnExcelFretes");
        await pagina.waitForSelector("#modalRelatorioFretes.aberto");
    };
    const baixarExcel = async (escolher) => {
        await abrirRelatorio();
        if(escolher) await escolher();
        const [download] = await Promise.all([pagina.waitForEvent("download"), pagina.click("#btnBaixarRelatorio")]);
        const conteudo = fs.readFileSync(await download.path()).toString("base64");
        const livro = await pagina.evaluate((base64) => {
            const lido = XLSX.read(base64, { type: "base64", cellNF: true });
            const abas = {};
            lido.SheetNames.forEach(nome => {
                const aba = lido.Sheets[nome];
                abas[nome] = {
                    linhas: XLSX.utils.sheet_to_json(aba, { header: 1, raw: true, defval: "" }),
                    celulas: Object.fromEntries(Object.entries(aba).filter(([chave]) => !chave.startsWith("!")).map(([chave, celula]) => [chave, { v: celula.v, w: celula.w, f: celula.f, z: celula.z }])),
                    filtro: aba["!autofilter"]?.ref || ""
                };
            });
            return { nomes: lido.SheetNames, abas };
        }, conteudo);
        return { nome: download.suggestedFilename(), ...livro };
    };
    const marcadas = () => pagina.$$eval("#gruposRelatorioFretes input:checked", lista => lista.map(marca => marca.dataset.coluna));
    const ordemColunas = () => pagina.$$eval("#ordemRelatorioFretes li span", lista => lista.map(nome => nome.textContent));

    await abrirRelatorio();
    const inicial = await pagina.evaluate(() => ({
        abas: document.getElementById("relatorioAbas").value, resumo: document.getElementById("relatorioResumo").value,
        ordem: document.getElementById("relatorioOrdem").value, total: document.getElementById("relatorioTotal").checked,
        grupos: [...document.querySelectorAll("#gruposRelatorioFretes legend")].map(legenda => legenda.textContent),
        info: document.getElementById("infoRelatorioFretes").innerText, previa: document.getElementById("previaRelatorioFretes").innerText
    }));
    confere("janela do relatório: de início, como era (uma aba por transportadora, resumo, data, total)", inicial.abas === "transportadora" && inicial.resumo === "transportadora" && inicial.ordem === "data" && inicial.total, inicial);
    confere("janela: as informações em grupos", JSON.stringify(inicial.grupos) === JSON.stringify(["Agendamento", "Cliente e contrato", "Máquinas", "Locais", "Frete", "NFs e cobrança", "Faturamento", "Observações e contato"]), inicial.grupos);
    confere("janela: as de sempre marcadas (com a transportadora)", (await marcadas()).join("|") === "data|horario|tipo|status|transportadora|motorista|cliente|proposta|maquinas|origem|destino|conta|valor|nossoCusto|doCliente", await marcadas());
    confere("janela: quantos fretes e os filtros da tela", inicial.info.startsWith("5 fretes com os filtros da tela") && inicial.info.includes("Transp A"), inicial.info);
    confere("janela: a prévia do arquivo", inicial.previa === "O arquivo vai ter: 1 aba: Transp A (5 fretes) · 15 colunas, com a linha de total.", inicial.previa);
    await pagina.screenshot({ path: captura("analise-relatorio.png") });
    await pagina.keyboard.press("Escape");
    confere("Esc fecha a janela", !(await pagina.isVisible("#modalRelatorioFretes")));

    let excel = await baixarExcel();
    let aba = excel.abas["Transp A"];
    confere("baixou: a janela fecha", !(await pagina.isVisible("#modalRelatorioFretes")));
    confere("Excel de uma transportadora: nome do arquivo com ela e o período", excel.nome === "Fretes - Transp A - 01-10-2026 a 31-10-2026.xlsx", excel.nome);
    confere("Excel: uma aba só (sem Resumo)", JSON.stringify(excel.nomes) === JSON.stringify(["Transp A"]), excel.nomes);
    confere("Excel: título e filtros em cima", aba.linhas[0][0] === "Fretes - Transp A" && aba.linhas[1][0] === "Período: 01/10/2026 a 31/10/2026 · Todos os tipos · Concluídos e não concluídos (sem os cancelados)", aba.linhas.slice(0, 2));
    confere("Excel: títulos das colunas", aba.linhas[3].join("|") === "Data|Horário|Tipo|Status|Transportadora|Motorista|Cliente|Proposta|Máquinas|Sai de|Vai para|Frete por conta de|Valor do frete|Por nossa conta|Por conta do cliente", aba.linhas[3]);
    confere("Excel: 5 fretes na ordem da data e do horário", aba.linhas.length === 10 && aba.linhas[4][1] === "08:00" && aba.linhas[5][1] === "10:00", aba.linhas.map(l => l[1]));
    confere("Excel: o frete com transportadora, motorista, cliente, proposta, máquina, de onde sai e para onde vai", JSON.stringify(aba.linhas[5].slice(2, 13)) === JSON.stringify(["Entrega", "Concluído", "Transp A", "João", "Construtora Alfa", "712804", "WAE1520", "W Rental Itajaí - Itajaí/SC", "Obra Alfa - Brusque/SC", "Nossa conta", 300]), aba.linhas[5]);
    confere("Excel: data de verdade (número com formato de data)", typeof aba.celulas.A5.v === "number" && aba.celulas.A5.w === "02/10/2026" && aba.celulas.A5.z === "dd/mm/yyyy", aba.celulas.A5);
    confere("Excel: valor em número com formato de dinheiro", aba.celulas.M5.v === 600 && aba.celulas.M5.z === '"R$" #,##0.00', aba.celulas.M5);
    confere("Excel: frete sem valor fica em branco", aba.linhas[6][12] === "" && aba.linhas[6][0] !== "", aba.linhas[6]);
    confere("Excel: total em fórmula (soma de novo se mudarem um valor)", aba.linhas[9][0] === "Total: 5 fretes" && aba.celulas.M10.f === "SUM(M5:M9)" && aba.celulas.M10.v === 1940 && aba.celulas.N10.v === 1940 && aba.celulas.O10.v === 0, [aba.linhas[9], aba.celulas.M10]);
    confere("Excel: filtro nos títulos das colunas", aba.filtro === "A4:O9", aba.filtro);

    await pagina.selectOption("#analiseTransportadora", "");
    excel = await baixarExcel();
    confere("Excel de todas: Resumo na frente e uma aba por transportadora", excel.nome === "Fretes - 01-10-2026 a 31-10-2026.xlsx" && JSON.stringify(excel.nomes) === JSON.stringify(["Resumo", "Transp A", "Transp B", "(Sem transportadora)"]), [excel.nome, excel.nomes]);
    aba = excel.abas["Resumo"];
    confere("Resumo: cada transportadora com fretes, máquinas, valor, nossa parte e a do cliente", aba.linhas[3][0] === "Transportadora" && JSON.stringify(aba.linhas[5]) === JSON.stringify(["Transp B", 3, 3, 1050, 500, 550, 0]), aba.linhas[5]);
    confere("Resumo: total de tudo", JSON.stringify(aba.linhas[7]) === JSON.stringify(["Total", 9, 11, 2990, 2440, 550, 2]) && aba.celulas.B8.f === "SUM(B5:B7)", aba.linhas[7]);
    confere("Excel: troca técnica mostra a máquina recolhida", excel.abas["(Sem transportadora)"].linhas[4][8] === "WAE1540 (recolhe WAE1541)", excel.abas["(Sem transportadora)"].linhas[4]);
    confere("Excel: conta do cliente e dividido separam a nossa parte", JSON.stringify(excel.abas["Transp B"].linhas.slice(4, 6).map(l => l.slice(11))) === JSON.stringify([["Conta do cliente", 250, 0, 250], ["Dividido", 400, 100, 300]]), excel.abas["Transp B"].linhas.slice(4, 6));

    // ---------- uma aba só, com as informações escolhidas e na ordem escolhida ----------
    excel = await baixarExcel(async () => {
        await pagina.selectOption("#relatorioAbas", "nenhuma");
        await pagina.selectOption("#relatorioResumo", "nenhuma");
        await pagina.click('[data-clique="marcarColunasRelatorio"][data-arg="nenhuma"]');
        confere("nenhuma informação: a prévia avisa", (await pagina.innerText("#previaRelatorioFretes")).includes("Marque pelo menos uma informação"));
        await pagina.click("#btnBaixarRelatorio");
        confere("nenhuma informação: não baixa e avisa", (await pagina.innerText("#toast")).includes("Marque pelo menos uma informação") && await pagina.isVisible("#modalRelatorioFretes"));
        for(const id of ["valor", "pedido", "data", "transportadora", "cliente", "ficha", "bid", "vendedor", "nfRemessa", "inicioCobranca", "formaPagamento", "prazos"]){
            await pagina.check(`#gruposRelatorioFretes input[data-coluna="${id}"]`);
        }
        confere("marcada entra no lugar de sempre", (await ordemColunas()).join("|") === "Data|Transportadora|Cliente|Ficha de locação|Contrato BID|Vendedor|Valor do frete|NF de remessa|Início da cobrança|Forma de pagamento|Prazo de pagamento|Pedido de compra", await ordemColunas());
        await pagina.click('#ordemRelatorioFretes li[data-coluna="data"] button:last-of-type');
        await pagina.click('#ordemRelatorioFretes li[data-coluna="valor"] button:first-of-type');
        confere("◀ ▶ mudam a coluna de lugar", (await ordemColunas()).slice(0, 7).join("|") === "Transportadora|Data|Cliente|Ficha de locação|Contrato BID|Valor do frete|Vendedor", await ordemColunas());
        confere("a primeira não vai mais para a esquerda", await pagina.isDisabled('#ordemRelatorioFretes li:first-child button:first-of-type'));
        await pagina.selectOption("#relatorioOrdem", "valor");
        await pagina.uncheck("#relatorioTotal");
        confere("a prévia acompanha", (await pagina.innerText("#previaRelatorioFretes")) === "O arquivo vai ter: 1 aba: Fretes (9 fretes) · 12 colunas.", await pagina.innerText("#previaRelatorioFretes"));
        await pagina.screenshot({ path: captura("analise-relatorio-escolhido.png") });
    });
    aba = excel.abas["Fretes"];
    confere("uma aba só, com todos", JSON.stringify(excel.nomes) === '["Fretes"]' && aba.linhas[0][0] === "Fretes", excel.nomes);
    confere("as colunas escolhidas, na ordem escolhida", aba.linhas[3].join("|") === "Transportadora|Data|Cliente|Ficha de locação|Contrato BID|Valor do frete|Vendedor|NF de remessa|Início da cobrança|Forma de pagamento|Prazo de pagamento|Pedido de compra", aba.linhas[3]);
    confere("maior valor primeiro, sem linha de total", JSON.stringify(aba.linhas.slice(4).map(l => l[5])) === JSON.stringify([600, 540, 500, 400, 400, 300, 250, "", ""]), aba.linhas.slice(4).map(l => l[5]));
    const alfa = aba.linhas.find(l => l[2] === "Construtora Alfa");
    confere("os campos novos do agendamento", JSON.stringify(alfa.slice(3, 5).concat(alfa.slice(6, 8), alfa.slice(9))) === JSON.stringify(["F-123", "Sim", "Ana", "88123", "Boleto", "28/35 DD", "Sim: PC-77"]), alfa);
    const celulaCobranca = Object.entries(aba.celulas).find(([chave, celula]) => chave.startsWith("I") && celula.w === "03/10/2026");
    confere("início da cobrança é data de verdade", !!celulaCobranca && celulaCobranca[1].z === "dd/mm/yyyy", celulaCobranca);
    const dividido = aba.linhas.find(l => l[0] === "Transp B" && l[5] === 400);
    confere("NF de remessa marcada no Administrativo antes da coluna; sem início da cobrança: o dia da entrega", dividido[7] === "77001" && typeof dividido[8] === "number", dividido);
    confere("coleta: sem início da cobrança", aba.linhas.find(l => l[5] === 250)[8] === "", aba.linhas.find(l => l[5] === 250));
    confere("uma aba só: a transportadora em cada linha (e a sem transportadora)", aba.linhas.slice(4).some(l => l[0] === "(Sem transportadora)"));

    // a escolha fica guardada
    await abrirRelatorio();
    const guardada = await pagina.evaluate(() => ({ abas: document.getElementById("relatorioAbas").value, ordem: document.getElementById("relatorioOrdem").value, total: document.getElementById("relatorioTotal").checked, salvo: JSON.parse(localStorage.getItem("analiseFretesRelatorio")) }));
    confere("abrir de novo: a escolha continua (guardada no navegador)", guardada.abas === "nenhuma" && guardada.ordem === "valor" && !guardada.total && guardada.salvo.colunas.length === 12 && (await ordemColunas())[0] === "Transportadora", guardada);
    await pagina.click('[data-clique="marcarColunasRelatorio"][data-arg="padrao"]');
    confere("As de sempre: volta às de sempre", (await marcadas()).length === 15 && (await ordemColunas())[0] === "Data");
    await pagina.click('[data-clique="marcarColunasRelatorio"][data-arg="todas"]');
    confere("Todas: marca tudo", (await marcadas()).length === await pagina.evaluate(() => COLUNAS_EXCEL.length));
    await pagina.click(".relatorio-cancelar");
    confere("Cancelar fecha sem baixar", !(await pagina.isVisible("#modalRelatorioFretes")));

    // ---------- uma aba por mês, com o resumo por tipo ----------
    excel = await baixarExcel(async () => {
        await pagina.selectOption("#relatorioAbas", "mes");
        await pagina.selectOption("#relatorioResumo", "tipo");
        await pagina.selectOption("#relatorioOrdem", "data");
        await pagina.check("#relatorioTotal");
        await pagina.click('[data-clique="marcarColunasRelatorio"][data-arg="padrao"]');
    });
    aba = excel.abas["Resumo"];
    confere("uma aba por mês e o resumo por tipo", JSON.stringify(excel.nomes) === '["Resumo","Outubro 2026"]' && aba.linhas[0][0] === "Fretes por tipo" && aba.linhas[3][0] === "Tipo" && JSON.stringify(aba.linhas.slice(4, 7).map(l => l.slice(0, 2))) === JSON.stringify([["Entrega", 7], ["Coleta", 1], ["Troca técnica", 1]]), [excel.nomes, aba.linhas.slice(3, 8)]);

    // troca de contrato: o frete da coleta e o da entrega (o banco guarda o total)
    const troca = await pagina.evaluate(() => [
        partesFreteExcel({ tipo: TIPO_TROCA_CONTRATO, valor: 500, banco: { frete_coleta: 200 } }),
        partesFreteExcel({ tipo: TIPO_ENTREGA, valor: 500, banco: { frete_coleta: 200 } })
    ]);
    confere("troca de contrato: o frete da coleta e o da entrega; nos outros tipos, vazio", JSON.stringify(troca) === JSON.stringify([{ coleta: 200, entrega: 300 }, null]), troca);
    await pagina.evaluate(() => localStorage.removeItem("analiseFretesRelatorio"));

    await pagina.selectOption("#analiseTipo", "Frete frustrado");
    let baixou = false;
    pagina.once("download", () => { baixou = true; });
    await pagina.click("#btnExcelFretes");
    await pagina.waitForTimeout(300);
    confere("nenhum frete com os filtros: avisa e não baixa", !baixou && (await pagina.innerText("#toast")).includes("Nenhum frete com esses filtros"), await pagina.innerText("#toast"));
    await pagina.selectOption("#analiseTipo", "");

    confere("sem erros no console", erros.length === 0, erros);
    await contexto.close();

});
