// A aba 📱 Aparelhos do Admin com os aparelhos juntos por login (admin-aparelhos-lista.js): a
// linha de cada login (quantos aparelhos, quantos aguardam, quantos estão sem nome e o último
// acesso), o login com aparelho aguardando primeiro e aberto e os outros fechados em ordem
// alfabética, abrir e fechar um login (o aberto continua depois de a lista atualizar sozinha),
// dentro do login o aguardando primeiro e o usado há menos tempo antes, a busca (login, nome sem
// acento, código, cidade), a situação, o Abrir todos/Fechar todos, a lista vazia e a falha. A
// seção com o aguardando, o Liberar e a trava fica no teste-acessos.js. O 📊 de cada aparelho abre
// o 📊 Histórico de uso só com ele, no período que chega ao último acesso. Banco simulado
// (apoio-paginas.js) e dados inventados: nada aqui toca o Supabase de produção.
// Liga a: admin-aparelhos.js, admin-aparelhos-lista.js, admin-uso-aparelhos.js.
const path = require("path");
const { confere, terminar, abrirNavegador } = require("./apoio-paginas.js");

const saida = path.join(__dirname, "capturas");

// o chave_hash do banco: 64 letras, o código são as 6 primeiras em maiúsculas
const hash = (codigo) => codigo.toLowerCase() + "0".repeat(58);

const PERFIS = [
    { id: "ana", email: "ana@exemplo.com", acessos: [], filiais: [], ativo: true },
    { id: "bia", email: "bia@exemplo.com", acessos: [], filiais: [], ativo: true },
    { id: "caio", email: "caio@exemplo.com", acessos: [], filiais: [], ativo: true }
];

const aparelho = (id, usuario, codigo, situacao, nome, tipo, cidade, ultimo) => ({
    id, usuario, chave_hash: hash(codigo), situacao, nome, aparelho: tipo, cidade, ip: null,
    criado_em: "2026-12-01T10:00:00Z", ultimo_acesso: ultimo
});

const DISPOSITIVOS = [
    aparelho(1, "ana", "AAA111", "liberado", "Celular do João", "Celular · Android · Chrome", "Itajaí/Santa Catarina", "2026-12-30T12:00:00Z"),
    aparelho(2, "ana", "BBB222", "liberado", null, "Computador · Windows · Chrome", "Navegantes/Santa Catarina", "2026-12-31T09:00:00Z"),
    aparelho(3, "ana", "CCC333", "bloqueado", "Notebook antigo", "Computador · Windows · Edge", null, "2026-11-01T10:00:00Z"),
    aparelho(4, "ana", "DDD444", "liberado", "Tablet da recepção", "Tablet · Android · Chrome", null, "2026-12-29T10:00:00Z"),
    aparelho(5, "caio", "EEE555", "pendente", null, "Celular · iPhone · Safari", "Joinville/Santa Catarina", "2026-12-31T11:00:00Z"),
    aparelho(6, "caio", "FFF666", "liberado", "PC do Caio", "Computador · Linux · Firefox", null, "2026-12-31T08:00:00Z"),
    aparelho(7, "bia", "ABC777", "liberado", "Notebook da Bia", "Computador · macOS · Safari", null, "2026-12-28T10:00:00Z")
];

(async () => {

    const { navegador, novoContexto, abrir } = await abrirNavegador();

    {
        const { contexto } = await novoContexto({ admin: true, tabelas: { perfis: PERFIS, dispositivos: DISPOSITIVOS, trava_dispositivos: { ligada: true } } });
        const { pagina, erros } = await abrir(contexto, "admin.html");
        await pagina.waitForSelector("#corpoAparelhos tr.grupo-aparelhos", { state: "attached" });
        await pagina.click("#abasAdmin button[data-arg=aparelhos]");

        const grupos = () => pagina.$$eval("#corpoAparelhos tr.grupo-aparelhos", linhas => linhas.map(linha => ({
            login: linha.querySelector("strong").textContent,
            aberto: linha.querySelector("button").getAttribute("aria-expanded") === "true",
            resumo: linha.querySelector(".resumo-grupo-aparelhos").textContent
        })));
        const aparelhos = () => pagina.$$eval("#corpoAparelhos tr.linha-aparelho", linhas => linhas.map(linha =>
            [linha.cells[0].textContent, linha.querySelector(".codigo-aparelho-admin")?.textContent, linha.cells[3].textContent].join(" | ")));
        const clicarLogin = (login) => pagina.locator("#corpoAparelhos tr.grupo-aparelhos button", { hasText: login }).click();
        const contagem = () => pagina.innerText("#contagemAparelhos");
        const DATA = "\\d{2}/\\d{2}/\\d{4} \\d{2}:\\d{2}";

        // ---------- a lista por login ----------
        let lista = await grupos();
        confere("um login por linha: o com aparelho aguardando primeiro e aberto, os outros fechados em ordem alfabética",
            JSON.stringify(lista.map(g => [g.login, g.aberto])) === JSON.stringify([["caio@exemplo.com", true], ["ana@exemplo.com", false], ["bia@exemplo.com", false]]), lista);
        confere("o resumo do login: aparelhos, aguardando, sem nome e o último acesso",
            new RegExp(`^2 aparelhos · ⏳ 1 aguardando · 1 sem nome · último acesso ${DATA}$`).test(lista[0].resumo) &&
            new RegExp(`^4 aparelhos · 1 sem nome · último acesso ${DATA}$`).test(lista[1].resumo) &&
            new RegExp(`^1 aparelho · último acesso ${DATA}$`).test(lista[2].resumo), lista.map(g => g.resumo));
        confere("o aguardando do login em destaque", (await pagina.locator("#corpoAparelhos tr.grupo-aguardando .aguardando-grupo-aparelhos").textContent()) === "⏳ 1 aguardando");
        let linhas = await aparelhos();
        confere("o login aberto mostra os aparelhos dele: o aguardando primeiro", JSON.stringify(linhas) === JSON.stringify([
            "sem nome | Código EEE555 | ⏳ Aguardando",
            "PC do Caio | Código FFF666 | ✅ Liberado"
        ]), linhas);
        confere("a contagem: aparelhos e logins", (await contagem()) === "7 aparelhos de 3 logins", await contagem());
        confere("sem nome fica em cinza (para dar o nome no ✏️)", (await pagina.locator("#corpoAparelhos .sem-nome-aparelho").count()) === 1);

        await clicarLogin("ana@exemplo.com");
        linhas = await aparelhos();
        confere("clicar no login abre os dele: os liberados do usado há menos tempo para o mais antigo, o desconectado no fim", JSON.stringify(linhas.slice(2)) === JSON.stringify([
            "sem nome | Código BBB222 | ✅ Liberado",
            "Celular do João | Código AAA111 | ✅ Liberado",
            "Tablet da recepção | Código DDD444 | ✅ Liberado",
            "Notebook antigo | Código CCC333 | ⛔ Desconectado"
        ]), linhas);
        await pagina.evaluate(() => carregarAparelhos());
        confere("a lista atualizou sozinha: o login aberto continua aberto", (await grupos())[1].aberto && (await aparelhos()).length === 6);
        await clicarLogin("caio@exemplo.com");
        confere("clicar de novo fecha (também o login com aparelho aguardando)", !(await grupos())[0].aberto && (await aparelhos()).length === 4);
        await pagina.locator("#secaoAparelhos").screenshot({ path: path.join(saida, "admin-aparelhos.png") });

        // ---------- busca e situação ----------
        await pagina.fill("#buscaAparelhos", "joao");
        lista = await grupos();
        linhas = await aparelhos();
        confere("busca pelo nome, sem acento: só o login dele, aberto, com o aparelho achado",
            lista.length === 1 && lista[0].login === "ana@exemplo.com" && lista[0].aberto && lista[0].resumo.startsWith("1 de 4 aparelhos · ") &&
            JSON.stringify(linhas) === JSON.stringify(["Celular do João | Código AAA111 | ✅ Liberado"]), [lista, linhas]);
        confere("buscando, a contagem diz quantos de quantos", (await contagem()) === "1 de 7 aparelhos · 1 login", await contagem());
        await pagina.fill("#buscaAparelhos", "eee555");
        confere("busca pelo código", JSON.stringify(await aparelhos()) === JSON.stringify(["sem nome | Código EEE555 | ⏳ Aguardando"]), await aparelhos());
        await pagina.fill("#buscaAparelhos", "navegantes");
        confere("busca pela cidade", JSON.stringify(await aparelhos()) === JSON.stringify(["sem nome | Código BBB222 | ✅ Liberado"]), await aparelhos());
        await pagina.fill("#buscaAparelhos", "ANA@");
        confere("busca pelo login: todos os aparelhos dele", (await aparelhos()).length === 4 && (await grupos()).length === 1, await aparelhos());
        await pagina.fill("#buscaAparelhos", "zzz");
        confere("nada achado: avisa, e o Abrir todos fica desligado",
            (await pagina.innerText("#corpoAparelhos")) === "Nenhum aparelho com essa busca" && await pagina.isDisabled("#btnAbrirAparelhos") && (await contagem()) === "0 de 7 aparelhos · 0 logins", await pagina.innerText("#corpoAparelhos"));
        await pagina.fill("#buscaAparelhos", "");
        await pagina.selectOption("#filtroSituacaoAparelhos", "bloqueado");
        confere("situação: só os desconectados, com o login aberto", JSON.stringify(await aparelhos()) === JSON.stringify(["Notebook antigo | Código CCC333 | ⛔ Desconectado"]) && (await grupos())[0].aberto, await aparelhos());
        await pagina.selectOption("#filtroSituacaoAparelhos", "");
        lista = await grupos();
        confere("sem busca nem situação, volta ao começo (o aguardando aberto, os outros fechados)", JSON.stringify(lista.map(g => g.aberto)) === JSON.stringify([true, false, false]), lista);

        // ---------- abrir e fechar todos ----------
        confere("o botão diz Abrir todos com algum fechado", (await pagina.innerText("#btnAbrirAparelhos")) === "▾ Abrir todos");
        await pagina.click("#btnAbrirAparelhos");
        confere("Abrir todos: todos os logins abertos, e o botão vira Fechar todos", (await grupos()).every(g => g.aberto) && (await aparelhos()).length === 7 && (await pagina.innerText("#btnAbrirAparelhos")) === "▸ Fechar todos");
        await pagina.click("#btnAbrirAparelhos");
        confere("Fechar todos: todos fechados (também o com aparelho aguardando)", (await grupos()).every(g => !g.aberto) && (await aparelhos()).length === 0);

        // ---------- vazia e falha ----------
        const vazia = await pagina.evaluate(() => { const antes = aparelhosAdmin; aparelhosAdmin = []; desenharAparelhos(); const texto = $("corpoAparelhos").innerText; aparelhosAdmin = antes; return texto; });
        confere("sem nenhum aparelho: avisa", vazia === "Nenhum aparelho ainda", vazia);
        const falha = await pagina.evaluate(() => { falhaAparelhos = "Não foi possível carregar os aparelhos (verifique a conexão)."; desenharAparelhos(); const texto = $("corpoAparelhos").innerText; const desligado = $("btnAbrirAparelhos").disabled; falhaAparelhos = ""; desenharAparelhos(); return { texto, desligado }; });
        confere("na falha: a mensagem no lugar da lista e o Abrir todos desligado", falha.texto === "Não foi possível carregar os aparelhos (verifique a conexão)." && falha.desligado, falha);

        confere("aparelhos: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- o 📊 do aparelho abre o 📊 Histórico de uso só com ele ----------
    {
        // o último acesso conta a partir de agora: o período escolhido não depende do dia do teste
        const agora = Date.now();
        const diasAtras = (dias) => new Date(agora - dias * 86400000).toISOString();
        const LISTA = [
            aparelho(1, "ana", "AAA111", "liberado", "Celular do João", "Celular · Android · Chrome", null, diasAtras(3)),
            aparelho(2, "ana", "BBB222", "liberado", null, "Computador · Windows · Chrome", null, diasAtras(0)),
            aparelho(3, "bia", "ABC777", "liberado", "Notebook da Bia", "Computador · macOS · Safari", null, diasAtras(200))
        ];
        const { contexto } = await novoContexto({ admin: true, tabelas: { perfis: PERFIS, dispositivos: LISTA, uso_site: [] } });
        const { pagina, erros } = await abrir(contexto, "admin.html");
        await pagina.waitForSelector("#corpoAparelhos tr.grupo-aparelhos", { state: "attached" });
        await pagina.click("#abasAdmin button[data-arg=aparelhos]");
        await pagina.click("#btnAbrirAparelhos");
        confere("📊 em todo aparelho", (await pagina.locator("#corpoAparelhos tr.linha-aparelho .btn-uso-aparelho").count()) === 3);

        const estado = () => pagina.evaluate(() => ({
            aba: !$("secaoUso").hidden && $("secaoAparelhos").hidden,
            usuario: $("filtroUsoUsuario").value,
            aparelho: $("filtroUsoAparelho").value,
            nome: $("filtroUsoAparelho").selectedOptions[0]?.text,
            periodo: document.querySelector("[data-clique='escolherPeriodoUso'].ativo")?.dataset.arg,
            resumo: $("resumoUsoUsuario").innerText
        }));
        const clicarUso = async (codigo) => {
            await pagina.click("#abasAdmin button[data-arg=aparelhos]");
            await pagina.locator("#corpoAparelhos tr.linha-aparelho", { hasText: codigo }).locator(".btn-uso-aparelho").click();
            await pagina.waitForFunction(() => !carregandoUso);
        };

        await clicarUso("AAA111");
        let uso = await estado();
        confere("📊 do aparelho: abre o 📊 Histórico de uso na pessoa só com ele, no período que chega ao último acesso (3 dias atrás: 7 dias)",
            uso.aba && uso.usuario === "ana" && uso.aparelho === "ana|AAA111" && uso.nome === "Celular do João · AAA111" && uso.periodo === "7" &&
            uso.resumo === "ana@exemplo.com · Celular do João · AAA111: nenhum uso no período", uso);
        await clicarUso("BBB222");
        uso = await estado();
        confere("📊 de outro aparelho: o período escolhido já chega ao último acesso (hoje), fica; sem nome, o tipo",
            uso.aparelho === "ana|BBB222" && uso.nome === "Computador · Windows · Chrome · BBB222" && uso.periodo === "7", uso);
        await clicarUso("ABC777");
        uso = await estado();
        confere("📊 de aparelho sem acesso nos últimos 90 dias: abre no maior período (90 dias), na pessoa dele",
            uso.usuario === "bia" && uso.aparelho === "bia|ABC777" && uso.periodo === "90", uso);
        await pagina.click('[data-clique="escolherPeriodoUso"][data-arg="hoje"]');
        await clicarUso("BBB222");
        uso = await estado();
        confere("📊 com Hoje escolhido e o aparelho usado hoje: fica em Hoje", uso.usuario === "ana" && uso.aparelho === "ana|BBB222" && uso.periodo === "hoje", uso);

        confere("📊 do aparelho: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    await navegador.close();

    terminar();

})().catch(e => { console.error(e); process.exit(1); });
