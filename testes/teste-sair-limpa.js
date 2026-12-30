// O Sair limpa o aparelho em qualquer página, com o auth-guard real e o banco simulado
// (apoio-paginas.js), saindo do Início (index.html), que não é a agenda: a pergunta avisa o rascunho
// que sai; com alteração da agenda feita sem internet que não subiu, pergunta de novo (sem
// confirmar, não sai e não apaga nada); confirmado, apaga a fila de quem saiu, as cópias da agenda
// de todos os logins e o que veio do banco e o que foi digitado no localStorage, e deixa a fila do
// outro login, as escolhas de tela, a chave do aparelho e a assinatura do motorista que não subiu.
// Sem internet (o servidor não confirma a saída), apaga o login guardado. O login desativado
// (sairDoSistema) também limpa. E a lista do que sai é de chaves que existem no site.
// Liga a: auth-guard.js, dados-no-aparelho.js, agenda-offline-dados.js, agenda-offline-fila.js.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { raiz, PAGINAS, confere, terminar, abrirNavegador } = require("./apoio-paginas.js");

const LOGIN_SALVO = "sb-teste-auth-token";

// o que sai do aparelho e o que fica (localStorage)
const SAEM = {
    cacheTabelaPrecos: "[{\"modelo\":\"WAE12\"}]",
    cacheTabelaFretes: "[{\"cidade\":\"Cidade Teste\"}]",
    cacheRegrasComerciais: "{\"salvoEm\":\"2026-12-01T10:00:00Z\",\"linhas\":[{\"chave\":\"TAXA_SEGURO\",\"valor\":0.1}]}",
    agendaMapaLocais: "{\"end:rua teste\":{\"lat\":-26.9,\"lng\":-48.6}}",
    agendaRascunhos: "{\"novo\":{\"cliente\":\"Cliente Teste\"}}",
    propostaCache: "{\"cliente\":\"Cliente Teste\"}",
    wegCache: "{\"valorFrete\":\"100\"}"
};
const FICAM = {
    agendaTema: "escuro",
    "agendaColunas:u1": "[\"data\"]",
    motoristaAssinaturasPendentes: "[{\"agendamento\":7,\"imagem\":\"data:image/jpeg;base64,AA\"}]"
};

// o banco do aparelho de verdade (IndexedDB), lido sem os scripts do site (o login.html não tem)
const chavesDoAparelho = (pagina) => pagina.evaluate(() => new Promise(pronto => {
    const pedido = indexedDB.open("agendaOffline", 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore("dados");
    pedido.onsuccess = () => {
        const leitura = pedido.result.transaction("dados").objectStore("dados").getAllKeys();
        leitura.onsuccess = () => { pedido.result.close(); pronto(leitura.result.sort()); };
    };
}));

(async () => {

    // ---------- a lista do que sai: chaves que o site usa ----------
    {
        const lido = vm.runInNewContext(fs.readFileSync(path.join(raiz, "js", "dados-no-aparelho.js"), "utf8") + "\n;({ DADOS_APAGADOS_AO_SAIR, RASCUNHOS_APAGADOS_AO_SAIR })");
        const chavesDoSite = new Set();
        const andar = (pasta) => fs.readdirSync(pasta, { withFileTypes: true }).forEach(item => {
            const caminho = path.join(pasta, item.name);
            if(item.isDirectory() && item.name !== "vendor") return andar(caminho);
            if(item.name.endsWith(".js")) for(const achou of fs.readFileSync(caminho, "utf8").matchAll(/const CHAVE_\w+ = "([^"]+)"/g)) chavesDoSite.add(achou[1]);
        });
        andar(path.join(raiz, "js"));
        const soltas = lido.DADOS_APAGADOS_AO_SAIR.filter(chave => !chavesDoSite.has(chave));
        confere("o que o Sair apaga: cada chave é a de uma constante CHAVE_ do site (mudou o nome lá, muda aqui)", soltas.length === 0, soltas);
        confere("e os rascunhos avisados estão entre os apagados", lido.RASCUNHOS_APAGADOS_AO_SAIR.every(chave => lido.DADOS_APAGADOS_AO_SAIR.includes(chave)), lido.RASCUNHOS_APAGADOS_AO_SAIR);
        confere("a lista de teste é a do site", JSON.stringify(Object.keys(SAEM).sort()) === JSON.stringify(lido.DADOS_APAGADOS_AO_SAIR.filter(chave => chave !== "authPerfil").sort()), lido.DADOS_APAGADOS_AO_SAIR);
        // toda página com login sabe limpar o aparelho antes do auth-guard.js (o Sair dele usa)
        const semLimpeza = Object.keys(PAGINAS).filter(arquivo => {
            const srcs = [...fs.readFileSync(path.join(raiz, arquivo), "utf8").matchAll(/<script[^>]+src="([^"]+)"/g)].map(achou => achou[1]);
            return !srcs.includes("js/dados-no-aparelho.js") || srcs.indexOf("js/dados-no-aparelho.js") > srcs.indexOf("js/auth-guard.js");
        });
        confere("toda página com login carrega o dados-no-aparelho.js antes do auth-guard.js", semLimpeza.length === 0, semLimpeza);
    }

    const { navegador, novoContexto } = await abrirNavegador();

    // as respostas das perguntas, na ordem (sem resposta: aceita); os alerts entram também
    const abrirComPerguntas = async (contexto, arquivo) => {
        const pagina = await contexto.newPage();
        const dialogos = [];
        const respostas = [];
        const erros = [];
        pagina.on("dialog", d => { dialogos.push(d.message()); (respostas.length ? respostas.shift() : true) ? d.accept() : d.dismiss(); });
        pagina.on("pageerror", e => erros.push(e.message));
        await pagina.goto(`http://site.test/${arquivo}`);
        return { pagina, dialogos, respostas, erros };
    };

    // ---------- saindo do Início ----------
    const { contexto } = await novoContexto({ acessos: ["index", "agenda", "propostas"] });
    const { pagina, dialogos, respostas, erros } = await abrirComPerguntas(contexto, "index.html");

    await pagina.waitForFunction(() => document.documentElement.style.visibility === "" && typeof fazerLogout === "function", null, { timeout: 10000 });

    await pagina.evaluate(async ({ saem, ficam, loginSalvo }) => {
        // o login guardado pelo supabase-js de verdade (o falso não guarda): quem sai
        localStorage.setItem(loginSalvo, JSON.stringify({ user: { id: "u1", email: "teste@exemplo.com", app_metadata: {} } }));
        Object.entries({ ...saem, ...ficam }).forEach(([chave, valor]) => localStorage.setItem(chave, valor));
        const copia = { em: Date.now(), valor: [{ id: 1, cliente: "Cliente Teste" }] };
        await gravarNoAparelho("copia-agenda:u1", copia);
        await gravarNoAparelho("copia-cadastro-clientes:u1", copia);
        await gravarNoAparelho("copia-agenda:u2", copia);
        await gravarNoAparelho("fila:u1", { itens: [{ acao: "atualizar", id: 2 }], ids: {} });
        await gravarNoAparelho("fila:u2", { itens: [{ acao: "lixeira", id: 3 }], ids: {} });
    }, { saem: SAEM, ficam: FICAM, loginSalvo: LOGIN_SALVO });

    const guardadoAntes = await chavesDoAparelho(pagina);
    confere("antes de sair: as cópias e as filas estão no aparelho", JSON.stringify(guardadoAntes) === JSON.stringify(["copia-agenda:u1", "copia-agenda:u2", "copia-cadastro-clientes:u1", "fila:u1", "fila:u2"]), guardadoAntes);

    const tudoNoLugar = async () => {
        const chaves = await pagina.evaluate((nomes) => nomes.filter(nome => localStorage.getItem(nome) !== null), [...Object.keys(SAEM), "authPerfil"]);
        return chaves.length === Object.keys(SAEM).length + 1 && (await chavesDoAparelho(pagina)).length === 5 && !(await pagina.evaluate(() => localStorage.getItem("__saiu")));
    };

    // não confirmou o Sair
    respostas.push(false);
    await pagina.evaluate(() => fazerLogout());
    confere("a pergunta do Sair avisa que o rascunho sai do aparelho", dialogos[0]?.startsWith("Sair da conta?") && dialogos[0].includes("O que foi digitado e não salvo (na agenda ou nas propostas) sai deste aparelho."), dialogos);
    confere("não confirmou: continua no login, com tudo guardado", dialogos.length === 1 && await tudoNoLugar() && pagina.url().endsWith("/index.html"), dialogos);

    // confirmou o Sair, mas não a fila
    dialogos.length = 0;
    respostas.push(true, false);
    await pagina.evaluate(() => fazerLogout());
    confere("com alteração da agenda que não subiu: pergunta de novo, também fora da agenda", dialogos[1]?.includes("Tem 1 alteração(ões) da agenda feita(s) sem internet que ainda não subiram"), dialogos);
    confere("não confirmou a fila: não sai e não apaga nada", await tudoNoLugar() && pagina.url().endsWith("/index.html"));

    // confirmou tudo
    dialogos.length = 0;
    respostas.push(true, true);
    await Promise.all([pagina.waitForURL("**/login.html", { timeout: 10000 }).catch(() => {}), pagina.evaluate(() => { fazerLogout(); })]);
    confere("confirmou: sai do login e vai para o login.html", pagina.url().endsWith("/login.html") && await pagina.evaluate(() => localStorage.getItem("__saiu") === "1"), pagina.url());

    const guardadoDepois = await chavesDoAparelho(pagina);
    confere("apaga a fila de quem saiu e as cópias de todos os logins; a fila do outro login fica", JSON.stringify(guardadoDepois) === JSON.stringify(["fila:u2"]), guardadoDepois);

    const local = await pagina.evaluate((nomes) => Object.fromEntries(nomes.map(nome => [nome, localStorage.getItem(nome)])), [...Object.keys(SAEM), "authPerfil", ...Object.keys(FICAM), "dispositivoChave"]);
    const sobraram = [...Object.keys(SAEM), "authPerfil"].filter(nome => local[nome] !== null);
    confere("apaga do localStorage o perfil, as tabelas, os locais do mapa e os rascunhos", sobraram.length === 0, sobraram);
    const sumiram = [...Object.keys(FICAM), "dispositivoChave"].filter(nome => local[nome] === null);
    confere("ficam as escolhas de tela, a chave do aparelho e a assinatura do motorista que não subiu", sumiram.length === 0 && local.motoristaAssinaturasPendentes === FICAM.motoristaAssinaturasPendentes, sumiram);
    confere("sem erro na página", erros.length === 0, erros);

    await pagina.close();

    // ---------- sem internet: o servidor não confirma a saída ----------
    {
        const semRede = await novoContexto({ acessos: ["index"] });
        const aberta = await abrirComPerguntas(semRede.contexto, "index.html");

        await aberta.pagina.waitForFunction(() => document.documentElement.style.visibility === "" && typeof encerrarSessao === "function", null, { timeout: 10000 });

        // o encerrarSessao direto: o fazerLogout é ele e a ida para o login.html (conferida acima),
        // e a navegação da própria página perderia a cobertura do que rodou antes (cobertura.js)
        const restou = await aberta.pagina.evaluate(async (loginSalvo) => {
            localStorage.setItem(loginSalvo, JSON.stringify({ user: { id: "u1" } }));
            localStorage.setItem("cacheTabelaPrecos", "[]");
            // o supabase-js sem internet: avisa o servidor, falha e não apaga o login guardado
            supabaseClient.auth.signOut = async () => ({ error: { name: "AuthRetryableFetchError", message: "Failed to fetch" } });
            await encerrarSessao("u1");
            return [localStorage.getItem(loginSalvo), localStorage.getItem("cacheTabelaPrecos")];
        }, LOGIN_SALVO);
        confere("sem internet: apaga o login guardado (senão o login.html entraria de novo) e limpa do mesmo jeito", restou[0] === null && restou[1] === null, restou);

        await aberta.pagina.close();
        await semRede.contexto.close();
    }

    // ---------- login desativado: sai sozinho e limpa ----------
    {
        const desativado = await novoContexto({ acessos: ["index"], ativo: false });

        // o que já estava guardado antes de abrir (só na 1ª vez, para o login.html não guardar de novo)
        await desativado.contexto.addInitScript(() => {
            if(location.pathname.endsWith("/index.html") && !sessionStorage.getItem("__guardado")){
                sessionStorage.setItem("__guardado", "1");
                localStorage.setItem("cacheTabelaFretes", "[]");
                localStorage.setItem("agendaRascunhos", "{\"novo\":{}}");
            }
        });

        const aberta = await abrirComPerguntas(desativado.contexto, "index.html");
        await aberta.pagina.waitForURL("**/login.html", { timeout: 10000 }).catch(() => {});

        const restou = await aberta.pagina.evaluate(() => [localStorage.getItem("cacheTabelaFretes"), localStorage.getItem("agendaRascunhos")]);
        confere("login desativado: avisa, sai e limpa o aparelho", aberta.dialogos.some(texto => texto.includes("Usuário desativado")) && aberta.pagina.url().endsWith("/login.html") && restou.every(valor => valor === null), { dialogos: aberta.dialogos, restou });

        await desativado.contexto.close();
    }

    await navegador.close();

    terminar();

})().catch(erro => {

    console.error(erro);

    process.exit(1);
});
