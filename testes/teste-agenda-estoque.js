// Agenda: a 🔍 consulta ao estoque (a lupa da linha). Abre com o modelo do agendamento: as
// filiais, a marca, o modelo e o ano, as máquinas em manutenção, o destaque das que já estão em
// demanda (o agendamento cancelado não reserva) e o Ver todos. O banco sem a função
// estoque_disponiveis, o erro geral e a função antiga (sem a coluna manutencao) avisam sem
// quebrar. A lupa pode ser ocultada no 🔘 Botões. Banco simulado: nada aqui toca o Supabase de
// produção.
const { abrirPagina, captura } = require("./apoio-agenda.js");
const { ESTOQUE_ANTIGO, TABELAS, JANELA, atalhos } = require("./apoio-agenda-tabela.js");

abrirPagina("agenda.html", TABELAS, async ({ pagina, confere, erros }) => {

    const { abrir, modo } = atalhos(pagina);

    // ---------- consulta ao estoque (lupa) ----------
    await pagina.evaluate(() => { localStorage.clear(); });
    await abrir();
    await pagina.waitForTimeout(100);

    // o banco sem a função (window.__rpcErro) e a função antiga, sem a coluna manutencao (window.__rpcAntiga)
    await pagina.evaluate((antigo) => {
        const original = supabaseClient.rpc;
        // cada resposta é uma cópia nova, como a que chega do banco
        supabaseClient.rpc = async (nome, ...resto) => {
            if(window.__rpcErro) return { data: null, error: window.__rpcErro };
            if(window.__rpcAntiga && nome === "estoque_disponiveis") return { data: structuredClone(antigo), error: null };
            const resposta = await original(nome, ...resto);
            return { ...resposta, data: structuredClone(resposta.data) };
        };
    }, ESTOQUE_ANTIGO);
    await modo("transportador");
    const linhasEstoque = () => pagina.$$eval("#listaEstoqueAgenda tbody tr", l => l.map(t => [...t.children].map(c => c.textContent.trim())));

    confere("lupa aparece na linha", await pagina.locator("tr.ag-item .btn-estoque").count() === 5);
    await pagina.locator("tr.ag-item .btn-estoque").first().click();
    await pagina.waitForSelector("#listaEstoqueAgenda table");
    let le = await linhasEstoque();
    confere("abre com o mesmo modelo", le.every(l => l[0].startsWith("WAE18")) && le.length === 5, le);
    confere("patrimônio, marca e modelo", le[0][0] === "WAE18R001" && le[0][1] === "GENIE" && le[0][2] === "Z45", le[0]);
    confere("mostra o ano de fabricação", le[0][3] === "2019", le[0]);
    confere("sem ano: mostra traço", le.find(l => l[0] === "WAE18R002")[3] === "—", le.find(l => l[0] === "WAE18R002"));
    confere("marca neste agendamento", le[0][6] === "neste agendamento", le[0][6]);
    confere("disponível sem data de retorno", le[0][5] === "", le[0]);
    const outraReserva = le.find(l => l[0] === "WAE18R002");
    confere("avisa máquina já agendada", outraReserva && outraReserva[6].includes("já em demanda") && outraReserva[6].includes("Cliente Três"), outraReserva);
    confere("agendamento cancelado não reserva", le.find(l => l[0] === "WAE18R003")[6] === "", le.find(l => l[0] === "WAE18R003"));
    const texto = await pagina.innerText("#listaEstoqueAgenda");
    confere("separa as filiais", texto.includes("Itajaí: 2 disponível(is), 2 em manutenção") && texto.includes("Joinville: 1 disponível(is), 0 em manutenção"), texto.slice(0, 200));
    confere("mostra a data do estoque", texto.includes("Estoque publicado em"));
    const classeDa = (patrimonio) => pagina.$$eval("#listaEstoqueAgenda tbody tr", (l, p) => l.find(t => t.children[0].textContent.trim() === p).className, patrimonio);
    const fundoDa = (patrimonio) => pagina.$$eval("#listaEstoqueAgenda tbody tr", (l, p) => getComputedStyle(l.find(t => t.children[0].textContent.trim() === p).children[1]).backgroundColor, patrimonio);
    const man = le.find(l => l[0] === "WAE18R004");
    confere("manutenção aparece com a situação", man && man[4] === "Manutenção", man);
    confere("manutenção em demanda fica destacada", (await classeDa("WAE18R004")) === "estoque-em-demanda" && man[6].includes("Cliente Cinco"), man);
    confere("manutenção livre sem destaque", (await classeDa("WAE18R005")) === "", await classeDa("WAE18R005"));
    confere("disponível em demanda fica destacada", (await classeDa("WAE18R002")) === "estoque-em-demanda");
    confere("disponível livre sem destaque", (await classeDa("WAE18R003")) === "");
    confere("este agendamento tem destaque próprio", (await classeDa("WAE18R001")) === "estoque-neste-agendamento");
    confere("destaque muda o fundo de verdade", (await fundoDa("WAE18R002")) !== (await fundoDa("WAE18R003")), [await fundoDa("WAE18R002"), await fundoDa("WAE18R003")]);
    confere("sem aviso de função antiga", !texto.includes("falta atualizar"));
    confere("sem nome de cliente do estoque", !texto.includes("Pátio secreto"));
    await pagina.screenshot({ path: captura("16-lupa-modelo.png") });

    await pagina.click("#listaEstoqueAgenda .estoque-topo button");
    le = await linhasEstoque();
    confere("ver todos mostra outros modelos", le.some(l => l[0].startsWith("WTE14")), le.map(l => l[0]));
    const fallback = le.find(l => l[0] === "WTE14046");
    confere("sem marca: usa o equipamento e o modelo calculado", fallback[1] === "TESOURA 14M" && fallback[2] === "WTE14", fallback);
    await pagina.screenshot({ path: captura("17-lupa-todos.png") });
    await pagina.click("#listaEstoqueAgenda .estoque-topo button");
    confere("volta para o modelo", (await linhasEstoque()).every(l => l[0].startsWith("WAE18")));
    await pagina.keyboard.press("Escape");
    confere("Esc fecha a janela", !(await pagina.isVisible("#modalEstoque")));

    // tema claro
    await pagina.click("#btnTema");
    await pagina.locator("tr.ag-item .btn-estoque").first().click();
    await pagina.waitForSelector("#listaEstoqueAgenda table");
    await pagina.screenshot({ path: captura("18-lupa-claro.png") });
    await pagina.click("#modalEstoque .btn-fechar");
    await pagina.click("#btnTema");

    // função ainda não criada no banco
    await pagina.evaluate(() => { window.__rpcErro = { code: "PGRST202", message: "not found" }; });
    await pagina.locator("tr.ag-item .btn-estoque").first().click();
    await pagina.waitForFunction(() => document.getElementById("listaEstoqueAgenda").innerText.includes("estoque_disponiveis"));
    confere("sem a função: explica o que falta", true);
    await pagina.click("#modalEstoque .btn-fechar");
    await pagina.evaluate(() => { window.__rpcErro = { code: "500", message: "falhou" }; });
    await pagina.locator("tr.ag-item .btn-estoque").first().click();
    await pagina.waitForFunction(() => document.getElementById("listaEstoqueAgenda").innerText.includes("Não foi possível"));
    confere("erro geral: mensagem clara", true);
    await pagina.click("#modalEstoque .btn-fechar");
    await pagina.evaluate(() => { window.__rpcErro = null; });
    erros.length = 0; // os dois erros acima vão de propósito para o console

    // função antiga no banco (ainda sem a coluna manutencao)
    await pagina.evaluate(() => { window.__rpcAntiga = true; });
    await pagina.locator("tr.ag-item .btn-estoque").first().click();
    await pagina.waitForSelector("#listaEstoqueAgenda table");
    confere("função antiga: funciona e avisa", (await pagina.innerText("#listaEstoqueAgenda")).includes("falta atualizar a função"));
    await pagina.click("#modalEstoque .btn-fechar");
    await pagina.evaluate(() => { window.__rpcAntiga = false; });

    // pode ocultar
    await pagina.click("#btnFiltros");
    await pagina.click("#btnBotoes");
    await pagina.locator("#listaBotoesLinha label", { hasText: "Consultar estoque" }).locator("input").uncheck();
    confere("lupa pode ser ocultada", await pagina.locator("tr.ag-item .btn-estoque").count() === 0);
    await pagina.mouse.click(5, 5);

}, JANELA);
