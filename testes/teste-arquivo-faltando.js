// Arquivo do site que não carregou (arquivo-faltando.js), na index.html, com o supabase-js de
// verdade falando com o servidor simulado do apoio-erros.js: o CSS e o script faltando (o
// helpers.js também) são registrados; na falha passageira a página recarrega sozinha uma vez e,
// faltando de novo, mostra o aviso com o Recarregar (cada abertura registra o seu); o site que não
// respondeu e o navegador sem onde guardar a marca não recarregam; sem internet, espera a conexão
// voltar; a biblioteca do Supabase (js/vendor) também. Nada aqui toca o Supabase de produção.
const { abrirErros } = require("./apoio-erros.js");

abrirErros(async ({ confere, abrir, enviar, comTexto, captura }) => {

    // ---------- arquivo faltando desde a abertura ----------
    // a página recarrega sozinha uma vez e, faltando de novo, mostra o aviso: cada
    // abertura registra o seu (a anotação "[arquivos] ..." também cita o arquivo)
    const soArquivo = (servidor, texto) => comTexto(servidor, texto).filter(chamada => chamada.p_tipo === "arquivo");

    // recarregar troca a página no meio: espera do lado de cá, sem tempo fixo
    const esperarCargas = async (aberta, quantas) => {
        const limite = Date.now() + 15000;
        while(aberta.cargas() < quantas && Date.now() < limite) await new Promise(pronto => setTimeout(pronto, 50));
        await aberta.esperarRede();
    };

    const avisoArquivo = (pagina) => pagina.locator("#avisoArquivoFaltando");

    const menuMontado = async (pagina) => (await pagina.locator(".topbar a[href]").count()) > 0;

    {
        const { contexto, pagina, servidor } = await abrir("index.html", { faltando: ["/css/style.css", "/js/menu.js"] });
        await avisoArquivo(pagina).waitFor();
        await enviar(pagina);
        const cssFaltando = soArquivo(servidor, "/css/style.css");
        confere("CSS faltando é registrado, uma vez por abertura", cssFaltando.length === 2 && cssFaltando.every(chamada => chamada.p_vezes === 1), cssFaltando);
        confere("script faltando é registrado", soArquivo(servidor, "/js/menu.js").length === 2, servidor.rpc.map(c => c.p_mensagem));
        await contexto.close();

        const cssSemRede = await abrir("index.html", { semRede: ["/css/style.css"] });
        await avisoArquivo(cssSemRede.pagina).waitFor();
        await enviar(cssSemRede.pagina);
        const semRede = soArquivo(cssSemRede.servidor, "/css/style.css");
        confere("CSS que caiu no meio é registrado, uma vez por abertura", semRede.length === 2 && semRede.every(chamada => chamada.p_vezes === 1), semRede);
        await cssSemRede.contexto.close();

        const semHelpers = await abrir("index.html", { faltando: ["/js/helpers.js"] });
        await avisoArquivo(semHelpers.pagina).waitFor();
        await enviar(semHelpers.pagina);
        const chamada = soArquivo(semHelpers.servidor, "/js/helpers.js")[0];
        confere("helpers.js faltando também é registrado, sem versão", chamada?.p_tipo === "arquivo" && chamada?.p_versao === "?", chamada);
        confere("sem o helpers.js a página também se recupera", semHelpers.cargas() === 2, semHelpers.cargas());
        await semHelpers.contexto.close();
    }

    // ---------- arquivo que não carregou: a página se recupera ----------
    {
        const aberta = await abrir("index.html", { falhaUmaVez: ["/js/menu.js"] });
        await esperarCargas(aberta, 2);
        const { contexto, pagina, servidor } = aberta;
        confere("falha passageira: recarrega sozinha uma vez", aberta.cargas() === 2, aberta.cargas());
        confere("depois de recarregar, fica inteira e sem aviso", (await menuMontado(pagina)) && (await avisoArquivo(pagina).count()) === 0);
        confere("registra o arquivo e a recarga antes de recarregar", soArquivo(servidor, "/js/menu.js").length === 1 && comTexto(servidor, "recarregou sozinha: /js/menu.js").length === 1, servidor.rpc.map(c => c.p_mensagem));
        confere("abriu inteira: apaga a marca da recarga", (await pagina.evaluate(() => sessionStorage.getItem("sistemaRecargaArquivoFaltando"))) === null);
        await contexto.close();
    }

    {
        const aberta = await abrir("index.html", { faltando: ["/js/menu.js"] });
        const { contexto, pagina, servidor } = aberta;
        await avisoArquivo(pagina).waitFor();
        await pagina.waitForTimeout(500);
        confere("faltou de novo: recarrega uma vez só e mostra o aviso", aberta.cargas() === 2, aberta.cargas());
        const texto = await avisoArquivo(pagina).innerText();
        confere("o aviso pede para conferir a internet e tem Recarregar", texto.includes("Confira a internet") && texto.includes("Recarregar"), texto);
        await enviar(pagina);
        confere("registra que faltou de novo", comTexto(servidor, "de novo depois de recarregar sozinha: /js/menu.js").length === 1, servidor.rpc.map(c => c.p_mensagem));
        await pagina.screenshot({ path: captura("94-arquivo-faltando.png") });

        servidor.faltando.clear();
        await avisoArquivo(pagina).locator("button").click();
        await esperarCargas(aberta, 3);
        confere("Recarregar: com o arquivo de volta, fica inteira e sem aviso", aberta.cargas() === 3 && (await menuMontado(pagina)) && (await avisoArquivo(pagina).count()) === 0, aberta.cargas());
        await contexto.close();
    }

    {
        const aberta = await abrir("index.html", { faltando: ["/js/menu.js"], paginaSemRede: true });
        await avisoArquivo(aberta.pagina).waitFor();
        await aberta.pagina.waitForTimeout(500);
        confere("o site não respondeu: não recarrega (cairia na tela de erro do navegador) e avisa", aberta.cargas() === 1, aberta.cargas());
        await aberta.contexto.close();
    }

    {
        const aberta = await abrir("index.html", { faltando: ["/js/menu.js"], semSessionStorage: true });
        await avisoArquivo(aberta.pagina).waitFor();
        await aberta.pagina.waitForTimeout(500);
        confere("sem onde guardar a marca: não recarrega sozinha (poderia não parar) e avisa", aberta.cargas() === 1, aberta.cargas());
        await aberta.contexto.close();
    }

    {
        const aberta = await abrir("index.html", { semRede: ["/js/menu.js"], semInternet: true });
        const { contexto, pagina, servidor } = aberta;
        await avisoArquivo(pagina).waitFor();
        const texto = await avisoArquivo(pagina).innerText();
        confere("sem internet: avisa e espera a conexão voltar", aberta.cargas() === 1 && texto.includes("quando a conexão voltar"), texto);
        servidor.semRede.clear();
        await pagina.evaluate(() => { window.__semInternet = false; window.dispatchEvent(new Event("online")); });
        await esperarCargas(aberta, 2);
        confere("a internet voltou: recarrega sozinha e fica inteira", aberta.cargas() === 2 && (await menuMontado(pagina)) && (await avisoArquivo(pagina).count()) === 0, aberta.cargas());
        await contexto.close();
    }

    {
        const aberta = await abrir("index.html", { falhaUmaVez: ["/js/vendor/supabase-2.45.0.js"], perfilSalvo: true });
        await esperarCargas(aberta, 2);
        confere("biblioteca do Supabase (js/vendor) que não carregou também recarrega", aberta.cargas() === 2 && (await aberta.pagina.evaluate(() => typeof supabaseClient)) === "object", aberta.cargas());
        await aberta.contexto.close();
    }

});
