// Acessos com o auth-guard real e o banco simulado (apoio-paginas.js): o Admin só para
// admin, o acesso marcado no Admin (Propostas Zap, análises), quem só tem uma página,
// o login de motorista, o de transportadora (terceiro: só as páginas de terceiro, mesmo
// com outra marcada), o menu de cada perfil, o usuário desativado e a trava de
// aparelhos (liberado, o liberado lembrado que abre sem esperar o banco, pendente, sem
// internet, desconectado, a conferência de 10 em 10 min com a aba à vista e ao voltar para
// ela, e a seção do Admin).
// Liga a: auth-guard.js, menu.js, dispositivo.js, admin-config.js, admin-aparelhos.js, admin-aparelhos-lista.js.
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
        let aceitar = true;

        pagina.on("dialog", d => { aviso = d.message(); if(aceitar) d.accept(); else d.dismiss(); });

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

        // o Sair pergunta antes (sair sem querer obriga a digitar o usuário e a senha de novo, na obra),
        // com as assinaturas feitas sem internet que ainda não subiram; sem confirmar, fica
        const pronta = async () => {
            for(let i = 0; i < 50 && !(await pagina.evaluate(() => typeof avisoAntesDeSair === "function" && document.documentElement.style.visibility === "").catch(() => false)); i++) await pagina.waitForTimeout(100);
        };
        await pronta();
        const guardarAssinaturas = (quantas) => pagina.evaluate((n) => localStorage.setItem("motoristaAssinaturasPendentes",
            JSON.stringify(Array.from({ length: n }, (_, i) => ({ chave: `a${i}`, agendamento: i + 1, imagem: "data:image/jpeg;base64,AA", criado: i })))), quantas);
        const sair = async () => { aviso = ""; await pagina.click('.topbar button[data-clique="fazerLogout"]'); await pagina.waitForTimeout(300); };
        await guardarAssinaturas(2);
        aceitar = false;
        await sair();
        confere("motorista: o Sair pergunta antes, com as assinaturas que ainda não subiram, e sem confirmar fica",
            aviso.startsWith("Sair da conta?") && aviso.includes("2 assinaturas feitas sem internet ainda não subiram") && aviso.includes("usuário e da senha") &&
            pagina.url().endsWith("/motorista.html") && !(await pagina.evaluate(() => localStorage.getItem("__saiu"))), aviso);
        await guardarAssinaturas(1);
        const uma = await pagina.evaluate(() => avisoAntesDeSair());
        confere("motorista: uma assinatura, no singular", uma === "1 assinatura feita sem internet ainda não subiu: ela fica guardada neste celular e sobe quando você entrar de novo.", uma);
        await pagina.evaluate(() => localStorage.removeItem("motoristaAssinaturasPendentes"));
        // (a página que sai sozinha, pelo Sair confirmado, perde o mapa de cobertura dela: o goto do teste
        // guarda o que rodou até aqui, testes/cobertura.js)
        await pagina.goto("http://site.test/motorista.html");
        await pronta();
        aceitar = true;
        await sair();
        await pagina.waitForURL("**/login.html", { timeout: 5000 }).catch(() => {});
        confere("motorista: confirmou o Sair (sem assinatura guardada, a pergunta curta): sai e vai para o login",
            !aviso.includes("assinatura") && pagina.url().endsWith("/login.html") && (await pagina.evaluate(() => localStorage.getItem("__saiu"))) === "1", [aviso, pagina.url()]);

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
        const { pagina, erros, esperarRede } = await abrir(liberado.contexto, "propostas.html", "https");
        const chave = () => pagina.evaluate(() => window.__opcoesCliente?.global?.headers?.["x-dispositivo"]);
        const primeira = await chave();
        await pagina.reload();
        await esperarRede();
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
        // liberado fica lembrado neste navegador (pelo login e pela chave): a próxima abertura
        // aparece sem esperar o banco, e a resposta chega por trás
        const lembrado = await novoContexto({ acessos: ["propostas"] });
        const { pagina, erros } = await abrir(lembrado.contexto, "propostas.html", "https");
        const chave = await pagina.evaluate(() => localStorage.getItem("dispositivoChave"));
        // página recarregando sem parar (pendente que não esquece): vira falha, e não erro do teste
        const leituraFalhou = (erro) => ({ erro: String(erro.message).split("\n")[0] });
        const lembranca = () => pagina.evaluate(() => JSON.parse(localStorage.getItem("aparelhoLiberado:u1") || "null")).catch(leituraFalhou);
        // muda o localStorage antes de recarregar: lembrado = { usuario, chave, em }, e as respostas do banco falso
        const preparar = (lembrado, rpc = {}) => pagina.evaluate(({ lembrado, rpc }) => {
            Object.keys(localStorage).filter(nome => nome.startsWith("aparelhoLiberado:") || nome.endsWith("Rpc")).forEach(nome => localStorage.removeItem(nome));
            if(lembrado) localStorage.setItem(`aparelhoLiberado:${lembrado.usuario}`, JSON.stringify({ chave: lembrado.chave, em: lembrado.em }));
            if(rpc.situacao) localStorage.setItem("__situacaoRpc", rpc.situacao);
            if(rpc.atraso) localStorage.setItem("__atrasoRpc", String(rpc.atraso));
        }, { lembrado, rpc });
        const tela = () => pagina.evaluate(() => ({
            visivel: document.documentElement.style.visibility === "",
            aviso: !!document.getElementById("avisoDispositivo"),
            respostas: window.__rpcsRespondidas || 0
        })).catch(leituraFalhou);
        const DIA = 24 * 60 * 60 * 1000;

        const primeira = await lembranca();
        confere("aparelho liberado: fica lembrado, pelo login e pela chave", primeira?.chave === chave && Math.abs(Date.now() - primeira.em) < 60000, primeira);

        // o banco demora 6 s: a página aparece assim mesmo, quando os scripts dela rodaram
        await preparar({ usuario: "u1", chave, em: Date.now() }, { atraso: 6000 });
        await pagina.reload();
        await pagina.waitForFunction(() => document.documentElement.style.visibility === "", null, { timeout: 4500 }).catch(() => {});
        const abertura = await tela();
        const depoisDosScripts = await pagina.evaluate(() => msPaginaMostrada + 1 >= performance.getEntriesByType("navigation")[0].domContentLoadedEventStart);
        confere("aparelho lembrado: aparece sem esperar a resposta do banco", abertura.visivel && !abertura.aviso && abertura.respostas === 0, abertura);
        confere("aparelho lembrado: aparece depois de os scripts da página rodarem (já com o tema e o Carregando)", depoisDosScripts);

        // a resposta liberado renova a lembrança
        await preparar({ usuario: "u1", chave, em: Date.now() - 29 * DIA });
        await pagina.reload();
        await pagina.waitForFunction(() => window.__rpcsRespondidas >= 1, null, { timeout: 5000 }).catch(() => {});
        const renovada = await lembranca();
        confere("aparelho lembrado: a resposta liberado renova a lembrança", Date.now() - renovada?.em < 60000, renovada);

        // banco sem responder: a página fica, e a lembrança também (nem renova, nem esquece)
        const em = Date.now() - 1000;
        await preparar({ usuario: "u1", chave, em }, { situacao: "erro" });
        await pagina.reload();
        await pagina.waitForFunction(() => window.__rpcsRespondidas >= 1, null, { timeout: 5000 }).catch(() => {});
        const semResposta = { ...(await tela()), lembranca: await lembranca() };
        confere("aparelho lembrado, banco sem responder: a página fica e a lembrança também", semResposta.visivel && !semResposta.aviso && semResposta.lembranca?.em === em, semResposta);

        // não vale: lembrado para outro login, com outra chave ou de mais de 30 dias (espera o banco)
        for(const [qual, lembrado] of [
            ["para outro login", { usuario: "u2", chave, em: Date.now() }],
            ["com outra chave", { usuario: "u1", chave: "0".repeat(64), em: Date.now() }],
            ["de mais de 30 dias", { usuario: "u1", chave, em: Date.now() - 31 * DIA }]
        ]){
            await preparar(lembrado, { atraso: 6000 });
            await pagina.reload();
            const espera = await tela();
            confere(`aparelho lembrado ${qual}: não vale, espera o banco com a página escondida`, !espera.visivel && espera.respostas === 0, espera);
        }

        // lembrado, mas o admin voltou o aparelho para pendente: recarrega sozinha e cai no aviso
        await preparar({ usuario: "u1", chave, em: Date.now() }, { situacao: "pendente" });
        let navegou = 0;
        pagina.on("framenavigated", quadro => { if(quadro === pagina.mainFrame()) navegou++; });
        // a própria página recarrega logo depois: o reload do teste pode ser interrompido
        await pagina.reload().catch(() => {});
        await pagina.waitForSelector("#avisoDispositivo", { state: "visible", timeout: 5000 }).catch(() => {});
        const voltou = { navegou, ...(await tela()), lembranca: await lembranca() };
        confere("aparelho lembrado que voltou a pendente: recarrega, cai no aviso e esquece", voltou.navegou >= 2 && voltou.aviso && !voltou.visivel && voltou.lembranca === null, voltou);
        confere("aparelho lembrado: sem erros na página", erros.length === 0, erros);

        // lembrado e desconectado pelo admin: sai do sistema e esquece
        let avisoSaida = "";
        pagina.on("dialog", d => { avisoSaida = d.message(); });
        await preparar({ usuario: "u1", chave, em: Date.now() }, { situacao: "bloqueado" });
        await pagina.reload().catch(() => {});
        await pagina.waitForURL("**/login.html", { timeout: 5000 }).catch(() => {});
        confere("aparelho lembrado e desconectado: sai do sistema e esquece", pagina.url().endsWith("/login.html") && /desconectado/.test(avisoSaida) && (await lembranca()) === null, avisoSaida);
        await lembrado.contexto.close();
    }

    {
        // página aberta: confere de 10 em 10 min com a aba à vista; escondida, não confere, e
        // confere ao voltar (só se a última foi há 2 min ou mais). Era de 2 em 2 min, também
        // escondida: as abas abertas o dia todo faziam quase todas as chamadas ao banco.
        // No fim, o admin voltou o aparelho para pendente: recarrega no aviso e esquece o liberado
        const aberta = await novoContexto({ acessos: ["propostas"] });
        await aberta.contexto.clock.install();
        const { pagina } = await abrir(aberta.contexto, "propostas.html", "https");
        const MIN = 60 * 1000;
        // conta cada conferência quando ela começa (a pergunta ao banco vem depois da cidade, até 2 s)
        await pagina.evaluate(() => {
            window.__conferencias = 0;
            const original = window.situacaoDoDispositivo;
            window.situacaoDoDispositivo = (...argumentos) => { window.__conferencias++; return original(...argumentos); };
        });
        const conferencias = () => pagina.evaluate(() => window.__conferencias);
        // a aba some e volta (o Playwright não esconde a página de verdade)
        const aba = (visivel) => pagina.evaluate((v) => {
            Object.defineProperty(document, "visibilityState", { value: v ? "visible" : "hidden", configurable: true });
            Object.defineProperty(document, "hidden", { value: !v, configurable: true });
            document.dispatchEvent(new Event("visibilitychange"));
        }, visivel);
        const lembrado = await pagina.evaluate(() => !!localStorage.getItem("aparelhoLiberado:u1"));
        await aba(false);
        await aba(true);
        const voltouLogo = await conferencias();
        await aba(false);
        await pagina.clock.fastForward(11 * MIN);
        const escondida = await conferencias();
        await aba(true);
        const aoVoltar = await conferencias();
        await pagina.clock.fastForward(9 * MIN);
        const noveMinutos = await conferencias();
        confere("página aberta: voltar para a aba logo depois de conferir (a abertura) não confere de novo", voltouLogo === 0, voltouLogo);
        confere("página aberta: com a aba escondida não confere (11 min); ao voltar, confere", escondida === 0 && aoVoltar === 1, { escondida, aoVoltar });
        confere("página aberta e à vista: 9 min depois da última, ainda não confere", noveMinutos === 1, noveMinutos);
        await pagina.evaluate(() => localStorage.setItem("__situacaoRpc", "pendente"));
        await pagina.clock.fastForward(2 * MIN);
        await pagina.waitForSelector("#avisoDispositivo", { state: "visible", timeout: 5000 }).catch(() => {});
        // recarregando sem parar (pendente que não esquece): vira falha, e não erro do teste
        const depois = await pagina.evaluate(() => ({ aviso: !!document.getElementById("avisoDispositivo"), lembrado: !!localStorage.getItem("aparelhoLiberado:u1") }))
            .catch(erro => ({ erro: String(erro.message).split("\n")[0] }));
        confere("página aberta: com 10 min, a conferência viu pendente, recarrega no aviso e esquece o liberado", lembrado && depois.aviso && !depois.lembrado, { antes: lembrado, ...depois });
        await aberta.contexto.close();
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
        confere("admin aparelhos: o login (com o que aguarda, aberto) e embaixo o aguardando primeiro", /filial@empresa\.com/.test(linhas[0]) && /2 aparelhos · ⏳ 1 aguardando/.test(linhas[0]) && /Aguardando/.test(linhas[1]) && /Liberado/.test(linhas[2]), linhas);
        confere("admin aparelhos: mostra o código do aparelho", linhas[1].includes("Código A3F9C2"), linhas[1]);
        confere("admin aparelhos: mostra a cidade e o IP de onde acessou", linhas[1].includes("Itajaí/Santa Catarina") && linhas[1].includes("IP 189.4.5.6"), linhas[1]);
        confere("admin aparelhos: nome entra como texto (não HTML)", (await pagina.locator("#corpoAparelhos b").count()) === 0 && linhas[1].includes("<b>Maria</b>"));
        confere("admin aparelhos: título conta quem aguarda", (await pagina.innerText("#tituloAparelhos")) === "Aparelhos (1 aguardando)");
        confere("admin aparelhos: botão da trava desligada", /desligada/.test(await pagina.innerText("#btnTrava")));

        // as perguntas (confirm) o abrir() já aceita
        await pagina.evaluate(() => { window.__chamadas = []; });
        await pagina.click("#corpoAparelhos tr.aparelho-pendente .btn-liberar-aparelho");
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
