// A aba ⚠️ Erros do Admin (admin.html, admin-erros.js), com o supabase-js de verdade falando com o
// servidor simulado do apoio-erros.js: a lista dos últimos 30 dias (a mensagem e o detalhe como
// texto, sem virar HTML), o filtro por página, o Limpar (pede confirmação e apaga só o que está
// na lista), o Testar registro, o banco sem a tabela ou sem a função e as outras falhas, o mesmo
// erro juntado (as vezes, as versões e as pessoas) e o celular. Nada aqui toca o Supabase de
// produção.
const { abrirErros, LINHAS_ERROS } = require("./apoio-erros.js");

abrirErros(async ({ confere, abrir, enviar, comTexto, captura }) => {

    // ---------- seção do Admin ----------
    {
        const { contexto, pagina, servidor, errosPagina, dialogos } = await abrir("admin.html", { linhas: LINHAS_ERROS() });

        confere("o botão da aba ⚠️ Erros conta os erros, com a aba fechada", (await pagina.locator("#contaAbaErros").textContent()) === "3" && await pagina.isHidden("#secaoErros"));
        await pagina.click("#abasAdmin button[data-arg=erros]");

        const linhas = () => pagina.locator("#corpoErros tr").allInnerTexts();
        const toast = () => pagina.innerText("#toast");

        const consulta = decodeURIComponent(servidor.gets[0] || "");
        confere("pede só os últimos 30 dias", /atualizado_em=gte\.\d{4}-/.test(consulta), consulta);
        confere("mais recentes primeiro, com limite", consulta.includes("order=atualizado_em.desc") && consulta.includes("limit=200"), consulta);
        confere("pede as colunas da tela", ["mensagem", "detalhe", "usuario_email", "vezes", "versao", "tipo", "pagina"].every(campo => consulta.includes(campo)), consulta);
        confere("não pede a assinatura nem o id do usuário", !consulta.includes("assinatura") && !consulta.includes("usuario_id"), consulta);

        let lista = await linhas();
        confere("mostra os erros", lista.length === 3, lista);
        confere("linha completa", ["Agenda", "16.30.0", "ana@exemplo.com", "Falha tratada", "Falha ao salvar agendamento", "3"].every(texto => lista[0].includes(texto)), lista[0]);
        confere("data e hora legíveis", /\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/.test(lista[0]), lista[0]);
        confere("mostra a primeira vez ao parar o mouse", (await pagina.locator("#corpoErros tr").first().locator("td").first().getAttribute("title")).startsWith("Primeira vez: 01/10/2026"));
        confere("erro de usuário desconhecido mostra traço", lista[2].includes("—"), lista[2]);
        confere("contagem", (await pagina.innerText("#contagemErros")) === "3 erro(s), 6 ocorrência(s)", await pagina.innerText("#contagemErros"));

        // os textos vêm de fora
        confere("mensagem aparece como texto", lista[1].includes("<img src=x"), lista[1]);
        await pagina.locator("#corpoErros details").nth(1).locator("summary").click();
        confere("detalhe aparece como texto", (await pagina.locator("#corpoErros details").nth(1).innerText()).includes("<script>"));
        confere("nada vira HTML", (await pagina.locator("#corpoErros img, #corpoErros script").count()) === 0 && (await pagina.evaluate(() => window.__xss)) === undefined);

        confere("erro sem detalhe não mostra o botão", (await pagina.locator("#corpoErros tr").nth(2).locator("details").count()) === 0);

        const opcoes = await pagina.locator("#filtroErrosPagina option").allInnerTexts();
        confere("filtro com as páginas que têm erro", opcoes.join() === "Todas as páginas,Agenda,Leads", opcoes);

        await pagina.selectOption("#filtroErrosPagina", "agenda");
        lista = await linhas();
        confere("filtra por página", lista.length === 2 && lista.every(linha => linha.includes("Agenda")), lista);
        confere("contagem acompanha o filtro", (await pagina.innerText("#contagemErros")) === "2 erro(s), 5 ocorrência(s)");
        confere("o número da aba conta todos, sem o filtro", (await pagina.innerText("#contaAbaErros")) === "3");

        await pagina.screenshot({ path: captura("90-erros-admin.png"), fullPage: true });

        // limpar respeita o filtro e a confirmação
        dialogos.aceitar = false;
        await pagina.click("#btnLimparErros");
        await pagina.waitForTimeout(50);
        confere("Limpar pede confirmação", dialogos.vistos[0] === "Apagar 2 erro(s) da lista?", dialogos.vistos);
        confere("cancelou: não apaga", servidor.deletes.length === 0);

        dialogos.aceitar = true;
        await pagina.click("#btnLimparErros");
        await pagina.waitForFunction(() => document.querySelectorAll("#corpoErros tr").length === 1);
        confere("apaga só o que está na lista", decodeURIComponent(servidor.deletes[0]).includes("id=in.(1,3)"), servidor.deletes);
        confere("avisa", (await toast()).includes("Lista de erros limpa"), await toast());
        lista = await linhas();
        confere("filtro volta para todas quando a página some da lista", lista.length === 1 && lista[0].includes("Leads") && (await pagina.inputValue("#filtroErrosPagina")) === "", lista);

        await pagina.click("#btnLimparErros");
        await pagina.waitForFunction(() => document.querySelector("#corpoErros").innerText.includes("Nenhum erro"));
        confere("lista vazia avisa", (await linhas())[0].includes("Nenhum erro nos últimos 30 dias"), await linhas());
        confere("lista vazia: nada para limpar", await pagina.isDisabled("#btnLimparErros"));
        confere("lista vazia: sem contagem", (await pagina.innerText("#contagemErros")) === "");

        // o botão de teste passa pelo caminho inteiro
        servidor.linhas = [{ ...LINHAS_ERROS()[0], id: 9, mensagem: "Teste do registro de erros (botão do Admin)", vezes: 1 }];
        await pagina.click("#btnTestarErros");
        await pagina.waitForFunction(() => document.querySelector("#corpoErros").innerText.includes("Teste do registro"));
        confere("Testar registro grava", comTexto(servidor, "Teste do registro").length === 1 && comTexto(servidor, "Teste do registro")[0].p_pagina === "admin", servidor.rpc);
        confere("Testar registro avisa", (await toast()).includes("Teste registrado"), await toast());
        confere("Testar registro libera o botão", await pagina.isEnabled("#btnTestarErros"));

        confere("sem erros na página", errosPagina.length === 0, errosPagina);

        await contexto.close();
    }

    // ---------- SQL ainda não rodado e outras falhas ----------
    {
        const { contexto, pagina, servidor, errosPagina, dialogos } = await abrir("admin.html");
        await pagina.click("#abasAdmin button[data-arg=erros]");

        confere("sem erros: avisa", (await pagina.innerText("#corpoErros")).includes("Nenhum erro"));
        confere("sem erros: o botão da aba fica sem número", await pagina.isHidden("#contaAbaErros"));

        servidor.respostaErros = "sem-tabela";
        await pagina.click(".secao-erros button:has-text('Atualizar')");
        await pagina.waitForFunction(() => document.querySelector("#corpoErros").innerText.includes("rode o SQL"));
        confere("tabela ainda não criada: diz o que fazer", true);

        servidor.respostaRpc = "erro";
        await pagina.click("#btnTestarErros");
        await pagina.waitForFunction(() => document.querySelector("#toast").innerText.includes("confira o SQL"));
        confere("função ainda não criada: Testar registro avisa", (await pagina.locator("#toast.erro").count()) === 1);

        servidor.respostaErros = "falha";
        await pagina.click(".secao-erros button:has-text('Atualizar')");
        await pagina.waitForFunction(() => document.querySelector("#corpoErros").innerText.includes("Não foi possível carregar"));
        confere("outra falha: avisa sem quebrar", errosPagina.length === 0, errosPagina);

        servidor.respostaErros = "ok";
        servidor.linhas = LINHAS_ERROS();
        await pagina.click(".secao-erros button:has-text('Atualizar')");
        await pagina.waitForFunction(() => document.querySelectorAll("#corpoErros tr").length === 3);
        confere("Atualizar traz de novo", true);

        // o mesmo erro (página, tipo e mensagem) de várias pessoas e versões: uma linha só
        const base = LINHAS_ERROS()[0];
        servidor.linhas = [
            { ...base, id: 11, atualizado_em: "2026-10-05T12:00:00Z", criado_em: "2026-10-03T12:00:00Z", versao: "16.31.0", usuario_email: "bia@exemplo.com", vezes: 2, detalhe: "o mais recente" },
            { ...base, id: 12, atualizado_em: "2026-10-04T12:00:00Z", criado_em: "2026-10-01T09:00:00Z", versao: "16.30.0", usuario_email: "ana@exemplo.com", vezes: 3, detalhe: "o mais antigo" },
            { ...base, id: 13, atualizado_em: "2026-10-02T12:00:00Z", criado_em: "2026-10-02T12:00:00Z", versao: "16.30.0", usuario_email: null, vezes: 1, detalhe: "" },
            { ...base, id: 14, atualizado_em: "2026-10-02T12:00:00Z", pagina: "leads" }
        ];
        await pagina.click(".secao-erros button:has-text('Atualizar')");
        await pagina.waitForFunction(() => document.querySelectorAll("#corpoErros tr").length === 2);
        const juntas = await pagina.locator("#corpoErros tr").allInnerTexts();
        confere("junta o mesmo erro da mesma página (outra página fica separada)", juntas.length === 2 && juntas[1].includes("Leads"), juntas);
        confere("soma as vezes", juntas[0].trim().endsWith("6"), juntas[0]);
        confere("versão e pessoa mais recentes, com quantas mais", juntas[0].includes("16.31.0 (+1)") && juntas[0].includes("bia@exemplo.com (+2)"), juntas[0]);
        confere("primeira vez é a mais antiga de todas", (await pagina.locator("#corpoErros tr").first().locator("td").first().getAttribute("title")) === "Primeira vez: 01/10/2026 06:00", await pagina.locator("#corpoErros tr").first().locator("td").first().getAttribute("title"));
        confere("todas as versões e pessoas no title", (await pagina.locator("#corpoErros tr").first().locator("td").nth(3).getAttribute("title")) === "bia@exemplo.com\nana@exemplo.com\n—");
        confere("contagem conta os erros juntados", (await pagina.innerText("#contagemErros")) === "2 erro(s), 9 ocorrência(s)", await pagina.innerText("#contagemErros"));
        await pagina.locator("#corpoErros .erro-registros summary").click();
        const registros = await pagina.locator("#corpoErros .erro-registros li").allInnerTexts();
        confere("Ver os 3 registros", registros.length === 3 && registros[1].includes("16.30.0 · ana@exemplo.com · 3 vez(es)") && registros[2].includes("· — ·"), registros);
        confere("só o erro com vários registros tem a lista", (await pagina.locator("#corpoErros tr").nth(1).locator(".erro-registros").count()) === 0);
        const copiado = await pagina.evaluate(() => textoErroParaCopiar(gruposVisiveis()[0]));
        confere("Copiar traz todas as versões e pessoas", copiado.includes("versões 16.31.0, 16.30.0") && copiado.includes("Usuários: bia@exemplo.com, ana@exemplo.com, não identificado") && copiado.includes("Vezes: 6") && copiado.includes("o mais recente") && !copiado.includes("o mais antigo"), copiado);
        dialogos.aceitar = false;
        await pagina.click("#btnLimparErros");
        await pagina.waitForTimeout(50);
        confere("Limpar conta os erros e os registros", dialogos.vistos.at(-1) === "Apagar 2 erro(s) da lista (4 registros)?", dialogos.vistos);
        await pagina.screenshot({ path: captura("91-erros-juntados.png"), fullPage: true });

        await contexto.close();
    }

    // ---------- celular ----------
    {
        const { contexto, pagina } = await abrir("admin.html", { linhas: LINHAS_ERROS(), tela: { width: 400, height: 800 } });
        await pagina.click("#abasAdmin button[data-arg=erros]");
        confere("no celular: as abas do Admin não estouram a tela", await pagina.evaluate(() => {
            const abas = document.querySelector("#abasAdmin");
            return abas.scrollWidth <= abas.clientWidth && abas.getBoundingClientRect().right <= document.documentElement.clientWidth;
        }));
        await pagina.screenshot({ path: captura("91-erros-celular.png"), fullPage: true });
        confere("no celular: a seção não estoura a tela", await pagina.evaluate(() => {
            const secao = document.querySelector(".secao-erros").getBoundingClientRect();
            return secao.left >= 0 && secao.right <= document.documentElement.clientWidth;
        }));
        await contexto.close();
    }

});
