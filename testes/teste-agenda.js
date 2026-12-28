// Agenda: as colunas da tabela nos dois modos (Expedição e Transportador): as que começam à mostra,
// o 👁️ Colunas (ligar, desligar, a contagem, o painel que cabe na tela, pelo menos uma coluna e o
// Colunas padrão), arrastar o título para mudar a ordem, a alça da largura, a escolha salva por
// usuário e por modo (continua ao recarregar) e a ordem e a largura salvas antes desta versão. Os
// botões da linha, os filtros, a 🔍 consulta ao estoque, a transferência entre unidades, os campos
// do formulário e o carregamento antes da entrega ficam nos teste-agenda-*.js (as mesmas linhas,
// do apoio-agenda-tabela.js). Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, captura } = require("./apoio-agenda.js");
const { TABELAS, JANELA, atalhos } = require("./apoio-agenda-tabela.js");

abrirPagina("agenda.html", TABELAS, async ({ pagina, confere, erros }) => {

    const { abrir, titulos, borda, modo, abreOpcao } = atalhos(pagina);

    // ---------- transportador ----------
    await modo("transportador");
    let t = await titulos();
    confere("transportador: Proposta é a última coluna", t[t.length - 2] === "Proposta", t);
    confere("transportador: colunas padrão de sempre", t.join() === "Horário,Tipo,Plataforma / Cliente,Transportadora,Motorista,Status,Retirada,Entrega,Observação,Frete,Proposta,", t);

    // os dois modos têm as mesmas colunas (muda só quais começam à mostra)
    const idsDosModos = await pagina.evaluate(() => [COLUNAS_EXPEDICAO, COLUNAS_TRANSPORTADOR].map(l => l.map(c => c.id).sort().join()));
    confere("transportador: as mesmas colunas da expedição", idsDosModos[0] === idsDosModos[1], idsDosModos);

    // transportador também escolhe qualquer coluna no 👁️ Colunas
    await abreOpcao("#btnColunas");
    confere("transportador: botão Colunas com a contagem", (await pagina.innerText("#btnColunas")).includes("11 de 25"), await pagina.innerText("#btnColunas"));
    const marcarColuna = (nome, ligar) => pagina.locator("#listaColunasVisiveis label").filter({ hasText: new RegExp("^" + nome + "$") }).locator("input").setChecked(ligar);
    for(const nome of ["Cidade de entrega", "Vendedor", "Período"]) await marcarColuna(nome, true);
    await marcarColuna("Tipo", false);
    t = await titulos();
    confere("transportador: liga e desliga colunas", ["Cidade de entrega", "Vendedor", "Período"].every(n => t.includes(n)) && !t.includes("Tipo"), t);
    confere("transportador: linha tem uma célula por coluna", (await pagina.$eval("tr.ag-item", l => l.children.length)) === t.length);
    const salvoTransp = await pagina.evaluate(() => JSON.parse(localStorage.getItem("agendaColunasVisiveis:u1")));
    confere("transportador: escolha salva só no modo dele", JSON.stringify(salvoTransp.transportador) === JSON.stringify({ cidade: true, vendedor: true, periodo: true, tipo: false }) && Object.keys(salvoTransp.expedicao).length === 0, salvoTransp);
    await pagina.screenshot({ path: captura("0-transportador-colunas.png") });
    for(const nome of ["Cidade de entrega", "Vendedor", "Período"]) await marcarColuna(nome, false);
    await marcarColuna("Tipo", true);
    await pagina.mouse.click(5, 5);
    t = await titulos();
    confere("transportador: desmarcar volta ao padrão", t.join() === "Horário,Tipo,Plataforma / Cliente,Transportadora,Motorista,Status,Retirada,Entrega,Observação,Frete,Proposta,", t);

    // ---------- expedição: padrão ----------
    await modo("expedicao");
    t = await titulos();
    // a Ficha (contrato BID) aparece na expedição; no transportador começa oculta
    confere("expedição: colunas padrão", t.join() === "Horário,Plataforma / Cliente,Transportadora,Motorista,Período,Status,Observação,Ficha,Proposta,", t);
    confere("botão mostra contagem", (await pagina.innerText("#btnColunas")).includes("9 de 25"), await pagina.innerText("#btnColunas"));
    confere("traço de corte na proposta", (await borda("tr.ag-item td.ag-proposta")) === "2px");
    confere("colunas padrão oculto de início", !(await pagina.isVisible("#btnColunasPadrao")));
    await pagina.screenshot({ path: captura("1-expedicao-padrao.png") });

    // ---------- arrastar a proposta ----------
    const cabProposta = pagina.locator("th.ag-cab-proposta");
    confere("proposta arrastável", await cabProposta.getAttribute("draggable") === "true");
    await cabProposta.dragTo(pagina.locator("th.ag-cab-periodo"), { targetPosition: { x: 3, y: 5 } });
    t = await titulos();
    confere("proposta foi para antes de Período", t.indexOf("Proposta") === t.indexOf("Período") - 1, t);
    const celulas = await pagina.$$eval("tr.ag-item:first-of-type td, tr.ag-item td", () => null).catch(() => null);
    const posTd = await pagina.$eval("tr.ag-item", l => [...l.children].findIndex(c => c.classList.contains("ag-proposta")));
    confere("célula acompanha o título", posTd === t.indexOf("Proposta"), posTd);
    confere("traço de corte vai para os botões", (await borda("tr.ag-item td.ag-lado")) === "2px");
    confere("sem traço grosso na proposta do meio", (await borda("tr.ag-item td.ag-proposta")) === "1px");

    // ---------- largura da proposta ----------
    const alca = cabProposta.locator(".ag-redimensiona");
    confere("proposta tem alça de largura", await alca.count() === 1);
    const antes = (await cabProposta.boundingBox()).width;
    const caixa = await alca.boundingBox();
    await pagina.mouse.move(caixa.x + 3, caixa.y + 5);
    await pagina.mouse.down();
    await pagina.mouse.move(caixa.x + 83, caixa.y + 5, { steps: 5 });
    await pagina.mouse.up();
    const depois = (await cabProposta.boundingBox()).width;
    confere("largura da proposta aumentou ~80px", Math.abs(depois - antes - 80) < 6, [antes, depois]);

    // ---------- mostrar e ocultar ----------
    await abreOpcao("#btnColunas");
    confere("painel abre", await pagina.isVisible("#painelColunas"));
    await pagina.locator("#listaColunasVisiveis label", { hasText: "Status" }).locator("input").uncheck();
    await pagina.locator("#listaColunasVisiveis label", { hasText: "Cidade de entrega" }).locator("input").check();
    for(const nome of ["Pagamento", "Pedido de compra", "Frete", "Contato", "Obs. de entrega"]){
        await pagina.locator("#listaColunasVisiveis label").filter({ hasText: new RegExp("^" + nome + "$") }).locator("input").check();
    }
    confere("painel continua aberto ao marcar", await pagina.isVisible("#painelColunas"));
    await pagina.screenshot({ path: captura("2-painel-aberto.png") });
    const lista = await pagina.$eval("#listaColunasVisiveis", e => [e.scrollHeight, e.clientHeight]);
    confere("painel mostra as opções", lista[0] <= lista[1] || lista[1] >= 400, lista);
    for(const largura of [1500, 1100, 800, 420]){
        await pagina.mouse.click(5, 5);
        await pagina.setViewportSize({ width: largura, height: 700 });
        await abreOpcao("#btnColunas");
        const c = await pagina.locator("#painelColunas").boundingBox();
        confere(`painel cabe na tela com ${largura}px`, c.x >= 0 && c.x + c.width <= largura, c);
    }
    await pagina.screenshot({ path: captura("2b-painel-estreito.png") });
    await pagina.mouse.click(5, 5);
    await pagina.setViewportSize({ width: 1500, height: 700 });
    await abreOpcao("#btnColunas");
    t = await titulos();
    confere("Status sumiu", !t.includes("Status"), t);
    confere("Cidade apareceu", t.includes("Cidade de entrega"));

    const textoCelula = (id, nome) => pagina.$eval("tr.ag-item", (l, i) => l.children[i].textContent.trim(), t.indexOf(nome));
    confere("cidade da 1ª linha", (await textoCelula(0, "Cidade de entrega")) === "Brusque/SC", await textoCelula(0, "Cidade de entrega"));
    confere("pagamento", (await textoCelula(0, "Pagamento")) === "Boleto – 28/56 DD", await textoCelula(0, "Pagamento"));
    confere("pedido", (await textoCelula(0, "Pedido de compra")) === "PC-9");
    confere("frete", (await textoCelula(0, "Frete")).includes("1.150,00"), await textoCelula(0, "Frete"));
    confere("obs. de entrega", (await textoCelula(0, "Obs. de entrega")) === "ligar antes");
    const cidade2 = await pagina.$$eval("tr.ag-item", (l, i) => l[1].children[i].textContent.trim(), t.indexOf("Cidade de entrega"));
    confere("endereço sem UF fica vazio", cidade2 === "", cidade2);
    const colspan = await pagina.$eval("tr.ag-dia th", e => e.colSpan);
    confere("cabeçalho do dia cobre tudo", colspan === t.length, [colspan, t.length]);
    const colunasTd = await pagina.$eval("tr.ag-item", l => l.children.length);
    confere("linha tem uma célula por coluna", colunasTd === t.length, [colunasTd, t.length]);

    await pagina.mouse.click(5, 5);
    confere("painel fecha ao clicar fora", !(await pagina.isVisible("#painelColunas")));
    await pagina.screenshot({ path: captura("3-colunas-escolhidas.png") });

    // ---------- continua salvo ----------
    const ordemAntes = await titulos();
    await abrir();
    await pagina.waitForTimeout(100);
    const ordemDepois = await titulos();
    confere("escolhas continuam ao recarregar", ordemAntes.join() === ordemDepois.join(), ordemDepois);

    // ---------- transportador não é afetado ----------
    await modo("transportador");
    t = await titulos();
    confere("transportador não mudou", t.includes("Status") && !t.includes("Cidade de entrega"), t);
    await pagina.click("#btnTema");
    await pagina.screenshot({ path: captura("4-transportador-claro.png") });
    await modo("expedicao");
    await abreOpcao("#btnColunas");
    await pagina.screenshot({ path: captura("5-expedicao-claro.png") });
    await pagina.click("#btnTema");
    await abreOpcao("#btnColunas");

    // ---------- pelo menos uma coluna ----------
    const marcadas = pagina.locator("#listaColunasVisiveis input:checked:not(:disabled)");
    while(await marcadas.count() > 0){ await marcadas.first().click(); }
    confere("última coluna não pode ser desligada", await pagina.locator("#listaColunasVisiveis input:checked:disabled").count() === 1);
    await pagina.mouse.click(5, 5);

    // ---------- padrão ----------
    await abreOpcao("#btnColunasPadrao");
    t = await titulos();
    confere("Colunas padrão restaura tudo", t.join() === "Horário,Plataforma / Cliente,Transportadora,Motorista,Período,Status,Observação,Ficha,Proposta,", t);
    confere("botão padrão some de novo", !(await pagina.isVisible("#btnColunasPadrao")));

    // ---------- ordem/largura salvas antes desta versão ----------
    await pagina.evaluate(() => {
        localStorage.setItem("agendaColunas:u1", JSON.stringify({ expedicao: ["status", "horario", "titulo"], transportador: [] }));
        localStorage.setItem("agendaLarguras:u1", JSON.stringify({ expedicao: { horario: 80, proposta: 90, lado: 300 }, transportador: {} }));
    });
    await abrir();
    await pagina.waitForTimeout(100);
    t = await titulos();
    confere("ordem antiga: Proposta continua por último", t[0] === "Status" && t[t.length - 2] === "Proposta", t);
    const largura = (await pagina.locator("th.ag-cab-proposta").boundingBox()).width;
    confere("largura antiga da proposta vale", Math.abs(largura - 90) < 2, largura);

}, JANELA);
