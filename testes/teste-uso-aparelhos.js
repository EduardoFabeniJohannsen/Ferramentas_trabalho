// Histórico de uso por aparelho (admin-uso-aparelhos.js): quem usa o mesmo login. A caixa do
// aparelho com o nome do 📱 Aparelhos e o código (todos os usuários: com o login na frente, e
// escolher abre a pessoa; um usuário: os dele e o Sem código), quantos aparelhos cada login
// usou (com os nomes ao parar o mouse), a tabela Por aparelho da pessoa (clicar filtra, de novo
// volta a todos), o filtro no resumo, no tempo por página e no dia a dia, o nome novo do
// 📱 Aparelhos sem buscar de novo, trocar de usuário limpa o aparelho de outro login, e antes
// do SQL (sem a coluna codigo_aparelho) a caixa desligada e o Por aparelho escondido. Banco
// simulado (apoio-uso.js) e dados inventados: nada aqui toca o Supabase de produção.
const path = require("path");
const { testarUso } = require("./apoio-uso.js");

// ---------- dados (14/12/2026 é segunda; horário de São Paulo = UTC-3) ----------
const PERFIS = [
    { id: "ana", email: "ana@exemplo.com", acessos: [], filiais: [], ativo: true },
    { id: "bia", email: "bia@exemplo.com", acessos: [], filiais: [], ativo: true },
    { id: "caio", email: "caio@exemplo.com", acessos: [], filiais: [], ativo: true }
];

// o chave_hash do banco: 64 letras, o código são as 6 primeiras em maiúsculas
const hash = (codigo) => codigo.toLowerCase() + "0".repeat(58);

const DISPOSITIVOS = [
    { id: 1, usuario: "ana", chave_hash: hash("AAA111"), situacao: "liberado", nome: "Celular do João", aparelho: "Celular: Android (Chrome)" },
    { id: 2, usuario: "ana", chave_hash: hash("BBB222"), situacao: "liberado", nome: null, aparelho: "Computador: Windows (Chrome)" },
    { id: 3, usuario: "bia", chave_hash: hash("CCC333"), situacao: "liberado", nome: "Notebook da Bia", aparelho: "Computador: Linux (Firefox)" }
];

const CELULAR = "📱 Celular: Android (Chrome) · Itajaí/Santa Catarina";

const COMPUTADOR = "💻 Computador: Windows (Chrome) · Itajaí/Santa Catarina";

const visita = (id, usuario, pagina, aberta, ate, segundos, codigo, aparelho = "", cliques = []) => ({
    id, usuario, email: PERFIS.find(p => p.id === usuario).email, pagina,
    aberta_em: aberta, atualizado_em: ate, segundos_ativo: segundos,
    cliques, total_cliques: cliques.reduce((t, c) => t + c.vezes, 0), aparelho, codigo_aparelho: codigo
});

// do mais recente para o mais antigo, como o banco devolve; v4 é de antes do código (null)
const USO = [
    visita("v3", "ana", "agenda", "2026-12-14T14:00:00Z", "2026-12-14T14:05:00Z", 300, "AAA111", CELULAR),
    visita("v5", "bia", "estoque", "2026-12-14T13:30:00Z", "2026-12-14T13:34:00Z", 240, "CCC333"),
    visita("v2", "ana", "propostas", "2026-12-14T13:00:00Z", "2026-12-14T13:10:00Z", 600, "BBB222", COMPUTADOR, [{ funcao: "copiarPropostaZap", rotulo: "Copiar Proposta Zap", vezes: 1 }]),
    visita("v6", "caio", "agenda", "2026-12-14T12:10:00Z", "2026-12-14T12:11:00Z", 60, "DDD444"),
    visita("v1", "ana", "agenda", "2026-12-14T12:00:00Z", "2026-12-14T12:30:00Z", 1800, "AAA111", CELULAR, [{ funcao: "abrirNovoAgendamento", rotulo: "➕ Novo", vezes: 2 }]),
    visita("v4", "ana", "estoque", "2026-12-14T11:00:00Z", "2026-12-14T11:02:00Z", 120, null, COMPUTADOR)
];

testarUso(async ({ abrir, esperar, confere, saida }) => {

    {
        const { contexto, pagina, erros } = await abrir("admin", { tabelas: { perfis: PERFIS, uso_site: USO, dispositivos: DISPOSITIVOS } });
        const tabela = (id) => pagina.$$eval(`#${id} tr`, linhas => linhas.map(linha => [...linha.cells].map(celula => celula.innerText.trim())));
        const opcoes = () => pagina.$$eval("#filtroUsoAparelho option", lista => lista.map(opcao => [opcao.value, opcao.text]));
        const ultimaBusca = () => pagina.evaluate(() => window.__consultas.filter(c => c.tabela === "uso_site").pop().chamadas);
        const carregado = () => esperar(() => pagina.evaluate(() => !carregandoUso && marcaAparelhosUso !== null));
        await carregado();
        await pagina.click("#abasAdmin button[data-arg=uso]");

        // ---------- todos os usuários ----------
        const select = (await ultimaBusca()).find(c => c[0] === "select")[1];
        const colunas = select.split(",").map(coluna => coluna.trim());
        confere("todos os usuários: a busca leve já traz o código do aparelho", colunas.includes("codigo_aparelho") && !colunas.includes("cliques"), select);
        let lista = await opcoes();
        confere("todos os usuários: os aparelhos com o login na frente, o nome do 📱 Aparelhos (sem nome, o tipo; sem cadastro, Aparelho) e o código; sem o Sem código", JSON.stringify(lista) === JSON.stringify([
            ["", "Todos os aparelhos"],
            ["ana|AAA111", "ana@exemplo.com · Celular do João · AAA111"],
            ["ana|BBB222", "ana@exemplo.com · Computador: Windows (Chrome) · BBB222"],
            ["bia|CCC333", "bia@exemplo.com · Notebook da Bia · CCC333"],
            ["caio|DDD444", "caio@exemplo.com · Aparelho · DDD444"]
        ]), lista);
        const todos = await tabela("corpoUsoUsuarios");
        const nomesAparelhos = await pagina.$$eval("#corpoUsoUsuarios tr", linhas => linhas.map(linha => linha.cells[1].title));
        confere("todos os usuários: quantos aparelhos cada login usou no período (o Sem código não conta), com os nomes ao parar o mouse",
            JSON.stringify(todos.map(linha => linha.slice(0, 2))) === JSON.stringify([["ana@exemplo.com", "2"], ["bia@exemplo.com", "1"], ["caio@exemplo.com", "1"]]) &&
            nomesAparelhos[0] === "Celular do João · AAA111\nComputador: Windows (Chrome) · BBB222" && nomesAparelhos[2] === "Aparelho · DDD444", { todos, nomesAparelhos });

        await pagina.selectOption("#filtroUsoAparelho", "ana|AAA111");
        await carregado();
        let busca = await ultimaBusca();
        confere("escolher o aparelho com todos os usuários abre a pessoa dele (busca tudo dela)",
            (await pagina.inputValue("#filtroUsoUsuario")) === "ana" && JSON.stringify(busca.find(c => c[0] === "eq")) === JSON.stringify(["eq", "usuario", "ana"]) &&
            await pagina.isVisible("#usoUsuario") && (await pagina.inputValue("#filtroUsoAparelho")) === "ana|AAA111", busca);
        lista = await opcoes();
        confere("um usuário: só os aparelhos dele, sem o login, e o Sem código no fim", JSON.stringify(lista) === JSON.stringify([
            ["", "Todos os aparelhos"],
            ["ana|AAA111", "Celular do João · AAA111"],
            ["ana|BBB222", "Computador: Windows (Chrome) · BBB222"],
            ["ana|", "Sem código do aparelho"]
        ]), lista);
        const resumo = await pagina.innerText("#resumoUsoUsuario");
        confere("o resumo é do aparelho escolhido", resumo === "ana@exemplo.com · Celular do João · AAA111: 1 dia com uso · 35 min usando · 2 páginas abertas · 2 cliques · último uso 14/12/2026 11:05", resumo);
        confere("a contagem é do aparelho", (await pagina.innerText("#contagemUso")) === "2 páginas abertas", await pagina.innerText("#contagemUso"));
        const porAparelho = await tabela("corpoUsoAparelhos");
        const marcados = await pagina.$$eval("#corpoUsoAparelhos tr", linhas => linhas.map(linha => linha.classList.contains("aparelho-escolhido-uso")));
        confere("Por aparelho: todos os aparelhos dela (o filtro não vale aqui), mais tempo primeiro, o Sem código no fim e o escolhido marcado",
            JSON.stringify(porAparelho) === JSON.stringify([
                ["Celular do João · AAA111", "2", "35 min", "2", "14/12/2026 11:05"],
                ["Computador: Windows (Chrome) · BBB222", "1", "10 min", "1", "14/12/2026 10:10"],
                ["Sem código do aparelho", "1", "2 min", "0", "14/12/2026 08:02"]
            ]) && JSON.stringify(marcados) === JSON.stringify([true, false, false]), { porAparelho, marcados });
        let linhas = await tabela("corpoUsoPaginas");
        confere("tempo por página: só o do aparelho", JSON.stringify(linhas) === JSON.stringify([["Agenda", "2", "35 min", "100%", "2"]]), linhas);
        linhas = await tabela("corpoUsoDias");
        confere("dia a dia: só as páginas do aparelho, com o nome e o código em cima do tipo e da cidade",
            linhas.length === 3 && linhas[0][0] === "seg, 14/12/2026 · 35 min usando · 2 páginas abertas" &&
            JSON.stringify(linhas[1]) === JSON.stringify(["11:00–11:05", "Agenda", "5 min", "—", `Celular do João · AAA111\n${CELULAR}`]) &&
            JSON.stringify(linhas[2]) === JSON.stringify(["09:00–09:30", "Agenda", "30 min", "2", `Celular do João · AAA111\n${CELULAR}`]), linhas);
        await pagina.screenshot({ path: path.join(saida, "admin-uso-aparelho.png"), fullPage: true });

        const buscas = await pagina.evaluate(() => window.__consultas.filter(c => c.tabela === "uso_site").length);
        await pagina.selectOption("#filtroUsoAparelho", "ana|");
        linhas = await tabela("corpoUsoDias");
        confere("Sem código: as páginas abertas antes do código (só o tipo e a cidade), sem buscar de novo",
            JSON.stringify(linhas.slice(1)) === JSON.stringify([["08:00–08:02", "Estoque", "2 min", "—", COMPUTADOR]]) &&
            (await pagina.evaluate(() => window.__consultas.filter(c => c.tabela === "uso_site").length)) === buscas, linhas);
        await pagina.selectOption("#filtroUsoAparelho", "");
        confere("Todos os aparelhos: as 4 páginas dela", (await pagina.innerText("#contagemUso")) === "4 páginas abertas" && (await pagina.innerText("#resumoUsoUsuario")).startsWith("ana@exemplo.com: 1 dia com uso"), await pagina.innerText("#resumoUsoUsuario"));

        await pagina.click('#corpoUsoAparelhos button[data-arg="ana|BBB222"]');
        const soUm = {
            valor: await pagina.inputValue("#filtroUsoAparelho"),
            contagem: await pagina.innerText("#contagemUso"),
            marcado: await pagina.$eval("#corpoUsoAparelhos tr.aparelho-escolhido-uso button", botao => [botao.dataset.arg, botao.getAttribute("aria-pressed")]),
            buscas: await pagina.evaluate(() => window.__consultas.filter(c => c.tabela === "uso_site").length)
        };
        confere("Por aparelho: clicar no aparelho filtra só ele (a caixa acompanha), sem buscar de novo",
            soUm.valor === "ana|BBB222" && soUm.contagem === "1 página aberta" && JSON.stringify(soUm.marcado) === JSON.stringify(["ana|BBB222", "true"]) && soUm.buscas === buscas, soUm);
        await pagina.click('#corpoUsoAparelhos button[data-arg="ana|BBB222"]');
        confere("Por aparelho: clicar de novo no escolhido volta a todos os aparelhos",
            (await pagina.inputValue("#filtroUsoAparelho")) === "" && (await pagina.innerText("#contagemUso")) === "4 páginas abertas" && (await pagina.locator("#corpoUsoAparelhos tr.aparelho-escolhido-uso").count()) === 0);
        await pagina.selectOption("#filtroUsoPagina", "propostas");
        confere("Por aparelho: o filtro de página vale (só os aparelhos que abriram a página)",
            JSON.stringify((await tabela("corpoUsoAparelhos")).map(linha => linha[0])) === JSON.stringify(["Computador: Windows (Chrome) · BBB222"]), await tabela("corpoUsoAparelhos"));
        await pagina.selectOption("#filtroUsoPagina", "");

        // ---------- o nome novo no 📱 Aparelhos ----------
        await pagina.evaluate(async () => {
            window.__tabelas.dispositivos[0].nome = "Celular da Maria";
            await carregarAparelhos();
        });
        lista = await opcoes();
        confere("trocou o nome no 📱 Aparelhos: a caixa mostra o novo, sem buscar o histórico de novo",
            lista[1][1] === "Celular da Maria · AAA111" && (await pagina.evaluate(() => window.__consultas.filter(c => c.tabela === "uso_site").length)) === buscas, lista);
        const desenhos = await pagina.evaluate(async () => {
            let vezes = 0;
            const original = window.desenharUsoSite;
            window.desenharUsoSite = () => { vezes++; original(); };
            await carregarAparelhos();
            window.desenharUsoSite = original;
            return vezes;
        });
        confere("o 📱 Aparelhos atualizou sem mudar nome nem código: não desenha o histórico de novo", desenhos === 0, desenhos);

        // ---------- trocar de usuário ----------
        await pagina.selectOption("#filtroUsoAparelho", "ana|BBB222");
        await pagina.selectOption("#filtroUsoUsuario", "bia");
        await carregado();
        lista = await opcoes();
        confere("trocou o usuário: o aparelho do outro login sai do filtro", (await pagina.inputValue("#filtroUsoAparelho")) === "" && JSON.stringify(lista.map(o => o[1])) === JSON.stringify(["Todos os aparelhos", "Notebook da Bia · CCC333"]), lista);
        await pagina.selectOption("#filtroUsoAparelho", "bia|CCC333");
        await pagina.evaluate(() => verUsoDoUsuario("caio"));
        await carregado();
        confere("o nome no Online agora (outra pessoa) também limpa o aparelho", (await pagina.inputValue("#filtroUsoUsuario")) === "caio" && (await pagina.inputValue("#filtroUsoAparelho")) === "");

        // o aviso de que cortou diz o limite do cadastro (configuracoes.js)
        const aviso = await pagina.evaluate(() => { usoCortado = true; desenharUsoSite(); const texto = $("avisoUso").innerText; usoCortado = false; desenharUsoSite(); return texto; });
        confere("o aviso de corte com o limite do cadastro", aviso === "Mostrando só as 20.000 linhas mais recentes: escolha um período menor ou um usuário.", aviso);

        confere("aparelhos: sem erros e sem registrar erro", erros.length === 0 && !(await pagina.evaluate(() => window.__rpcs.includes("registrar_erro_site"))), erros);
        await contexto.close();
    }

    // ---------- antes do SQL: a coluna do código não existe ----------
    {
        const { contexto, pagina, erros } = await abrir("admin", { tabelas: { perfis: PERFIS, uso_site: USO, dispositivos: DISPOSITIVOS }, semColunas: { uso_site: ["codigo_aparelho"] } });
        await esperar(() => pagina.evaluate(() => !carregandoUso && marcaAparelhosUso !== null));
        await pagina.click("#abasAdmin button[data-arg=uso]");
        const buscas = await pagina.evaluate(() => window.__consultas.filter(c => c.tabela === "uso_site").map(c => c.chamadas.find(ch => ch[0] === "select")[1]));
        confere("sem a coluna: busca de novo sem ela (e com os tempos)", buscas.length === 2 && buscas[0].includes("codigo_aparelho") && !buscas[1].includes("codigo_aparelho") && buscas[1].includes("ms_mostrou"), buscas);
        const caixa = await pagina.$eval("#filtroUsoAparelho", c => ({ desligada: c.disabled, textos: [...c.options].map(o => o.text) }));
        confere("a caixa do aparelho fica desligada e avisa", caixa.desligada && JSON.stringify(caixa.textos) === JSON.stringify(["Aparelho: falta o SQL no Supabase"]), caixa);
        confere("e o resto do histórico continua", (await pagina.innerText("#corpoUsoUsuarios")).includes("ana@exemplo.com"));
        const quantos = await pagina.$$eval("#corpoUsoUsuarios tr", linhas => linhas.map(linha => [linha.cells[1].innerText.trim(), linha.cells[1].title]));
        confere("sem a coluna: a coluna Aparelhos fica com — (sem nomes)", quantos.length === 3 && quantos.every(([texto, nomes]) => texto === "—" && !nomes), quantos);
        await pagina.evaluate(() => verUsoDoUsuario("ana"));
        await esperar(() => pagina.evaluate(() => !carregandoUso));
        confere("sem a coluna: a tabela Por aparelho some", await pagina.isVisible("#usoUsuario") && await pagina.isHidden("#usoPorAparelho"));
        confere("sem a coluna: não registra erro (é o esperado até o SQL rodar)", erros.length === 0 && !(await pagina.evaluate(() => window.__rpcs.includes("registrar_erro_site"))), erros);
        await contexto.close();
    }

    // ---------- sem os dois SQL (tempos e aparelho) ----------
    {
        const { contexto, pagina, erros } = await abrir("admin", { tabelas: { perfis: PERFIS, uso_site: USO }, semColunas: { uso_site: ["ms_mostrou", "codigo_aparelho"] } });
        await esperar(() => pagina.evaluate(() => !carregandoUso && marcaAparelhosUso !== null));
        const buscas = await pagina.evaluate(() => window.__consultas.filter(c => c.tabela === "uso_site").map(c => c.chamadas.find(ch => ch[0] === "select")[1]));
        confere("sem as duas: uma busca a mais para cada, e a última sem nenhuma", buscas.length === 3 && !/ms_|codigo_aparelho/.test(buscas[2]), buscas);
        confere("sem as duas: sem erros", erros.length === 0, erros);
        await contexto.close();
    }
});
