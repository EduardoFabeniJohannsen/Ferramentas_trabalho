// Histórico de uso: o tempo para abrir. A coleta (uso-registro.js, na analise-fretes.html: até
// aparecer, vindo do auth-guard.js, e até os dados na tela, marcado pelo *-init.js; aba escondida
// enquanto abria não vale; sem o SQL dos tempos, manda de novo sem eles) e a tabela ⏱️ Tempo para
// abrir do Admin (admin.html: mediana e 9 de 10 por página, com as faixas; segue a página e o
// usuário; sem as colunas no banco, avisa). Toda página que busca dados marca quando eles ficam
// na tela. Banco simulado (apoio-uso.js): nada aqui toca o Supabase de produção.
const fs = require("fs");
const path = require("path");
const { testarUso } = require("./apoio-uso.js");

const site = path.resolve(__dirname, "..", "site");

const PERFIS = [
    { id: "ana", email: "ana@exemplo.com", acessos: ["agenda"], filiais: [], ativo: true },
    { id: "bia", email: "bia@exemplo.com", acessos: [], filiais: [], ativo: true }
];

let numero = 0;

// uma página aberta hoje (14/12/2026), com os tempos para abrir (null = não medido)
const visita = (usuario, pagina, mostrou, pronta) => ({
    id: `t${++numero}`, usuario, email: `${usuario}@exemplo.com`, pagina,
    aberta_em: `2026-12-14T${String(10 + (numero % 4)).padStart(2, "0")}:${String(numero).padStart(2, "0")}:00Z`,
    atualizado_em: "2026-12-14T14:59:00Z", segundos_ativo: 60, cliques: [], total_cliques: 0, aparelho: "",
    ms_mostrou: mostrou, ms_pronta: pronta
});

const AGENDA_MOSTROU = [800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 2600, 5000];

const AGENDA_PRONTA = [1500, 1600, 1700, 1800, 1900, 2000, 2100, 2200, 3900, 7000];

const USO = [
    // a agenda: 10 medidas da ana (mediana: a 5ª; 9 de 10: a 9ª)
    ...AGENDA_MOSTROU.map((mostrou, indice) => visita("ana", "agenda", mostrou, AGENDA_PRONTA[indice])),
    // o estoque: 1 medida lenta da bia
    visita("bia", "estoque", 4500, 12000),
    // o início: só o "aparece" (a página não busca dados)
    visita("bia", "index", 700, null),
    visita("ana", "index", 900, null),
    // de antes da medida: não entra
    visita("ana", "propostas", null, null)
];

testarUso(async ({ abrir, esperar, ocultarAba, mostrarAba, confere, saida }) => {

    const comTempos = (corpo) => "p_ms_mostrou" in corpo || "p_ms_pronta" in corpo;

    // =====================================================================
    // COLETA (Análise de fretes)
    // =====================================================================
    {
        const { contexto, pagina, erros, envios } = await abrir("analise-fretes", { msMostrou: 800 });
        await pagina.waitForSelector("#resumoFretes .cartao-resumo");
        confere("o init marca os dados na tela depois da 1ª carga", await esperar(() => pagina.evaluate(() => visitaUso.msPronta > 0)));
        await pagina.clock.pauseAt(new Date("2026-12-14T15:00:10-03:00"));
        const pronta = await pagina.evaluate(() => visitaUso.msPronta);
        await pagina.evaluate(() => marcarPaginaPronta());
        confere("vale a 1ª vez (marcar de novo não muda)", (await pagina.evaluate(() => visitaUso.msPronta)) === pronta, pronta);

        await pagina.click('[data-arg="90"]');
        await pagina.clock.runFor(60000);
        await esperar(() => envios.length >= 1);
        const corpo = envios[0]?.corpo || {};
        confere("manda até aparecer (do auth-guard) e até os dados (nunca antes de aparecer)", corpo.p_ms_mostrou === 800 && corpo.p_ms_pronta === Math.max(pronta, 800), [corpo.p_ms_mostrou, corpo.p_ms_pronta, pronta]);

        await ocultarAba(pagina);
        await esperar(() => envios.length >= 2);
        confere("ao sair da aba, os tempos marcados antes continuam indo", envios[1]?.corpo.p_ms_mostrou === 800, envios[1]?.corpo);

        // as regras, direto nas contas: [aparece, dados, escondeu] -> o que vai
        const casos = await pagina.evaluate(() => [
            [600, 900, null], [900, 500, null], [600, 900, 700], [600, 900, 300], [0, 900, null], [600, 0, null], [600, 700000, null]
        ].map(([aparece, dados, escondeu]) => {
            msPaginaMostrada = aparece;
            visitaUso.msPronta = dados;
            msEscondeuUso = escondeu;
            return temposAberturaUso();
        }));
        confere("as regras: dados antes de aparecer contam junto com ela; depois de esconder a aba não vale; sem medida ou acima de 10 min não vai", JSON.stringify(casos) === JSON.stringify([
            { p_ms_mostrou: 600, p_ms_pronta: 900 },
            { p_ms_mostrou: 900, p_ms_pronta: 900 },
            { p_ms_mostrou: 600 },
            {},
            { p_ms_pronta: 900 },
            { p_ms_mostrou: 600 },
            { p_ms_mostrou: 600 }
        ]), casos);
        confere("coleta: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- aberta em segundo plano: o navegador segura a página ----------
    {
        const { contexto, pagina, envios } = await abrir("analise-fretes", { msMostrou: 800, escondida: true });
        await pagina.waitForSelector("#resumoFretes .cartao-resumo");
        await esperar(() => pagina.evaluate(() => visitaUso.msPronta > 0));
        await pagina.clock.pauseAt(new Date("2026-12-14T15:00:10-03:00"));
        await pagina.click('[data-arg="90"]');
        await mostrarAba(pagina);
        await pagina.clock.runFor(60000);
        await esperar(() => envios.length >= 1);
        confere("aberta com a aba escondida: o uso vai, o tempo para abrir não", envios.length >= 1 && !comTempos(envios[0].corpo), envios.map(envio => envio.corpo));
        await contexto.close();
    }

    // ---------- antes do SQL dos tempos: a função recusa os parâmetros novos ----------
    {
        const { contexto, pagina, erros, envios } = await abrir("analise-fretes", { msMostrou: 800, respostaUso: corpo => comTempos(corpo) ? 404 : 204 });
        await pagina.waitForSelector("#resumoFretes .cartao-resumo");
        await esperar(() => pagina.evaluate(() => visitaUso.msPronta > 0));
        await pagina.clock.pauseAt(new Date("2026-12-14T15:00:10-03:00"));
        await pagina.click('[data-arg="90"]');
        await pagina.clock.runFor(60000);
        await esperar(() => envios.length >= 2);
        confere("sem o SQL dos tempos: manda de novo na hora, sem eles", envios.length === 2 && comTempos(envios[0].corpo) && !comTempos(envios[1].corpo) && envios[1].corpo.p_id === envios[0].corpo.p_id, envios.map(envio => comTempos(envio.corpo)));
        await pagina.click('[data-arg="30"]');
        await pagina.clock.runFor(60000);
        await esperar(() => envios.length >= 3);
        confere("e segue mandando o uso, sem os tempos (nesta página)", envios.length === 3 && !comTempos(envios[2].corpo) && await pagina.evaluate(() => !usoDesligado), envios.length);
        confere("sem o SQL dos tempos: sem erros", erros.length === 0 && !(await pagina.evaluate(() => window.__rpcs.includes("registrar_erro_site"))), erros);
        await contexto.close();
    }

    // ---------- toda página que busca dados marca quando eles ficam na tela ----------
    {
        // a página do WEG não busca nada no banco
        const SEM_DADOS = ["WEG.html"];
        const problemas = fs.readdirSync(site).filter(nome => nome.endsWith(".html") && !SEM_DADOS.includes(nome)).flatMap(nome => {
            const html = fs.readFileSync(path.join(site, nome), "utf8");
            const init = [...html.matchAll(/src="(js\/[^"]+-init\.js)"/g)].pop()?.[1];
            if(!init || !html.includes("js/uso-registro.js")) return [];
            if(!fs.readFileSync(path.join(site, init), "utf8").includes("marcarPaginaPronta()")) return [`${init}: sem marcarPaginaPronta()`];
            return html.indexOf("js/uso-registro.js") < html.indexOf(init) ? [] : [`${nome}: uso-registro.js depois do init`];
        });
        confere("toda página que busca dados: o *-init.js chama marcarPaginaPronta() (e o uso-registro.js vem antes)", problemas.length === 0, problemas);
    }

    // =====================================================================
    // ADMIN
    // =====================================================================
    {
        const { contexto, pagina, erros } = await abrir("admin", { tabelas: { perfis: PERFIS, uso_site: USO } });
        const tabela = () => pagina.$$eval("#corpoUsoTempos tr", linhas => linhas.map(linha => [...linha.cells].map(celula => celula.innerText.trim())));
        await esperar(() => pagina.evaluate(() => !carregandoUso));
        await pagina.click("#abasAdmin button[data-arg=uso]");

        let linhas = await tabela();
        confere("por página, a mais medida primeiro: medidas, aparece e dados na tela (metade e 9 de 10), com as faixas; sem medida não entra", JSON.stringify(linhas) === JSON.stringify([
            ["Agenda", "10", "✅ 1,2 s", "⚠️ 2,6 s", "✅ 1,9 s", "⚠️ 3,9 s"],
            ["Início", "2", "✅ 0,7 s", "✅ 0,9 s", "—", "—"],
            ["Estoque", "1", "🔴 4,5 s", "🔴 4,5 s", "🔴 12 s", "🔴 12 s"]
        ]), linhas);
        await pagina.locator("#usoTempos").screenshot({ path: path.join(saida, "admin-uso-tempos.png") });

        await pagina.selectOption("#filtroUsoPagina", "estoque");
        linhas = await tabela();
        confere("segue o filtro de página", JSON.stringify(linhas) === JSON.stringify([["Estoque", "1", "🔴 4,5 s", "🔴 4,5 s", "🔴 12 s", "🔴 12 s"]]), linhas);
        await pagina.selectOption("#filtroUsoPagina", "");

        await pagina.click('#corpoUsoUsuarios button[data-arg="bia"]');
        await esperar(() => pagina.evaluate(() => !carregandoUso));
        linhas = await tabela();
        confere("um usuário: só as páginas dele (e a tabela continua à vista)", JSON.stringify(linhas.map(linha => linha[0])) === JSON.stringify(["Estoque", "Início"]) && await pagina.isVisible("#usoTempos"), linhas);

        await pagina.selectOption("#filtroUsoUsuario", "");
        await esperar(() => pagina.evaluate(() => !carregandoUso));
        await pagina.evaluate(() => { window.__tabelas.uso_site = window.__tabelas.uso_site.filter(linha => !linha.ms_mostrou); });
        await pagina.click('[data-clique="carregarUsoSite"]');
        await esperar(() => pagina.evaluate(() => !carregandoUso));
        linhas = await tabela();
        confere("sem nenhuma medida no período: avisa", JSON.stringify(linhas) === JSON.stringify([["Nenhuma página medida no período"]]), linhas);
        confere("admin: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- Admin antes do SQL dos tempos: as colunas não existem ----------
    {
        const { contexto, pagina, erros } = await abrir("admin", { tabelas: { perfis: PERFIS, uso_site: USO }, semColunas: { uso_site: ["ms_mostrou", "ms_pronta"] } });
        await esperar(() => pagina.evaluate(() => !carregandoUso));
        await pagina.click("#abasAdmin button[data-arg=uso]");
        const buscas = await pagina.evaluate(() => window.__consultas.filter(c => c.tabela === "uso_site").map(c => c.chamadas.find(ch => ch[0] === "select")[1]));
        confere("sem as colunas: busca de novo sem elas", buscas.length === 2 && buscas[0].includes("ms_mostrou") && !buscas[1].includes("ms_"), buscas);
        confere("e o resto do histórico continua", (await pagina.innerText("#corpoUsoUsuarios")).includes("ana@exemplo.com"));
        const aviso = await pagina.innerText("#corpoUsoTempos");
        confere("a tabela do tempo avisa para rodar o SQL", aviso === "O tempo para abrir ainda não existe no banco: rode o SQL no Supabase.", aviso);
        confere("sem as colunas: não registra erro (é o esperado até o SQL rodar)", erros.length === 0 && !(await pagina.evaluate(() => window.__rpcs.includes("registrar_erro_site"))), erros);
        await contexto.close();
    }
});
