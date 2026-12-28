// Registro de erros (registro-erros.js), na index.html, com o supabase-js de verdade falando com
// o servidor simulado do apoio-erros.js: o que é registrado (o erro de código, a promessa
// recusada, a falha tratada, o console.error e o arquivo que não carrega, com a página, o lugar e
// o login de quem usa), o que fica de fora (o que não é erro do site, a falha de rede que a
// biblioteca anota, o token de login, a página fechada, sem internet e sem login; a mensagem
// grande é cortada), a repetição e os limites (o erro repetido vira um envio só, a espera antes
// de enviar, 20 erros diferentes e 50 envios por página aberta) e a falha ao registrar (o banco
// sem a função ou sem rede), que não vira outro erro. Nada aqui toca o Supabase de produção.
const { abrirErros, TOKEN } = require("./apoio-erros.js");

abrirErros(async ({ confere, abrir, enviar, esperarAnotado, comTexto }) => {

    // ---------- o que é registrado ----------
    {
        const { contexto, pagina, servidor, consoleErros, cargas } = await abrir("index.html", {
            extras: { "/js/erro-no-arquivo.js": "function quebrar(){ throw new Error('erro dentro do arquivo'); }\nquebrar();" }
        });

        confere("sem erro nenhum, não envia nada", servidor.rpc.length === 0, servidor.rpc);

        await pagina.evaluate(() => { setTimeout(() => { throw new Error("erro de codigo"); }); });
        await esperarAnotado(pagina, "erro de codigo");
        await enviar(pagina);
        const codigo = comTexto(servidor, "erro de codigo")[0];
        confere("erro de código é registrado", codigo?.p_tipo === "codigo", codigo);
        confere("guarda página, versão e vezes", codigo?.p_pagina === "index" && codigo?.p_versao === (await pagina.evaluate(() => VERSAO_SISTEMA)) && codigo?.p_vezes === 1, codigo);
        confere("guarda onde aconteceu", !!codigo?.p_detalhe, codigo?.p_detalhe);
        confere("envia exatamente os campos da função", Object.keys(codigo || {}).sort().join() === "p_detalhe,p_mensagem,p_pagina,p_tipo,p_versao,p_vezes", Object.keys(codigo || {}));
        confere("envia com o login da pessoa", servidor.cabecalhosRpc[0]?.authorization === `Bearer ${TOKEN}`);

        await pagina.evaluate(() => { Promise.reject(new Error("promessa recusada")); });
        await esperarAnotado(pagina, "promessa recusada");
        await enviar(pagina);
        confere("promessa recusada é registrada", comTexto(servidor, "promessa recusada")[0]?.p_tipo === "codigo");

        await pagina.evaluate(() => { Promise.reject({ message: "Erro do banco", code: "500" }); });
        await esperarAnotado(pagina, "Erro do banco");
        await enviar(pagina);
        confere("promessa recusada com erro do banco", comTexto(servidor, "Erro do banco").length === 1);

        await pagina.evaluate(() => { console.error("[agenda] Falha ao salvar:", { code: "23505", message: "duplicado" }); });
        await enviar(pagina);
        const tratado = comTexto(servidor, "Falha ao salvar")[0];
        confere("falha tratada é registrada", tratado?.p_tipo === "tratado", tratado);
        confere("com os dados do erro no texto", tratado?.p_mensagem.includes("duplicado") && tratado?.p_mensagem.includes("23505"), tratado?.p_mensagem);
        confere("o console do navegador continua recebendo", consoleErros.some(texto => texto.includes("Falha ao salvar")));

        await pagina.evaluate(() => { console.error("Com Error:", new Error("mensagem do erro")); });
        await enviar(pagina);
        const comError = comTexto(servidor, "mensagem do erro")[0];
        confere("console.error com Error usa a mensagem e a pilha", comError?.p_mensagem === "Com Error: mensagem do erro" && comError?.p_detalhe.includes("Error"), comError);

        await pagina.evaluate(() => { console.warn("só um aviso"); });
        await enviar(pagina);
        confere("aviso (console.warn) não é erro", comTexto(servidor, "só um aviso").length === 0);

        await pagina.evaluate(() => {
            const s = document.createElement("script");
            s.src = "js/erro-no-arquivo.js";
            document.body.appendChild(s);
        });
        await esperarAnotado(pagina, "erro dentro do arquivo");
        await enviar(pagina);
        const noArquivo = comTexto(servidor, "erro dentro do arquivo")[0];
        confere("a pilha mostra o arquivo sem o endereço do site", noArquivo?.p_detalhe.includes("/js/erro-no-arquivo.js") && !noArquivo?.p_detalhe.includes("site.test"), noArquivo?.p_detalhe);

        await pagina.evaluate(() => {
            const s = document.createElement("script");
            s.src = "js/nao-existe.js?v=123";
            document.body.appendChild(s);
        });
        await esperarAnotado(pagina, "nao-existe");
        await enviar(pagina);
        const arquivoFaltando = comTexto(servidor, "nao-existe")[0];
        confere("arquivo que não carrega é registrado", arquivoFaltando?.p_tipo === "arquivo", arquivoFaltando);
        confere("sem os parâmetros do endereço", arquivoFaltando?.p_mensagem === "Arquivo não carregou: /js/nao-existe.js", arquivoFaltando?.p_mensagem);
        confere("arquivo que falha com a página já aberta não recarrega", cargas() === 1 && (await pagina.locator("#avisoArquivoFaltando").count()) === 0, cargas());

        await contexto.close();
    }

    // ---------- o que fica de fora ----------
    {
        const { contexto, pagina, servidor } = await abrir();

        await pagina.evaluate(() => {
            window.dispatchEvent(new ErrorEvent("error", { message: "Script error." }));
            window.dispatchEvent(new ErrorEvent("error", { message: "ResizeObserver loop completed with undelivered notifications." }));
            window.dispatchEvent(new ErrorEvent("error", { message: "erro de extensão", filename: "chrome-extension://abc/x.js" }));
        });
        await enviar(pagina);
        confere("ignora o que não é erro do site", servidor.rpc.length === 0, servidor.rpc);

        // a biblioteca do Supabase (a de verdade) anota sozinha a falha de rede e
        // tenta de novo: o computador acordando, o Wi-Fi trocando
        const consoleRede = [];
        pagina.on("console", mensagem => { if(mensagem.type() === "error") consoleRede.push(mensagem.text()); });
        servidor.semRede.add("/auth/v1/user");
        const semRedeUsuario = await pagina.evaluate(async () => (await supabaseClient.auth.getUser()).error?.name);
        await pagina.evaluate(() => {
            console.error(new TypeError("Load failed"));
            console.error(new TypeError("NetworkError when attempting to fetch resource."));
            console.error("[agenda] Falha ao carregar:", new TypeError("Failed to fetch"));
        });
        await enviar(pagina);
        confere("a biblioteca anotou a falha de rede no console", semRedeUsuario === "AuthRetryableFetchError" && consoleRede.some(texto => texto.startsWith("TypeError: Failed to fetch")), [semRedeUsuario, consoleRede]);
        confere("falha de rede que a biblioteca anota sozinha não é registrada (Chrome, Safari, Firefox)", comTexto(servidor, "Failed to fetch").length === 1 && comTexto(servidor, "Load failed").length === 0 && comTexto(servidor, "NetworkError").length === 0, servidor.rpc.map(c => c.p_mensagem));
        confere("falha de rede com o texto do site é registrada", comTexto(servidor, "[agenda] Falha ao carregar: Failed to fetch").length === 1, servidor.rpc.map(c => c.p_mensagem));
        servidor.semRede.delete("/auth/v1/user");

        await pagina.evaluate(() => { console.error("com token eyJhbGci.eyJzdWIi.assinaturaXYZ no meio"); });
        await enviar(pagina);
        confere("token de login nunca é enviado", comTexto(servidor, "com token")[0]?.p_mensagem === "com token [token] no meio", servidor.rpc);

        await pagina.evaluate(() => { console.error("g".repeat(3000)); });
        await enviar(pagina);
        confere("corta mensagem grande", comTexto(servidor, "ggg")[0]?.p_mensagem.length === 500);

        servidor.rpc.length = 0;
        await pagina.evaluate(() => { window.dispatchEvent(new Event("pagehide")); console.error("saindo da página"); });
        await enviar(pagina);
        confere("saindo da página: o que foi cancelado não é erro", comTexto(servidor, "saindo").length === 0);

        await pagina.evaluate(() => { window.dispatchEvent(new Event("pageshow")); console.error("voltou para a página"); });
        await enviar(pagina);
        confere("voltou pela seta do navegador: continua registrando", comTexto(servidor, "voltou").length === 1);

        await contexto.setOffline(true);
        await pagina.evaluate(() => { console.error("sem internet"); });
        await contexto.setOffline(false);
        await enviar(pagina);
        confere("sem internet não registra", comTexto(servidor, "sem internet").length === 0);

        await pagina.evaluate(() => {
            localStorage.removeItem("sb-site-auth-token");
            console.error("sem login");
        });
        confere("sem login não envia", (await enviar(pagina)) === false && comTexto(servidor, "sem login").length === 0, servidor.rpc.map(c => c.p_mensagem));

        await contexto.close();
    }

    // ---------- repetição e limites ----------
    {
        const { contexto, pagina, servidor } = await abrir();

        await pagina.evaluate(() => { for(let i = 0; i < 100; i++) console.error("sempre igual"); });
        await enviar(pagina);
        let iguais = comTexto(servidor, "sempre igual");
        confere("erro repetido vira um envio só, com a soma", iguais.length === 1 && iguais[0].p_vezes === 100, iguais);

        await pagina.evaluate(() => { console.error("sempre igual"); console.error("sempre igual"); });
        await enviar(pagina);
        iguais = comTexto(servidor, "sempre igual");
        confere("depois de enviar, continua somando", iguais.length === 2 && iguais[1].p_vezes === 2, iguais.map(c => c.p_vezes));

        await enviar(pagina);
        confere("sem nada novo, não envia de novo", comTexto(servidor, "sempre igual").length === 2);

        servidor.rpc.length = 0;
        const inicioEspera = Date.now();
        const agendou = await pagina.evaluate(() => {
            console.error("sozinho um");
            console.error("sozinho dois");
            return timerEnvioErros !== null && errosPendentes.size === 2;
        });
        confere("espera antes de enviar", agendou && servidor.rpc.length === 0, servidor.rpc.length);
        await pagina.waitForFunction(() => timerEnvioErros === null && errosPendentes.size === 0);
        await enviar(pagina);
        confere("envia sozinho depois de 2 segundos", comTexto(servidor, "sozinho").length === 2 && Date.now() - inicioEspera >= 1900, servidor.rpc.map(c => c.p_mensagem));

        await contexto.close();
    }

    {
        const { contexto, pagina, servidor } = await abrir();
        await pagina.evaluate(() => { for(let i = 0; i < 30; i++) console.error(`diferente ${i}`); });
        await enviar(pagina);
        confere("no máximo 20 erros diferentes por página aberta", comTexto(servidor, "diferente").length === 20, comTexto(servidor, "diferente").length);

        await pagina.evaluate(() => { console.error("diferente 0"); console.error("novo depois do limite"); });
        await enviar(pagina);
        confere("no limite: o que já é conhecido ainda soma, o novo não", comTexto(servidor, "diferente 0").length === 2 && comTexto(servidor, "novo depois").length === 0);
        await contexto.close();
    }

    {
        const { contexto, pagina, servidor } = await abrir();
        await pagina.evaluate(async () => {
            for(let i = 0; i < 60; i++){
                console.error("insistente");
                await enviarErrosPendentes();
            }
        });
        confere("no máximo 50 envios por página aberta", comTexto(servidor, "insistente").length === 50, comTexto(servidor, "insistente").length);
        await contexto.close();
    }

    // ---------- falhar ao registrar não atrapalha ----------
    for(const resposta of ["erro", "sem-rede"]){

        const { contexto, pagina, servidor, errosPagina } = await abrir();

        servidor.respostaRpc = resposta;

        await pagina.evaluate(() => { console.error("banco fora do ar"); });
        const enviou = await enviar(pagina);

        // não tenta de novo: a falha não deixou nada para o próximo envio (o envio junta os
        // erros de ESPERA_ENVIO_ERROS_MS), sem esperar esse tempo passar
        await pagina.evaluate(() => new Promise(pronto => setTimeout(pronto, 100)));
        const ficouPendente = await pagina.evaluate(() => errosPendentes.size > 0 || timerEnvioErros !== null);

        confere(`envio com ${resposta}: avisa quem pediu e não tenta de novo`, enviou === false && servidor.rpc.length === 1 && !ficouPendente, [servidor.rpc.length, ficouPendente]);
        confere(`envio com ${resposta}: a falha não vira outro erro`, errosPagina.length === 0 && comTexto(servidor, "banco fora").length === 1, errosPagina);

        servidor.respostaRpc = "ok";

        await pagina.evaluate(() => { console.error("voltou o banco"); });
        confere(`envio com ${resposta}: depois volta a funcionar`, (await enviar(pagina)) === true && comTexto(servidor, "voltou o banco").length === 1);

        await contexto.close();
    }

});
