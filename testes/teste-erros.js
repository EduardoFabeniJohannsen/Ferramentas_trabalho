// Registro de erros em todas as páginas, com o supabase-js de verdade (2.45.0, a mesma das
// páginas) falando com o servidor simulado do apoio-erros.js: o registro e a conferência de
// arquivo faltando logo depois do supabase-config em cada página do cadastro, a página
// funcionando que não registra nada nem recarrega e o clique antes de a função chegar (internet
// lenta, na agenda.html). O registro em si fica no teste-registro-erros, a recarga por arquivo
// que não carregou no teste-arquivo-faltando e a aba de erros do Admin no teste-admin-erros (sem
// o .js aqui: citar o nome de um arquivo liga o teste a ele no --mudados). Nada aqui toca o
// Supabase de produção. Com `npm test -- --mudados`, o "página funcionando não registra nada"
// abre só as páginas ligadas ao que mudou (paginasDoTeste, do apoio-paginas.js); o resto roda
// sempre.
const fs = require("fs");
const path = require("path");
const { paginasDoTeste, PAGINAS, PAGINAS_COLABORADOR } = require("./apoio-paginas.js");
const { abrirErros } = require("./apoio-erros.js");

const raiz = path.resolve(__dirname, "..", "site");

abrirErros(async ({ confere, abrir, enviar, comTexto }) => {

    // ---------- as páginas carregam na ordem certa (todas as do cadastro) ----------
    Object.keys(PAGINAS).forEach(arquivo => {
        const scripts = [...fs.readFileSync(path.join(raiz, arquivo), "utf8").matchAll(/<script[^>]+src="([^"]+)"/g)].map(a => a[1]);
        confere(`${arquivo}: registra erros logo depois de supabase-config`, scripts.indexOf("js/registro-erros.js") === scripts.indexOf("js/supabase-config.js") + 1 && scripts.includes("js/registro-erros.js"));
        confere(`${arquivo}: confere arquivo faltando logo depois do registro`, scripts.indexOf("js/arquivo-faltando.js") === scripts.indexOf("js/registro-erros.js") + 1);
    });
    confere("login.html não registra (ainda não tem usuário)", !fs.readFileSync(path.join(raiz, "login.html"), "utf8").includes("registro-erros"));

    // ---------- página funcionando não registra nada ----------
    // as do login de colaborador (as de terceiro pedem as funções delas, que este servidor não
    // tem); só as ligadas ao que mudou (--mudados), sem isso todas
    for(const arquivo of paginasDoTeste(PAGINAS_COLABORADOR)){

        const { contexto, pagina, servidor, cargas } = await abrir(arquivo);

        await enviar(pagina);

        confere(`${arquivo}: funcionando normal, não registra nada`, servidor.rpc.length === 0, servidor.rpc.length ? servidor.rpc.map(c => c.p_mensagem) : undefined);
        confere(`${arquivo}: funcionando normal, não recarrega`, cargas() === 1, cargas());

        await contexto.close();
    }

    // ---------- clique antes de a função chegar (internet lenta) ----------
    // o navegador mostra a página enquanto baixa os primeiros scripts; o acoes.js
    // já escuta os cliques, mas a função vem num script que ainda não chegou
    {
        const segurado = "/js/agenda/filtros/agenda-filtros.js";
        const { contexto, pagina, servidor, errosPagina, esperarRede } = await abrir("agenda.html", { segurar: [segurado] });

        await pagina.waitForFunction(() => typeof enviarErrosPendentes === "function" && !!document.querySelector('[data-clique="definirModo"][data-arg="expedicao"]'));
        const antes = await pagina.evaluate(() => {
            document.querySelector('[data-clique="definirModo"][data-arg="expedicao"]').click();
            return typeof definirModo;
        });
        servidor.soltar(segurado);
        await esperarRede();
        await enviar(pagina);

        confere("clique antes de a função chegar: roda quando ela chega", antes === "undefined" && (await pagina.evaluate(() => modoVisualizacao)) === "expedicao", [antes, await pagina.evaluate(() => modoVisualizacao)]);
        confere("clique antes de a função chegar: não vira 'função não encontrada'", comTexto(servidor, "função não encontrada").length === 0 && errosPagina.length === 0, [servidor.rpc.map(c => c.p_mensagem), errosPagina]);

        await pagina.evaluate(() => { document.body.insertAdjacentHTML("beforeend", '<button id="semFuncao" data-clique="funcaoQueNaoExiste">x</button>'); document.getElementById("semFuncao").click(); });
        await enviar(pagina);
        confere("página carregada: função que não existe continua registrada", comTexto(servidor, "função não encontrada: funcaoQueNaoExiste").length === 1, servidor.rpc.map(c => c.p_mensagem));

        await contexto.close();
    }

});
