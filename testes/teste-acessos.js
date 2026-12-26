// Acessos com o auth-guard real e o banco simulado (apoio-paginas.js): o Admin só para
// admin, o acesso marcado no Admin (Propostas Zap, análises), quem só tem uma página,
// o login de motorista, o de transportadora (terceiro: só as páginas de terceiro, mesmo
// com outra marcada), o menu de cada perfil, o usuário desativado e a trava de
// aparelhos (liberado, pendente, sem internet, desconectado e a seção do Admin).
// Liga a: auth-guard.js, menu.js, dispositivo.js, admin-config.js, admin-aparelhos.js.
// Saiu do teste-paginas.js.
const { confere, terminar, abrirNavegador } = require("./apoio-paginas.js");

(async () => {

    const { navegador, novoContexto, abrir } = await abrirNavegador();

    // ---------- acesso marcado no Admin ----------
    // propostas-copiadas abre com o acesso dela; o Admin continua só de admin
    const comAcessoMarcado = await novoContexto({ acessos: ["propostas", "admin", "propostas-copiadas"] });

    {
        const pagina = await comAcessoMarcado.contexto.newPage();

        pagina.on("dialog", d => d.accept());

        await pagina.goto("http://site.test/admin.html");
        await pagina.waitForURL("**/propostas.html", { timeout: 5000 }).catch(() => {});

        confere("admin.html: só admin, mesmo com \"admin\" marcado", pagina.url().endsWith("/propostas.html"), pagina.url());

        // na página de propostas o link aparece (comAcesso) e o do Admin não
        await pagina.waitForFunction(() => document.querySelector('.topbar a[href="propostas-copiadas.html"]')?.style.display === "", null, { timeout: 5000 }).catch(() => {});
        const links = await pagina.$$eval(".topbar a", l => l.filter(a => a.style.display !== "none").map(a => a.getAttribute("href")));
        confere("com o acesso, o link 📊 Propostas Zap aparece no menu", links.includes("propostas-copiadas.html") && !links.includes("admin.html") && !links.includes("analise-fretes.html") && !links.includes("analise-movimentacoes.html"), links);

        await pagina.close();
    }

    {
        const { pagina, erros } = await abrir(comAcessoMarcado.contexto, "propostas-copiadas.html");

        confere("propostas-copiadas.html: abre com o acesso marcado", pagina.url().endsWith("/propostas-copiadas.html") && erros.length === 0, erros.length ? erros : pagina.url());

        await pagina.close();
    }

    await comAcessoMarcado.contexto.close();

    // ---------- análises liberadas no Admin ----------
    const analista = await novoContexto({ acessos: ["propostas", "analise-fretes"] });

    {
        const pagina = await analista.contexto.newPage();

        await pagina.goto("http://site.test/propostas.html");
        await pagina.waitForFunction(() => document.querySelector('.topbar a[href="analise-fretes.html"]')?.style.display === "", null, { timeout: 5000 }).catch(() => {});
        const links = await pagina.$$eval(".topbar a", l => l.filter(a => a.style.display !== "none").map(a => a.getAttribute("href")));
        confere("com o acesso, o link 📈 Análise de fretes aparece (e o da outra análise não)", links.includes("analise-fretes.html") && !links.includes("analise-movimentacoes.html") && !links.includes("admin.html"), links);

        await pagina.close();
    }

    {
        const { pagina, erros } = await abrir(analista.contexto, "analise-fretes.html");

        confere("analise-fretes.html: abre com o acesso marcado", pagina.url().endsWith("/analise-fretes.html") && erros.length === 0, erros.length ? erros : pagina.url());

        await pagina.close();
    }

    {
        const pagina = await analista.contexto.newPage();

        await pagina.goto("http://site.test/analise-movimentacoes.html");
        await pagina.waitForURL("**/propostas.html", { timeout: 5000 }).catch(() => {});

        confere("analise-movimentacoes.html: sem o acesso dela vai para outra página", pagina.url().endsWith("/propostas.html"), pagina.url());

        await pagina.close();
    }

    await analista.contexto.close();

    // só com uma análise: abrir outra página leva para ela (não sai do sistema)
    const soMovimentos = await novoContexto({ acessos: ["analise-movimentacoes"] });

    {
        const pagina = await soMovimentos.contexto.newPage();
        let aviso = "";

        pagina.on("dialog", d => { aviso = d.message(); d.accept(); });

        await pagina.goto("http://site.test/index.html");
        await pagina.waitForURL("**/analise-movimentacoes.html", { timeout: 5000 }).catch(() => {});

        confere("só com a Análise de movimentações: abrir outra página leva para ela", pagina.url().endsWith("/analise-movimentacoes.html") && !aviso, [pagina.url(), aviso]);

        await pagina.close();
    }

    await soMovimentos.contexto.close();

    // login de motorista: só a página dele, e o menu sem links (nem o ☰)
    const motorista = await novoContexto({ acessos: ["motorista"] });

    {
        const pagina = await motorista.contexto.newPage();
        let aviso = "";

        pagina.on("dialog", d => { aviso = d.message(); d.accept(); });

        await pagina.goto("http://site.test/propostas.html");
        await pagina.waitForURL("**/motorista.html", { timeout: 5000 }).catch(() => {});
        // (a CSP barra o waitForFunction: confere de tempo em tempo)
        for(let i = 0; i < 50 && !(await pagina.evaluate(() => document.documentElement.style.visibility === "" && document.querySelector(".btn-menu-celular")?.style.display === "none").catch(() => false)); i++) await pagina.waitForTimeout(100);

        confere("motorista: o login cai em Minhas entregas (sem sair do sistema)", pagina.url().endsWith("/motorista.html") && !aviso, [pagina.url(), aviso]);

        // no celular, onde o ☰ apareceria
        await pagina.setViewportSize({ width: 390, height: 800 });
        const menu = await pagina.evaluate(() => ({
            links: [...document.querySelectorAll(".topbar a")].filter(a => a.style.display !== "none").map(a => a.getAttribute("href")),
            botaoMenu: !!document.querySelector(".btn-menu-celular")?.offsetParent,
            sair: !!document.querySelector('.topbar button[data-clique="fazerLogout"]')?.offsetParent
        }));
        confere("motorista: o menu não mostra páginas que ele não abre, e o ☰ some (no celular)", menu.links.length === 0 && menu.botaoMenu === false && menu.sair, menu);

        await pagina.goto("http://site.test/agenda.html");
        await pagina.waitForURL("**/motorista.html", { timeout: 5000 }).catch(() => {});
        confere("motorista: a agenda não abre (volta para Minhas entregas)", pagina.url().endsWith("/motorista.html"), pagina.url());

        await pagina.close();
    }

    await motorista.contexto.close();

    // login de transportadora (grupo terceiro): só as páginas de terceiro, mesmo com uma
    // página interna e uma filial marcadas por engano no Admin
    const transportadora = await novoContexto({ acessos: ["viagens", "agenda", "propostas"], filiais: ["ITAJAI"], grupo: "terceiro" });

    {
        const pagina = await transportadora.contexto.newPage();
        let aviso = "";

        pagina.on("dialog", d => { aviso = d.message(); d.accept(); });

        await pagina.goto("http://site.test/agenda.html");
        await pagina.waitForURL("**/viagens.html", { timeout: 5000 }).catch(() => {});
        for(let i = 0; i < 50 && !(await pagina.evaluate(() => document.documentElement.style.visibility === "" && document.querySelector(".btn-menu-celular")?.style.display === "none").catch(() => false)); i++) await pagina.waitForTimeout(100);

        confere("transportadora (terceiro): a agenda marcada por engano não abre, cai em Viagens", pagina.url().endsWith("/viagens.html") && !aviso, [pagina.url(), aviso]);

        const menu = await pagina.evaluate(() => ({
            links: [...document.querySelectorAll(".topbar a")].filter(a => a.style.display !== "none").map(a => a.getAttribute("href")),
            filial: temFilial("ITAJAI"),
            propostas: temAcesso("propostas"),
            viagens: temAcesso("viagens")
        }));
        confere("terceiro: o menu sem as páginas internas, nem a filial do estoque", menu.links.length === 0 && !menu.filial && !menu.propostas && menu.viagens, menu);

        await pagina.goto("http://site.test/propostas.html");
        await pagina.waitForURL("**/viagens.html", { timeout: 5000 }).catch(() => {});
        confere("terceiro: a Propostas também não abre (volta para Viagens)", pagina.url().endsWith("/viagens.html"), pagina.url());

        await pagina.close();
    }

    await transportadora.contexto.close();

    // o mesmo acesso num colaborador abre a agenda (o grupo é que trava)
    {
        const colaborador = await novoContexto({ acessos: ["viagens", "agenda"] });
        const { pagina } = await abrir(colaborador.contexto, "agenda.html");
        confere("colaborador com Agenda e Viagens: a agenda abre", pagina.url().endsWith("/agenda.html"), pagina.url());
        await pagina.close();
        await colaborador.contexto.close();
    }

    // quem tem só a Propostas não vê no menu as páginas que não abre
    {
        const vendedorMenu = await novoContexto({ acessos: ["propostas", "agenda"] });
        const pagina = await vendedorMenu.contexto.newPage();

        await pagina.goto("http://site.test/agenda.html");
        for(let i = 0; i < 50 && !(await pagina.evaluate(() => document.querySelector('.topbar a[href="propostas.html"]')?.style.display === "").catch(() => false)); i++) await pagina.waitForTimeout(100);
        const links = await pagina.$$eval(".topbar a", l => l.filter(a => a.style.display !== "none").map(a => a.getAttribute("href")));
        confere("menu: só os links das páginas liberadas (Propostas + Agenda: na agenda, só o da Propostas)", JSON.stringify(links) === JSON.stringify(["propostas.html"]), links);

        await pagina.close();
        await vendedorMenu.contexto.close();
    }

    // ---------- usuário desativado ----------
    const desativado = await novoContexto({ acessos: ["propostas"], ativo: false });
    const bloqueada = await desativado.contexto.newPage();
    let avisoBloqueio = "";

    bloqueada.on("dialog", d => { avisoBloqueio = d.message(); d.accept(); });

    await bloqueada.goto("http://site.test/propostas.html");
    await bloqueada.waitForURL("**/login.html", { timeout: 5000 }).catch(() => {});

    confere("usuário desativado sai do sistema", bloqueada.url().endsWith("/login.html") && avisoBloqueio.includes("desativado"), avisoBloqueio);

    // ---------- trava de aparelhos (dispositivo.js) ----------
    {
        // liberado: a chave do aparelho vai em toda chamada e continua a mesma depois de recarregar
        const liberado = await novoContexto({ acessos: ["propostas"] });
        const { pagina, erros } = await abrir(liberado.contexto, "propostas.html", "https");
        const chave = () => pagina.evaluate(() => window.__opcoesCliente?.global?.headers?.["x-dispositivo"]);
        const primeira = await chave();
        await pagina.reload();
        await pagina.waitForLoadState("networkidle");
        const registro = await pagina.evaluate(() => (window.__rpcs || []).find(([nome]) => nome === "registrar_dispositivo"));
        confere("aparelho: a chave vai no cabeçalho x-dispositivo", /^[0-9a-f]{64}$/.test(primeira || ""), primeira);
        confere("aparelho: a chave é a mesma depois de recarregar", primeira === (await chave()));
        confere("aparelho: confere no banco com a chave e o aparelho", registro?.[1]?.p_chave === primeira && /Computador/.test(registro?.[1]?.p_aparelho || "") && typeof registro?.[1]?.p_cidade === "string", registro);
        const codigoEsperado = (chave) => require("crypto").createHash("sha256").update(chave || "").digest("hex").slice(0, 6).toUpperCase();
        confere("aparelho liberado: código do aparelho ao lado da versão (o mesmo do admin)", (await pagina.innerText(".topbar .codigo-aparelho")) === `Aparelho ${codigoEsperado(await chave())}`);
        confere("aparelho liberado: página normal", erros.length === 0 && (await pagina.evaluate(() => document.documentElement.style.visibility)) === "" && (await pagina.locator("#avisoDispositivo").count()) === 0);
        await liberado.contexto.close();
    }

    {
        // pendente: só "Aguardando liberação" e o Sair (não pede nada à pessoa)
        const pendente = await novoContexto({ acessos: ["propostas"], dispositivo: "pendente" });
        const { pagina, erros } = await abrir(pendente.contexto, "propostas.html", "https");
        const chavePendente = await pagina.evaluate(() => window.__opcoesCliente?.global?.headers?.["x-dispositivo"]);
        const codigoPendente = require("crypto").createHash("sha256").update(chavePendente || "").digest("hex").slice(0, 6).toUpperCase();
        confere("aparelho pendente: mostra o aviso", await pagina.locator("#avisoDispositivo").isVisible(), erros.length ? erros : undefined);
        confere("aparelho pendente: a página fica escondida", (await pagina.evaluate(() => document.documentElement.style.visibility)) === "hidden" && !(await pagina.locator(".topbar").isVisible()));
        const aviso = (await pagina.innerText("#avisoDispositivo")).replace(/\s+/g, " ").trim();
        confere("aparelho pendente: só 'Aguardando liberação', o código e Sair", aviso === `🔒 Aguardando liberação Código deste aparelho: ${codigoPendente} Sair` && (await pagina.locator("#avisoDispositivo input").count()) === 0, aviso);
        await pagina.click("#avisoDispositivo button:has-text('Sair')");
        await pagina.waitForURL("**/login.html", { timeout: 5000 }).catch(() => {});
        confere("aparelho pendente: Sair vai para o login", pagina.url().endsWith("/login.html"), pagina.url());
        await pendente.contexto.close();
    }

    {
        // tela de espera e a internet cai: continua esperando (não abre a página quebrada)
        const pendente = await novoContexto({ acessos: ["propostas"], dispositivo: "pendente" });
        await pendente.contexto.clock.install();
        const { pagina } = await abrir(pendente.contexto, "propostas.html", "https");
        await pagina.evaluate(() => { window.__marca = 1; window.__falharRpc = true; });
        await pagina.clock.fastForward(16000);
        await pagina.waitForTimeout(300);
        const conferiu = await pagina.evaluate(() => window.__rpcs.filter(([nome]) => nome === "registrar_dispositivo").length);
        confere("aparelho pendente sem internet: continua no aviso, sem recarregar", (await pagina.evaluate(() => window.__marca)) === 1 && conferiu >= 2 && (await pagina.locator("#avisoDispositivo").isVisible()), conferiu);
        // o admin liberou: abre sozinha
        await pagina.evaluate(() => { window.__falharRpc = false; window.__situacaoRpc = "liberado"; });
        await pagina.clock.fastForward(16000);
        await pagina.waitForFunction(() => window.__marca === undefined, null, { timeout: 5000 }).catch(() => {});
        confere("aparelho pendente: liberado pelo admin, a página recarrega", (await pagina.evaluate(() => window.__marca)) === undefined);
        await pendente.contexto.close();
    }

    {
        // banco não respondeu ao abrir: a página abre normal (quem protege é o banco)
        const semBanco = await novoContexto({ acessos: ["propostas"], dispositivo: "erro" });
        const { pagina, erros } = await abrir(semBanco.contexto, "propostas.html", "https");
        confere("aparelho sem resposta do banco: página abre normal", erros.length === 0 && (await pagina.evaluate(() => document.documentElement.style.visibility)) === "" && (await pagina.locator("#avisoDispositivo").count()) === 0, erros);
        await semBanco.contexto.close();
    }

    {
        // bloqueado pelo admin: sai do login com o aviso
        const desconectado = await novoContexto({ acessos: ["propostas"], dispositivo: "bloqueado" });
        const pagina = await desconectado.contexto.newPage();
        let aviso = "";
        pagina.on("dialog", d => { aviso = d.message(); d.accept(); });
        await pagina.goto("http://site.test/propostas.html");
        await pagina.waitForURL("**/login.html", { timeout: 5000 }).catch(() => {});
        confere("aparelho desconectado: sai do sistema", pagina.url().endsWith("/login.html") && /desconectado/.test(aviso) && (await pagina.evaluate(() => localStorage.getItem("__saiu"))) === "1", aviso);
        await desconectado.contexto.close();
    }

    {
        // admin: lista com o aguardando primeiro, liberar e ligar a trava
        const tabelas = {
            perfis: [{ id: "u2", email: "filial@empresa.com", acessos: ["propostas"], filiais: [], ativo: true }],
            dispositivos: [
                { id: 1, usuario: "u2", situacao: "liberado", aparelho: "Computador · Windows · Chrome", nome: "PC 1", criado_em: "2026-11-01T10:00:00Z", ultimo_acesso: "2026-11-10T10:00:00Z" },
                { id: 2, usuario: "u2", situacao: "pendente", aparelho: "Celular · iPhone · Safari", nome: "<b>Maria</b>", chave_hash: "a3f9c2" + "0".repeat(58), cidade: "Itajaí/Santa Catarina", ip: "189.4.5.6", criado_em: "2026-11-10T11:00:00Z", ultimo_acesso: "2026-11-10T11:00:00Z" }
            ],
            trava_dispositivos: { ligada: false }
        };
        const admin2 = await novoContexto({ admin: true, tabelas });
        const { pagina, erros } = await abrir(admin2.contexto, "admin.html");
        await pagina.waitForSelector("#corpoAparelhos tr", { state: "attached" });
        confere("admin aparelhos: com a aba fechada, o botão dela conta quem aguarda", (await pagina.locator("#contaAbaAparelhos").textContent()) === "1" && await pagina.isHidden("#secaoAparelhos"));
        await pagina.click("#abasAdmin button[data-arg=aparelhos]");
        const linhas = await pagina.$$eval("#corpoAparelhos tr", l => l.map(t => t.innerText));
        confere("admin aparelhos: abre sem erro", erros.length === 0, erros.length ? erros : undefined);
        const linksAdmin = await pagina.$$eval(".topbar a", l => l.filter(a => a.style.display !== "none").map(a => a.getAttribute("href")));
        confere("admin: o link 📈 Análise de fretes aparece no menu", linksAdmin.includes("analise-fretes.html"), linksAdmin);
        confere("admin: o link 🔄 Análise de movimentações aparece no menu", linksAdmin.includes("analise-movimentacoes.html"), linksAdmin);
        confere("admin aparelhos: aguardando vem primeiro, com o e-mail", /filial@empresa\.com/.test(linhas[0]) && /Aguardando/.test(linhas[0]) && /Liberado/.test(linhas[1]), linhas);
        confere("admin aparelhos: mostra o código do aparelho", linhas[0].includes("Código A3F9C2"), linhas[0]);
        confere("admin aparelhos: mostra a cidade e o IP de onde acessou", linhas[0].includes("Itajaí/Santa Catarina") && linhas[0].includes("IP 189.4.5.6"), linhas[0]);
        confere("admin aparelhos: nome entra como texto (não HTML)", (await pagina.locator("#corpoAparelhos b").count()) === 0 && linhas[0].includes("<b>Maria</b>"));
        confere("admin aparelhos: título conta quem aguarda", (await pagina.innerText("#tituloAparelhos")) === "Aparelhos (1 aguardando)");
        confere("admin aparelhos: botão da trava desligada", /desligada/.test(await pagina.innerText("#btnTrava")));

        // as perguntas (confirm) o abrir() já aceita
        await pagina.evaluate(() => { window.__chamadas = []; });
        await pagina.click("#corpoAparelhos tr:first-child .btn-liberar-aparelho");
        await pagina.waitForTimeout(100);
        const liberou = await pagina.evaluate(() => window.__chamadas.filter(([tabela, nome]) => tabela === "dispositivos" && (nome === "update" || nome === "eq")));
        confere("admin aparelhos: liberar grava a situação do aparelho certo", liberou.some(([, nome, args]) => nome === "update" && args[0].situacao === "liberado" && args[0].liberado_em) && liberou.some(([, nome, args]) => nome === "eq" && args[0] === "id" && args[1] === 2), liberou);

        await pagina.evaluate(() => { window.__chamadas = []; });
        await pagina.click("#btnTrava");
        await pagina.waitForTimeout(100);
        const trava = await pagina.evaluate(() => window.__chamadas.filter(([tabela, nome]) => tabela === "trava_dispositivos" && nome === "update"));
        confere("admin aparelhos: ligar a trava (depois de confirmar)", trava.length === 1 && trava[0][2][0].ligada === true, trava);
        await admin2.contexto.close();
    }

    await navegador.close();

    terminar();

})().catch(e => { console.error(e); process.exit(1); });
