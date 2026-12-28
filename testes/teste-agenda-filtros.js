// Agenda: o botão único ⚙️ Filtros. O que fica na barra e o que vai para o painel, os chips de
// transportadora, o status, as datas e os tipos dentro do painel (uma lista aberta por vez), o
// só sem patrimônio e o só sem card, a contagem e o aviso dos filtros ativos, o Limpar, o status
// salvo por usuário e por modo (e o salvo quebrado), o Esc e o painel que cabe na tela, no tema
// claro também. Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, captura } = require("./apoio-agenda.js");
const { TABELAS, JANELA, atalhos } = require("./apoio-agenda-tabela.js");

abrirPagina("agenda.html", TABELAS, async ({ pagina, confere, erros }) => {

    const { abrir, modo, abreOpcao, linhaDe } = atalhos(pagina);

    // ---------- botão único de filtros ----------
    await pagina.evaluate(() => { localStorage.clear(); });
    await abrir();
    await pagina.waitForTimeout(100);
    await modo("transportador");
    const visivelAgora = (sel) => pagina.isVisible(sel);
    for(const sel of ["#btnDatas", "#btnStatus", "#btnSemPatrimonio", "#btnSemCard", "#ordemAgenda", "#btnTipos", "#btnBotoes", "#chipsTransportadora"]){
        confere(`${sel} escondido com o painel fechado`, !(await visivelAgora(sel)));
    }
    for(const sel of ["#btnFiltros", "#buscaAgenda", "#btnTema"]){
        confere(`${sel} continua na barra`, await visivelAgora(sel));
    }
    confere("sem filtro: botão limpo", (await pagina.innerText("#btnFiltros")).trim() === "⚙️ Filtros ▾", await pagina.innerText("#btnFiltros"));
    confere("sem filtro: sem aviso", !(await visivelAgora("#btnLimparFiltros")));
    await pagina.screenshot({ path: captura("10-barra-limpa.png") });

    await pagina.click("#btnFiltros");
    confere("painel abre", await visivelAgora("#painelFiltros"));
    await pagina.screenshot({ path: captura("11-painel-filtros.png") });

    // chip redesenha a si mesmo e o painel tem que continuar aberto
    await pagina.locator("#chipsTransportadora .chip", { hasText: "Trans A" }).click();
    confere("chip mantém o painel aberto", await visivelAgora("#painelFiltros"));
    confere("chip filtra", (await pagina.innerText("#contagemAgenda")).startsWith("5 "), await pagina.innerText("#contagemAgenda"));
    await pagina.locator("#chipsTransportadora .chip", { hasText: "Sem transportadora" }).click();
    confere("sem transportadora filtra", (await pagina.innerText("#contagemAgenda")).startsWith("0 "), await pagina.innerText("#contagemAgenda"));
    confere("lista vazia ainda mostra o aviso", (await pagina.innerText("#resumoFiltros")).includes("sem transportadora"), await pagina.innerText("#resumoFiltros"));
    await pagina.locator("#chipsTransportadora .chip", { hasText: "Todas" }).click();

    // status abre dentro do painel
    await pagina.click("#btnStatus");
    confere("lista de status abre", await visivelAgora("#painelStatus"));
    confere("painel continua aberto", await visivelAgora("#painelFiltros"));
    await pagina.locator("#listaStatusFiltro label", { hasText: "A confirmar" }).locator("input").uncheck();
    confere("status filtra", (await pagina.innerText("#contagemAgenda")).startsWith("4 "));
    confere("lista de status segue aberta", await visivelAgora("#painelStatus"));

    // datas: abrir fecha a de status
    await pagina.click("#btnDatas");
    confere("uma lista por vez", await visivelAgora("#painelDatas") && !(await visivelAgora("#painelStatus")));
    await pagina.click("button:has-text('Próximos 7 dias')");
    confere("atalho de datas mantém aberto", await visivelAgora("#painelDatas"));
    await pagina.screenshot({ path: captura("12-datas-no-painel.png") });
    const fp = await pagina.locator("#painelFiltros").boundingBox();
    confere("painel não passa do fim da tela", fp.y + fp.height <= 700, fp);
    confere("o resto rola dentro do painel", await pagina.$eval("#painelFiltros", e => e.scrollHeight > e.clientHeight));

    await pagina.click("#btnTipos");
    confere("tipos: abrir fecha a lista de datas", await visivelAgora("#painelTipos") && !(await visivelAgora("#painelDatas")));
    await pagina.uncheck("#marcarTodosTipos");
    await pagina.locator("#listaTiposFiltro label", { has: pagina.locator(".tag", { hasText: /^Entrega$/ }) }).locator("input").check();
    confere("tipos: lista segue aberta", await visivelAgora("#painelTipos") && await visivelAgora("#painelFiltros"));
    await pagina.click("#btnSemPatrimonio");
    confere("sem patrimônio mantém aberto", await visivelAgora("#painelFiltros"));

    await pagina.mouse.click(5, 5);
    confere("clicar fora fecha", !(await visivelAgora("#painelFiltros")));
    const textoBotao = await pagina.innerText("#btnFiltros");
    confere("botão conta os ativos", textoBotao.includes("3 ativos"), textoBotao);
    const resumo = await pagina.innerText("#resumoFiltros");
    confere("aviso lista os ativos", resumo.includes("status") && resumo.includes("tipo Entrega") && resumo.includes("só sem patrimônio"), resumo);
    await pagina.screenshot({ path: captura("13-filtros-ativos.png") });

    // tipo não vale na expedição
    await modo("expedicao");
    confere("tipo não conta na expedição", !(await pagina.innerText("#resumoFiltros")).includes("tipo"), await pagina.innerText("#resumoFiltros"));
    await modo("transportador");

    // pesquisando, datas e status não escondem nada
    await pagina.fill("#buscaAgenda", "Cliente");
    await pagina.waitForTimeout(500);
    confere("pesquisa ignora status no aviso", !(await pagina.innerText("#resumoFiltros")).includes("status"), await pagina.innerText("#resumoFiltros"));
    await pagina.fill("#buscaAgenda", "");
    await pagina.waitForTimeout(500);

    await pagina.click("#btnLimparFiltros");
    confere("limpar zera tudo", (await pagina.innerText("#btnFiltros")).trim() === "⚙️ Filtros ▾" && !(await visivelAgora("#btnLimparFiltros")));
    confere("limpar mostra tudo de novo", (await pagina.innerText("#contagemAgenda")).startsWith("5 "), await pagina.innerText("#contagemAgenda"));
    confere("limpar solta os tipos", (await pagina.innerText("#btnTipos")).trim() === "📦 Todos os tipos ▾" && (await pagina.evaluate(() => localStorage.getItem("agendaTipos:u1"))) === "[]", await pagina.innerText("#btnTipos"));

    // só sem card: frete por nossa conta (ou dividido) com o card vazio
    await pagina.click("#btnFiltros");
    await pagina.click("#btnSemCard");
    confere("sem card mantém o painel aberto", await visivelAgora("#painelFiltros"));
    confere("sem card filtra (o Cliente Um já tem card)", (await pagina.innerText("#contagemAgenda")).startsWith("4 ") && (await linhaDe("Cliente Um").count()) === 0 && (await linhaDe("Cliente Dois").count()) === 1, await pagina.innerText("#contagemAgenda"));
    confere("sem card aparece no aviso", (await pagina.innerText("#resumoFiltros")).includes("só sem card") && (await pagina.innerText("#btnFiltros")).includes("1 ativo"), await pagina.innerText("#resumoFiltros"));
    const regraCard = await pagina.evaluate(() => [
        itemSemCard({ freteConta: "nossa", card: "" }),
        itemSemCard({ freteConta: "dividido", card: "  " }),
        itemSemCard({ freteConta: "cliente", card: "" }),
        itemSemCard({ freteConta: "nossa", card: "CARD-9" })
    ]);
    confere("sem card: só frete por nossa conta ou dividido, com o card vazio", JSON.stringify(regraCard) === "[true,true,false,false]", regraCard);
    await pagina.mouse.click(5, 5);
    await pagina.click("#btnLimparFiltros");
    confere("limpar solta o sem card", !(await pagina.$eval("#btnSemCard", e => e.classList.contains("filtrando"))) && (await pagina.innerText("#contagemAgenda")).startsWith("5 "), await pagina.innerText("#contagemAgenda"));

    // ---------- status fica salvo (por usuário e por modo) ----------
    const statusSalvo = () => pagina.evaluate(() => JSON.stringify((JSON.parse(localStorage.getItem("agendaStatus:u1") || "{}")).transportador || []));
    const recarregar = async () => { await abrir(); await pagina.waitForTimeout(150); };
    await abreOpcao("#btnStatus");
    await pagina.locator("#listaStatusFiltro label", { hasText: "A confirmar" }).locator("input").uncheck();
    confere("status desmarcado fica salvo no navegador", (await statusSalvo()) === '["A confirmar"]', await statusSalvo());
    await recarregar();
    confere("recarregar mantém o status desmarcado no transportador", (await pagina.innerText("#contagemAgenda")).startsWith("4 ") && (await pagina.innerText("#resumoFiltros")).includes("status"), [await pagina.innerText("#contagemAgenda"), await pagina.innerText("#resumoFiltros")]);
    await abreOpcao("#btnStatus");
    confere("a caixinha do status desmarcado continua desmarcada", !(await pagina.locator("#listaStatusFiltro label", { hasText: "A confirmar" }).locator("input").isChecked()));
    await pagina.mouse.click(5, 5);
    await modo("expedicao");
    confere("a expedição tem o próprio filtro de status", !(await pagina.innerText("#resumoFiltros")).includes("status"), await pagina.innerText("#resumoFiltros"));
    await modo("transportador");
    confere("voltar ao transportador traz o status desmarcado", (await pagina.innerText("#contagemAgenda")).startsWith("4 "), await pagina.innerText("#contagemAgenda"));
    await pagina.click("#btnLimparFiltros");
    await recarregar();
    confere("limpar filtros também fica salvo", (await statusSalvo()) === "[]" && (await pagina.innerText("#contagemAgenda")).startsWith("5 "), [await statusSalvo(), await pagina.innerText("#contagemAgenda")]);
    await pagina.evaluate(() => localStorage.setItem("agendaStatus:u1", "{quebrado"));
    await recarregar();
    confere("salvo quebrado: mostra todos os status", (await pagina.innerText("#contagemAgenda")).startsWith("5 "), await pagina.innerText("#contagemAgenda"));
    // o aviso do salvo quebrado vai de propósito para o console
    erros.splice(0, erros.length, ...erros.filter(e => !/agendaStatus/.test(e)));
    await pagina.evaluate(() => localStorage.removeItem("agendaStatus:u1"));

    // Esc fecha
    await pagina.click("#btnFiltros");
    await pagina.keyboard.press("Escape");
    confere("Esc fecha o painel", !(await visivelAgora("#painelFiltros")));

    // cabe na tela
    for(const largura of [1500, 1000, 420]){
        await pagina.setViewportSize({ width: largura, height: 700 });
        await pagina.click("#btnFiltros");
        const c = await pagina.locator("#painelFiltros").boundingBox();
        confere(`painel de filtros cabe com ${largura}px`, c.x >= 0 && c.x + c.width <= largura, c);
        if(largura === 420) await pagina.screenshot({ path: captura("14-celular.png") });
        await pagina.mouse.click(5, 5);
    }
    await pagina.setViewportSize({ width: 1500, height: 700 });

    // tema claro
    await pagina.click("#btnTema");
    await pagina.click("#btnFiltros");
    await pagina.click("#btnBotoes");
    await pagina.screenshot({ path: captura("15-painel-claro.png") });
    await pagina.mouse.click(5, 5);
    await pagina.click("#btnTema");

}, JANELA);
